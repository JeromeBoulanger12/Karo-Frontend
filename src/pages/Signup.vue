<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '../composables/useAuth'
import { resetRedirectFlag } from '../api/client'
import { billingApi } from '../api/billing'
import { LEGAL_VERSION } from '../legal/version'
import { FALLBACK_PLANS, FREE_TIER, knownPlans, planFeatures, planName, type PublicPlan } from '../utils/plans'
import AuthLayout from '../components/AuthLayout.vue'

const { t, locale } = useI18n()
const { signup, loading, error } = useAuth()

const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const firstName = ref('')
const lastName = ref('')
const acceptedPolicy = ref(false)
const showPassword = ref(false)

// Set once the account waits for its confirmation link
const confirmationSentTo = ref<string | null>(null)

const MIN_PASSWORD = 8
const mismatch = computed(() => confirmPassword.value.length > 0 && password.value !== confirmPassword.value)
const canSubmit = computed(() =>
  !!email.value && password.value.length >= MIN_PASSWORD && password.value === confirmPassword.value && acceptedPolicy.value
)

// The Free plan as configured in the admin, shown in the brand panel
const plans = ref<PublicPlan[]>(FALLBACK_PLANS)
const freePlan = computed(() => plans.value.find(p => p.tier === FREE_TIER) ?? FALLBACK_PLANS[0])
const freeFeatures = computed(() => planFeatures(freePlan.value, t, plans.value, locale.value))

const handleSignup = async () => {
  if (!canSubmit.value) return

  const status = await signup(email.value, password.value, {
    // The language the user reads the app in: it sets the language of their emails
    language: locale.value === 'en' ? 'en' : 'fr',
    firstName: firstName.value.trim(),
    lastName: lastName.value.trim(),
    // The browser's zone is a good first guess; the profile page can change it
    timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    consentVersion: LEGAL_VERSION
  })

  if (status === 'confirm') {
    confirmationSentTo.value = email.value
  }
}

onMounted(() => {
  resetRedirectFlag()
  billingApi.getPlans()
    .then(loaded => (plans.value = knownPlans(loaded as unknown as PublicPlan[])))
    .catch(() => {})
})
</script>

<template>
  <AuthLayout>
    <!-- Brand panel: the Free plan, and what comes next -->
    <template #brand>
      <h2 class="kauth-brand-title">{{ t('signupPage.heroTitle') }}</h2>
      <p class="kauth-brand-subtitle">{{ t('signupPage.heroSubtitle') }}</p>

      <div class="kauth-glass plan">
        <div class="plan-head">
          <span class="plan-name">{{ planName(freePlan, locale) }}</span>
          <span class="plan-price">0 $ <small>{{ t('signupPage.forever') }}</small></span>
        </div>
        <ul class="plan-features">
          <li v-for="feature in freeFeatures" :key="feature"><i class="mdi mdi-check-circle"></i>{{ feature }}</li>
        </ul>
      </div>

      <ul class="kauth-points">
        <li><i class="mdi mdi-credit-card-off-outline"></i>{{ t('signupPage.pointNoCard') }}</li>
        <li><i class="mdi mdi-rocket-launch-outline"></i>{{ t('signupPage.pointUpgrade') }}</li>
        <li><i class="mdi mdi-shield-lock-outline"></i>{{ t('loginPage.pointPrivacy') }}</li>
      </ul>
    </template>

    <h1 class="kauth-title">{{ t('signupPage.title') }}</h1>
    <p class="kauth-subtitle">{{ t('signupPage.subtitle') }}</p>

    <!-- Email confirmation on: the account waits for its link -->
    <div v-if="confirmationSentTo" class="kauth-notice kauth-notice--success" role="status">
      <i class="mdi mdi-email-check-outline"></i>
      <div>
        <strong>{{ t('emailConfirmation.title') }}</strong>
        <p>{{ t('emailConfirmation.sent', { email: confirmationSentTo }) }}</p>
      </div>
    </div>

    <template v-else>
      <div v-if="error" class="kauth-notice kauth-notice--error" role="alert">
        <i class="mdi mdi-alert-circle-outline"></i>
        <span>{{ error }}</span>
      </div>

      <form class="kauth-form" @submit.prevent="handleSignup">
        <label class="kauth-field">
          <span class="kauth-field-label">{{ t('auth.email') }}</span>
          <span class="kauth-field-control">
            <i class="mdi mdi-email-outline kauth-field-icon"></i>
            <input v-model="email" type="email" autocomplete="email" inputmode="email" required :disabled="loading" placeholder="nom@exemple.com" />
          </span>
        </label>

        <div class="kauth-row">
          <label class="kauth-field">
            <span class="kauth-field-label">{{ t('common.firstName') }}</span>
            <span class="kauth-field-control kauth-field-control--plain">
              <input v-model="firstName" type="text" autocomplete="given-name" :disabled="loading" />
            </span>
          </label>
          <label class="kauth-field">
            <span class="kauth-field-label">{{ t('common.lastName') }}</span>
            <span class="kauth-field-control kauth-field-control--plain">
              <input v-model="lastName" type="text" autocomplete="family-name" :disabled="loading" />
            </span>
          </label>
        </div>

        <label class="kauth-field">
          <span class="kauth-field-label">{{ t('auth.password') }}</span>
          <span class="kauth-field-control">
            <i class="mdi mdi-lock-outline kauth-field-icon"></i>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              :minlength="MIN_PASSWORD"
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
          <span class="kauth-hint">{{ t('checkout.min_8_chars') }}</span>
        </label>

        <label class="kauth-field">
          <span class="kauth-field-label">{{ t('auth.confirmPassword') }}</span>
          <span class="kauth-field-control">
            <i class="mdi mdi-lock-check-outline kauth-field-icon"></i>
            <input
              v-model="confirmPassword"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              required
              :disabled="loading"
              :aria-invalid="mismatch"
              placeholder="••••••••"
            />
          </span>
          <span v-if="mismatch" class="kauth-hint kauth-hint--error">{{ t('auth.passwordsMustMatch') }}</span>
        </label>

        <!-- Consent: recorded with the version of the policy and terms the user saw -->
        <label class="kauth-consent">
          <input v-model="acceptedPolicy" type="checkbox" :disabled="loading" />
          <span>
            {{ t('legal.acceptPrefix') }}
            <a href="/confidentialite" target="_blank" rel="noopener" @click.stop>{{ t('legal.privacy') }}</a>
            {{ t('legal.and') }}
            <a href="/conditions" target="_blank" rel="noopener" @click.stop>{{ t('legal.terms') }}</a>
          </span>
        </label>

        <button type="submit" class="kauth-submit" :disabled="loading || !canSubmit">
          <i v-if="loading" class="mdi mdi-loading mdi-spin"></i>
          <span>{{ t('signupPage.submit') }}</span>
          <i v-if="!loading" class="mdi mdi-arrow-right"></i>
        </button>
      </form>

      <p class="see-plans">
        {{ t('signupPage.wantMore') }}
        <router-link to="/#pricing">{{ t('signupPage.seePlans') }}</router-link>
      </p>
    </template>

    <p class="kauth-switch">
      {{ t('auth.alreadyHave') }}
      <router-link to="/login">{{ t('auth.login') }}</router-link>
    </p>
  </AuthLayout>
</template>

<style scoped>
/* The Free plan card in the brand panel; the frame, fields and buttons come from AuthLayout */
.plan {
  margin: 2.25rem 0;
}

.plan-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.85rem;
  margin-bottom: 0.85rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.plan-name {
  font-size: 1.25rem;
  font-weight: 800;
}

.plan-price {
  font-size: 1.6rem;
  font-weight: 800;
}

.plan-price small {
  font-size: 0.85rem;
  font-weight: 500;
  opacity: 0.8;
}

.plan-features {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
}

.plan-features li {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-size: 0.95rem;
  color: rgba(255, 255, 255, 0.92);
}

.plan-features i {
  color: #6ee7b7;
  font-size: 1.05rem;
  line-height: 1.35;
}

.see-plans {
  margin: 1.25rem 0 0;
  text-align: center;
  font-size: 0.9rem;
  color: var(--text-muted, #64748b);
}

.see-plans a {
  margin-left: 0.25rem;
  font-weight: 600;
  color: #7c3aed;
  text-decoration: none;
}

.see-plans a:hover {
  text-decoration: underline;
}
</style>
