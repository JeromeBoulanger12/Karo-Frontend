<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth } from '../composables/useAuth'
import { resetRedirectFlag } from '../api/client'
import AuthLayout from '../components/AuthLayout.vue'

const { t } = useI18n()
const route = useRoute()
const { login, loading, error } = useAuth()

// Set when the interceptor sent the user here because the session ended
const sessionExpired = route.query.reason === 'expired'

const email = ref('')
const password = ref('')
const showPassword = ref(false)

const handleLogin = async () => {
  await login(email.value, password.value)
}

onMounted(() => {
  resetRedirectFlag()
})
</script>

<template>
  <AuthLayout>
    <!-- Brand panel: what Karo is, with a glimpse of envelopes -->
    <template #brand>
      <div aria-hidden="true">
        <h2 class="kauth-brand-title">{{ t('loginPage.heroTitle') }}</h2>
        <p class="kauth-brand-subtitle">{{ t('loginPage.heroSubtitle') }}</p>

        <div class="preview">
          <div class="kauth-glass preview-card">
            <div class="preview-row">
              <span class="preview-dot" style="background: #34d399"></span>
              <span class="preview-name">{{ t('loginPage.previewRent') }}</span>
              <span class="preview-amount">1 250 $</span>
            </div>
            <div class="preview-bar"><span style="width: 100%; background: #34d399"></span></div>
          </div>
          <div class="kauth-glass preview-card preview-card--offset">
            <div class="preview-row">
              <span class="preview-dot" style="background: #fbbf24"></span>
              <span class="preview-name">{{ t('loginPage.previewGroceries') }}</span>
              <span class="preview-amount">320 $</span>
            </div>
            <div class="preview-bar"><span style="width: 64%; background: #fbbf24"></span></div>
          </div>
          <div class="kauth-glass preview-card">
            <div class="preview-row">
              <span class="preview-dot" style="background: #f0abfc"></span>
              <span class="preview-name">{{ t('loginPage.previewTrip') }}</span>
              <span class="preview-amount">880 $</span>
            </div>
            <div class="preview-bar"><span style="width: 38%; background: #f0abfc"></span></div>
          </div>
        </div>

        <ul class="kauth-points">
          <li><i class="mdi mdi-email-outline"></i>{{ t('loginPage.pointEnvelopes') }}</li>
          <li><i class="mdi mdi-cash-fast"></i>{{ t('loginPage.pointPaycheck') }}</li>
          <li><i class="mdi mdi-shield-lock-outline"></i>{{ t('loginPage.pointPrivacy') }}</li>
        </ul>
      </div>
    </template>

    <!-- Sign-in form -->
    <h1 class="kauth-title">{{ t('loginPage.welcomeBack') }}</h1>
    <p class="kauth-subtitle">{{ t('loginPage.subtitle') }}</p>

    <div v-if="sessionExpired && !error" class="kauth-notice kauth-notice--info" role="status">
      <i class="mdi mdi-clock-outline"></i>
      <span>{{ t('loginPage.sessionExpired') }}</span>
    </div>

    <div v-if="error" class="kauth-notice kauth-notice--error" role="alert">
      <i class="mdi mdi-alert-circle-outline"></i>
      <span>{{ error }}</span>
    </div>

    <form class="kauth-form" @submit.prevent="handleLogin">
      <label class="kauth-field">
        <span class="kauth-field-label">{{ t('auth.email') }}</span>
        <span class="kauth-field-control">
          <i class="mdi mdi-email-outline kauth-field-icon"></i>
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            inputmode="email"
            required
            :disabled="loading"
            placeholder="nom@exemple.com"
          />
        </span>
      </label>

      <label class="kauth-field">
        <span class="kauth-field-label">{{ t('auth.password') }}</span>
        <span class="kauth-field-control">
          <i class="mdi mdi-lock-outline kauth-field-icon"></i>
          <input
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            required
            :disabled="loading"
            placeholder="••••••••"
          />
          <button
            type="button"
            class="kauth-field-toggle"
            :aria-label="showPassword ? t('loginPage.hidePassword') : t('loginPage.showPassword')"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <i :class="['mdi', showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline']"></i>
          </button>
        </span>
      </label>

      <router-link
        class="kauth-link"
        :to="{ path: '/forgot-password', query: email ? { email } : {} }"
      >
        {{ t('passwordReset.forgotLink') }}
      </router-link>

      <button type="submit" class="kauth-submit" :disabled="loading">
        <i v-if="loading" class="mdi mdi-loading mdi-spin"></i>
        <span>{{ t('auth.login') }}</span>
        <i v-if="!loading" class="mdi mdi-arrow-right"></i>
      </button>
    </form>

    <p class="kauth-switch">
      {{ t('auth.noAccount') }}
      <router-link to="/signup">{{ t('loginPage.createAccount') }}</router-link>
    </p>
  </AuthLayout>
</template>

<style scoped>
/* Envelope previews in the brand panel; the frame, fields and buttons come from AuthLayout */
.preview {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 2.5rem 0;
}

.preview-card {
  padding: 0.9rem 1.1rem;
  border-radius: 16px;
}

.preview-card:nth-child(2) {
  animation-delay: 0.1s;
}

.preview-card:nth-child(3) {
  animation-delay: 0.2s;
}

.preview-card--offset {
  margin-left: 2rem;
}

.preview-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.95rem;
}

.preview-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.preview-name {
  flex: 1;
}

.preview-amount {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.preview-bar {
  height: 6px;
  margin-top: 0.6rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.preview-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
}
</style>
