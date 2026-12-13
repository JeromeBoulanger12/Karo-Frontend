<script setup lang="ts">
import { ref, onMounted, computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import DashboardHero from '../components/DashboardHero.vue'
import KButton from '../components/KButton.vue'
import AccountCardContainer from '../components/AccountCardContainer.vue'
import JobCard from '../components/JobCard.vue'
import AdjustPaycheckModal from '../components/AdjustPaycheckModal.vue'
import EnvelopeFormModal from '../components/EnvelopeFormModal.vue'
import AccountFormModal from '../components/AccountFormModal.vue'
import AccountBalanceModal from '../components/AccountBalanceModal.vue'
import AccountHistoryModal from '../components/AccountHistoryModal.vue'
import AccountTransferModal from '../components/AccountTransferModal.vue'
import CostSharingModal from '../components/CostSharingModal.vue'
import GettingStarted from '../components/GettingStarted.vue'
import InvitationBanner from '../components/InvitationBanner.vue'
import TransferEnvelopeModal from '../components/TransferEnvelopeModal.vue'
import EnvelopeActionModal from '../components/EnvelopeActionModal.vue'
import PayBillModal from '../components/PayBillModal.vue'
import WithdrawEnvelopeModal from '../components/WithdrawEnvelopeModal.vue'
import AddFundsModal from '../components/AddFundsModal.vue'
import JobFormModal from '../components/JobFormModal.vue'
import DepositPaycheckModal from '../components/DepositPaycheckModal.vue'
import RuleQuickEditModal from '../components/RuleQuickEditModal.vue'
import { accountsApi, toDebtProfileInput, fromDebtProfileDto } from '../api/accounts'
import { envelopesApi } from '../api/envelopes'
import { jobsApi } from '../api/jobs'
import { dashboardAPI } from '../api/dashboard'
import { isBillPurpose } from '../utils/envelopes'
import { isCreditAccount } from '../utils/accounts'
import { FREE_TIER, hasFeature, planName } from '../utils/plans'
import { serverErrorMessage } from '../utils/serverErrors'
import { householdsAPI } from '../api/households'
import { useAuth } from '../composables/useAuth'
import PlanningCalendar from '../components/PlanningCalendar.vue'
import '../styles/dashboard.css'

// Helper function for formatting currency
const formatCurrency = (value: number) => {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'CAD'
  }).format(value)
}

const { t, locale } = useI18n()

// Data refs
const accounts = ref<any[]>([])
const envelopes = ref<any[]>([])
const jobs = ref<any[]>([])
// With an automatic paycheck, paychecks are deposited on their own: the header deposit button is not needed
const hasAutomaticPaycheck = computed(() => jobs.value.some((job) => !!job.fixedAmount))
const dashboardStats = ref<any>(null)
const loading = ref(true)
const error = ref('')

// Error from the last submit that failed. The modal that was just closed is reopened with it, and
// keeps the user's input (its form only resets when opened with no error)
const submitError = ref('')
const reopenWithError = (err: any, fallback: string, reopen: () => void) => {
  const data = err?.response?.data
  // Plan refusals from the server get a translated message
  if (data?.code === 'plan_limit_reached') submitError.value = t('dashboard.errors.planLimit')
  else if (data?.code === 'paid_plan_required') submitError.value = t('dashboard.errors.paidPlan')
  // Other refusals: the server's reason in the user's language, or the fallback (never English in French)
  else submitError.value = serverErrorMessage(err, t, fallback)
  reopen()
}

// Modal refs
const showAccountModal = ref(false)
const showAccountBalanceModal = ref(false)
const showAccountHistoryModal = ref(false)
const selectedHistoryAccount = ref<any>(null)
const showEnvelopeModal = ref(false)
const showTransferModal = ref(false)
const selectedTransferSource = ref<any>(null)
const showPayBillModal = ref(false)
const showEnvelopeActionModal = ref(false)
const selectedActionEnvelope = ref<any>(null)
const selectedBill = ref<any>(null)
// Quick edit of one distribution rule, opened from a job card
const showRuleModal = ref(false)
const selectedRule = ref<{ job: any; index: number; amount: { amount: number; currency: string } | null } | null>(null)
const showWithdrawModal = ref(false)
const selectedWithdrawSource = ref<any>(null)
const showAddFundsModal = ref(false)
const selectedAddFundsEnvelope = ref<any>(null)
const showJobModal = ref(false)
const showDepositModal = ref(false)
const selectedAccount = ref<any>(null)
const selectedEnvelope = ref<any>(null)
const selectedJob = ref<any>(null)
const currentAccountIdForEnvelope = ref<string>('')
const currentAccountIdForJob = ref<string>('')
const selectedJobForDeposit = ref<any>(null)
const selectedAccountForBalance = ref<any>(null)
const showAccountTransferModal = ref(false)
// Joint account: how its bills are shared between the two people
const costSharingAccount = ref<any>(null)
const openCostSharing = (account: any) => (costSharingAccount.value = account)
const selectedTransferAccount = ref<any>(null)
// Balance history per account id, from the dashboard overview
const accountHistory = ref<Record<string, { capturedAt: string; amount: { amount: number; currency: string } }[]>>({})

// Computed properties
// Per account: its balance minus the total of its envelopes (negative means a deficit).
// Credit cards are left out: their balance is the amount owed, so a surplus means nothing for them.
const accountSurpluses = computed(() => {
  return accounts.value.filter(acc => !isCreditAccount(acc.type)).map(acc => {
    const balance = acc.latestBalance?.amount ?? acc.latestSnapshot?.amount?.amount ?? 0
    const envelopesTotal = getAccountEnvelopes(acc.id).reduce((sum, env) => sum + (env.balance?.amount ?? 0), 0)
    return { id: acc.id, name: acc.name, amount: balance - envelopesTotal }
  })
})

// The plan the user gets, provided by App.vue. The planning calendar comes with the alerts option
const subscriptionFeatures = inject('subscriptionFeatures', ref({ tier: '', nameFr: '', nameEn: '', features: [] as string[] }))
const canPlan = computed(() => hasFeature(subscriptionFeatures.value, 'Notifications'))

// ---------- Joint accounts ----------
// The other members of the household, by id: to share an account and to name who shares it or whose paycheck it is
const { user, householdId } = useAuth()
const householdMembers = ref<{ id: string; name: string }[]>([])
const canShareAccounts = computed(() => hasFeature(subscriptionFeatures.value, 'Members'))
const memberName = (id?: string | null) => householdMembers.value.find(m => m.id === id)?.name ?? ''
// In the cost-sharing report: « Toi » for the user, the member's name otherwise
const personName = (id: string) => (id === user.value?.id ? t('costSharing.you') : memberName(id) || t('costSharing.member'))

const loadHouseholdMembers = async () => {
  if (!householdId.value) return
  try {
    const { members } = await householdsAPI.getMembers(householdId.value)
    householdMembers.value = members
      .filter(m => m.id !== user.value?.id)
      .map(m => ({ id: m.id, name: [m.firstName, m.lastName].filter(Boolean).join(' ').trim() || m.email }))
  } catch (err) {
    // Alone in the household, or the list could not be read: joint accounts are simply not offered
    householdMembers.value = []
  }
}

// What a card shows about a joint account: the co-holders for the owner, the owner for a co-holder
const withJointInfo = (account: any) => {
  const coHolders: string[] = account.coHolderUserIds ?? []
  const sharedWithMe = !!account.ownerUserId && account.ownerUserId !== user.value?.id
  const names = sharedWithMe
    ? [memberName(account.ownerUserId)]
    : coHolders.map(memberName)
  return { ...account, isJoint: coHolders.length > 0, jointWith: names.filter(Boolean).join(', ') }
}

// The cards: accounts with their joint-account details, and jobs named after the other person when not the user's
const accountCards = computed(() => accounts.value.map(withJointInfo))
const jobCards = computed(() => jobs.value.map((job: any) => ({
  ...job,
  ownerName: job.ownerUserId && job.ownerUserId !== user.value?.id ? memberName(job.ownerUserId) : ''
})))

// Inputs for the calendar: bills with their schedule, and jobs with their last paycheck
const calendarBills = computed(() =>
  envelopes.value
    .filter(env => isBillPurpose(env.purpose) && env.billPaymentScheduleJson)
    .map(env => ({
      name: env.name,
      amount: env.targetAmount?.amount ?? 0,
      scheduleJson: env.billPaymentScheduleJson,
      lastPaidDate: env.billLastPaidDate
    }))
)

const calendarJobs = computed(() =>
  jobs.value.map(job => ({
    name: job.name,
    amount: job.lastPaycheck?.amount?.amount ?? 0,
    anchorDate: job.recurrencePattern?.anchorDate ?? null,
    frequency: job.recurrencePattern?.frequency ?? null,
    interval: job.recurrencePattern?.interval ?? null
  }))
)

// Hero numbers: what is free across the accounts, and the first payday to come
const heroAvailable = computed(() => {
  if (accountSurpluses.value.length === 0) return null
  const currency = accounts.value.find(acc => !isCreditAccount(acc.type))?.currency || 'CAD'
  return { amount: accountSurpluses.value.reduce((sum, s) => sum + s.amount, 0), currency }
})

const heroNextPayday = computed(() => {
  const next = jobs.value
    .filter(job => job.nextPaydayDate)
    .sort((a, b) => String(a.nextPaydayDate).localeCompare(String(b.nextPaydayDate)))[0]
  if (!next) return null
  return { date: next.nextPaydayDate as string, amount: next.fixedAmount ?? next.lastPaycheck?.amount ?? null, name: next.name as string }
})

// The plan shown in the hero: Free offers the upgrade instead
const heroPlan = computed(() => ({
  tier: subscriptionFeatures.value.tier || FREE_TIER,
  name: planName(subscriptionFeatures.value, locale.value)
}))

// Group envelopes by account
const getAccountEnvelopes = (accountId: string) => {
  return envelopes.value.filter(env => env.homeAccountId === accountId)
}

// Modal handlers - Account
const openAddAccountModal = () => {
  submitError.value = ''
  selectedAccount.value = null
  showAccountModal.value = true
}

const openEditAccountModal = async (account: any) => {
  submitError.value = ''
  selectedAccount.value = account
  showAccountModal.value = true
  // The overview does not carry debt terms, so a credit card's terms are read from its detail
  if (isCreditAccount(account.type)) {
    try {
      const { data: detail } = await accountsApi.getAccount(account.id)
      if (detail.debtProfile && selectedAccount.value?.id === account.id) {
        selectedAccount.value = { ...account, debt: fromDebtProfileDto(detail.debtProfile) }
      }
    } catch (err) {
      console.error('Error loading account details:', err)
    }
  }
}

// Joint account: sent only when the owner could change the sharing (the form leaves it undefined otherwise) and it changed
const saveCoHolders = async (accountId: string, before: string[], wanted?: string[]) => {
  if (!wanted) return
  const same = before.length === wanted.length && before.every(id => wanted.includes(id))
  if (!same) await accountsApi.setCoHolders(accountId, wanted)
}

const handleAccountSave = async (accountData: any) => {
  showAccountModal.value = false
  try {
    if (selectedAccount.value?.id) {
      // Edit existing - transform balance to NewBalance for API
      const updateData = {
        name: accountData.name,
        newBalance: accountData.balance,
        // Debt terms are sent for a credit card, so one created before they were captured can get them
        debtProfile: isCreditAccount(selectedAccount.value.type) && accountData.debt
          ? toDebtProfileInput(accountData.debt)
          : undefined
      }
      await accountsApi.updateAccount(selectedAccount.value.id, updateData)
      await saveCoHolders(selectedAccount.value.id, selectedAccount.value.coHolderUserIds ?? [], accountData.coHolderUserIds)
    } else {
      // Create new
      const { data: created } = await accountsApi.createAccount(accountData)
      await saveCoHolders(created.id, [], accountData.coHolderUserIds)
    }
    await loadDashboard()
  } catch (err) {
    console.error('Error saving account:', err)
    // The account may have been saved before its sharing failed: show it as it is now
    loadDashboard()
    reopenWithError(err, t('dashboard.errors.save'), () => (showAccountModal.value = true))
  }
}

// Deleting an account also removes its envelopes and the paycheck plans homed on it (done by the backend)
const handleAccountDelete = async () => {
  const accountId = selectedAccount.value?.id
  if (!accountId) return
  showAccountModal.value = false
  try {
    await accountsApi.deleteAccount(accountId)
    await loadDashboard()
  } catch (err) {
    console.error('Error deleting account:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showAccountModal.value = true))
  }
}

// Modal handlers - Envelope
const openAddEnvelopeModal = (accountId: string) => {
  submitError.value = ''
  selectedEnvelope.value = null
  currentAccountIdForEnvelope.value = accountId
  showEnvelopeModal.value = true
}

const openEditEnvelopeModal = (envelope: any) => {
  submitError.value = ''
  selectedEnvelope.value = envelope
  currentAccountIdForEnvelope.value = envelope.homeAccountId
  showEnvelopeModal.value = true
}

const handleEnvelopeSave = async (envelopeData: any) => {
  const { planRules, color, billAutoPay, ...payload } = envelopeData
  showEnvelopeModal.value = false
  try {
    let envelopeId: string
    if (selectedEnvelope.value?.id) {
      // Edit existing
      envelopeId = selectedEnvelope.value.id
      await envelopesApi.updateEnvelope(envelopeId, payload)
    } else {
      // Create new
      const { data: created } = await envelopesApi.createEnvelope(payload)
      envelopeId = created.id
    }

    // The colour has its own endpoint (paid plans only): sent only when the user changed it
    if (color !== undefined && (color ?? null) !== (selectedEnvelope.value?.color ?? null)) {
      await envelopesApi.setColor(envelopeId, color ?? null)
    }

    // Automatic payment has its own endpoint (paid plans only), sent only for a bill whose setting changed
    if (billAutoPay !== undefined && billAutoPay !== (selectedEnvelope.value?.billAutoPay ?? false)) {
      await envelopesApi.setBillAutoPay(envelopeId, billAutoPay)
    }

    // Each form line is one rule in one plan. Rules the form no longer lists are removed, rules it still lists
    // are kept, and the new lines are added. Removals go first, so a bill share can replace another rule.
    const wanted: any[] = (planRules ?? []).map((line: any) => ({
      planId: line.planId as string,
      allocationType: line.allocationType as string,
      fixedAmount: line.allocationType === 'FixedAmount' ? line.fixedAmount : null,
      // A percentage of the paycheck, or the part of a bill split between paychecks (none = the whole bill)
      percentageValue: line.allocationType === 'Percentage' || line.allocationType === 'BillProrated' ? (line.percentage || null) : null
    }))
    const sameRule = (rule: any, want: any) =>
      rule.allocationType === want.allocationType &&
      (want.allocationType !== 'FixedAmount' || Number(rule.fixedAmount?.amount ?? 0) === Number(want.fixedAmount ?? 0)) &&
      (want.allocationType !== 'BillProrated' || Number(rule.percentageValue ?? 0) === Number(want.percentageValue ?? 0)) &&
      (want.allocationType !== 'Percentage' || Number(rule.percentageValue ?? 0) === Number(want.percentageValue ?? 0))

    const existingRules = jobs.value.flatMap(job =>
      (job.rules ?? [])
        .map((rule: any, index: number) => ({ planId: job.id, index, rule }))
        .filter((entry: any) => entry.rule.envelopeId === envelopeId)
    )
    const matched = new Set<any>()
    const toRemove: any[] = []
    for (const entry of existingRules) {
      const want = wanted.find(w => !matched.has(w) && w.planId === entry.planId && sameRule(entry.rule, w))
      if (want) matched.add(want)
      else toRemove.push(entry)
    }
    // Highest index first, so the indexes still to remove stay valid within their plan
    toRemove.sort((a, b) => b.index - a.index)
    for (const entry of toRemove) {
      await jobsApi.deleteRule(entry.planId, entry.index)
    }
    for (const want of wanted.filter(w => !matched.has(w))) {
      await jobsApi.addRule(want.planId, {
        envelopeId,
        allocationType: want.allocationType,
        fixedAmount: want.fixedAmount,
        percentageValue: want.percentageValue,
        priority: 'Medium'
      })
    }

    await loadDashboard()
  } catch (err) {
    console.error('Error saving envelope:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showEnvelopeModal.value = true))
  }
}

// Scrolls to a dashboard section (the sections have ids; see the jump links above them)
const jumpTo = (sectionId: string) => {
  document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Envelopes dragged inside an account: save the order, then reload so the dashboard shows what the server kept
const handleEnvelopeReorder = async (accountId: string, envelopeIds: string[]) => {
  try {
    await envelopesApi.reorderEnvelopes(accountId, envelopeIds)
  } catch (err) {
    console.error('Error reordering envelopes:', err)
  }
  await loadDashboard()
}

const handleEnvelopeDelete = async (envelopeId: string) => {
  showEnvelopeModal.value = false
  try {
    await envelopesApi.deleteEnvelope(envelopeId)
    // Reload so the removed rule also disappears from the plans
    await loadDashboard()
  } catch (err) {
    console.error('Error deleting envelope:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showEnvelopeModal.value = true))
  }
}

// Clicking an envelope row opens the action chooser, which hands off to the matching modal
const openEnvelopeActionModal = (envelope: any) => {
  selectedActionEnvelope.value = envelope
  showEnvelopeActionModal.value = true
}

const handleEnvelopeAction = (type: 'add' | 'pay' | 'transfer' | 'withdraw', envelope: any) => {
  showEnvelopeActionModal.value = false
  if (type === 'add') openAddFundsModal(envelope)
  else if (type === 'pay') openPayBillModal(envelope)
  else if (type === 'transfer') openTransferModal(envelope)
  else openWithdrawModal(envelope)
}

// What the next paycheck of every job puts in the envelope, so the add and withdraw modals can suggest
// bringing the balance back to it. The paycheck preview is a paid-plan feature: null when not known.
const canPreviewPaycheck = computed(() => hasFeature(subscriptionFeatures.value, 'PaycheckPreview'))
const envelopePerPaycheck = ref<number | null>(null)
let perPaycheckEnvelopeId = ''
const loadEnvelopePerPaycheck = async (envelopeId: string) => {
  envelopePerPaycheck.value = null
  perPaycheckEnvelopeId = envelopeId
  const fundingJobs = jobs.value.filter((job: any) => (job.rules ?? []).some((rule: any) => rule.envelopeId === envelopeId))
  if (!canPreviewPaycheck.value || fundingJobs.length === 0) return
  try {
    const previews = await Promise.all(fundingJobs.map((job: any) => jobsApi.paycheckPreview(job.id)))
    const total = previews
      .flatMap(({ data }) => data.lines ?? [])
      .filter((line: any) => line.envelopeId === envelopeId)
      .reduce((sum: number, line: any) => sum + (line.amount?.amount ?? 0), 0)
    // A modal opened for another envelope meanwhile keeps its own amount
    if (perPaycheckEnvelopeId === envelopeId) envelopePerPaycheck.value = total > 0 ? total : null
  } catch (err) {
    console.error('Error loading paycheck preview:', err)
  }
}

// Add money to an envelope (e.g. reach 50% of a bill before its next payment). Only the envelope
// ledger changes: no account balance is touched
const openAddFundsModal = (envelope: any) => {
  submitError.value = ''
  selectedAddFundsEnvelope.value = envelope
  showAddFundsModal.value = true
  loadEnvelopePerPaycheck(envelope.id)
}

const handleEnvelopeAddFunds = async (payload: { amount: number; memo?: string }) => {
  if (!selectedAddFundsEnvelope.value?.id) return
  showAddFundsModal.value = false
  try {
    await envelopesApi.allocate(selectedAddFundsEnvelope.value.id, payload)
    await loadDashboard()
  } catch (err) {
    console.error('Error adding funds to envelope:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showAddFundsModal.value = true))
  }
}

// Bill paid: the modal asks for the amount, then the backend withdraws it from the envelope
// and debits the home account in one transaction
const openPayBillModal = (envelope: any) => {
  submitError.value = ''
  if (!(envelope.balance?.amount > 0)) return
  selectedBill.value = envelope
  showPayBillModal.value = true
}

const isDebtPayment = computed(() => selectedBill.value?.purpose === 'DebtPayment')

// Amount still owed on the card a debt envelope pays, so the modal can offer to pay it off
const selectedDebtOwed = computed<number | null>(() => {
  if (!isDebtPayment.value) return null
  const card = accounts.value.find(acc => acc.id === selectedBill.value?.targetAccountId)
  if (!card) return null
  return card.latestBalance?.amount ?? card.latestSnapshot?.amount?.amount ?? 0
})

// Debt envelopes pay the debt account; bill envelopes pay the bill
const handleBillPay = async (amount: number) => {
  if (!selectedBill.value?.id) return
  showPayBillModal.value = false
  try {
    if (isDebtPayment.value) {
      await envelopesApi.payDebt(selectedBill.value.id, amount)
    } else {
      await envelopesApi.pay(selectedBill.value.id, amount)
    }
    await loadDashboard()
  } catch (err) {
    console.error('Error recording payment:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showPayBillModal.value = true))
  }
}

// A rule clicked in a job card: change its allocation or remove it without opening the envelope form
const openRuleModal = (job: any, index: number, amount: { amount: number; currency: string } | null) => {
  submitError.value = ''
  selectedRule.value = { job, index, amount }
  showRuleModal.value = true
}

// A bill or goal share is computed from the envelope: its amount changes in the envelope form
const openRuleEnvelope = () => {
  if (!selectedRuleEnvelope.value) return
  showRuleModal.value = false
  openEditEnvelopeModal(selectedRuleEnvelope.value)
}

const selectedRuleData = computed(() => selectedRule.value?.job.rules?.[selectedRule.value.index] ?? null)
const selectedRuleEnvelope = computed(() =>
  envelopes.value.find(env => env.id === selectedRuleData.value?.envelopeId) ?? null
)
// Other jobs feeding the same envelope: a bill share, goal share or automatic withdrawal must be its only source
const selectedRuleOtherSources = computed(() =>
  jobs.value
    .filter(job => job.id !== selectedRule.value?.job.id)
    .reduce((count, job) => count + (job.rules ?? []).filter((r: any) => r.envelopeId === selectedRuleData.value?.envelopeId).length, 0)
)

const handleRuleSave = async (payload: { allocationType: string; fixedAmount: number | null; percentageValue: number | null }) => {
  if (!selectedRule.value) return
  const { job, index } = selectedRule.value
  showRuleModal.value = false
  try {
    await jobsApi.updateRule(job.id, index, { ...payload, priority: selectedRuleData.value?.priority ?? 'Medium' })
    await loadDashboard()
  } catch (err) {
    console.error('Error updating rule:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showRuleModal.value = true))
  }
}

const handleRuleRemove = async () => {
  if (!selectedRule.value) return
  const { job, index } = selectedRule.value
  showRuleModal.value = false
  try {
    await jobsApi.deleteRule(job.id, index)
    await loadDashboard()
  } catch (err) {
    console.error('Error removing rule:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showRuleModal.value = true))
  }
}

// Transfer money from one envelope to another (no account balance change)
const openTransferModal = (envelope: any) => {
  submitError.value = ''
  selectedTransferSource.value = envelope
  showTransferModal.value = true
}

const handleEnvelopeTransfer = async (payload: { toEnvelopeId: string; amount: number; memo?: string }) => {
  if (!selectedTransferSource.value?.id) return
  showTransferModal.value = false
  try {
    await envelopesApi.transfer(selectedTransferSource.value.id, {
      targetEnvelopeId: payload.toEnvelopeId,
      amount: payload.amount,
      memo: payload.memo
    })
    await loadDashboard()
  } catch (err) {
    console.error('Error transferring between envelopes:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showTransferModal.value = true))
  }
}

// Withdraw money from an envelope: only the envelope balance changes, not the account balance
const openWithdrawModal = (envelope: any) => {
  submitError.value = ''
  selectedWithdrawSource.value = envelope
  showWithdrawModal.value = true
  loadEnvelopePerPaycheck(envelope.id)
}

const handleEnvelopeWithdraw = async (payload: { amount: number; payee?: string; memo?: string }) => {
  if (!selectedWithdrawSource.value?.id) return
  showWithdrawModal.value = false
  try {
    await envelopesApi.withdraw(selectedWithdrawSource.value.id, payload)
    await loadDashboard()
  } catch (err) {
    console.error('Error withdrawing from envelope:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showWithdrawModal.value = true))
  }
}

// Modal handlers - Job
const openAddJobModal = (accountId: string = '') => {
  submitError.value = ''
  selectedJob.value = null
  console.log('openAddJobModal - accountId:', accountId, 'accounts.value.length:', accounts.value.length)
  // If no account provided, use the first available account
  if (!accountId && accounts.value.length > 0) {
    currentAccountIdForJob.value = accounts.value[0].id
    console.log('Selected account ID:', accounts.value[0].id)
  } else if (accountId) {
    currentAccountIdForJob.value = accountId
    console.log('Using provided account ID:', accountId)
  } else {
    console.warn('No account provided and no accounts available!')
    currentAccountIdForJob.value = ''
  }
  console.log('currentAccountIdForJob after setting:', currentAccountIdForJob.value)
  showJobModal.value = true
}

const openEditJobModal = (job: any) => {
  submitError.value = ''
  selectedJob.value = job
  currentAccountIdForJob.value = job.homeAccountId
  showJobModal.value = true
}

const handleJobSave = async (jobData: any) => {
  const jobId = selectedJob.value?.id
  showJobModal.value = false
  try {
    // The amount the plan had before this save, to decide whether fixed pay changed
    const previousFixedAmount = selectedJob.value?.fixedAmount?.amount ?? null
    const nextFixedAmount = jobData.fixedAmount ?? null
    let planId = jobId
    if (jobId) {
      // Edit: frequency and the payday the schedule is counted from
      await jobsApi.updateRecurrence(jobId, { frequency: jobData.frequency, anchorDate: jobData.anchorDate })
    } else {
      // Create new
      console.log('handleJobSave - Job data from form:', jobData)
      const created = await jobsApi.createPlan(jobData)
      planId = created.data?.id
    }
    // Fixed pay is only sent when it changes: a downgraded plan keeps its fixed pay until it is switched off,
    // and the server refuses to set one on a free plan
    if (planId && nextFixedAmount !== previousFixedAmount) {
      await jobsApi.setFixedPay(planId, nextFixedAmount)
    }
    await loadDashboard()
  } catch (err: any) {
    console.error('Error saving job:', err)
    console.error('Error response:', err.response?.data)
    reopenWithError(err, t('dashboard.errors.saveJob'), () => (showJobModal.value = true))
  }
}

// Adjust the latest automatic paycheck to the amount actually received
const showAdjustModal = ref(false)
const selectedAdjustJob = ref<any>(null)
const selectedAdjustEvent = ref<any>(null)

const openAdjustModal = async (job: any) => {
  submitError.value = ''
  try {
    const { data } = await jobsApi.listEvents(job.id)
    const latest = (data as any[])
      .filter(e => e.isAutomatic)
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())[0]
    if (!latest) {
      window.alert(t('dashboardPage.alerts.noAutomaticPaycheck'))
      return
    }
    selectedAdjustJob.value = job
    selectedAdjustEvent.value = latest
    showAdjustModal.value = true
  } catch (err) {
    console.error('Error loading paychecks:', err)
    window.alert(t('dashboardPage.alerts.adjustLoadError'))
  }
}

const handleAdjustSave = async (actualAmount: number) => {
  const jobId = selectedAdjustJob.value?.id
  const eventId = selectedAdjustEvent.value?.id
  if (!jobId || !eventId) return
  showAdjustModal.value = false
  try {
    await jobsApi.adjustAutomaticPaycheck(jobId, eventId, actualAmount)
    await loadDashboard()
  } catch (err) {
    console.error('Error adjusting paycheck:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showAdjustModal.value = true))
  }
}

// Load data
// `loading` starts true, so only the first load shows the full-page spinner; refreshes after a
// save happen in the background while the modal is already closed
const loadDashboard = async () => {
  error.value = ''
  try {
    // One request for the whole dashboard: accounts, envelopes, plans (with last paycheck), stats, history
    const overview = await dashboardAPI.getOverview()

    accounts.value = overview.accounts || []

    envelopes.value = overview.envelopes || []
    dashboardStats.value = overview.stats || {}
    accountHistory.value = overview.accountHistory || {}

    // Enrich jobs with account names
    jobs.value = (overview.jobs || []).map((job: any) => ({
      ...job,
      accountName: accounts.value.find(a => a.id === job.homeAccountId)?.name || t('dashboardPage.defaultAccountName')
    }))
  } catch (err: any) {
    error.value = serverErrorMessage(err, t, t('dashboard.error_loading'))
    console.error('Error loading dashboard:', err)
  } finally {
    loading.value = false
  }
}

// Deleting a job removes its plan, rules and paycheck history; the envelopes are kept
const handleJobDelete = async () => {
  const jobId = selectedJob.value?.id
  if (!jobId) return
  showJobModal.value = false
  try {
    await jobsApi.deletePlan(jobId)
    await loadDashboard()
  } catch (err) {
    console.error('Error deleting job:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showJobModal.value = true))
  }
}

// Handle job edit - now handled by modal
const handleJobEdit = (job: any) => {
  openEditJobModal(job)
}

// Modal handlers - Deposit Paycheck
// Bills due before the source's next paycheck, with whether each due date is paid
const upcomingBills = ref<any[]>([])
const loadUpcomingBills = async (jobId: string) => {
  try {
    const { data } = await jobsApi.upcomingBills(jobId)
    upcomingBills.value = data as any[]
  } catch (err) {
    console.error('Error loading upcoming bills:', err)
    upcomingBills.value = []
  }
}

const openDepositPaycheckModal = (job?: any) => {
  submitError.value = ''
  selectedJobForDeposit.value = job || null
  showDepositModal.value = true

  // Without a pre-selected source, the modal starts on the main job
  const jobId = job?.id ?? jobs.value.find((j: any) => j.isMainJob)?.id
  if (jobId) loadUpcomingBills(jobId)
}

const handleDepositPaycheck = async (depositData: any) => {
  showDepositModal.value = false
  try {
    if (selectedJobForDeposit.value?.id) {
      // Distribute paycheck to the selected job
      await jobsApi.distributePaycheck(selectedJobForDeposit.value.id, {
        amount: depositData.amount,
        receivedAt: new Date(depositData.date).toISOString(),
        accountBalance: depositData.accountBalance
      })
    }
    await loadDashboard()
  } catch (err) {
    console.error('Error depositing paycheck:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showDepositModal.value = true))
  }
}

// Set main job
const handleSetMainJob = async (job: any) => {
  try {
    if (job?.id) {
      await jobsApi.setMainJob(job.id)
      await loadDashboard()
    }
  } catch (err) {
    console.error('Error setting main job:', err)
  }
}

// Account balance modal handlers
// Read-only history of the account's balance snapshots, with the biggest movements flagged
const openAccountHistoryModal = (account: any) => {
  selectedHistoryAccount.value = account
  showAccountHistoryModal.value = true
}

const openAccountBalanceModal = (account: any) => {
  submitError.value = ''
  selectedAccountForBalance.value = account
  showAccountBalanceModal.value = true
}

const handleAccountBalanceSave = async (payload: { balance: number; note?: string }) => {
  showAccountBalanceModal.value = false
  try {
    if (selectedAccountForBalance.value?.id) {
      await accountsApi.updateAccount(selectedAccountForBalance.value.id, {
        name: selectedAccountForBalance.value.name,
        newBalance: payload.balance,
        note: payload.note
      })
    }
    await loadDashboard()
  } catch (err) {
    console.error('Error updating account balance:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showAccountBalanceModal.value = true))
  }
}

// Transfer between two accounts (e.g. chequing to savings): both balances change, the envelopes do not
const openAccountTransferModal = (account: any) => {
  submitError.value = ''
  selectedTransferAccount.value = account
  showAccountTransferModal.value = true
}

const handleAccountTransfer = async (payload: { toAccountId: string; amount: number; note?: string }) => {
  showAccountTransferModal.value = false
  try {
    await accountsApi.transfer(selectedTransferAccount.value.id, payload)
    await loadDashboard()
  } catch (err) {
    console.error('Error transferring between accounts:', err)
    reopenWithError(err, t('dashboard.errors.save'), () => (showAccountTransferModal.value = true))
  }
}

onMounted(() => {
  loadHouseholdMembers()
  loadDashboard()
})
</script>

<template>
  <div class="dashboard-container">
    <!-- Loading state -->
    <div v-if="loading" class="loading-container">
      <div class="spinner"></div>
      <p>{{ t('common.loading') || t('dashboardPage.loading') }}</p>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error-container">
      <div class="error-message">
        <i class="mdi mdi-alert-circle"></i>
        {{ error }}
      </div>
      <KButton @click="loadDashboard">{{ t('common.retry') }}</KButton>
    </div>

    <!-- Main content -->
    <div v-else class="dashboard-content">
      <!-- Page Header -->
      <DashboardHero
        :available="heroAvailable"
        :next-payday="heroNextPayday"
        :tier="heroPlan.tier"
        :plan-name="heroPlan.name"
        :show-deposit="!hasAutomaticPaycheck"
        @deposit="openDepositPaycheckModal"
      />

      <InvitationBanner />

      <!-- First steps: guides a new user through the setup, checking itself from the dashboard data -->
      <GettingStarted
        :accounts="accounts"
        :envelopes="envelopes"
        :jobs="jobs"
        @add-account="openAddAccountModal"
        @edit-balance="openAccountBalanceModal($event)"
        @add-job="openAddJobModal('')"
        @add-envelope="openAddEnvelopeModal($event)"
        @edit-envelope="openEditEnvelopeModal($event)"
        @deposit="openDepositPaycheckModal($event)"
      />

      <PlanningCalendar v-if="canPlan" :bills="calendarBills" :jobs="calendarJobs" />

      <!-- Jump links: the accounts and paychecks sections are long on a dashboard with many accounts -->
      <nav class="section-jump" :aria-label="t('dashboardPage.jumpLabel')">
        <button type="button" @click="jumpTo('section-comptes')">
          <i class="mdi mdi-bank"></i> {{ t('dashboardPage.jump.accounts') }}
        </button>
        <button type="button" @click="jumpTo('section-paie')">
          <i class="mdi mdi-calendar-multiple"></i> {{ t('dashboardPage.jump.paycheck') }}
        </button>
      </nav>

      <!-- Accounts (3/4 of the width) beside the paychecks (1/4) -->
      <div class="comptes-paie-row">
      <!-- Accounts Section -->
      <section id="section-comptes" class="section">
        <div class="section-header">
          <h2 class="section-title">
            <i class="mdi mdi-bank"></i>
            {{ t('dashboardPage.sections.accounts') }}
          </h2>
          <KButton size="sm" icon="mdi-plus" @click="openAddAccountModal">
            {{ t('dashboardPage.actions.addAccount') }}
          </KButton>
        </div>

        <div v-if="accounts.length === 0" class="empty-state">
          <i class="mdi mdi-inbox-outline"></i>
          <p>{{ t('dashboard.noAccounts') }}</p>
          <KButton icon="mdi-plus" @click="openAddAccountModal">{{ t('dashboardPage.actions.createAccount') }}</KButton>
        </div>

        <div v-else class="accounts-list">
          <AccountCardContainer
            v-for="account in accountCards"
            :key="account.id"
            :account="account"
            :envelopes="getAccountEnvelopes(account.id)"
            :history="accountHistory[account.id]"
            :surplus="accountSurpluses.find(s => s.id === account.id)?.amount ?? null"
            :balance-date="account.latestSnapshotDate"
            @add-envelope="openAddEnvelopeModal($event)"
            @select-envelope="openEnvelopeActionModal($event)"
            @edit-envelope="openEditEnvelopeModal($event)"
            @edit-account="openEditAccountModal($event)"
            @edit-balance="openAccountBalanceModal($event)"
            @transfer-account="openAccountTransferModal($event)"
            @view-history="openAccountHistoryModal($event)"
            @cost-sharing="openCostSharing($event)"
            @reorder-envelopes="handleEnvelopeReorder"
          />
        </div>
      </section>

      <!-- Jobs/Paie Section -->
      <section id="section-paie" class="section">
        <div class="section-header">
          <h2 class="section-title">
            <i class="mdi mdi-calendar-multiple"></i>
            {{ t('dashboardPage.sections.paycheck') }}
          </h2>
          <KButton size="sm" icon="mdi-plus-circle" :title="t('dashboardPage.actions.depositPaycheck')" :aria-label="t('dashboardPage.actions.depositPaycheck')" @click="openDepositPaycheckModal" />
        </div>

        <div v-if="jobs.length === 0" class="jobs-grid">
          <button type="button" class="add-job-card" @click="openAddJobModal('')">
            <i class="mdi mdi-plus"></i>
            <strong>{{ t('dashboardPage.jobs.add') }}</strong>
            <span>{{ t('dashboardPage.jobs.addSource') }}</span>
          </button>
        </div>

        <div v-else class="jobs-grid">
          <JobCard
            v-for="job in jobCards"
            :key="job.id"
            :job="job"
            @edit="openEditJobModal($event)"
            @deposit="openDepositPaycheckModal($event)"
            @adjust="openAdjustModal($event)"
            @set-main-job="handleSetMainJob($event)"
            @edit-rule="openRuleModal"
          />
          <button type="button" class="add-job-card" @click="openAddJobModal('')">
            <i class="mdi mdi-plus"></i>
            <strong>{{ t('dashboardPage.jobs.add') }}</strong>
            <span>{{ t('dashboardPage.jobs.addSource') }}</span>
          </button>
        </div>
      </section>
      </div>
    </div>

    <!-- Modals -->
    <AccountFormModal
      :isOpen="showAccountModal"
      :submitError="submitError"
      :account="selectedAccount"
      :members="householdMembers"
      :can-share="canShareAccounts"
      :current-user-id="user?.id ?? ''"
      @close="showAccountModal = false"
      @save="handleAccountSave"
      @delete="handleAccountDelete"
    />

    <AccountBalanceModal
      :isOpen="showAccountBalanceModal"
      :submitError="submitError"
      :account="selectedAccountForBalance"
      @close="showAccountBalanceModal = false"
      @save="handleAccountBalanceSave"
    />

    <CostSharingModal
      :is-open="!!costSharingAccount"
      :account="costSharingAccount"
      :name-of="personName"
      @close="costSharingAccount = null"
      @applied="loadDashboard"
    />

    <AccountTransferModal
      :isOpen="showAccountTransferModal"
      :submitError="submitError"
      :account="selectedTransferAccount"
      :accounts="accounts"
      :surplus="accountSurpluses.find(s => s.id === selectedTransferAccount?.id)?.amount ?? null"
      @close="showAccountTransferModal = false"
      @save="handleAccountTransfer"
    />

    <AccountHistoryModal
      :isOpen="showAccountHistoryModal"
      :account="selectedHistoryAccount"
      @close="showAccountHistoryModal = false"
      @changed="loadDashboard"
    />

    <EnvelopeActionModal
      :isOpen="showEnvelopeActionModal"
      :envelope="selectedActionEnvelope"
      @close="showEnvelopeActionModal = false"
      @add="handleEnvelopeAction('add', $event)"
      @pay="handleEnvelopeAction('pay', $event)"
      @transfer="handleEnvelopeAction('transfer', $event)"
      @withdraw="handleEnvelopeAction('withdraw', $event)"
      @edit="showEnvelopeActionModal = false; openEditEnvelopeModal($event)"
    />

    <TransferEnvelopeModal
      :isOpen="showTransferModal"
      :submitError="submitError"
      :source="selectedTransferSource"
      :envelopes="envelopes"
      @close="showTransferModal = false"
      @transfer="handleEnvelopeTransfer"
    />

    <PayBillModal
      :isOpen="showPayBillModal"
      :submitError="submitError"
      :bill="selectedBill"
      :debtOwed="selectedDebtOwed"
      :title="isDebtPayment ? t('envelopes.payModal.titleDebt') : t('envelopes.payModal.title')"
      @close="showPayBillModal = false"
      @pay="handleBillPay"
    />

    <RuleQuickEditModal
      :isOpen="showRuleModal"
      :submitError="submitError"
      :job="selectedRule?.job"
      :rule="selectedRuleData"
      :envelope="selectedRuleEnvelope"
      :otherSourcesCount="selectedRuleOtherSources"
      :computedAmount="selectedRule?.amount ?? null"
      @close="showRuleModal = false"
      @edit-envelope="openRuleEnvelope"
      @save="handleRuleSave"
      @remove="handleRuleRemove"
    />

    <WithdrawEnvelopeModal
      :isOpen="showWithdrawModal"
      :submitError="submitError"
      :source="selectedWithdrawSource"
      :perPaycheck="envelopePerPaycheck"
      @close="showWithdrawModal = false"
      @withdraw="handleEnvelopeWithdraw"
    />

    <AddFundsModal
      :isOpen="showAddFundsModal"
      :submitError="submitError"
      :envelope="selectedAddFundsEnvelope"
      :perPaycheck="envelopePerPaycheck"
      @close="showAddFundsModal = false"
      @add="handleEnvelopeAddFunds"
    />

    <EnvelopeFormModal
      :isOpen="showEnvelopeModal"
      :submitError="submitError"
      :envelope="selectedEnvelope"
      :accountId="currentAccountIdForEnvelope"
      :availableAccounts="accounts"
      :availableEnvelopes="envelopes"
      :plans="jobs"
      @close="showEnvelopeModal = false"
      @save="handleEnvelopeSave"
      @delete="handleEnvelopeDelete"
    />

    <AdjustPaycheckModal
      :isOpen="showAdjustModal"
      :paycheck="selectedAdjustEvent"
      :submitError="submitError"
      @close="showAdjustModal = false"
      @save="handleAdjustSave"
    />

    <JobFormModal
      :isOpen="showJobModal"
      :submitError="submitError"
      :job="selectedJob"
      :accountId="currentAccountIdForJob"
      @close="showJobModal = false"
      @save="handleJobSave"
      @delete="handleJobDelete"
    />

    <DepositPaycheckModal
      :isOpen="showDepositModal"
      :submitError="submitError"
      :job="selectedJobForDeposit"
      :jobs="jobs"
      :upcomingBills="upcomingBills"
      @close="showDepositModal = false"
      @job-change="loadUpcomingBills"
      @save="handleDepositPaycheck"
    />
  </div>
</template>

<style scoped>

.dashboard-container {
  background: var(--tint);
  min-height: calc(100vh - var(--v-layout-top, 0px));
  padding: 2rem;
  padding-top: 1rem;
  max-width: 1400px;
  margin: 0 auto;
}

/* Loading State */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 1rem;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Error State */
.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 1rem;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem;
  background: #fee2e2;
  color: #991b1b;
  border-radius: 8px;
  font-weight: 600;
}

.error-message i {
  font-size: 1.5rem;
}

/* Main Content */
.dashboard-content {
  width: 100%;
}

.section {
  margin-bottom: 3rem;
  /* Leaves room under the fixed navbar when a jump link scrolls to the section */
  scroll-margin-top: 8rem;
}

/* Sticky jump links: one tap from anywhere on the page to the accounts or the paychecks */
.section-jump {
  position: sticky;
  top: 4.25rem;
  z-index: 5;
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem 0;
  margin-bottom: 1rem;
  background: var(--tint);
}

.section-jump button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 999px;
  background: white;
  color: var(--text-primary);
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: color var(--transition-fast), border-color var(--transition-fast);
}

.section-jump button:hover {
  border-color: var(--primary-border);
  color: var(--primary);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.section-title {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #1e3a8a;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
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

/* Accounts take 3/4 of the width and paychecks 1/4; stacked on narrow screens */
.comptes-paie-row {
  display: grid;
  grid-template-columns: 3fr 1fr;
  gap: 1.5rem;
  align-items: start;
}

.comptes-paie-row > .section {
  min-width: 0;
}

#section-paie .section-header {
  flex-wrap: nowrap;
}

/* The paycheck column is narrow, so its job cards stack */
.comptes-paie-row .jobs-grid {
  grid-template-columns: minmax(0, 1fr);
}

.accounts-list {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* Below 1024px (tablets, unfolded foldables) the paycheck column is too narrow beside accounts */
@media (max-width: 1024px) {
  .comptes-paie-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Jobs Grid */
.jobs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;
}

/* A white card with a gradient border, the landing's trick: the whole card is the button */
.add-job-card {
  width: 100%;
  border: 2px solid transparent;
  border-radius: var(--radius-xl);
  background: linear-gradient(#ffffff, #ffffff) padding-box, var(--gradient) border-box;
  padding: 1.75rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  text-align: center;
  font: inherit;
  box-shadow: var(--shadow-sm);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
  cursor: pointer;
}

.add-job-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-xl);
}

.add-job-card strong {
  color: var(--text-primary);
  font-size: 1rem;
  font-weight: 700;
}

.add-job-card span {
  color: var(--text-muted);
  font-size: 0.875rem;
}

.add-job-card i {
  width: 3rem;
  height: 3rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--gradient);
  color: #ffffff;
  font-size: 1.5rem;
  margin-bottom: 0.5rem;
  box-shadow: var(--shadow-primary);
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 3rem 2rem;
  background: white;
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sm);
}

.empty-state i {
  width: 4rem;
  height: 4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 2rem;
  margin-bottom: 1rem;
}

.empty-state p {
  color: var(--text-muted);
  margin-bottom: 1.5rem;
}

/* Responsive */
@media (max-width: 640px) {
  .dashboard-container {
    padding: 1rem;
  }

  .jobs-grid {
    grid-template-columns: 1fr;
  }

  .section-title {
    font-size: 1.25rem;
  }
}
</style>
