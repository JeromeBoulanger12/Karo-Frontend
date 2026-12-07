<script setup lang="ts">
import { ref, computed, onMounted, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '../composables/useAuth'
import client from '../api/client'
import { serverErrorMessage } from '../utils/serverErrors'
import { userSettingsApi, listTimeZones } from '../api/userSettings'
import SubscriptionPlanCard from '../components/SubscriptionPlanCard.vue'
import KButton from '../components/KButton.vue'
import { hasFeature } from '../utils/plans'
import '../styles/dashboard.css'

const { t, locale } = useI18n()
const { user, clearLocalSession, changePassword } = useAuth()

// Password change: the current password is asked again
const currentPassword = ref('')
const newPassword = ref('')
const confirmNewPassword = ref('')
const changingPassword = ref(false)
const passwordError = ref<string | null>(null)
const passwordSuccess = ref(false)

const passwordMismatch = computed(() =>
  confirmNewPassword.value.length > 0 && newPassword.value !== confirmNewPassword.value
)

const handleChangePassword = async () => {
  if (passwordMismatch.value) return
  changingPassword.value = true
  passwordError.value = null
  passwordSuccess.value = false

  const code = await changePassword(currentPassword.value, newPassword.value)
  if (code === 'invalid_current_password') {
    passwordError.value = t('passwordReset.wrongCurrentPassword')
  } else if (code === 'same_password') {
    passwordError.value = t('passwordReset.samePassword')
  } else if (code === 'weak_password') {
    passwordError.value = t('passwordReset.weakPassword')
  } else if (code) {
    passwordError.value = t('passwordReset.updateError')
  } else {
    passwordSuccess.value = true
    currentPassword.value = ''
    newPassword.value = ''
    confirmNewPassword.value = ''
  }

  changingPassword.value = false
}

// Account deletion
const showDeleteDialog = ref(false)
const deleteConfirmEmail = ref('')
const deleting = ref(false)
const deleteError = ref<string | null>(null)

const canConfirmDelete = computed(() =>
  deleteConfirmEmail.value.trim().toLowerCase() === (user.value?.email ?? '').toLowerCase()
)

const firstName = ref('')
// The initial shown on the gradient disc, like the header's avatar
const initial = computed(() => (firstName.value || user.value?.email || '?').charAt(0).toUpperCase())
const lastName = ref('')
const email = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)

// Time zone and notifications
const subscriptionFeatures = inject('subscriptionFeatures', ref({ features: [] as string[] }))
const userPreferences = inject<{ value: { notificationsEnabled: boolean } }>('userPreferences', ref({ notificationsEnabled: true }))
const canUseNotifications = computed(() => hasFeature(subscriptionFeatures.value, 'Notifications'))
const timeZones = listTimeZones()
const timeZoneId = ref('America/Toronto')
const notificationsEnabled = ref(true)

// Orders (no purchase history is stored yet)
const orders = ref<any[]>([])
const loadingSubscriptions = ref(false)

const loadProfile = async () => {
  try {
    const response = await userSettingsApi.getProfile()
    const profile = response.data
    email.value = profile.email
    firstName.value = profile.firstName
    lastName.value = profile.lastName
    timeZoneId.value = profile.timeZoneId
    notificationsEnabled.value = profile.notificationsEnabled
  } catch (err) {
    console.error('Error loading profile:', err)
  }
}

onMounted(async () => {
  if (user.value) {
    email.value = user.value.email
    await loadProfile()
  }
})

const handleSave = async () => {
  loading.value = true
  error.value = null
  success.value = null

  try {
    await userSettingsApi.updateName(firstName.value, lastName.value)
    // On a free plan the switch is disabled, so this sends back the value the user already has
    await userSettingsApi.updatePreferences(timeZoneId.value, notificationsEnabled.value)
    userPreferences.value.notificationsEnabled = notificationsEnabled.value

    success.value = t('profile.updateSuccess')
    setTimeout(() => {
      success.value = null
    }, 3000)
  } catch (err) {
    error.value = serverErrorMessage(err, t, t('profile.updateError'))
    console.error('Profile update error:', err)
  } finally {
    loading.value = false
  }
}

// Downloads everything the app holds about the user, as a JSON file
const downloadingData = ref(false)

const downloadMyData = async () => {
  downloadingData.value = true
  error.value = null
  try {
    const response = await client.get('/account/export', { responseType: 'blob' })
    const url = URL.createObjectURL(new Blob([response.data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = t('profilePage.data.exportFileName')
    link.click()
    URL.revokeObjectURL(url)
  } catch (err) {
    error.value = t('profile.dataError')
    console.error('Data export error:', err)
  } finally {
    downloadingData.value = false
  }
}

const openDeleteDialog = () => {
  deleteConfirmEmail.value = ''
  deleteError.value = null
  showDeleteDialog.value = true
}

const confirmDeleteAccount = async () => {
  if (!canConfirmDelete.value) return

  deleting.value = true
  deleteError.value = null

  try {
    await client.post('/account/delete', { confirmEmail: deleteConfirmEmail.value.trim() })
    await clearLocalSession()
  } catch (err: any) {
    const code = err?.response?.data?.error
    if (code === 'billing_cancel_failed') {
      deleteError.value = t('profile.deleteAccountErrorBilling')
    } else if (code === 'auth_not_configured') {
      deleteError.value = t('profile.deleteAccountErrorNotConfigured')
    } else if (code === 'auth_identity_not_removed') {
      deleteError.value = t('profile.deleteAccountErrorPartial')
    } else {
      deleteError.value = t('profile.deleteAccountErrorGeneric')
    }
    console.error('Account deletion failed:', err)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="profile-container">
    <!-- Gradient band, like the dashboard's summary band -->
    <section class="profile-hero">
      <div class="hero-glow"></div>
      <div class="hero-avatar">{{ initial }}</div>
      <div class="hero-text">
        <h1>{{ t('profile.title') }}</h1>
        <p>{{ user?.email }}</p>
      </div>
      <KButton variant="glass" size="sm" to="/faq" icon="mdi-help-circle-outline">{{ t('faq.link') }}</KButton>
    </section>

    <!-- Profile Form & Subscription Section -->
    <div class="grid-2">
      <!-- Profile Card -->
      <div class="card">
        <div class="card-header">
          <i class="mdi mdi-account"></i>
          <h2>{{ t('profile.title') }}</h2>
        </div>

        <div class="card-body">
          <v-alert v-if="success" type="success" class="mb-4">
            {{ success }}
          </v-alert>

          <v-alert v-if="error" type="error" class="mb-4">
            {{ error }}
          </v-alert>

          <form @submit.prevent="handleSave" class="form">
            <div class="form-group">
              <label>{{ t('auth.email') }}</label>
              <input v-model="email" type="email" disabled class="form-input disabled" />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>{{ t('common.firstName') }}</label>
                <input v-model="firstName" type="text" class="form-input" />
              </div>
              <div class="form-group">
                <label>{{ t('common.lastName') }}</label>
                <input v-model="lastName" type="text" class="form-input" />
              </div>
            </div>

            <h3 class="form-section-title">{{ t('profile.preferencesTitle') }}</h3>

            <div class="form-group">
              <label>{{ t('profile.timeZone') }}</label>
              <select v-model="timeZoneId" class="form-input">
                <option v-for="zone in timeZones" :key="zone" :value="zone">{{ zone }}</option>
              </select>
              <small class="form-hint">{{ t('profile.timeZoneHint') }}</small>
            </div>

            <div class="form-group">
              <label class="checkbox-row">
                <input v-model="notificationsEnabled" type="checkbox" :disabled="!canUseNotifications" />
                {{ t('profile.notifications') }}
              </label>
              <small v-if="!canUseNotifications" class="form-hint">{{ t('profile.notificationsPaidOnly') }}</small>
            </div>

            <KButton type="submit" icon="mdi-content-save-outline" :disabled="loading" class="form-submit">
              {{ loading ? t('common.loading') : t('common.save') }}
            </KButton>
          </form>
        </div>
      </div>

      <!-- Subscription Card: current plan, Stripe checkout and customer portal -->
      <SubscriptionPlanCard />
    </div>

    <!-- Password change -->
    <section class="section">
      <h2 class="section-title">
        <i class="mdi mdi-lock-reset"></i>
        {{ t('passwordReset.changeTitle') }}
      </h2>
      <div class="card">
        <div class="card-body">
          <v-alert v-if="passwordSuccess" type="success" class="mb-4">
            {{ t('passwordReset.updated') }}
          </v-alert>

          <v-alert v-if="passwordError" type="error" class="mb-4">
            {{ passwordError }}
          </v-alert>

          <form class="form" @submit.prevent="handleChangePassword">
            <div class="form-group">
              <label>{{ t('passwordReset.currentPassword') }}</label>
              <input
                v-model="currentPassword"
                type="password"
                autocomplete="current-password"
                required
                class="form-input"
                :disabled="changingPassword"
              />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>{{ t('passwordReset.newPassword') }}</label>
                <input
                  v-model="newPassword"
                  type="password"
                  autocomplete="new-password"
                  required
                  class="form-input"
                  :disabled="changingPassword"
                />
              </div>
              <div class="form-group">
                <label>{{ t('auth.confirmPassword') }}</label>
                <input
                  v-model="confirmNewPassword"
                  type="password"
                  autocomplete="new-password"
                  required
                  class="form-input"
                  :disabled="changingPassword"
                />
                <small v-if="passwordMismatch" class="form-hint password-mismatch">{{ t('auth.passwordsMustMatch') }}</small>
              </div>
            </div>

            <KButton type="submit" icon="mdi-lock-reset" :disabled="changingPassword || passwordMismatch" class="form-submit">
              {{ changingPassword ? t('common.loading') : t('passwordReset.save') }}
            </KButton>
          </form>
        </div>
      </div>
    </section>

    <!-- Purchase History Section -->
    <section class="section">
      <h2 class="section-title">
        <i class="mdi mdi-history"></i>
        {{ t('profile.purchases') }}
      </h2>

      <div v-if="loadingSubscriptions" class="loading-state">
        <v-progress-linear indeterminate></v-progress-linear>
      </div>

      <div v-else-if="orders.length > 0" class="table-card">
        <table class="modern-table">
          <thead>
            <tr>
              <th>{{ t('profile.date') }}</th>
              <th>{{ t('profile.description') }}</th>
              <th>{{ t('profile.amount') }}</th>
              <th>{{ t('profile.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id">
              <td>{{ new Date(order.createdAt).toLocaleDateString(locale) }}</td>
              <td>{{ order.planName || order.description }}</td>
              <td class="amount">{{ order.amount }}{{ order.currency || 'CAD' }}</td>
              <td>
                <v-chip
                  :color="order.status === 'completed' ? 'success' : order.status === 'pending' ? 'warning' : 'error'"
                  label
                  small
                >
                  {{ order.status }}
                </v-chip>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="empty-placeholder">
        <i class="mdi mdi-inbox-outline"></i>
        <p>{{ t('profile.noPurchases') }}</p>
      </div>
    </section>

    <!-- Your data: a copy of what Karo holds about you (Loi 25) -->
    <section class="section">
      <h2 class="section-title">
        <i class="mdi mdi-database-export-outline"></i>
        {{ t('profile.dataTitle') }}
      </h2>
      <div class="card">
        <div class="card-body">
          <p class="form-hint">{{ t('profile.dataHint') }}</p>
          <KButton variant="secondary" icon="mdi-download-outline" :disabled="downloadingData" @click="downloadMyData">
            {{ downloadingData ? t('common.loading') : t('profile.dataDownload') }}
          </KButton>
        </div>
      </div>
    </section>

    <!-- Danger Zone: account deletion -->
    <section class="section danger-zone">
      <h2 class="section-title">
        <i class="mdi mdi-alert-octagon"></i>
        {{ t('profile.deleteAccountTitle') }}
      </h2>

      <div class="card danger-card">
        <div class="card-body">
          <p class="danger-text">{{ t('profile.deleteAccountIntro') }}</p>
          <p class="danger-text">{{ t('profile.deleteAccountWhatDeleted') }}</p>
          <p class="danger-text">{{ t('profile.deleteAccountWhatKept') }}</p>
          <p class="danger-text">{{ t('profile.deleteAccountSharedWarning') }}</p>
          <KButton variant="danger" icon="mdi-alert-octagon-outline" @click="openDeleteDialog">
            {{ t('profile.deleteAccountButton') }}
          </KButton>
        </div>
      </div>
    </section>

    <!-- Delete confirmation dialog -->
    <!-- Shared modal look (styles/modal.css), with a rose header for a destructive action -->
    <div v-if="showDeleteDialog" class="modal-overlay" v-overlay-close="() => !deleting && (showDeleteDialog = false)">
      <div class="modal modal-danger">
        <div class="modal-header">
          <h2>{{ t('profile.deleteAccountTitle') }}</h2>
          <button type="button" class="modal-close" :disabled="deleting" @click="showDeleteDialog = false">
            <i class="mdi mdi-close"></i>
          </button>
        </div>
        <div class="modal-body">
          <p class="danger-text">{{ t('profile.deleteAccountIntro') }}</p>

          <label class="confirm-label">
            {{ t('profile.deleteAccountConfirmLabel', { email: user?.email }) }}
            <input v-model="deleteConfirmEmail" type="email" class="form-input" :disabled="deleting" />
          </label>

          <v-alert v-if="deleteError" type="error" class="mb-4">
            {{ deleteError }}
          </v-alert>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" :disabled="deleting" @click="showDeleteDialog = false">
            {{ t('profile.deleteAccountCancel') }}
          </button>
          <KButton variant="danger" :disabled="!canConfirmDelete || deleting" @click="confirmDeleteAccount">
            {{ deleting ? t('common.loading') : t('profile.deleteAccountConfirmButton') }}
          </KButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-container {
  background: var(--tint);
  min-height: calc(100vh - var(--v-layout-top, 0px));
  padding: 2rem;
  padding-top: 1rem;
  max-width: 1400px;
  margin: 0 auto;
}

/* Gradient band */
.profile-hero {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 1.25rem;
  margin-bottom: 2rem;
  padding: 1.75rem 2rem;
  border-radius: var(--radius-xl);
  background: var(--gradient-deep);
  color: #ffffff;
  box-shadow: var(--shadow-xl);
}

.hero-glow {
  position: absolute;
  top: -40%;
  right: -10%;
  width: 55%;
  height: 160%;
  background: radial-gradient(closest-side, rgba(255, 255, 255, 0.18), transparent);
  pointer-events: none;
}

.hero-avatar {
  position: relative;
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  border: 2px solid rgba(255, 255, 255, 0.45);
  font-size: 1.75rem;
  font-weight: 800;
}

.hero-text {
  position: relative;
  flex: 1;
  min-width: 0;
}

.hero-text h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #ffffff;
}

.hero-text p {
  margin: 0.2rem 0 0;
  color: rgba(255, 255, 255, 0.78);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Grid Layout */
.grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2.5rem;
}

/* Cards: borderless, soft shadow; the header carries a gradient icon badge */
.card {
  background: white;
  border-radius: var(--radius-xl);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.1rem 1.5rem;
  border-bottom: 1px solid var(--border-light);
}

.card-header i {
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: var(--gradient);
  color: #ffffff;
  font-size: 1.1rem;
  box-shadow: var(--shadow-primary);
}

.card-header h2 {
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--text-primary);
  margin: 0;
}

.card-body {
  padding: 1.5rem;
  flex: 1;
}

/* Form */
.form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.form-submit {
  align-self: flex-start;
}

.form-section-title {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin: 0.75rem 0 -0.5rem;
}

.form-hint {
  display: block;
  color: var(--text-muted);
  font-size: 0.85rem;
  margin-top: 0.25rem;
}

.password-mismatch {
  color: #be123c;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.form-group label {
  font-weight: 600;
  color: var(--text-primary);
  font-size: 0.9rem;
}

.checkbox-row {
  flex-direction: row;
  align-items: center;
  gap: 0.6rem;
}

.checkbox-row input {
  width: 1.1rem;
  height: 1.1rem;
  accent-color: var(--primary);
}

.form-input {
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #ffffff;
  color: var(--text-primary);
  font-size: 0.95rem;
  font-family: inherit;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.form-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
}

.form-input.disabled {
  background: var(--tint);
  color: var(--text-muted);
  cursor: not-allowed;
}

/* Sections */
.section {
  margin-bottom: 2.5rem;
}

.section-title {
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #1e3a8a;
  margin-bottom: 1.25rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.section-title i {
  width: 2.25rem;
  height: 2.25rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: var(--gradient);
  color: #ffffff;
  font-size: 1.2rem;
  box-shadow: var(--shadow-primary);
}

/* Purchases */
.table-card {
  background: white;
  border-radius: var(--radius-xl);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
}

.modern-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

.modern-table th {
  padding: 0.9rem 1.25rem;
  text-align: left;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border-light);
}

.modern-table td {
  padding: 0.9rem 1.25rem;
  border-bottom: 1px solid var(--border-light);
  color: var(--text-primary);
}

.modern-table tbody tr:last-child td {
  border-bottom: none;
}

.modern-table tbody tr:hover td {
  background: var(--tint);
}

.amount {
  font-weight: 700;
}

.empty-placeholder {
  text-align: center;
  padding: 2.5rem 2rem;
  background: white;
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sm);
}

.empty-placeholder i {
  width: 3.5rem;
  height: 3.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 1.75rem;
  margin-bottom: 0.75rem;
}

.empty-placeholder p {
  color: var(--text-muted);
  margin: 0;
}

.loading-state {
  background: white;
  border-radius: var(--radius-xl);
  padding: 1rem;
  box-shadow: var(--shadow-sm);
}

/* Danger zone: rose tint, rose badge */
.danger-zone .section-title {
  color: #9f1239;
}

.danger-zone .section-title i {
  background: linear-gradient(135deg, #be123c 0%, #f43f5e 100%);
  box-shadow: 0 8px 20px rgba(244, 63, 94, 0.28);
}

.danger-card {
  background: #fff1f2;
  box-shadow: none;
  border: 1px solid #fecdd3;
}

.danger-text {
  color: var(--text-secondary);
  font-size: 0.95rem;
  margin: 0 0 0.75rem 0;
}

.modal-danger .modal-header {
  background: linear-gradient(135deg, #9f1239 0%, #f43f5e 100%);
}

.confirm-label {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--text-primary);
  margin-bottom: 1rem;
}

/* Responsive */
@media (max-width: 768px) {
  .profile-container {
    padding: 1rem;
    padding-top: 1rem;
  }

  .profile-hero {
    flex-wrap: wrap;
    padding: 1.25rem;
  }

  .grid-2 {
    grid-template-columns: 1fr;
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .modern-table {
    font-size: 0.85rem;
  }

  .modern-table th,
  .modern-table td {
    padding: 0.75rem 0.75rem;
  }
}
</style>
