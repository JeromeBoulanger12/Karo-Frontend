// The plans as the public tier endpoint returns them, and the feature lines shown for a plan
// (landing pricing cards and the sign-up pages). A limit of 0 means unlimited.

type Translate = (key: string, count?: number) => string

export type PlanTier = 'Free' | 'Pro' | 'Family'

export interface PublicPlan {
  tier: PlanTier
  monthlyPrice: number
  annualPrice: number
  maxAccounts: number
  maxEnvelopes: number
  maxPaycheckJobs: number
  allowMembers: boolean
  allowBalanceHistory: boolean
  allowPlanning: boolean
  stripeAnnualPriceId: string | null
}

// Shown until the configuration loads, or if it cannot be reached (values of Nov 2026)
export const FALLBACK_PLANS: PublicPlan[] = [
  { tier: 'Free', monthlyPrice: 0, annualPrice: 0, maxAccounts: 1, maxEnvelopes: 5, maxPaycheckJobs: 1, allowMembers: false, allowBalanceHistory: false, allowPlanning: false, stripeAnnualPriceId: null },
  { tier: 'Pro', monthlyPrice: 9.99, annualPrice: 99.9, maxAccounts: 5, maxEnvelopes: 20, maxPaycheckJobs: 3, allowMembers: false, allowBalanceHistory: true, allowPlanning: true, stripeAnnualPriceId: null },
  { tier: 'Family', monthlyPrice: 24.99, annualPrice: 199.9, maxAccounts: 0, maxEnvelopes: 0, maxPaycheckJobs: 0, allowMembers: true, allowBalanceHistory: true, allowPlanning: true, stripeAnnualPriceId: null }
]

export const TIER_ORDER: PlanTier[] = ['Free', 'Pro', 'Family']

// What the planning flag of a tier opens (paid tiers): one line per feature
const PLANNING_ITEMS = ['item_paychecks', 'item_autopay', 'item_preview', 'item_alerts', 'item_transfer', 'item_customize'] as const

/** The feature lines of a plan, from its limits and flags (texts under homepage.pricing). */
export const planFeatures = (plan: PublicPlan, t: Translate): string[] => {
  // A count, or "unlimited" for a limit of 0
  const limit = (count: number, key: string) =>
    count === 0 ? t(`homepage.pricing.unlimited_${key}`) : t(`homepage.pricing.limit_${key}`, count)

  const items = [
    limit(plan.maxAccounts, 'accounts'),
    limit(plan.maxEnvelopes, 'envelopes'),
    limit(plan.maxPaycheckJobs, 'jobs'),
    t('homepage.pricing.item_core')
  ]
  // The Family plan sums up the Pro features instead of repeating them
  if (plan.allowMembers && plan.allowPlanning && plan.allowBalanceHistory) {
    items.push(t('homepage.pricing.item_everything_pro'))
  } else {
    if (plan.allowPlanning) PLANNING_ITEMS.forEach(key => items.push(t(`homepage.pricing.${key}`)))
    if (plan.allowBalanceHistory) items.push(t('homepage.pricing.item_history'))
  }
  if (plan.allowMembers) {
    items.push(t('homepage.pricing.item_members'))
    items.push(t('homepage.pricing.item_shared_envelopes'))
  }
  return items
}

/** The known plans of the endpoint's answer, Free first; the fallback when there are none. */
export const knownPlans = (loaded: PublicPlan[]): PublicPlan[] => {
  const known = loaded.filter(p => TIER_ORDER.includes(p.tier))
  return known.length ? known.sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier)) : FALLBACK_PLANS
}
