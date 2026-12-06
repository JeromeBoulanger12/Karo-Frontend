import client from './client'
import { serverErrorMessage } from '../utils/serverErrors'
import { knownPlans, type PlanTier, type PublicPlan } from '../utils/plans'

// Any plan but Free: plans are data (Admin > Plans)
export type PaidTier = PlanTier
export type BillingInterval = 'month' | 'year'

// Mirrors the backend SubscriptionDto (camelCase JSON)
export interface MySubscription {
  tier: PlanTier
  status: string
  startDate: string
  renewalDate: string
  cancelledDate: string | null
  manualAccessUntil: string | null
  isManualAccess: boolean
  isPaid: boolean
  billingInterval: BillingInterval | null
  cancelAtPeriodEnd: boolean
}

// A plan as the public tier endpoint returns it: prices, whether each interval is sold, limits and options
export type PlanPrice = PublicPlan

// Stripe sends the user back here once the payment is done or abandoned (?checkout=success|cancelled)
export const profileReturnUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}profile`

export const billingApi = {
  getMySubscription() {
    return client.get<MySubscription>('/subscriptions/my-subscription').then(r => r.data)
  },
  getPlans() {
    return client.get<PlanPrice[]>('/admin/subscription-tier-configurations').then(r => knownPlans(r.data))
  },
  // Admin pages: every plan, the inactive ones too (an admin may grant a plan before it is on sale)
  getAllPlans() {
    return client
      .get<PlanPrice[]>('/admin/subscription-tier-configurations', { params: { includeInactive: true } })
      .then(r => knownPlans(r.data))
  },
  // Returns the Stripe checkout page; the tier changes once Stripe confirms the payment
  startCheckout(tier: PaidTier, interval: BillingInterval, returnUrl = profileReturnUrl()) {
    return client.post<{ url: string }>('/billing/checkout', { tier, interval, returnUrl }).then(r => r.data.url)
  },
  // The same checkout, shown inside Karo's payment page: the form's secret and Stripe's public key
  startEmbeddedCheckout(tier: PaidTier, interval: BillingInterval, returnUrl = profileReturnUrl()) {
    return client
      .post<{ clientSecret: string; publishableKey: string }>('/billing/checkout/embedded', { tier, interval, returnUrl })
      .then(r => r.data)
  },
  // Ends the paid subscription at the end of the period (cancel: true) or resumes it, without leaving Karo
  setCancelAtPeriodEnd(cancel: boolean) {
    return client.post('/billing/cancel-at-period-end', { cancel })
  },
  // Moves the paid subscription to another plan or interval, prorated by Stripe
  changePlan(tier: PaidTier, interval: BillingInterval) {
    return client.post('/billing/change-plan', { tier, interval })
  },
  // Returns the Stripe customer portal (card and invoices)
  openPortal(returnUrl = profileReturnUrl()) {
    return client.post<{ url: string }>('/billing/portal', { returnUrl }).then(r => r.data.url)
  }
}

// The backend answers { error } on a refused checkout. With t: the translated reason, else the fallback (never English
// text in French). Without t: the server's raw text, for checks on it
export const billingErrorMessage = (err: unknown, fallback: string, t?: (key: string) => string) =>
  t ? serverErrorMessage(err, t, fallback) :
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback
