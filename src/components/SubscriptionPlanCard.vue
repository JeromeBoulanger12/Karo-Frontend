<script setup lang="ts">
import { ref, computed, onMounted, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { billingApi, billingErrorMessage, type BillingInterval, type MySubscription, type PaidTier, type PlanPrice } from '../api/billing'
import { FREE_TIER, planIcon, planName } from '../utils/plans'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const subscription = ref<MySubscription | null>(null)
// The plan the user gets (loaded by App.vue): for a household member it is the household's, not their own
const effective = inject('subscriptionFeatures', ref({ tier: '' }))
const plans = ref<PlanPrice[]>([])
const loading = ref(true)
const redirecting = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const interval = ref<BillingInterval>('month')

// Every active paid plan, lowest first; only the intervals that have a Stripe price can be bought
const offers = computed(() =>
  plans.value
    .filter(plan => plan.tier !== FREE_TIER)
    .filter(plan => (interval.value === 'month' ? plan.stripeMonthlyPriceId : plan.stripeAnnualPriceId))
)
const yearlyAvailable = computed(() => plans.value.some(p => p.tier !== FREE_TIER && p.stripeAnnualPriceId))

const formatMoney = (amount: number) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'CAD' }).format(amount)
const formatDate = (value: string) => new Date(value).toLocaleDateString(locale.value)

// A plan taken off sale is not in the list any more: its key stands in for its name
const planOf = (tier: string) => plans.value.find(p => p.tier === tier) ?? { tier, features: [] }
const tierName = (tier: string) => planName(planOf(tier), locale.value)
// Same icon as the plan badge in the header
const tierIcon = (tier: string) => planIcon(planOf(tier))

// A member of a paid household who pays nothing: the household gives them its plan (the header badge shows it too)
const householdTier = computed(() => {
  const current = subscription.value
  const tier = effective.value?.tier
  if (!current || current.isPaid || current.isManualAccess || !tier || tier === current.tier) return null
  return tier
})
// The plan shown as current: the household's when it gives one, else the user's own
const shownTier = computed(() => householdTier.value ?? subscription.value?.tier ?? FREE_TIER)

const planStatus = computed(() => {
  const current = subscription.value
  if (!current) return ''
  if (householdTier.value) return t('billing.statusHousehold')
  if (current.isPaid) return current.cancelAtPeriodEnd ? t('billing.statusEnding') : t('billing.statusActive')
  if (current.isManualAccess) return t('billing.statusGranted')
  return t('billing.statusFree')
})

// What the user pays for the current plan, at their billing interval
const currentPrice = computed(() => {
  const current = subscription.value
  if (!current?.isPaid) return ''
  const plan = plans.value.find(p => p.tier === current.tier)
  if (!plan) return ''
  return current.billingInterval === 'year'
    ? `${formatMoney(plan.annualPrice)} / ${t('billing.perYear')}`
    : `${formatMoney(plan.monthlyPrice)} / ${t('billing.perMonth')}`
})

const load = async () => {
  const [sub, tiers] = await Promise.all([billingApi.getMySubscription(), billingApi.getPlans().catch(() => [])])
  subscription.value = sub
  plans.value = tiers
}

// Stripe confirms the payment through its webhook, a few seconds after the user is back: check again a few times
const waitForActivation = async () => {
  for (let attempt = 0; attempt < 5 && !subscription.value?.isPaid; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    subscription.value = await billingApi.getMySubscription()
  }
  notice.value = subscription.value?.isPaid ? t('billing.activated') : t('billing.pending')
}

onMounted(async () => {
  try {
    await load()
    const checkout = route.query.checkout
    if (checkout) {
      // Clear the flag so a refresh does not show the message again
      router.replace({ query: { ...route.query, checkout: undefined, session_id: undefined } })
      if (checkout === 'success') {
        notice.value = t('billing.pending')
        await waitForActivation()
      } else if (checkout === 'cancelled') {
        notice.value = t('billing.cancelled')
      } else if (checkout === 'failed') {
        // The sign-up page created the account but could not open the payment page
        error.value = t('billing.checkoutFailed')
      }
    }
  } catch (err) {
    console.error('Error loading subscription:', err)
    error.value = t('billing.loadFailed')
  } finally {
    loading.value = false
  }
})

// For a paying user: every other plan and interval that has a Stripe price
const switchOffers = computed(() => {
  const current = subscription.value
  if (!current?.isPaid) return []
  const options: { tier: PaidTier; interval: BillingInterval; price: number }[] = []
  for (const plan of plans.value) {
    if (plan.tier === FREE_TIER) continue
    if (plan.stripeMonthlyPriceId && !(plan.tier === current.tier && current.billingInterval === 'month'))
      options.push({ tier: plan.tier, interval: 'month', price: plan.monthlyPrice })
    if (plan.stripeAnnualPriceId && !(plan.tier === current.tier && current.billingInterval === 'year'))
      options.push({ tier: plan.tier, interval: 'year', price: plan.annualPrice })
  }
  return options
})

const busy = ref(false)

// Cancel at the end of the period, or resume: mirrored at once, so the card reloads right after
const toggleCancel = async () => {
  const cancel = !subscription.value?.cancelAtPeriodEnd
  const question = cancel
    ? t('billing.cancelConfirm', { date: formatDate(subscription.value!.renewalDate) })
    : t('billing.resumeConfirm')
  if (!confirm(question)) return
  busy.value = true
  error.value = null
  try {
    await billingApi.setCancelAtPeriodEnd(cancel)
    subscription.value = await billingApi.getMySubscription()
    notice.value = cancel ? t('billing.cancelScheduled') : t('billing.resumed')
  } catch (err) {
    error.value = billingErrorMessage(err, t('billing.changeFailed'), t)
  } finally {
    busy.value = false
  }
}

const switchPlan = async (offer: { tier: PaidTier; interval: BillingInterval }) => {
  const label = `${tierName(offer.tier)} (${offer.interval === 'month' ? t('billing.monthly') : t('billing.yearly')})`
  if (!confirm(t('billing.switchConfirm', { plan: label }))) return
  busy.value = true
  error.value = null
  try {
    await billingApi.changePlan(offer.tier, offer.interval)
    subscription.value = await billingApi.getMySubscription()
    notice.value = t('billing.switched', { plan: label })
  } catch (err) {
    error.value = billingErrorMessage(err, t('billing.changeFailed'), t)
  } finally {
    busy.value = false
  }
}

const subscribe = async (tier: PaidTier) => {
  // Karo's payment page shows Stripe's form and reports a refusal itself
  await router.push({ path: '/paiement', query: { tier, interval: interval.value } })
}

const manage = async () => {
  redirecting.value = true
  error.value = null
  try {
    window.location.href = await billingApi.openPortal()
  } catch (err) {
    error.value = billingErrorMessage(err, t('billing.portalFailed'), t)
    redirecting.value = false
  }
}
</script>

<template>
  <div id="abonnement" class="card">
    <div class="card-header">
      <i class="mdi mdi-star"></i>
      <h2>{{ t('profile.subscription') }}</h2>
    </div>

    <div class="card-body">
      <v-progress-linear v-if="loading" indeterminate></v-progress-linear>

      <template v-else>
        <v-alert v-if="notice" type="info" class="mb-4">{{ notice }}</v-alert>
        <v-alert v-if="error" type="error" class="mb-4">{{ error }}</v-alert>

        <div v-if="subscription" class="current-plan">
          <!-- The current plan, as a banner in the plan's colours -->
          <div class="plan-hero" :class="`plan-hero--${shownTier.toLowerCase()}`">
            <span class="plan-hero-icon"><i class="mdi" :class="tierIcon(shownTier)"></i></span>
            <div class="plan-hero-text">
              <span class="plan-hero-label">{{ t('billing.currentPlan') }}</span>
              <span class="plan-name">{{ tierName(shownTier) }}</span>
            </div>
            <div class="plan-hero-side">
              <span class="plan-status">{{ planStatus }}</span>
              <span v-if="currentPrice" class="plan-hero-price">{{ currentPrice }}</span>
            </div>
          </div>

          <template v-if="subscription.isPaid">
            <p v-if="subscription.billingInterval" class="plan-line">
              {{ subscription.billingInterval === 'year' ? t('billing.billedYearly') : t('billing.billedMonthly') }}
            </p>
            <p class="plan-line">
              {{ subscription.cancelAtPeriodEnd
                ? t('billing.endsOn', { date: formatDate(subscription.renewalDate) })
                : t('billing.renewsOn', { date: formatDate(subscription.renewalDate) }) }}
            </p>
            <div class="plan-actions">
              <button type="button" class="btn-secondary" :disabled="busy" @click="toggleCancel">
                <i class="mdi" :class="subscription.cancelAtPeriodEnd ? 'mdi-play-circle-outline' : 'mdi-close-circle-outline'"></i>
                {{ subscription.cancelAtPeriodEnd ? t('billing.resume') : t('billing.cancelAtEnd') }}
              </button>
              <button type="button" class="btn-secondary" :disabled="redirecting" @click="manage">
                <i class="mdi mdi-credit-card-outline"></i> {{ t('billing.manage') }}
              </button>
            </div>
            <small class="plan-hint">{{ t('billing.manageHint') }}</small>

            <!-- Switching plan or interval happens here, prorated by Stripe -->
            <div v-if="switchOffers.length" class="switch">
              <div class="switch-title">{{ t('billing.changePlan') }}</div>
              <div class="offers">
                <div v-for="offer in switchOffers" :key="offer.tier + offer.interval" class="offer">
                  <div class="offer-name">{{ tierName(offer.tier) }}</div>
                  <div class="offer-price">
                    {{ formatMoney(offer.price) }}
                    <span>/ {{ offer.interval === 'month' ? t('billing.perMonth') : t('billing.perYear') }}</span>
                  </div>
                  <button type="button" class="btn-primary" :disabled="busy" @click="switchPlan(offer)">
                    {{ t('billing.switchTo', { plan: tierName(offer.tier) }) }}
                  </button>
                </div>
              </div>
              <small class="plan-hint">{{ t('billing.switchHint') }}</small>
            </div>
          </template>

          <p v-else-if="householdTier" class="plan-line">{{ t('billing.householdHint') }}</p>

          <p v-else-if="subscription.isManualAccess" class="plan-line">
            {{ subscription.manualAccessUntil
              ? t('billing.grantedUntil', { date: formatDate(subscription.manualAccessUntil) })
              : t('billing.granted') }}
          </p>
        </div>

        <!-- Not paying yet: offer the paid plans that are set up in Stripe -->
        <div v-if="subscription && !subscription.isPaid && !householdTier && offers.length > 0" class="upgrade">
          <div v-if="yearlyAvailable" class="interval-toggle" role="group" :aria-label="t('billing.interval')">
            <button type="button" :class="{ active: interval === 'month' }" @click="interval = 'month'">{{ t('billing.monthly') }}</button>
            <button type="button" :class="{ active: interval === 'year' }" @click="interval = 'year'">{{ t('billing.yearly') }}</button>
          </div>

          <div class="offers">
            <div v-for="plan in offers" :key="plan.tier" class="offer">
              <div class="offer-name">{{ tierName(plan.tier) }}</div>
              <div class="offer-price">
                {{ formatMoney(interval === 'month' ? plan.monthlyPrice : plan.annualPrice) }}
                <span>/ {{ interval === 'month' ? t('billing.perMonth') : t('billing.perYear') }}</span>
              </div>
              <button type="button" class="btn-primary" :disabled="redirecting" @click="subscribe(plan.tier)">
                {{ t('billing.choose', { plan: tierName(plan.tier) }) }}
              </button>
            </div>
          </div>
          <small class="plan-hint">{{ t('billing.taxesHint') }}</small>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.current-plan {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.plan-name {
  font-size: 1.25rem;
  font-weight: 600;
}

.plan-line {
  margin: 0;
  color: var(--text-muted);
}

.plan-hint {
  display: block;
  margin-top: 0.5rem;
  color: var(--text-muted);
}

.upgrade {
  margin-top: 1.5rem;
}

.interval-toggle {
  display: inline-flex;
  border: 1px solid var(--border-color, #ddd);
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 1rem;
}

.interval-toggle button {
  padding: 0.4rem 1rem;
  background: transparent;
  border: none;
  cursor: pointer;
}

.interval-toggle button.active {
  background: var(--primary-color, #3b82f6);
  color: #fff;
}

.offers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
}

.offer {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  border: 1px solid var(--border-color, #ddd);
  border-radius: 12px;
}

.offer-name {
  font-weight: 600;
}

.offer-price {
  font-size: 1.25rem;
  font-weight: 600;
}

.offer-price span {
  font-size: 0.875rem;
  font-weight: 400;
  color: var(--text-muted);
}

/* Same card language as the profile page (this component owns its header and buttons) */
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

.plan-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.5rem 0 0.25rem;
}

.switch {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-light);
}

.switch-title {
  margin-bottom: 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}

/* Current plan banner: gradient for the paid plans, quiet for Free */
.plan-hero {
  align-self: stretch;
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.5rem;
  padding: 1rem 1.25rem;
  border-radius: var(--radius-lg);
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #334155;
}

.plan-hero--pro {
  background: var(--gradient);
  border: none;
  color: #ffffff;
  box-shadow: var(--shadow-primary);
}

.plan-hero--family {
  background: linear-gradient(135deg, #7c3aed, #db2777);
  border: none;
  color: #ffffff;
  box-shadow: 0 10px 24px rgba(219, 39, 119, 0.28);
}

.plan-hero-icon {
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.22);
  font-size: 1.6rem;
}

.plan-hero--free .plan-hero-icon {
  background: #e2e8f0;
}

.plan-hero-text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.plan-hero-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  opacity: 0.85;
}

.plan-name {
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.plan-hero-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
  text-align: right;
}

.plan-status {
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  color: #1e3a8a;
  font-size: 0.75rem;
  font-weight: 800;
  white-space: nowrap;
}

.plan-hero--free .plan-status {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.plan-hero-price {
  font-size: 0.9rem;
  font-weight: 700;
  white-space: nowrap;
}

@media (max-width: 480px) {
  .plan-hero {
    flex-wrap: wrap;
  }

  .plan-hero-side {
    align-items: flex-start;
    text-align: left;
  }
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 1.1rem;
  border: none;
  border-radius: var(--radius-md);
  background: var(--gradient);
  color: #ffffff;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow-primary);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: var(--shadow-primary-hover);
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Outline buttons of the card (cancel / resume, Stripe page): same shape as the gradient one */
.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 1.1rem;
  border: 1.5px solid var(--primary-border);
  border-radius: var(--radius-md);
  background: #ffffff;
  color: var(--primary);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--transition-fast), transform var(--transition-fast);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--primary-soft);
  transform: translateY(-1px);
}

.btn-secondary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.offer {
  background: var(--tint);
  border-radius: var(--radius-lg);
  padding: 1rem 1.25rem;
}

.interval-toggle {
  border-color: var(--primary-border);
  background: #ffffff;
}

.interval-toggle button.active {
  background: var(--primary-soft);
  color: var(--primary);
}
</style>
