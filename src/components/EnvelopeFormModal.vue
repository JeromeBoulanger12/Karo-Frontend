<script setup lang="ts">
import { ref, computed, watch, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { isCreditAccount } from '../utils/accounts'
import { isBillPurpose } from '../utils/envelopes'
import { hasFeature } from '../utils/plans'
import HelpTip from './HelpTip.vue'

/*
 * Envelope form as a step-by-step wizard: one question per step (what, how much and when, how the bill is paid,
 * which paycheck fills it, summary). Same data and same "save" payload as before; only the way to enter it changed.
 * Creating walks the steps in order; editing can jump to any step and save at any time.
 */

// Colour and arrangement of envelopes are paid features: the palette is locked on the free plan
const subscriptionFeatures = inject('subscriptionFeatures', ref({ features: [] as string[] }))
const canCustomize = computed(() => hasFeature(subscriptionFeatures.value, 'EnvelopeCustomization'))
// Karo paying the bill by itself on its due date
const canAutoPay = computed(() => hasFeature(subscriptionFeatures.value, 'BillAutoPay'))
// Sharing with household members needs a plan with members (Couple); without it the option is not offered
const canShareWithMembers = computed(() => hasFeature(subscriptionFeatures.value, 'Members'))
const colorChoices = ['#1F7A4D', '#2563EB', '#D97706', '#DC2626', '#7C3AED', '#DB2777', '#0891B2', '#64748B']

type PlanAllocationType = 'BillProrated' | 'GoalProrated' | 'Automatic' | 'FixedAmount' | 'Percentage'

// A rule this envelope gets from a plan: each paycheck of that plan adds its share
interface PlanRuleLine {
  planId: string | null
  allocationType: PlanAllocationType
  fixedAmount: number | null
  percentage: number | null
}

interface FormData {
  name: string
  homeAccountId: string
  purpose: string
  targetAmount?: number
  targetDate?: string
  scheduleType?: string
  dayOfMonth?: number
  paymentDates?: string[]
  isAutomaticWithdrawal?: boolean
  withdrawalFrequency?: string
  linkedEnvelopeId?: string
  // Debt envelopes: the credit card they pay down
  targetAccountId?: string
  sharedPercentage?: number
  isShared?: boolean
  // One line per distribution plan that feeds this envelope
  planRules: PlanRuleLine[]
  // Bills: paid from the envelope on the due date when its balance covers the target
  billAutoPay?: boolean
  color?: string | null
}

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  envelope?: any | null
  accountId: string
  availableAccounts?: any[]
  availableEnvelopes?: any[]
  plans?: any[]
}>(), {
  isOpen: false,
  submitError: '',
  envelope: null,
  availableAccounts: () => [],
  availableEnvelopes: () => [],
  plans: () => []
})

const emit = defineEmits<{
  close: []
  save: [data: FormData]
  delete: [envelopeId: string]
}>()

const { t, locale } = useI18n()

const emptyForm = (): FormData => ({
  name: '',
  homeAccountId: props.accountId,
  purpose: 'Bill',
  isAutomaticWithdrawal: false,
  isShared: false,
  billAutoPay: false,
  planRules: [],
  color: null
})

const formData = ref<FormData>(emptyForm())

const validationError = ref<string>('')
const newPaymentDate = ref<string>('')

// ---------- Loading ----------

// The list endpoint only returns the bill schedule as JSON (billPaymentScheduleJson);
// the single-envelope fields (scheduleType, dayOfMonth, paymentDates) are only set on detail
const parseBillSchedule = (envelope: any) => {
  if (envelope?.scheduleType) return envelope
  if (!envelope?.billPaymentScheduleJson) return {}
  try {
    return JSON.parse(envelope.billPaymentScheduleJson)
  } catch {
    return {}
  }
}

// The rules this envelope already has, one per plan that feeds it
const ruleLinesFromPlans = (): PlanRuleLine[] => {
  const envelopeId = props.envelope?.id
  if (!envelopeId) return []
  return props.plans.flatMap((plan: any) =>
    (plan.rules ?? [])
      .filter((r: any) => r.envelopeId === envelopeId)
      .map((r: any) => ({
        planId: plan.id as string,
        allocationType: r.allocationType as PlanAllocationType,
        fixedAmount: r.fixedAmount?.amount ?? null,
        percentage: r.percentageValue ?? null
      }))
  )
}

const loadFormFromEnvelope = () => {
  const envelope = props.envelope
  if (!envelope?.id) {
    formData.value = emptyForm()
    return
  }
  const schedule = parseBillSchedule(envelope)
  formData.value = {
    name: envelope.name || '',
    homeAccountId: envelope.homeAccountId || props.accountId,
    purpose: envelope.purpose || 'SavingsGoal',
    targetAmount: envelope.targetAmount?.amount,
    targetDate: envelope.targetDate,
    scheduleType: schedule.scheduleType,
    dayOfMonth: schedule.dayOfMonth,
    // Payment dates come back as ISO timestamps; the date inputs expect YYYY-MM-DD.
    // A bi-weekly bill comes back with its first date as anchorDate, which the form keeps as its only payment date.
    paymentDates: (schedule.paymentDates || (schedule.anchorDate ? [schedule.anchorDate] : [])).map((d: string) => d.slice(0, 10)),
    isAutomaticWithdrawal: envelope.isAutomaticWithdrawal || false,
    withdrawalFrequency: envelope.withdrawalFrequency,
    linkedEnvelopeId: envelope.linkedEnvelopeId,
    targetAccountId: envelope.targetAccountId,
    sharedPercentage: envelope.sharedPercentage,
    isShared: envelope.isShared || false,
    billAutoPay: envelope.billAutoPay || false,
    planRules: ruleLinesFromPlans(),
    color: envelope.color ?? null
  }
}

// Reload the form each time the modal opens: reopening the same envelope object does not change the prop,
// so a watch on props.envelope would miss it. After a failed save the form keeps what the user typed.
watch(() => props.isOpen, (open) => {
  if (!open) return
  if (!props.submitError) {
    loadFormFromEnvelope()
    stepIndex.value = 0
    furthestStep.value = isEditing.value ? steps.value.length - 1 : 0
    fundingPrepared.value = isEditing.value
  }
  validationError.value = ''
})

// ---------- What the envelope is ----------

const isEditing = computed(() => !!props.envelope?.id)
const hasBillSchedule = computed(() => isBillPurpose(formData.value.purpose))
const isDebtPurpose = computed(() => formData.value.purpose === 'DebtPayment')
const isSavingsGoal = computed(() => formData.value.purpose === 'SavingsGoal')
// Irregular pay has no paydays to count before the goal's date
const isIrregularPlan = (planId: string | null) =>
  props.plans.find((plan: any) => plan.id === planId)?.recurrencePattern?.frequency === 'Irregular'
// Only credit cards other than the account the money comes from can be paid down
const debtAccounts = computed(() =>
  props.availableAccounts.filter(a => isCreditAccount(a.type) && a.id !== formData.value.homeAccountId)
)
const isAnnualSchedule = computed(() => formData.value.scheduleType === 'AnnualScheduled')
const isBiWeeklySchedule = computed(() => formData.value.scheduleType === 'BiWeekly')
// A bi-weekly bill has one first payment date; the others follow every 14 days
const firstPaymentDate = computed({
  get: () => formData.value.paymentDates?.[0] ?? '',
  set: (value: string) => { formData.value.paymentDates = value ? [value] : [] }
})

// Types as tiles: icon, colour and an example, so the right one is obvious
const purposes = [
  { value: 'Bill', icon: 'mdi-file-document-outline', color: '#2563eb', tint: '#dbeafe' },
  { value: 'Mortgage', icon: 'mdi-home-outline', color: '#0891b2', tint: '#cffafe' },
  { value: 'SavingsGoal', icon: 'mdi-flag-checkered', color: '#7c3aed', tint: '#ede9fe' },
  { value: 'WeeklyExpenses', icon: 'mdi-cart-outline', color: '#d97706', tint: '#fef3c7' },
  { value: 'GeneralReserve', icon: 'mdi-piggy-bank-outline', color: '#059669', tint: '#d1fae5' },
  { value: 'DebtPayment', icon: 'mdi-credit-card-outline', color: '#db2777', tint: '#fce7f3' }
]

// ---------- How much and when ----------

const billScheduleTypes = [
  { value: 'Monthly', icon: 'mdi-calendar-month-outline' },
  { value: 'BiWeekly', icon: 'mdi-calendar-sync-outline' },
  { value: 'AnnualScheduled', icon: 'mdi-calendar-star' }
]

const addPaymentDate = () => {
  if (!newPaymentDate.value) return
  formData.value.paymentDates = [...(formData.value.paymentDates ?? []), newPaymentDate.value].sort()
  newPaymentDate.value = ''
}

const removePaymentDate = (index: number) => {
  formData.value.paymentDates?.splice(index, 1)
}

const money = (amount?: number | null) =>
  amount == null || Number.isNaN(amount)
    ? '—'
    : new Intl.NumberFormat(locale.value === 'en' ? 'en-CA' : 'fr-CA', { style: 'currency', currency: 'CAD' }).format(amount)

const formatDate = (value?: string | null) =>
  value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(locale.value === 'en' ? 'en-CA' : 'fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

// One sentence that says back what the user chose: "120 $ on the 15th of every month"
const scheduleSummary = computed(() => {
  const f = formData.value
  if (!hasBillSchedule.value || !f.scheduleType) return ''
  const amount = money(f.targetAmount)
  if (f.scheduleType === 'Monthly') {
    return f.dayOfMonth ? t('envelopeWizard.summary.monthly', { amount, day: f.dayOfMonth }) : ''
  }
  if (f.scheduleType === 'BiWeekly') {
    return firstPaymentDate.value ? t('envelopeWizard.summary.biWeekly', { amount, date: formatDate(firstPaymentDate.value) }) : ''
  }
  const count = f.paymentDates?.length ?? 0
  return count ? t('envelopeWizard.summary.annual', { amount, count }, count) : ''
})

// ---------- How the bill is paid ----------

type PayMethod = 'karo' | 'bank' | 'manual'

// The three ways a bill leaves the account, as one choice instead of two unrelated checkboxes
const payMethod = computed<PayMethod>({
  get: () => (formData.value.billAutoPay ? 'karo' : formData.value.isAutomaticWithdrawal ? 'bank' : 'manual'),
  set: (method) => {
    formData.value.billAutoPay = method === 'karo'
    formData.value.isAutomaticWithdrawal = method === 'bank'
    if (method === 'bank' && !formData.value.withdrawalFrequency) {
      // The bank takes it as often as the bill comes
      const fromSchedule: Record<string, string> = { Monthly: 'Monthly', BiWeekly: 'BiWeekly', AnnualScheduled: 'Annual' }
      formData.value.withdrawalFrequency = fromSchedule[formData.value.scheduleType ?? ''] ?? 'Monthly'
    }
    // An "automatic" share only makes sense with a withdrawal
    if (method !== 'bank') {
      formData.value.planRules.forEach(line => {
        if (line.allocationType === 'Automatic') line.allocationType = recommendedType.value
      })
    }
  }
})

const payMethods = computed(() => [
  { value: 'karo' as PayMethod, icon: 'mdi-lightning-bolt-outline', paid: true },
  { value: 'bank' as PayMethod, icon: 'mdi-bank-transfer-out', paid: false },
  { value: 'manual' as PayMethod, icon: 'mdi-hand-coin-outline', paid: false }
])

const withdrawalFrequencies = ['Weekly', 'BiWeekly', 'Monthly', 'Quarterly', 'SemiAnnual', 'Annual']
const showAdvancedWithdrawal = ref(false)

// A debt envelope is paid with the pay button, so the options that move money on their own do not apply
watch(isDebtPurpose, (isDebt) => {
  if (!isDebt) return
  formData.value.isAutomaticWithdrawal = false
  formData.value.linkedEnvelopeId = undefined
  formData.value.planRules.forEach((line) => {
    if (line.allocationType === 'BillProrated' || line.allocationType === 'GoalProrated' || line.allocationType === 'Automatic') {
      line.allocationType = 'FixedAmount'
    }
  })
})

// ---------- Which paycheck fills it ----------

// What Karo would pick: the bill or goal share it computes, or the withdrawal amount
const recommendedType = computed<PlanAllocationType>(() => {
  if (formData.value.isAutomaticWithdrawal && !isDebtPurpose.value) return 'Automatic'
  if (hasBillSchedule.value) return 'BillProrated'
  if (isSavingsGoal.value && formData.value.targetAmount && formData.value.targetDate) return 'GoalProrated'
  return 'FixedAmount'
})

// Allocation types that fit this envelope: proration is for bills and savings goals, automatic only with an
// automatic withdrawal (never for a debt, which is paid by hand)
const allocationTypes = computed<PlanAllocationType[]>(() => {
  const hasAutomaticLine = formData.value.planRules.some(line => line.allocationType === 'Automatic')
  const types: PlanAllocationType[] = []
  if (hasBillSchedule.value) types.push('BillProrated')
  if (isSavingsGoal.value) types.push('GoalProrated')
  if ((formData.value.isAutomaticWithdrawal && !isDebtPurpose.value) || hasAutomaticLine) types.push('Automatic')
  types.push('FixedAmount', 'Percentage')
  // The recommended one first
  return [...types].sort((a, b) => Number(b === recommendedType.value) - Number(a === recommendedType.value))
})

const isExclusive = (type: PlanAllocationType) => type === 'BillProrated' || type === 'GoalProrated' || type === 'Automatic'

// The main job first, then the others
const defaultPlanId = () => {
  const used = new Set(formData.value.planRules.map(line => line.planId))
  const free = props.plans.filter((plan: any) => !used.has(plan.id))
  return (free.find((plan: any) => plan.isMainJob) ?? free[0])?.id ?? null
}

// A bill split between paychecks (joint account): every line is a bill share, each paying its part of the bill
const isSharedBill = computed(() =>
  formData.value.planRules.length > 0 && formData.value.planRules.every(line => line.allocationType === 'BillProrated'))

const addPlanRule = () => {
  // A second paycheck adds a fixed amount or a percentage; a computed share must be the only source, except a bill
  // share, which a second paycheck can split (each pays a part of the bill)
  const type = formData.value.planRules.length === 0 ? recommendedType.value
    : isSharedBill.value ? 'BillProrated'
      : 'FixedAmount'
  formData.value.planRules.push({ planId: defaultPlanId(), allocationType: type, fixedAmount: null, percentage: null })
}

const removePlanRule = (index: number) => {
  formData.value.planRules.splice(index, 1)
  // A bill share left alone pays the whole bill again
  if (formData.value.planRules.length === 1 && formData.value.planRules[0].allocationType === 'BillProrated')
    formData.value.planRules[0].percentage = null
}

const canAddAnotherPlan = computed(() =>
  formData.value.planRules.length < props.plans.length &&
  (isSharedBill.value || !formData.value.planRules.some(line => isExclusive(line.allocationType)))
)

// The types a line can take: the first any; the others a fixed amount or a percentage, or a bill share to split a bill
const typesForLine = (index: number) =>
  allocationTypes.value.filter(type => index === 0 || !isExclusive(type) || (type === 'BillProrated' && isSharedBill.value))

// A new envelope gets the main job with the recommended share the first time the step opens
const fundingPrepared = ref(false)
const prepareFunding = () => {
  if (fundingPrepared.value) return
  fundingPrepared.value = true
  if (!isEditing.value && formData.value.planRules.length === 0 && props.plans.length > 0) addPlanRule()
}

const planName = (planId: string | null) => props.plans.find((plan: any) => plan.id === planId)?.name ?? ''

// ---------- Steps ----------

type StepId = 'what' | 'when' | 'pay' | 'fund' | 'review'

// The payment question is only asked for bills; a debt is always paid by hand
const steps = computed<StepId[]>(() => {
  const list: StepId[] = ['what', 'when']
  if (hasBillSchedule.value) list.push('pay')
  list.push('fund', 'review')
  return list
})

const stepIndex = ref(0)
const furthestStep = ref(0)
const currentStep = computed<StepId>(() => steps.value[Math.min(stepIndex.value, steps.value.length - 1)])
const isLastStep = computed(() => stepIndex.value >= steps.value.length - 1)

// What each step checks before moving on; the summary checks everything
const validateStep = (step: StepId): string => {
  const f = formData.value
  if (step === 'what') {
    if (!f.name || !f.name.trim()) return t('envelopeForm.errors.nameRequired')
  }
  if (step === 'when') {
    if (hasBillSchedule.value && !(f.targetAmount && f.targetAmount > 0)) return t('envelopeForm.errors.billAmountRequired')
    if (hasBillSchedule.value && !f.scheduleType) return t('envelopeForm.errors.billScheduleRequired')
    if (hasBillSchedule.value && f.scheduleType === 'Monthly' && !(f.dayOfMonth && f.dayOfMonth >= 1 && f.dayOfMonth <= 31)) {
      return t('envelopeWizard.errors.dayRequired')
    }
    if (hasBillSchedule.value && isBiWeeklySchedule.value && !firstPaymentDate.value) return t('envelopeForm.errors.biWeeklyDateRequired')
    if (hasBillSchedule.value && isAnnualSchedule.value && (f.paymentDates?.length ?? 0) === 0) return t('envelopeForm.errors.annualDatesRequired')
    if (isDebtPurpose.value && !f.targetAccountId) return t('envelopeForm.errors.debtCardRequired')
  }
  if (step === 'pay' || step === 'when') {
    if (f.isAutomaticWithdrawal && !f.withdrawalFrequency) return t('envelopeForm.errors.withdrawalFrequencyRequired')
  }
  if (step === 'fund') {
    const lines = f.planRules
    if (lines.some(line => !line.planId)) return t('envelopeForm.errors.planRequired')
    if (new Set(lines.map(line => line.planId)).size !== lines.length) return t('envelopeForm.errors.duplicatePlan')
    // A bill share, goal share or automatic withdrawal is computed from the whole target: it cannot share the envelope,
    // except bill shares splitting a bill, each with its part (100 % in all at most)
    if (lines.length > 1 && isSharedBill.value) {
      if (lines.some(line => !(line.percentage && line.percentage > 0 && line.percentage <= 100))) return t('envelopeForm.errors.billPartRequired')
      if (lines.reduce((sum, line) => sum + Number(line.percentage), 0) > 100) return t('envelopeForm.errors.billPartsOver')
    } else if (lines.some(line => isExclusive(line.allocationType)) && lines.length > 1) {
      return t('envelopeForm.errors.exclusivePlan')
    }
    for (const line of lines) {
      if (line.allocationType === 'BillProrated' && !hasBillSchedule.value) return t('envelopes.form.errorBillOnly')
      if (line.allocationType === 'GoalProrated') {
        if (!isSavingsGoal.value) return t('envelopes.form.errorGoalOnly')
        if (!(f.targetAmount && f.targetAmount > 0) || !f.targetDate) return t('envelopes.form.errorGoalNeedsTarget')
        if (isIrregularPlan(line.planId)) return t('envelopes.form.errorGoalIrregular')
      }
      if (line.allocationType === 'Automatic' && !f.isAutomaticWithdrawal) return t('envelopes.form.errorAutomaticNeedsOption')
      if (line.allocationType === 'FixedAmount' && !(line.fixedAmount && line.fixedAmount > 0)) return t('envelopes.form.errorFixedPositive')
      if (line.allocationType === 'Percentage' && !(line.percentage && line.percentage > 0 && line.percentage <= 100)) {
        return t('envelopes.form.errorPercentageRange')
      }
    }
  }
  return ''
}

const goTo = (index: number) => {
  validationError.value = ''
  stepIndex.value = index
  furthestStep.value = Math.max(furthestStep.value, index)
  if (steps.value[index] === 'fund') prepareFunding()
}

const next = () => {
  const error = validateStep(currentStep.value)
  if (error) {
    validationError.value = error
    return
  }
  goTo(stepIndex.value + 1)
}

const back = () => goTo(Math.max(0, stepIndex.value - 1))

// Editing: any step; creating: the steps already reached
const canJumpTo = (index: number) => isEditing.value || index <= furthestStep.value

// Changing the type can add or remove the payment step: keep the user on the same question
watch(steps, (list, previous) => {
  const id = previous?.[stepIndex.value]
  const index = id ? list.indexOf(id) : -1
  if (index >= 0) stepIndex.value = index
  furthestStep.value = Math.min(furthestStep.value, list.length - 1)
})

const handleSubmit = () => {
  validationError.value = ''
  // Check every step; open the first one with a problem
  for (const [index, step] of steps.value.entries()) {
    const error = validateStep(step)
    if (error) {
      stepIndex.value = index
      validationError.value = error
      return
    }
  }

  const f = formData.value
  emit('save', {
    ...f,
    // Only a debt envelope has a card; a card left over from an earlier debt purpose is not sent
    targetAccountId: isDebtPurpose.value ? f.targetAccountId : undefined,
    // Automatic payment only exists for bills: other types keep the value they had
    billAutoPay: hasBillSchedule.value ? f.billAutoPay : (props.envelope?.billAutoPay ?? false)
  })
}

// Deleting also removes the envelope from any distribution plan rules (done by the backend)
const handleDelete = () => {
  if (!props.envelope?.id) return
  const confirmed = window.confirm(t('envelopeForm.confirmDelete', { name: props.envelope.name }))
  if (confirmed) emit('delete', props.envelope.id)
}

const handleClose = () => {
  emit('close')
  validationError.value = ''
  newPaymentDate.value = ''
  showAdvancedWithdrawal.value = false
  formData.value = emptyForm()
}

// ---------- Summary ----------

const purposeLabel = computed(() => t(`envelopeForm.purposes.${formData.value.purpose}`))
const payLine = computed(() => {
  if (isDebtPurpose.value) return t('envelopeWizard.review.payDebt')
  if (!hasBillSchedule.value) {
    return formData.value.isAutomaticWithdrawal
      ? t('envelopeWizard.review.payBank', { frequency: t(`envelopeForm.withdrawalFrequencies.${formData.value.withdrawalFrequency}`) })
      : ''
  }
  if (payMethod.value === 'karo') return t('envelopeWizard.review.payKaro')
  if (payMethod.value === 'bank') {
    return t('envelopeWizard.review.payBank', { frequency: t(`envelopeForm.withdrawalFrequencies.${formData.value.withdrawalFrequency}`) })
  }
  return t('envelopeWizard.review.payManual')
})
const fundLines = computed(() =>
  formData.value.planRules.map(line => {
    const how = line.allocationType === 'FixedAmount'
      ? money(line.fixedAmount)
      : line.allocationType === 'Percentage'
        ? `${line.percentage ?? 0} %`
        : line.allocationType === 'BillProrated' && line.percentage
          ? t('envelopeWizard.fund.billPart', { percent: line.percentage })
          : t(`envelopeWizard.fund.types.${line.allocationType}.short`)
    return t('envelopeWizard.review.fundLine', { plan: planName(line.planId), how })
  })
)
const amountLine = computed(() => {
  const f = formData.value
  if (hasBillSchedule.value) return scheduleSummary.value
  if (isDebtPurpose.value) {
    const card = debtAccounts.value.find(a => a.id === f.targetAccountId)?.name ?? ''
    return t('envelopeWizard.review.debt', { card, amount: money(f.targetAmount) })
  }
  if (f.targetAmount) {
    return f.targetDate
      ? t('envelopeWizard.review.goalWithDate', { amount: money(f.targetAmount), date: formatDate(f.targetDate) })
      : t('envelopeWizard.review.goal', { amount: money(f.targetAmount) })
  }
  return t('envelopeWizard.review.noTarget')
})
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="handleClose">
    <div class="modal wizard" @click.stop>
      <div class="modal-header">
        <h2>{{ isEditing ? t('envelopeForm.title.edit') : t('envelopeForm.title.add') }}</h2>
        <button class="modal-close" :aria-label="t('envelopeWizard.close')" @click="handleClose">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <!-- Progress: one pill per step -->
      <ol class="stepper" :aria-label="t('envelopeWizard.progress')">
        <li v-for="(step, index) in steps" :key="step" :class="{ done: index < stepIndex, current: index === stepIndex }">
          <button type="button" :disabled="!canJumpTo(index)" :aria-current="index === stepIndex ? 'step' : undefined" @click="goTo(index)">
            <span class="stepper-dot">
              <i v-if="index < stepIndex" class="mdi mdi-check"></i>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="stepper-label">{{ t(`envelopeWizard.steps.${step}`) }}</span>
          </button>
        </li>
      </ol>

      <div class="modal-body">
        <div v-if="validationError" class="error-message" role="alert">
          <i class="mdi mdi-alert-circle-outline"></i>{{ validationError }}
        </div>

        <!-- 1. What is it? -->
        <section v-if="currentStep === 'what'" class="step">
          <h3 class="question">{{ t('envelopeWizard.what.question') }}</h3>
          <div class="tiles">
            <button
              v-for="p in purposes"
              :key="p.value"
              type="button"
              class="tile"
              :class="{ selected: formData.purpose === p.value }"
              :aria-pressed="formData.purpose === p.value"
              @click="formData.purpose = p.value"
            >
              <span class="tile-icon" :style="{ background: p.tint, color: p.color }"><i :class="['mdi', p.icon]"></i></span>
              <span class="tile-text">
                <strong>{{ t(`envelopeForm.purposes.${p.value}`) }}</strong>
                <small>{{ t(`envelopeWizard.what.examples.${p.value}`) }}</small>
              </span>
              <i v-if="formData.purpose === p.value" class="mdi mdi-check-circle tile-check"></i>
            </button>
          </div>

          <label class="field">
            <span class="field-label">{{ t('envelopeWizard.what.name') }}</span>
            <input v-model="formData.name" type="text" :placeholder="t(`envelopeWizard.what.placeholders.${formData.purpose}`)" />
          </label>

          <div class="field">
            <span class="field-label">{{ t('envelopeForm.color.label') }}</span>
            <div v-if="canCustomize" class="color-choices">
              <button
                type="button"
                class="color-swatch color-none"
                :class="{ selected: !formData.color }"
                :title="t('envelopeForm.color.none')"
                @click="formData.color = null"
              >×</button>
              <button
                v-for="choice in colorChoices"
                :key="choice"
                type="button"
                class="color-swatch"
                :class="{ selected: formData.color === choice }"
                :style="{ background: choice }"
                :title="choice"
                @click="formData.color = choice"
              ></button>
            </div>
            <p v-else class="hint">{{ t('envelopeForm.color.paidHint') }}</p>
          </div>
        </section>

        <!-- 2. How much and when? -->
        <section v-else-if="currentStep === 'when'" class="step">
          <!-- Bills and housing: amount, how often, which day -->
          <template v-if="hasBillSchedule">
            <h3 class="question">{{ t('envelopeWizard.when.billQuestion') }}</h3>
            <label class="field">
              <span class="field-label">{{ t('envelopeWizard.when.billAmount') }}</span>
              <span class="money-input"><input v-model.number="formData.targetAmount" type="number" step="0.01" min="0" placeholder="0,00" /><span>$</span></span>
            </label>

            <div class="field">
              <span class="field-label">{{ t('envelopeWizard.when.howOften') }}</span>
              <div class="segmented">
                <button
                  v-for="type in billScheduleTypes"
                  :key="type.value"
                  type="button"
                  :class="{ selected: formData.scheduleType === type.value }"
                  :aria-pressed="formData.scheduleType === type.value"
                  @click="formData.scheduleType = type.value"
                >
                  <i :class="['mdi', type.icon]"></i>{{ t(`envelopeWizard.when.schedules.${type.value}`) }}
                </button>
              </div>
            </div>

            <label v-if="formData.scheduleType === 'Monthly'" class="field">
              <span class="field-label">{{ t('envelopeWizard.when.whichDay') }}</span>
              <span class="day-input">
                <span>{{ t('envelopeWizard.when.dayPrefix') }}</span>
                <input v-model.number="formData.dayOfMonth" type="number" min="1" max="31" placeholder="15" />
                <span>{{ t('envelopeWizard.when.daySuffix') }}</span>
              </span>
            </label>

            <label v-if="isBiWeeklySchedule" class="field">
              <span class="field-label">{{ t('envelopeWizard.when.nextDate') }}</span>
              <input v-model="firstPaymentDate" type="date" />
              <small class="hint">{{ t('envelopeWizard.when.nextDateHint') }}</small>
            </label>

            <div v-if="isAnnualSchedule" class="field">
              <span class="field-label">{{ t('envelopeWizard.when.dates') }}</span>
              <div v-if="formData.paymentDates?.length" class="date-chips">
                <span v-for="(date, idx) in formData.paymentDates" :key="date + idx" class="date-chip">
                  {{ formatDate(date) }}
                  <button type="button" :aria-label="t('common.delete')" @click="removePaymentDate(idx)">×</button>
                </span>
              </div>
              <div class="date-add">
                <input v-model="newPaymentDate" type="date" />
                <button type="button" class="btn-secondary" :disabled="!newPaymentDate" @click="addPaymentDate">
                  <i class="mdi mdi-plus"></i>{{ t('envelopeForm.bill.addPaymentDate') }}
                </button>
              </div>
            </div>

            <p v-if="scheduleSummary" class="summary-line"><i class="mdi mdi-calendar-check"></i>{{ scheduleSummary }}</p>
          </template>

          <!-- Debt: which card, how much -->
          <template v-else-if="isDebtPurpose">
            <h3 class="question">{{ t('envelopeWizard.when.debtQuestion') }}</h3>
            <label class="field">
              <span class="field-label">{{ t('envelopeForm.debtCard.label') }}</span>
              <select v-model="formData.targetAccountId">
                <option :value="undefined" disabled>{{ t('envelopeForm.debtCard.choose') }}</option>
                <option v-for="acc in debtAccounts" :key="acc.id" :value="acc.id">{{ acc.name }}</option>
              </select>
              <small v-if="debtAccounts.length === 0" class="hint">{{ t('envelopeForm.debtCard.none') }}</small>
            </label>
            <label class="field">
              <span class="field-label">{{ t('envelopeForm.debt.amount') }}</span>
              <span class="money-input"><input v-model.number="formData.targetAmount" type="number" step="0.01" min="0" placeholder="0,00" /><span>$</span></span>
            </label>
            <label class="field">
              <span class="field-label">{{ t('envelopeWizard.when.debtDate') }}</span>
              <input v-model="formData.targetDate" type="date" />
            </label>
            <p class="info"><i class="mdi mdi-information-outline"></i>{{ t('envelopeWizard.when.debtInfo') }}</p>
          </template>

          <!-- Goals, everyday spending, reserve: an optional target -->
          <template v-else>
            <h3 class="question">{{ isSavingsGoal ? t('envelopeWizard.when.goalQuestion') : t('envelopeWizard.when.otherQuestion') }}</h3>
            <label class="field">
              <span class="field-label">{{ isSavingsGoal ? t('envelopeWizard.when.goalAmount') : t('envelopeWizard.when.otherAmount') }}</span>
              <span class="money-input"><input v-model.number="formData.targetAmount" type="number" step="0.01" min="0" placeholder="0,00" /><span>$</span></span>
            </label>
            <label v-if="isSavingsGoal" class="field">
              <span class="field-label">{{ t('envelopeWizard.when.goalDate') }}</span>
              <input v-model="formData.targetDate" type="date" />
              <small class="hint">{{ t('envelopeWizard.when.goalDateHint') }}</small>
            </label>

            <!-- Rare for these types: an amount the bank takes on its own (a subscription) -->
            <div class="advanced">
              <label class="check">
                <input v-model="formData.isAutomaticWithdrawal" type="checkbox" />
                <span>{{ t('envelopeWizard.when.otherWithdrawal') }} <HelpTip topic="withdrawal" faq="withdrawal" /></span>
              </label>
              <label v-if="formData.isAutomaticWithdrawal" class="field">
                <span class="field-label">{{ t('envelopeForm.withdrawal.frequency') }}</span>
                <select v-model="formData.withdrawalFrequency">
                  <option :value="undefined" disabled>{{ t('envelopeForm.selectPlaceholder') }}</option>
                  <option v-for="freq in withdrawalFrequencies" :key="freq" :value="freq">{{ t(`envelopeForm.withdrawalFrequencies.${freq}`) }}</option>
                </select>
              </label>
            </div>
          </template>
        </section>

        <!-- 3. How is the bill paid? -->
        <section v-else-if="currentStep === 'pay'" class="step">
          <h3 class="question">{{ t('envelopeWizard.pay.question') }}</h3>
          <div class="choices">
            <button
              v-for="method in payMethods"
              :key="method.value"
              type="button"
              class="choice"
              :class="{ selected: payMethod === method.value, locked: method.paid && !canAutoPay }"
              :disabled="method.paid && !canAutoPay"
              :aria-pressed="payMethod === method.value"
              @click="payMethod = method.value"
            >
              <span class="choice-icon"><i :class="['mdi', method.icon]"></i></span>
              <span class="choice-text">
                <strong>
                  {{ t(`envelopeWizard.pay.${method.value}.title`) }}
                  <span v-if="method.paid" class="badge">{{ canAutoPay ? t('envelopeWizard.pay.recommended') : 'Pro' }}</span>
                </strong>
                <small>{{ t(`envelopeWizard.pay.${method.value}.text`) }}</small>
              </span>
              <i class="mdi choice-radio" :class="payMethod === method.value ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'"></i>
            </button>
          </div>
          <p v-if="!canAutoPay" class="hint">{{ t('envelopeWizard.pay.karoPaidHint') }}</p>

          <!-- The bank takes it: how often, and (rarely) where the money goes -->
          <div v-if="payMethod === 'bank'" class="sub-panel">
            <label class="field">
              <span class="field-label">{{ t('envelopeWizard.pay.bankFrequency') }}</span>
              <select v-model="formData.withdrawalFrequency">
                <option v-for="freq in withdrawalFrequencies" :key="freq" :value="freq">{{ t(`envelopeForm.withdrawalFrequencies.${freq}`) }}</option>
              </select>
            </label>
            <button type="button" class="link" @click="showAdvancedWithdrawal = !showAdvancedWithdrawal">
              <i :class="['mdi', showAdvancedWithdrawal ? 'mdi-chevron-up' : 'mdi-chevron-down']"></i>{{ t('envelopeWizard.pay.advanced') }}
            </button>
            <label v-if="showAdvancedWithdrawal" class="field">
              <span class="field-label">{{ t('envelopeForm.withdrawal.linkedEnvelope') }}</span>
              <select v-model="formData.linkedEnvelopeId">
                <option :value="undefined">{{ t('envelopeForm.withdrawal.linkedNone') }}</option>
                <option v-for="env in availableEnvelopes.filter(e => e.id !== envelope?.id)" :key="env.id" :value="env.id">{{ env.name }}</option>
              </select>
            </label>
          </div>
        </section>

        <!-- 4. Which paycheck fills it? -->
        <section v-else-if="currentStep === 'fund'" class="step">
          <h3 class="question">{{ t('envelopeWizard.fund.question') }} <HelpTip topic="funding" faq="allocation" /></h3>

          <p v-if="plans.length === 0" class="info"><i class="mdi mdi-information-outline"></i>{{ t('envelopeWizard.fund.noPlans') }}</p>

          <template v-else>
            <div v-for="(line, index) in formData.planRules" :key="index" class="fund-card">
              <div class="fund-head">
                <label class="field fund-plan">
                  <span class="field-label">{{ t('envelopeWizard.fund.paycheck') }}</span>
                  <select v-model="line.planId">
                    <option :value="null" disabled>{{ t('envelopeForm.selectPlaceholder') }}</option>
                    <option v-for="plan in plans" :key="plan.id" :value="plan.id">{{ plan.name }}{{ plan.isMainJob ? ` · ${t('envelopeWizard.fund.main')}` : '' }}</option>
                  </select>
                </label>
                <button type="button" class="icon-btn" :aria-label="t('envelopeForm.plan.remove')" :title="t('envelopeForm.plan.remove')" @click="removePlanRule(index)">
                  <i class="mdi mdi-trash-can-outline"></i>
                </button>
              </div>

              <span class="field-label">{{ t('envelopeWizard.fund.howMuch') }}</span>
              <div class="options">
                <label
                  v-for="type in typesForLine(index)"
                  :key="type"
                  class="option"
                  :class="{ selected: line.allocationType === type }"
                >
                  <input v-model="line.allocationType" type="radio" :name="`allocation-${index}`" :value="type" />
                  <span class="option-text">
                    <strong>
                      {{ t(`envelopeWizard.fund.types.${type}.title`) }}
                      <span v-if="type === recommendedType && index === 0" class="badge">{{ t('envelopeWizard.pay.recommended') }}</span>
                    </strong>
                    <small>{{ t(`envelopeWizard.fund.types.${type}.text`) }}</small>
                    <span v-if="type === 'FixedAmount' && line.allocationType === 'FixedAmount'" class="money-input small">
                      <input v-model.number="line.fixedAmount" type="number" step="0.01" min="0" placeholder="0,00" /><span>{{ t('envelopeWizard.fund.perPaycheck') }}</span>
                    </span>
                    <span v-if="type === 'Percentage' && line.allocationType === 'Percentage'" class="money-input small">
                      <input v-model.number="line.percentage" type="number" step="0.01" min="0" max="100" placeholder="0" /><span>%</span>
                    </span>
                    <!-- A bill split between paychecks: the part of the bill this paycheck pays -->
                    <span v-if="type === 'BillProrated' && line.allocationType === 'BillProrated' && formData.planRules.length > 1" class="money-input small">
                      <input v-model.number="line.percentage" type="number" step="0.1" min="0" max="100" placeholder="0" /><span>{{ t('envelopeWizard.fund.ofTheBill') }}</span>
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <div class="fund-actions">
              <button v-if="formData.planRules.length === 0" type="button" class="btn-primary" @click="addPlanRule">
                <i class="mdi mdi-cash-plus"></i>{{ t('envelopeWizard.fund.link') }}
              </button>
              <button v-else-if="canAddAnotherPlan" type="button" class="link" @click="addPlanRule">
                <i class="mdi mdi-plus"></i>{{ t('envelopeWizard.fund.another') }}
              </button>
              <small v-if="formData.planRules.length === 0" class="hint">{{ t('envelopeWizard.fund.later') }}</small>
            </div>
          </template>
        </section>

        <!-- 5. Summary -->
        <section v-else class="step">
          <h3 class="question">{{ t('envelopeWizard.review.question') }}</h3>
          <div class="review">
            <div class="review-head">
              <span class="review-dot" :style="{ background: formData.color || '#2563eb' }"></span>
              <div>
                <strong>{{ formData.name || '—' }}</strong>
                <small>{{ purposeLabel }}</small>
              </div>
            </div>
            <ul>
              <li v-if="amountLine"><i class="mdi mdi-calendar-check"></i><span>{{ amountLine }}</span><button type="button" class="link" @click="goTo(steps.indexOf('when'))">{{ t('envelopeWizard.change') }}</button></li>
              <li v-if="payLine"><i class="mdi mdi-cash-check"></i><span>{{ payLine }}</span><button type="button" class="link" @click="goTo(steps.includes('pay') ? steps.indexOf('pay') : steps.indexOf('when'))">{{ t('envelopeWizard.change') }}</button></li>
              <li v-for="line in fundLines" :key="line"><i class="mdi mdi-cash-plus"></i><span>{{ line }}</span><button type="button" class="link" @click="goTo(steps.indexOf('fund'))">{{ t('envelopeWizard.change') }}</button></li>
              <li v-if="fundLines.length === 0"><i class="mdi mdi-cash-remove"></i><span>{{ t('envelopeWizard.review.noFund') }}</span><button type="button" class="link" @click="goTo(steps.indexOf('fund'))">{{ t('envelopeWizard.change') }}</button></li>
            </ul>
          </div>

          <!-- Sharing: only with a plan that has members (Couple) -->
          <div v-if="canShareWithMembers" class="sub-panel">
            <label class="check">
              <input v-model="formData.isShared" type="checkbox" />
              <span>{{ t('envelopeForm.share.checkbox') }}</span>
            </label>
            <label v-if="formData.isShared" class="field">
              <span class="field-label">{{ t('envelopeForm.share.percentage') }}</span>
              <span class="money-input small"><input v-model.number="formData.sharedPercentage" type="number" min="0" max="100" placeholder="0" /><span>%</span></span>
            </label>
          </div>
        </section>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>
      </div>

      <div class="modal-footer">
        <button v-if="isEditing" class="btn-danger" @click="handleDelete">
          <i class="mdi mdi-trash-can-outline"></i>
          {{ t('envelopeForm.delete') }}
        </button>
        <span class="footer-spacer"></span>
        <button v-if="stepIndex > 0" class="btn-secondary" @click="back"><i class="mdi mdi-arrow-left"></i>{{ t('envelopeWizard.back') }}</button>
        <button v-else class="btn-secondary" @click="handleClose">{{ t('common.cancel') }}</button>
        <button v-if="isEditing && !isLastStep" class="btn-secondary" @click="handleSubmit">{{ t('common.save') }}</button>
        <button v-if="!isLastStep" class="btn-primary" @click="next">{{ t('envelopeWizard.next') }}<i class="mdi mdi-arrow-right"></i></button>
        <button v-else class="btn-primary" @click="handleSubmit">
          <i class="mdi mdi-check"></i>{{ isEditing ? t('common.save') : t('envelopeWizard.create') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer and buttons come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 640px;
}

/* Progress */
.stepper {
  display: flex;
  gap: 0.25rem;
  margin: 0;
  padding: 0.9rem 1.25rem;
  list-style: none;
  border-bottom: 1px solid var(--border, #e2e8f0);
  background: #f8faff;
  overflow-x: auto;
}

.stepper li {
  flex: 1;
  min-width: 0;
  position: relative;
}

/* The line between two pills */
.stepper li + li::before {
  content: '';
  position: absolute;
  top: 15px;
  left: -50%;
  right: 50%;
  height: 2px;
  background: #dbe4ff;
}

.stepper li.done + li::before,
.stepper li.current::before {
  background: #93c5fd;
}

.stepper button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  width: 100%;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  cursor: pointer;
}

.stepper button:disabled {
  cursor: default;
}

.stepper-dot {
  /* Above the line that joins the pills */
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #dbe4ff;
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 800;
}

.stepper li.done .stepper-dot {
  background: #dbeafe;
  border-color: #93c5fd;
  color: #1d4ed8;
}

.stepper li.current .stepper-dot {
  background: linear-gradient(135deg, #2563eb, #7c3aed);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.3);
}

.stepper-label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
}

.stepper li.current .stepper-label {
  color: #1e3a8a;
}

/* Steps */
.step {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.question {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--text-primary, #0f172a);
  letter-spacing: -0.01em;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field-label {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--text-secondary, #475569);
}

.hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-muted, #64748b);
}

.info {
  display: flex;
  gap: 0.5rem;
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #eff6ff;
  color: #1e40af;
  font-size: 0.875rem;
  line-height: 1.45;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #fee2e2;
  color: #b91c1c;
  font-size: 0.875rem;
  font-weight: 600;
}

/* Type tiles */
.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
}

.tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0.85rem;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 150ms, box-shadow 150ms, background 150ms;
}

.tile:hover {
  border-color: #93c5fd;
}

.tile.selected {
  border-color: #2563eb;
  background: #f5f8ff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.tile-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 1.3rem;
}

.tile-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tile-text strong {
  font-size: 0.925rem;
  color: #0f172a;
}

.tile-text small {
  font-size: 0.75rem;
  line-height: 1.35;
  color: #64748b;
}

.tile-check {
  position: absolute;
  top: 0.4rem;
  right: 0.5rem;
  color: #2563eb;
  font-size: 1.05rem;
}

/* Amount and day inputs */
.money-input,
.day-input {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.money-input input {
  flex: 1;
  font-size: 1.15rem;
  font-weight: 700;
}

.money-input > span,
.day-input > span {
  color: #475569;
  font-weight: 700;
}

.money-input.small input {
  max-width: 140px;
  flex: none;
  font-size: 1rem;
}

.day-input input {
  flex: 0 0 90px;
  width: 90px;
  text-align: center;
  font-size: 1.15rem;
  font-weight: 700;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.segmented button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.7rem 0.5rem;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  color: #334155;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.segmented button i {
  font-size: 1.3rem;
  color: #64748b;
}

.segmented button.selected {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1e3a8a;
}

.segmented button.selected i {
  color: #2563eb;
}

.summary-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #ecfdf5;
  color: #065f46;
  font-weight: 700;
}

.date-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.date-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.4rem 0.35rem 0.75rem;
  border-radius: 999px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  font-size: 0.85rem;
  font-weight: 600;
}

.date-chip button {
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: #dbeafe;
  color: #1e3a8a;
  cursor: pointer;
}

.date-add {
  display: flex;
  gap: 0.5rem;
}

.date-add input {
  flex: 1;
}

/* Choice cards (how the bill is paid) */
.choices,
.options {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.choice,
.option {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.85rem 1rem;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 150ms, box-shadow 150ms, background 150ms;
}

.choice:hover:not(:disabled),
.option:hover {
  border-color: #93c5fd;
}

.choice.selected,
.option.selected {
  border-color: #2563eb;
  background: #f5f8ff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.choice.locked {
  opacity: 0.6;
  cursor: not-allowed;
}

.choice-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 1.35rem;
}

.choice.selected .choice-icon {
  background: linear-gradient(135deg, #2563eb, #7c3aed);
  color: #ffffff;
}

.choice-text,
.option-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  flex: 1;
  min-width: 0;
}

.choice-text strong,
.option-text strong {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  font-size: 0.95rem;
  color: #0f172a;
}

.choice-text small,
.option-text small {
  font-size: 0.8rem;
  line-height: 1.4;
  color: #64748b;
}

.choice-radio {
  font-size: 1.3rem;
  color: #94a3b8;
}

.choice.selected .choice-radio {
  color: #2563eb;
}

.option input[type='radio'] {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  accent-color: #2563eb;
}

.option .money-input {
  margin-top: 0.4rem;
}

.badge {
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #ede9fe;
  color: #6d28d9;
  font-size: 0.7rem;
  font-weight: 800;
}

.sub-panel,
.advanced {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
}

.check {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  font-size: 0.9rem;
  color: #334155;
  cursor: pointer;
}

.check input {
  margin-top: 2px;
  width: 18px;
  height: 18px;
  accent-color: #2563eb;
}

.link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  color: #2563eb;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

/* Funding */
.fund-card {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 1rem;
  border-radius: 16px;
  border: 1.5px solid #e2e8f0;
  background: #fcfdff;
}

.fund-head {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
}

.fund-plan {
  flex: 1;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  color: #64748b;
  cursor: pointer;
}

.icon-btn:hover {
  color: #dc2626;
  border-color: #fecaca;
  background: #fef2f2;
}

.fund-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
}

/* Summary */
.review {
  padding: 1rem 1.1rem;
  border-radius: 16px;
  background: #f8faff;
  border: 1.5px solid #dbe4ff;
}

.review-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-bottom: 0.75rem;
  margin-bottom: 0.5rem;
  border-bottom: 1px solid #dbe4ff;
}

.review-head strong {
  display: block;
  font-size: 1.1rem;
  color: #0f172a;
}

.review-head small {
  color: #64748b;
}

.review-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

.review ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
}

.review li {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-size: 0.925rem;
  color: #334155;
  line-height: 1.45;
}

.review li i {
  color: #2563eb;
  font-size: 1.1rem;
}

.review li span {
  flex: 1;
}

/* Colours */
.color-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.color-swatch {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
}

.color-swatch.selected {
  border-color: #1e293b;
  box-shadow: 0 0 0 2px white inset;
}

.color-none {
  background: #f1f5f9;
  color: #64748b;
}

.footer-spacer {
  flex: 1;
}

.modal-footer .btn-primary i,
.modal-footer .btn-secondary i {
  margin: 0 0.15rem;
}

.error-text {
  margin: 1rem 0 0;
  color: var(--danger);
  font-size: 0.875rem;
}

@media (max-width: 560px) {
  .tiles,
  .segmented {
    grid-template-columns: 1fr;
  }

  .segmented button {
    flex-direction: row;
    justify-content: center;
  }

  .stepper-label {
    display: none;
  }

  .stepper li.current .stepper-label {
    display: block;
  }
}
</style>
