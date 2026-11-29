<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth, paymentRoute } from '../composables/useAuth'
import { billingApi, type BillingInterval, type PaidTier } from '../api/billing'
import { LEGAL_VERSION } from '../legal/version'
import { FALLBACK_PLANS, FREE_TIER, knownPlans, planFeatures, planIcon, planName, type PlanTier, type PublicPlan } from '../utils/plans'
import AuthLayout from '../components/AuthLayout.vue'

// Sign-up for a paid plan: the account is created here, then Karo's payment page opens (Stripe)

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const { createAccount } = useAuth()

const loading = ref(false)
const error = ref('')
const showPassword = ref(false)

// Set once the account waits for its confirmation link
const confirmationSentTo = ref<string | null>(null)

const form = ref({
  email: '',
  password: '',
  confirmPassword: '',
  firstName: '',
  lastName: '',
  agreeToTerms: false
})

const MIN_PASSWORD = 8
const mismatch = computed(() => form.value.confirmPassword.length > 0 && form.value.password !== form.value.confirmPassword)
const canSubmit = computed(() =>
  !!form.value.email &&
  form.value.password.length >= MIN_PASSWORD &&
  form.value.password === form.value.confirmPassword &&
  form.value.agreeToTerms
)

// The plan from ?plan=pro (any active plan's key, any case; anything else is Free), with its prices and features
// from the tier configuration
const plans = ref<PublicPlan[]>(FALLBACK_PLANS)
const plan = computed(() => {
  const wanted = String(route.query.plan ?? '').toLowerCase()
  return plans.value.find(p => p.tier.toLowerCase() === wanted) ?? plans.value.find(p => p.tier === FREE_TIER) ?? FALLBACK_PLANS[0]
})
const tier = computed<PlanTier>(() => plan.value.tier)
const paidTier = computed<PaidTier | null>(() => (tier.value === FREE_TIER ? null : tier.value))
const isPaidPlan = computed(() => paidTier.value !== null)
const features = computed(() => planFeatures(plan.value, t, plans.value, locale.value))

const interval = ref<BillingInterval>(route.query.interval === 'year' ? 'year' : 'month')
const yearlyAvailable = computed(() => !!plan.value.stripeAnnualPriceId)
const planPrice = computed(() => (interval.value === 'year' && yearlyAvailable.value ? plan.value.annualPrice : plan.value.monthlyPrice))
const perLabel = computed(() => (interval.value === 'year' && yearlyAvailable.value ? t('billing.perYear') : t('billing.perMonth')))

// The yearly saving of this plan, shown on the yearly switch
const yearlySaving = computed(() =>
  plan.value.monthlyPrice > 0 ? Math.max(0, Math.round((1 - plan.value.annualPrice / (plan.value.monthlyPrice * 12)) * 100)) : 0
)

const formatMoney = (amount: number) =>
  new Intl.NumberFormat(locale.value === 'en' ? 'en-CA' : 'fr-CA', { style: 'currency', currency: 'CAD' }).format(amount)

const handleCheckout = async () => {
  if (form.value.password !== form.value.confirmPassword) {
    error.value = t('auth.passwordsMustMatch')
    return
  }
  if (!form.value.agreeToTerms) {
    error.value = t('legal.acceptRequired')
    return
  }

  loading.value = true
  error.value = ''

  try {
    // The account starts on Free and Stripe's confirmation upgrades it. Names, time zone, consent and the chosen
    // plan go in the account metadata, saved in Karo at the first sign-in (now, or after the email confirmation)
    const chosen = paidTier.value ? { tier: paidTier.value, interval: yearlyAvailable.value ? interval.value : 'month' as BillingInterval } : undefined
    const result = await createAccount(form.value.email, form.value.password, {
      language: locale.value === 'en' ? 'en' : 'fr',
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim(),
      // The time zone starts as the browser's; Stripe asks for the billing address itself
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
      // The box is required above, so this is the version the user accepted
      consentVersion: LEGAL_VERSION,
      plan: chosen
    })

    // Email confirmation on: the payment page opens after the link is clicked
    if (result.status === 'confirm') {
      confirmationSentTo.value = form.value.email
      return
    }

    // Karo's payment page shows Stripe's form; it falls back to Stripe's own page if the form cannot load
    await router.push(result.plan ? paymentRoute(result.plan) : '/dashboard')
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('checkout.checkout_failed')
    console.error('Checkout error:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  billingApi.getPlans()
    .then(loaded => (plans.value = knownPlans(loaded as unknown as PublicPlan[])))
    .catch(() => {})
  // If already logged in, redirect to dashboard
  if (localStorage.getItem('token')) {
    router.push({ name: 'Dashboard' })
  }
})
</script>

<template>
  <AuthLayout brand-on-mobile>
    <!-- Brand panel: the chosen plan, its price and what it includes -->
    <template #brand>
      <h2 class="kauth-brand-title">{{ t('checkoutPage.heroTitle', { plan: planName(plan, locale) }) }}</h2>
      <p class="kauth-brand-subtitle">{{ t('checkoutPage.heroSubtitle') }}</p>

      <div class="kauth-glass plan">
        <div class="plan-head">
          <span class="plan-name">
            <i class="mdi" :class="planIcon(plan)"></i>
            {{ planName(plan, locale) }}
          </span>
          <span class="plan-price">{{ formatMoney(planPrice) }} <small>/ {{ perLabel }}</small></span>
        </div>

        <div v-if="isPaidPlan && yearlyAvailable" class="interval" role="group" :aria-label="t('billing.interval')">
          <button type="button" :class="{ active: interval === 'month' }" @click="interval = 'month'">{{ t('billing.monthly') }}</button>
          <button type="button" :class="{ active: interval === 'year' }" @click="interval = 'year'">
            {{ t('billing.yearly') }}
            <span v-if="yearlySaving" class="saving">−{{ yearlySaving }} %</span>
          </button>
        </div>

        <ul class="plan-features">
          <li v-for="feature in features" :key="feature"><i class="mdi mdi-check-circle"></i>{{ feature }}</li>
        </ul>

        <div v-if="isPaidPlan" class="plan-total">
          <div><span>{{ t('checkout.total') }}</span><strong>{{ formatMoney(planPrice) }}</strong></div>
          <small>{{ t('checkoutPage.taxes') }}</small>
        </div>
      </div>

      <ul class="kauth-points">
        <li><i class="mdi mdi-lock-outline"></i>{{ t('checkoutPage.pointStripe') }}</li>
        <li><i class="mdi mdi-calendar-remove-outline"></i>{{ t('checkoutPage.pointCancel') }}</li>
        <li><i class="mdi mdi-shield-lock-outline"></i>{{ t('loginPage.pointPrivacy') }}</li>
      </ul>
    </template>

    <h1 class="kauth-title">{{ t('checkoutPage.title') }}</h1>
    <p class="kauth-subtitle">{{ isPaidPlan ? t('checkoutPage.subtitlePaid') : t('signupPage.subtitle') }}</p>

    <!-- Email confirmation on: the account waits for its link, then the payment page opens -->
    <div v-if="confirmationSentTo" class="kauth-notice kauth-notice--success" role="status">
      <i class="mdi mdi-email-check-outline"></i>
      <div>
        <strong>{{ t('emailConfirmation.title') }}</strong>
        <p>{{ t('emailConfirmation.sent', { email: confirmationSentTo }) }}</p>
        <p v-if="isPaidPlan">{{ t('emailConfirmation.thenPayment') }}</p>
      </div>
    </div>

    <template v-else>
      <div v-if="error" class="kauth-notice kauth-notice--error" role="alert">
        <i class="mdi mdi-alert-circle-outline"></i>
        <span>{{ error }}</span>
      </div>

      <form class="kauth-form" @submit.prevent="handleCheckout">
        <label class="kauth-field">
          <span class="kauth-field-label">{{ t('auth.email') }}</span>
          <span class="kauth-field-control">
            <i class="mdi mdi-email-outline kauth-field-icon"></i>
            <input v-model="form.email" type="email" autocomplete="email" inputmode="email" required :disabled="loading" placeholder="nom@exemple.com" />
          </span>
        </label>

        <div class="kauth-row">
          <label class="kauth-field">
            <span class="kauth-field-label">{{ t('common.firstName') }}</span>
            <span class="kauth-field-control kauth-field-control--plain">
              <input v-model="form.firstName" type="text" autocomplete="given-name" :disabled="loading" />
            </span>
          </label>
          <label class="kauth-field">
            <span class="kauth-field-label">{{ t('common.lastName') }}</span>
            <span class="kauth-field-control kauth-field-control--plain">
              <input v-model="form.lastName" type="text" autocomplete="family-name" :disabled="loading" />
            </span>
          </label>
        </div>

        <label class="kauth-field">
          <span class="kauth-field-label">{{ t('auth.password') }}</span>
          <span class="kauth-field-control">
            <i class="mdi mdi-lock-outline kauth-field-icon"></i>
            <input
              v-model="form.password"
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
              v-model="form.confirmPassword"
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
          <input v-model="form.agreeToTerms" type="checkbox" :disabled="loading" />
          <span>
            {{ t('legal.acceptPrefix') }}
            <a href="/confidentialite" target="_blank" rel="noopener" @click.stop>{{ t('legal.privacy') }}</a>
            {{ t('legal.and') }}
            <a href="/conditions" target="_blank" rel="noopener" @click.stop>{{ t('legal.terms') }}</a>
          </span>
        </label>

        <button type="submit" class="kauth-submit" :disabled="loading || !canSubmit">
          <i v-if="loading" class="mdi mdi-loading mdi-spin"></i>
          <span>{{ isPaidPlan ? t('checkoutPage.submitPaid') : t('signupPage.submit') }}</span>
          <i v-if="!loading" class="mdi mdi-arrow-right"></i>
        </button>
      </form>
    </template>

    <p class="kauth-switch">
      {{ t('auth.alreadyHave') }}
      <router-link to="/login">{{ t('auth.login') }}</router-link>
    </p>
  </AuthLayout>
</template>

<style scoped>
/* The plan card in the brand panel; the frame, fields and buttons come from AuthLayout */
.plan {
  margin: 2.25rem 0;
}

.plan-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.plan-name {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.3rem;
  font-weight: 800;
}

.plan-price {
  font-size: 1.75rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.plan-price small {
  font-size: 0.9rem;
  font-weight: 500;
  opacity: 0.8;
}

.interval {
  display: inline-flex;
  gap: 0.25rem;
  margin-top: 1rem;
  padding: 0.25rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.interval button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 1rem;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #ffffff;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.interval button.active {
  background: #ffffff;
  color: #1e3a8a;
}

.saving {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: #d1fae5;
  color: #065f46;
  font-size: 0.75rem;
  font-weight: 800;
}

.plan-features {
  list-style: none;
  margin: 1.1rem 0 0;
  padding: 1rem 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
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

.plan-total {
  margin-top: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
}

.plan-total div {
  display: flex;
  justify-content: space-between;
  font-size: 1.05rem;
}

.plan-total small {
  opacity: 0.75;
}

/* Phones: the plan sits above the form, so keep it short */
@media (max-width: 900px) {
  .kauth-points {
    display: none;
  }

  .plan {
    margin-bottom: 0;
  }
}
</style>
