// The plans as the public tier endpoint returns them, and what the app does with them: names, options, feature lines
// (landing pricing cards and the sign-up pages), badge look. Plans are data, set in Admin > Plans: nothing here knows
// a plan by name except Free. A limit of 0 means unlimited.

type Translate = (key: string, named?: number | Record<string, unknown>, plural?: number) => string

/** A plan key ("Free", "Pro"...). */
export type PlanTier = string

export const FREE_TIER: PlanTier = 'Free'

/** The options a plan can include, the same catalogue and order as the backend's PlanFeatures. */
export const PLAN_FEATURES = [
  'AutomaticPaychecks',
  'BillAutoPay',
  'Notifications',
  'Transfers',
  'EnvelopeCustomization',
  'PaycheckPreview',
  'BalanceHistory',
  'Members',
  'Household'
] as const

export type PlanFeature = (typeof PLAN_FEATURES)[number]

export interface PublicPlan {
  tier: PlanTier
  nameFr: string
  nameEn: string
  sortOrder: number
  isFeatured: boolean
  monthlyPrice: number
  annualPrice: number
  maxAccounts: number
  maxEnvelopes: number
  maxPaycheckJobs: number
  features: string[]
  memberTier: PlanTier | null
  // Members besides the owner on a plan with members (0 = no limit); absent from an older API
  maxMembers?: number
  stripeMonthlyPriceId: string | null
  stripeAnnualPriceId: string | null
}

/** Anything that carries a plan's options: a plan, or the user's features from /subscriptions/my-features. */
export interface HasPlanFeatures {
  features?: readonly string[] | null
}

const PRO_FEATURES = PLAN_FEATURES.filter(f => f !== 'Members' && f !== 'Household')

// Shown until the configuration loads, or if it cannot be reached (values of Nov 2026)
export const FALLBACK_PLANS: PublicPlan[] = [
  { tier: 'Free', nameFr: 'Gratuit', nameEn: 'Free', sortOrder: 0, isFeatured: false, monthlyPrice: 0, annualPrice: 0, maxAccounts: 1, maxEnvelopes: 5, maxPaycheckJobs: 1, features: [], memberTier: null, stripeMonthlyPriceId: null, stripeAnnualPriceId: null },
  { tier: 'Pro', nameFr: 'Pro', nameEn: 'Pro', sortOrder: 20, isFeatured: true, monthlyPrice: 9.99, annualPrice: 99.9, maxAccounts: 5, maxEnvelopes: 20, maxPaycheckJobs: 3, features: [...PRO_FEATURES], memberTier: null, stripeMonthlyPriceId: null, stripeAnnualPriceId: null },
  { tier: 'Couple', nameFr: 'Couple', nameEn: 'Couple', sortOrder: 30, isFeatured: false, monthlyPrice: 14.99, annualPrice: 159.9, maxMembers: 1, maxAccounts: 0, maxEnvelopes: 0, maxPaycheckJobs: 0, features: [...PLAN_FEATURES], memberTier: 'Pro', stripeMonthlyPriceId: null, stripeAnnualPriceId: null }
]

/** Whether a plan (or the user's features) includes an option. */
export const hasFeature = (plan: HasPlanFeatures | null | undefined, feature: PlanFeature): boolean =>
  !!plan?.features?.includes(feature)

/** The plan's name in the interface language, its key when it has none. */
export const planName = (plan: { tier: PlanTier; nameFr?: string; nameEn?: string } | null | undefined, locale: string): string => {
  if (!plan) return ''
  const name = locale.startsWith('en') ? plan.nameEn : plan.nameFr
  return name || plan.tier
}

/** Free, a plan with members, or another paid plan: the look of its badge and icon. */
export type PlanKind = 'free' | 'members' | 'paid'

export const planKind = (plan: { tier: PlanTier } & HasPlanFeatures): PlanKind =>
  plan.tier === FREE_TIER ? 'free' : hasFeature(plan, 'Members') ? 'members' : 'paid'

export const PLAN_ICONS: Record<PlanKind, string> = { free: 'mdi-leaf', members: 'mdi-account-group', paid: 'mdi-crown' }

export const planIcon = (plan: { tier: PlanTier } & HasPlanFeatures) => PLAN_ICONS[planKind(plan)]

// The pricing lines of each option (texts under homepage.pricing)
const FEATURE_LINES: Record<PlanFeature, string[]> = {
  AutomaticPaychecks: ['item_paychecks'],
  BillAutoPay: ['item_autopay'],
  Notifications: ['item_alerts'],
  Transfers: ['item_transfer'],
  EnvelopeCustomization: ['item_customize'],
  PaycheckPreview: ['item_preview'],
  BalanceHistory: ['item_history'],
  Members: ['item_members', 'item_shared_envelopes'],
  Household: []
}

/**
 * The feature lines of a plan, from its limits and options. A plan that includes every option of the paid plan just
 * below it sums them up ("Everything in Pro") and lists only what it adds.
 */
export const planFeatures = (plan: PublicPlan, t: Translate, allPlans: PublicPlan[] = [], locale = 'fr'): string[] => {
  // A count, or "unlimited" for a limit of 0
  const limit = (count: number, key: string) =>
    count === 0 ? t(`homepage.pricing.unlimited_${key}`) : t(`homepage.pricing.limit_${key}`, count)

  const items = [
    limit(plan.maxAccounts, 'accounts'),
    limit(plan.maxEnvelopes, 'envelopes'),
    limit(plan.maxPaycheckJobs, 'jobs'),
    t('homepage.pricing.item_core')
  ]

  const below = knownPlans(allPlans)
    .filter(p => p.tier !== FREE_TIER && p.tier !== plan.tier && p.sortOrder < plan.sortOrder)
    .pop()
  const summed = below && below.features.length > 0 && below.features.every(f => plan.features.includes(f)) ? below : null
  if (summed) items.push(t('homepage.pricing.item_everything_plan', { plan: planName(summed, locale) }))

  const memberPlan = allPlans.find(p => p.tier === plan.memberTier)
  for (const feature of PLAN_FEATURES) {
    if (!plan.features.includes(feature) || summed?.features.includes(feature)) continue
    for (const key of FEATURE_LINES[feature]) {
      if (key === 'item_members') {
        // How many people the plan covers: the owner and its members (Couple: 2), or no limit
        const members = plan.maxMembers ?? 0
        const values = { plan: planName(memberPlan, locale), people: members + 1, members }
        const base = members === 0 ? 'item_members_unlimited' : 'item_members'
        items.push(t(`homepage.pricing.${base}${memberPlan ? '' : '_plain'}`, values, Math.max(members, 1)))
      } else {
        items.push(t(`homepage.pricing.${key}`))
      }
    }
  }
  return items
}

/** The plans of the endpoint's answer, lowest first; the fallback when there are none. */
export const knownPlans = (loaded: PublicPlan[]): PublicPlan[] => {
  const known = (loaded ?? []).filter(p => p && typeof p.tier === 'string' && Array.isArray(p.features))
  return known.length ? [...known].sort((a, b) => a.sortOrder - b.sortOrder || a.monthlyPrice - b.monthlyPrice) : FALLBACK_PLANS
}
