<script setup>
import { ref, onMounted, computed, watch, provide } from 'vue'
import KButton from './components/KButton.vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth } from './composables/useAuth'
import { householdsAPI } from './api/households'
import { notificationsApi } from './api/notifications'
import { userSettingsApi } from './api/userSettings'
import client from './api/client'
import { hasFeature, planIcon, planKind, planName } from './utils/plans'
import ConsentDialog from './components/ConsentDialog.vue'
import { supabase } from './api/supabase'

const router = useRouter()
const route = useRoute()
const { locale, t } = useI18n()
const { user, logout, checkAuth, platformAdmin } = useAuth()
const drawer = ref(true)
const userMenuOpen = ref(false)
const userRole = ref(null)
const isLoadingRole = ref(true)
// The plan the user gets: its key, names and options (keys of PLAN_FEATURES, read with hasFeature)
const NO_FEATURES = { tier: '', nameFr: '', nameEn: '', features: [] }
const features = ref({ ...NO_FEATURES })

// Tier features, shared with the dashboard components that gate a feature by plan
provide('subscriptionFeatures', features)

// The user's notification setting, shared with the profile page that changes it
const userPreferences = ref({ notificationsEnabled: true })
provide('userPreferences', userPreferences)

// A signed-in user with no recorded consent must accept the policy and terms before going on (Loi 25)
const needsConsent = ref(false)

const loadUserPreferences = async () => {
  try {
    const response = await userSettingsApi.getProfile()
    userPreferences.value = { notificationsEnabled: !!response.data?.notificationsEnabled }
    platformAdmin.value = response.data?.isPlatformAdmin === true
    // Only an explicit null counts: an older API without the field must not ask everyone again
    needsConsent.value = response.data?.privacyConsentVersion === null
  } catch (err) {
    console.error('[App.vue] Could not load preferences', err)
  }
}

// Karo's administrators only: a household owner or admin is not one
const isAdmin = computed(() => platformAdmin.value === true)

// The landing, legal and contact pages (guests) have their own navbar, so the app bar is hidden there to avoid two stacked bars
const showAppBar = computed(() =>
  !!user.value || !(['/', '/confidentialite', '/conditions', '/guide', '/contact'].includes(route.path) || route.path.startsWith('/guide/')))

const loadFeatures = async () => {
  try {
    const response = await client.get('/subscriptions/my-features')
    features.value = {
      tier: String(response.data?.tier ?? ''),
      nameFr: String(response.data?.nameFr ?? ''),
      nameEn: String(response.data?.nameEn ?? ''),
      features: Array.isArray(response.data?.features) ? response.data.features : []
    }
  } catch (err) {
    console.error('[App.vue] Failed to load subscription features:', err)
    features.value = { ...NO_FEATURES }
  }
}

console.log('[App.vue] Initial state - signed in:', !!user.value)

const loadUserRole = async () => {
  if (!user.value) {
    console.log('[App.vue] User not authenticated, skipping role load')
    isLoadingRole.value = false
    return
  }

  try {
    const householdId = localStorage.getItem('householdId')
    const userId = user.value.id

    console.log('[App.vue] Loading role - userId:', userId, 'householdId:', householdId)

    if (!householdId) {
      console.warn('[App.vue] No householdId in localStorage')
      isLoadingRole.value = false
      return
    }

    const response = await householdsAPI.getMembers(householdId)
    console.log('[App.vue] Members response:', response)

    if (!response.members || response.members.length === 0) {
      console.warn('[App.vue] No members found in household')
      isLoadingRole.value = false
      return
    }

    // Find current member - handle both camelCase and PascalCase id fields
    const currentMember = response.members.find(m =>
      (m.id === userId) || (m.Id === userId)
    )

    if (currentMember) {
      // Handle both camelCase and PascalCase role fields
      const role = currentMember.role || currentMember.Role
      console.log('[App.vue] Current member found:', currentMember, 'role:', role)
      userRole.value = role
    } else {
      console.warn('[App.vue] Current user not found in members list', {
        userId,
        memberIds: response.members.map(m => m.id || m.Id)
      })
    }
  } catch (err) {
    console.error('[App.vue] Failed to load user role:', err)
  } finally {
    isLoadingRole.value = false
  }
}

// Watch for user changes (user loads from checkAuth after router guard)
// Watch the id, not the object: auth can reassign the same user several times, which would reload the role each time
watch(() => user.value?.id, (userId) => {
  console.log('[App.vue] User changed:', userId)
  if (userId) {
    loadUserRole()
    loadFeatures()
    loadUserPreferences()
    loadNotifications()
  } else {
    userRole.value = null
    features.value = { ...NO_FEATURES }
    userPreferences.value = { notificationsEnabled: true }
    needsConsent.value = false
    notifications.value = []
    isLoadingRole.value = false
  }
})

onMounted(async () => {
  console.log('[App.vue] onMounted fired')

  // Force checkAuth to ensure user is loaded (a confirmation link is handled there too)
  await checkAuth()

  // If user loaded, role will be loaded by the watch
})

const changeLanguage = async (lang) => {
  locale.value = lang
  localStorage.setItem('language', lang)

  if (!user.value) return

  // Emails follow the language the user reads the app in: Karo's own (stored by the backend)
  // and Supabase's (its templates read the language from the account metadata)
  try {
    const { data: profile } = await userSettingsApi.getProfile()
    await userSettingsApi.updatePreferences(profile.timeZoneId, profile.notificationsEnabled, lang)
    await supabase.auth.updateUser({ data: { language: lang } })
  } catch (err) {
    console.error('[App.vue] Could not save the email language', err)
  }
}

const handleLogout = async () => {
  await logout()
  userMenuOpen.value = false
}

const goToProfile = () => {
  router.push('/profile')
  userMenuOpen.value = false
}

const goToContact = () => {
  router.push('/contact')
  userMenuOpen.value = false
}

const goHome = () => {
  if (user.value) {
    router.push('/dashboard')
  } else {
    router.push('/')
  }
}

// Notification bell: overdue and upcoming bills, and suspended automatic paychecks
const notifications = ref([])

// Notifications the user has clicked on, kept on this device per user. An item comes back as new when its
// kind, date or amount changes, since that makes it a different notification
const READ_KEYS_LIMIT = 200
const readKeys = ref([])
const readStorageKey = () => `readNotifications:${user.value?.id ?? 'anonymous'}`

const loadReadKeys = () => {
  try {
    readKeys.value = JSON.parse(localStorage.getItem(readStorageKey()) || '[]')
  } catch {
    readKeys.value = []
  }
}

const notificationKey = (item) =>
  [item.kind, item.name, item.dueDate ?? '', item.amount ?? '', item.envelopeId ?? '', item.planId ?? ''].join('|')

const isUnread = (item) => !readKeys.value.includes(notificationKey(item))
const unreadCount = computed(() => notifications.value.filter(isUnread).length)

const markRead = (item) => {
  const key = notificationKey(item)
  if (readKeys.value.includes(key)) return
  readKeys.value = [...readKeys.value, key].slice(-READ_KEYS_LIMIT)
  localStorage.setItem(readStorageKey(), JSON.stringify(readKeys.value))
}

const loadNotifications = async () => {
  loadReadKeys()
  try {
    const response = await notificationsApi.list()
    notifications.value = response.data ?? []
  } catch (err) {
    console.error('[App.vue] Could not load notifications', err)
  }
}

const notificationLocale = computed(() => (locale.value === 'fr' ? 'fr-CA' : 'en-CA'))

const notificationTitle = (item) => t(`notifications.kinds.${item.kind}`, { name: item.name })

const notificationSubtitle = (item) => {
  if (item.kind === 'AutomaticPaydaySuspended') return t('notifications.suspendedHint')

  // Dates are yyyy-mm-dd; reading them as local midnight keeps the day from shifting
  const date = new Date(`${item.dueDate}T00:00:00`).toLocaleDateString(notificationLocale.value, { day: 'numeric', month: 'long' })
  const amount = item.amount == null
    ? ''
    : ` · ${new Intl.NumberFormat(notificationLocale.value, { style: 'currency', currency: item.currency || 'CAD' }).format(item.amount)}`
  return `${t('notifications.dueOn', { date })}${amount}`
}

const notificationIcon = (item) => ({
  BillOverdue: 'mdi-alert-circle',
  BillDueSoon: 'mdi-calendar-clock',
  AutomaticPaydaySuspended: 'mdi-pause-circle'
})[item.kind]
</script>

<template>
  <v-app>
    <!-- Frosted-glass bar in the landing's language: gradient mark, ink wordmark, pill navigation -->
    <v-app-bar v-if="showAppBar" flat color="transparent" class="navbar-custom">
      <button type="button" class="navbar-brand" @click="goHome">
        <img src="/images/karo-mark.svg" alt="" aria-hidden="true" class="navbar-logo-icon" />
        <span class="navbar-logo-word">Karo<span class="navbar-logo-dot">.</span></span>
      </button>

      <!-- Desktop Navigation (hidden on mobile) -->
      <div v-if="$vuetify.display.mdAndUp && user" class="navbar-nav">
        <v-btn
          to="/dashboard"
          :active="route.path === '/dashboard'"
          variant="text"
          prepend-icon="mdi-view-dashboard"
          class="nav-btn"
        >
          {{ t('common.dashboard') }}
        </v-btn>

        <v-btn
          v-if="hasFeature(features, 'Members')"
          to="/members"
          :active="route.path === '/members'"
          variant="text"
          prepend-icon="mdi-account-multiple"
          class="nav-btn"
        >
          {{ t('common.members') }}
        </v-btn>

        <v-btn
          v-if="hasFeature(features, 'Household')"
          to="/household"
          :active="route.path === '/household'"
          variant="text"
          prepend-icon="mdi-home-group"
          class="nav-btn"
        >
          {{ t('common.household') }}
        </v-btn>

        <!-- The budgeting guide: short lessons with Karo's own examples -->
        <v-btn
          to="/guide"
          :active="route.path.startsWith('/guide')"
          variant="text"
          prepend-icon="mdi-school-outline"
          class="nav-btn"
        >
          {{ t('guide.nav') }}
        </v-btn>

        <v-btn
          to="/feedback"
          :active="route.path === '/feedback'"
          variant="text"
          prepend-icon="mdi-comment-text-outline"
          class="nav-btn"
        >
          {{ t('common.feedback') }}
        </v-btn>

        <v-btn
          to="/profile"
          :active="route.path === '/profile'"
          variant="text"
          prepend-icon="mdi-cog"
          class="nav-btn"
        >
          {{ t('common.setting') }}
        </v-btn>

        <v-btn
          v-if="!isLoadingRole && isAdmin"
          to="/admin/settings"
          :active="route.path.includes('/admin')"
          variant="text"
          prepend-icon="mdi-shield-admin"
          color="error"
          class="nav-btn"
        >
          Administration
        </v-btn>
      </div>

      <v-spacer></v-spacer>

      <!-- Notifications: paid plans that kept them on; refreshed each time the list opens -->
      <v-menu v-if="user && hasFeature(features, 'Notifications') && userPreferences.notificationsEnabled" location="bottom end" @update:model-value="(open) => open && loadNotifications()">
        <template #activator="{ props }">
          <v-btn icon variant="text" :aria-label="t('notifications.title')" v-bind="props">
            <v-badge
              :model-value="unreadCount > 0"
              :content="unreadCount"
              :max="99"
              color="error"
              location="top end"
              offset-x="6"
              offset-y="6"
            >
              <v-icon icon="mdi-bell-outline"></v-icon>
            </v-badge>
          </v-btn>
        </template>
        <v-card class="notifications-card">
          <v-card-title class="notifications-title">{{ t('notifications.title') }}</v-card-title>
          <v-list v-if="notifications.length" density="compact" class="notifications-list">
            <v-list-item
              v-for="(item, index) in notifications"
              :key="index"
              :title="notificationTitle(item)"
              :subtitle="notificationSubtitle(item)"
              :prepend-icon="notificationIcon(item)"
              :class="['notification-item', { 'notification-read': !isUnread(item) }]"
              @click="markRead(item)"
            ></v-list-item>
          </v-list>
          <v-card-text v-else class="text-medium-emphasis">{{ t('notifications.empty') }}</v-card-text>
        </v-card>
      </v-menu>

      <!-- Language Toggle -->
      <v-btn-group variant="text" class="lang-toggle">
        <v-btn
          :active="locale === 'fr'"
          @click="changeLanguage('fr')"
          size="small"
        >
          FR
        </v-btn>
        <v-btn
          :active="locale === 'en'"
          @click="changeLanguage('en')"
          size="small"
        >
          EN
        </v-btn>
      </v-btn-group>

      <!-- Login Button (shown when not authenticated) -->
      <div v-if="!user && $vuetify.display.mdAndUp" class="auth-buttons">
        <KButton size="sm" to="/login" icon="mdi-login">{{ t('auth.login') }}</KButton>
      </div>

      <!-- Mobile Menu Button (shown on mobile) -->
      <v-menu v-if="$vuetify.display.smAndDown && user">
        <template #activator="{ props }">
          <v-btn
            icon="mdi-menu"
            variant="text"
            v-bind="props"
          ></v-btn>
        </template>
        <v-list density="compact">
          <v-list-item to="/dashboard" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-view-dashboard</v-icon>
            </template>
            <v-list-item-title>{{ t('common.dashboard') }}</v-list-item-title>
          </v-list-item>
          <v-list-item v-if="hasFeature(features, 'Members')" to="/members" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-account-multiple</v-icon>
            </template>
            <v-list-item-title>{{ t('common.members') }}</v-list-item-title>
          </v-list-item>
          <v-list-item v-if="hasFeature(features, 'Household')" to="/household" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-home-group</v-icon>
            </template>
            <v-list-item-title>{{ t('common.household') }}</v-list-item-title>
          </v-list-item>
          <v-list-item to="/guide" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-school-outline</v-icon>
            </template>
            <v-list-item-title>{{ t('guide.nav') }}</v-list-item-title>
          </v-list-item>
          <v-list-item to="/feedback" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-comment-text-outline</v-icon>
            </template>
            <v-list-item-title>{{ t('common.feedback') }}</v-list-item-title>
          </v-list-item>
          <v-list-item to="/profile" @click="drawer = false">
            <template #prepend>
              <v-icon>mdi-cog</v-icon>
            </template>
            <v-list-item-title>{{ t('common.setting') }}</v-list-item-title>
          </v-list-item>
          <v-divider v-if="!isLoadingRole && isAdmin"></v-divider>
          <v-list-item v-if="!isLoadingRole && isAdmin" to="/admin/settings" @click="drawer = false">
            <template #prepend>
              <v-icon color="error">mdi-shield-admin</v-icon>
            </template>
            <v-list-item-title class="text-error">Administration</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>

      <!-- Mobile Login Button (shown on mobile when not authenticated) -->
      <v-btn
        v-if="$vuetify.display.smAndDown && !user"
        to="/login"
        icon="mdi-login"
        variant="text"
      ></v-btn>

      <!-- The current plan, always in view; opens the subscription card -->
      <router-link
        v-if="user && features.tier"
        to="/profile#abonnement"
        class="plan-badge"
        :class="`plan-badge--${planKind(features)}`"
        :title="t('billing.currentPlan')"
      >
        <i class="mdi" :class="planIcon(features)"></i>
        <span>{{ planName(features, locale) }}</span>
      </router-link>

      <!-- User Menu -->
      <v-menu v-model="userMenuOpen" v-if="user">
        <template #activator="{ props }">
          <button type="button" class="navbar-avatar" :aria-label="t('common.profile')" v-bind="props">
            {{ (user.email || '?').charAt(0).toUpperCase() }}
          </button>
        </template>

        <v-list>
          <v-list-item disabled>
            <v-list-item-title class="text-caption">{{ user.email }}</v-list-item-title>
          </v-list-item>
          <v-divider></v-divider>
          <v-list-item @click="goToProfile">
            <template #prepend>
              <v-icon>mdi-pencil</v-icon>
            </template>
            <v-list-item-title>{{ t('common.profile') }}</v-list-item-title>
          </v-list-item>
          <v-list-item @click="goToContact">
            <template #prepend>
              <v-icon>mdi-email-outline</v-icon>
            </template>
            <v-list-item-title>{{ t('legalPage.contact') }}</v-list-item-title>
          </v-list-item>
          <v-list-item @click="handleLogout">
            <template #prepend>
              <v-icon>mdi-logout</v-icon>
            </template>
            <v-list-item-title>{{ t('common.logout') }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main>
      <router-view />
    </v-main>

    <ConsentDialog v-model="needsConsent" @logout="handleLogout" />
  </v-app>
</template>

<style scoped>
/* Brand: the gradient mark (same as the browser-tab icon) with the wordmark */
.navbar-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  margin-left: 0.5rem;
  padding: 0.25rem;
  border: none;
  background: transparent;
  cursor: pointer;
  border-radius: 12px;
}

.navbar-logo-icon {
  height: 36px;
  width: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  box-shadow: var(--shadow-primary);
}

.navbar-logo-word {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #1e3a8a;
  line-height: 1;
}

.navbar-logo-dot {
  color: var(--secondary);
}

/* The user's initial on the brand gradient */
.navbar-avatar {
  width: 38px;
  height: 38px;
  margin: 0 0.5rem 0 0.25rem;
  border: none;
  border-radius: 999px;
  background: var(--gradient);
  color: #ffffff;
  font-weight: 800;
  font-size: 1rem;
  cursor: pointer;
  box-shadow: var(--shadow-primary);
  transition: transform var(--transition-fast);
}

.navbar-avatar:hover {
  transform: translateY(-1px);
}

/* The current plan beside the avatar: gradient for the paid plans, quiet for Free */
.plan-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: 0.5rem;
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-decoration: none;
  white-space: nowrap;
  transition: transform var(--transition-fast);
}

.plan-badge:hover {
  transform: translateY(-1px);
}

.plan-badge--free {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.plan-badge--paid {
  background: var(--gradient);
  color: #ffffff;
  box-shadow: var(--shadow-primary);
}

.plan-badge--members {
  background: linear-gradient(135deg, #7c3aed, #db2777);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(219, 39, 119, 0.3);
}

/* Notification list: fits the screen, scrolls when long, and wraps long titles instead of cutting them */
.notifications-card {
  width: min(380px, calc(100vw - 24px));
}

.notifications-title {
  font-size: 1rem;
  font-weight: 600;
  padding: 12px 16px 4px;
}

.notifications-list {
  max-height: 60vh;
  overflow-y: auto;
  padding-bottom: 8px;
}

/* Already seen: still listed, but no longer counted on the bell */
.notification-read {
  opacity: 0.6;
}

.notification-item :deep(.v-list-item-title),
.notification-item :deep(.v-list-item-subtitle) {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
}

.navbar-custom {
  background: rgba(255, 255, 255, 0.85) !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(226, 232, 240, 0.8);
}

.navbar-nav {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin: 0 1.5rem;
}

/* Navigation pills in blue; the current page sits on the gradient */
.nav-btn {
  text-transform: none;
  font-weight: 600;
  letter-spacing: 0;
  padding: 0 0.9rem;
  border-radius: 999px;
  color: var(--primary);
  background-color: var(--primary-soft);
  transition: background var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast);
}

.nav-btn:hover {
  background-color: var(--primary-light);
  color: var(--primary-dark);
}

.nav-btn.v-btn--active {
  background: var(--gradient);
  color: #ffffff;
  box-shadow: var(--shadow-primary);
}

/* The administration link keeps its warning colour, but as a pill too */
.nav-btn.text-error {
  background-color: var(--danger-light);
}

.nav-btn :deep(.v-btn__overlay) {
  display: none;
}

.lang-toggle {
  margin-right: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
}

.lang-toggle :deep(.v-btn) {
  min-width: 0;
  padding: 0 0.65rem;
  font-weight: 600;
  color: var(--text-muted);
  border-radius: 0;
}

.lang-toggle :deep(.v-btn--active) {
  background: var(--primary-soft);
  color: var(--primary);
}

.lang-toggle :deep(.v-btn__overlay) {
  display: none;
}

.auth-buttons {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-right: 1rem;
}
</style>

