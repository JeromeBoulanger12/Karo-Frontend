<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import KButton from './KButton.vue'
import { useI18n } from 'vue-i18n'
import { jobsApi } from '../api/jobs'
import HelpTip from './HelpTip.vue'
import { formatRuleAmount, type DistributionRule, type PaycheckPreview } from '../utils/distributionRules'
import { hasFeature } from '../utils/plans'

interface Money {
  amount: number
  currency: string
}

interface Account {
  id: string
  name: string
}

interface Job {
  id: string
  name: string
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'annual'
  homeAccountId?: string
  accountName?: string
  lastPayment?: string
  nextPayment?: string
  isMainJob?: boolean
  rules?: DistributionRule[]
  lastPaycheck?: { amount: Money; date: string } | null
  // Computed by the backend from the anchor date and frequency (YYYY-MM-DD)
  nextPaydayDate?: string | null
  // Fixed paycheck deposited automatically on each payday; null when paychecks are entered by hand
  fixedAmount?: Money | null
  // On a joint account, the other person who receives this paycheck (empty for the user's own)
  ownerName?: string
}

const props = withDefaults(defineProps<{
  job: Job
}>(), {})

const emit = defineEmits<{
  edit: [job: Job]
  deposit: [job: Job]
  adjust: [job: Job]
  'set-main-job': [job: Job]
  // The amount is what the next paycheck puts in the envelope (paid plans), or null when not known
  'edit-rule': [job: Job, ruleIndex: number, amount: Money | null]
}>()

const { t, locale } = useI18n()

// The total taken by the rules and the surplus left on each paycheck are a paid-tier feature
const subscriptionFeatures = inject('subscriptionFeatures', ref({ features: [] as string[] }))
const canPlan = computed(() => hasFeature(subscriptionFeatures.value, 'PaycheckPreview'))

// Amounts come from the backend: bill and goal shares depend on the envelopes and the next payday.
// The dashboard rebuilds the job object on each reload, so a new object means the amounts may have changed.
const preview = ref<PaycheckPreview | null>(null)
watch([() => props.job, canPlan], async ([job, allowed]) => {
  if (!allowed || !job?.id) {
    preview.value = null
    return
  }
  try {
    const { data } = await jobsApi.paycheckPreview(job.id)
    preview.value = data
  } catch (err) {
    console.error('Error loading paycheck preview:', err)
    preview.value = null
  }
}, { immediate: true })

// The rule's amount on the next paycheck when known, else its setting (fixed amount, percentage, automatic)
const previewAmount = (rule: DistributionRule, index: number) => {
  const line = preview.value?.lines[index]
  return line && line.envelopeId === rule.envelopeId ? line.amount : null
}

const ruleAmount = (rule: DistributionRule, index: number) => {
  const amount = previewAmount(rule, index)
  return amount ? formatCurrency(amount) : formatRuleAmount(rule)
}

const frequencyLabel = computed(() => {
  const freqMap: Record<string, string> = {
    weekly: t('jobCard.frequency.weekly'),
    biweekly: t('jobCard.frequency.biweekly'),
    semimonthly: t('jobCard.frequency.semimonthly'),
    monthly: t('jobCard.frequency.monthly'),
    annual: t('jobCard.frequency.annual'),
    annually: t('jobCard.frequency.annual'),
    irregular: t('jobCard.frequency.irregular')
  }
  // The backend sends PascalCase (BiWeekly, Irregular); the labels are keyed in lowercase
  return freqMap[props.job.frequency?.toLowerCase()] || props.job.frequency
})

const formatCurrency = (money: Money | undefined) => {
  if (!money) return '$0.00'
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: money.currency || 'CAD'
  }).format(money.amount)
}

// A payday is a calendar date (YYYY-MM-DD): build it in local time so it does not shift to the day before
const formatPayday = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(locale.value, { year: 'numeric', month: 'short', day: 'numeric' })
}

const formatDate = (dateString: string | undefined) => {
  if (!dateString) return '-'
  try {
    const date = new Date(dateString)
    return new Intl.DateTimeFormat(locale.value, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(date)
  } catch {
    return dateString
  }
}
</script>

<template>
  <div class="job-card">
    <div class="job-header">
      <div class="job-name">
        {{ job.name }}
        <span v-if="job.isMainJob" class="badge-main">
          <i class="mdi mdi-star"></i>
          {{ t('jobCard.badge.main') }}
        </span>
        <!-- On a joint account: the other person's paycheck -->
        <span v-if="job.ownerName" class="badge-owner">
          <i class="mdi mdi-account"></i>
          {{ t('jointAccount.paycheckOf', { name: job.ownerName }) }}
        </span>
      </div>
      <div class="job-header-right">
        <button
          class="btn-star"
          :class="{ 'is-main': job.isMainJob }"
          @click="emit('set-main-job', job)"
          :title="job.isMainJob ? t('jobCard.star.unset') : t('jobCard.star.set')"
        >
          <i :class="job.isMainJob ? 'mdi mdi-star' : 'mdi mdi-star-outline'"></i>
        </button>
        <div class="job-frequency">
          <i class="mdi mdi-calendar"></i>
          {{ frequencyLabel }}
        </div>
      </div>
    </div>

    <div class="job-amount">
      <div>
        <div class="job-label">{{ t('jobCard.lastPayment') }}</div>
        <div v-if="job.lastPaycheck" class="job-value">{{ formatCurrency(job.lastPaycheck.amount) }}</div>
        <div v-else class="job-value job-value-empty">{{ t('jobCard.noPaycheck') }}</div>
      </div>
      <div v-if="job.lastPaycheck" class="job-last-amount">
        <div class="job-label">{{ t('jobCard.date') }}</div>
        <div class="job-last-value">{{ formatDate(job.lastPaycheck.date) }}</div>
      </div>
    </div>

    <div class="job-details">
      <div v-if="job.fixedAmount" class="job-detail-item fixed-pay">
        <span>{{ t('jobCard.fixedPay.label') }}</span>
        <strong>{{ formatCurrency(job.fixedAmount) }} {{ t('jobCard.fixedPay.automatic') }}</strong>
      </div>
      <div v-if="job.nextPaydayDate" class="job-detail-item">
        <span>{{ t('jobCard.nextPayday') }}</span>
        <strong>{{ formatPayday(job.nextPaydayDate) }}</strong>
      </div>
      <div v-if="job.accountName" class="job-detail-item">
        <span>{{ t('jobCard.account') }}</span>
        <strong>{{ job.accountName }}</strong>
      </div>
      <div v-if="job.lastPayment" class="job-detail-item">
        <span>{{ t('jobCard.lastDeposit') }}</span>
        <strong>{{ formatDate(job.lastPayment) }}</strong>
      </div>
      <div v-if="job.nextPayment" class="job-detail-item">
        <span>{{ t('jobCard.nextDeposit') }}</span>
        <strong>{{ formatDate(job.nextPayment) }}</strong>
      </div>
    </div>

    <!-- Distribution rules: where each paycheck goes -->
    <div class="job-rules">
      <div class="job-label">{{ t('jobCard.rules.header') }} <HelpTip topic="paycheckSplit" faq="allocation" /></div>
      <ul v-if="job.rules?.length" class="job-rules-list">
        <!-- A click opens a quick editor for the rule, without going through the envelope form -->
        <li v-for="(rule, index) in job.rules" :key="index">
          <button
            type="button"
            class="job-rule-row job-rule-button"
            :title="t('jobCard.rules.editHint')"
            @click="emit('edit-rule', job, index, previewAmount(rule, index))"
          >
            <span>{{ rule.envelopeName }}</span>
            <strong>{{ ruleAmount(rule, index) }} <i class="mdi mdi-pencil-outline"></i></strong>
          </button>
        </li>
      </ul>

      <!-- Paid plans: what the rules take from the next paycheck, and what is left over -->
      <div v-if="preview && job.rules?.length" class="job-preview">
        <div class="job-rule-row job-preview-total">
          <span>{{ t('jobCard.preview.total') }} <HelpTip topic="paycheckPreview" faq="paycheckPreview" /></span>
          <strong>{{ formatCurrency(preview.total) }}</strong>
        </div>
        <div
          v-if="preview.surplus"
          class="job-rule-row job-preview-surplus"
          :class="preview.surplus.amount < 0 ? 'is-deficit' : 'is-surplus'"
        >
          <span>{{ preview.surplus.amount < 0 ? t('jobCard.preview.deficit') : t('jobCard.preview.surplus') }}</span>
          <strong>{{ formatCurrency({ ...preview.surplus, amount: Math.abs(preview.surplus.amount) }) }}</strong>
        </div>
        <p class="job-preview-hint">
          {{ preview.paycheckAmount
            ? t('jobCard.preview.basis', { amount: formatCurrency(preview.paycheckAmount), date: formatPayday(preview.payDate) })
            : t('jobCard.preview.noPaycheck') }}
        </p>
      </div>
      <p v-else-if="!canPlan && job.rules?.length" class="job-preview-hint">{{ t('jobCard.preview.paidHint') }}</p>
      <p v-else class="job-rules-empty">
        <i class="mdi mdi-alert-outline"></i>
        {{ t('jobCard.rules.empty') }}
      </p>
    </div>

    <div class="job-actions">
      <!-- With a fixed pay the paycheck arrives on its own: no manual deposit -->
      <KButton v-if="!job.fixedAmount" variant="white" size="sm" icon="mdi-plus" @click="emit('deposit', job)">
        {{ t('jobCard.deposit') }}
      </KButton>
      <KButton v-else variant="white" size="sm" icon="mdi-tune-variant" @click="emit('adjust', job)">
        {{ t('jobCard.adjust') }}
      </KButton>
      <KButton variant="glass" size="sm" icon="mdi-pencil" @click="emit('edit', job)">
        {{ t('common.edit') }}
      </KButton>
    </div>
  </div>
</template>

<style scoped>
/* The job card wears the hero's gradient: white text, glass chips, solid light chips for what must pop */
.job-card {
  position: relative;
  overflow: hidden;
  background: var(--gradient-deep);
  color: #ffffff;
  border-radius: var(--radius-xl);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  box-shadow: var(--shadow-xl);
}

.job-card::before {
  content: '';
  position: absolute;
  top: -40%;
  right: -20%;
  width: 70%;
  height: 90%;
  background: radial-gradient(closest-side, rgba(255, 255, 255, 0.16), transparent);
  pointer-events: none;
}

.job-card > * {
  position: relative;
}

.job-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.job-name {
  font-size: 1.125rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: #ffffff;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.job-header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-star {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  font-size: 1.25rem;
  padding: 0;
  transition: color var(--transition-fast), transform var(--transition-fast);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
}

.btn-star:hover {
  color: #fbbf24;
  transform: scale(1.1);
}

.btn-star.is-main {
  color: #fbbf24;
}

.badge-main {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  background: #fef3c7;
  color: #92400e;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}

.badge-main i {
  font-size: 0.65rem;
}

.badge-owner {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.5rem;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #ffffff;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}

.job-frequency {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #ffffff;
  white-space: nowrap;
}

.job-frequency i {
  font-size: 0.75rem;
}

/* Amount and date side by side; the date goes under the amount when the column is too narrow */
.job-amount {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 0.5rem 1rem;
  padding: 1rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.job-label {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.75);
}

.job-value {
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.job-value-empty {
  font-size: 1rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.8);
}

.job-last-amount {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-left: auto;
  text-align: right;
}

.job-last-value {
  white-space: nowrap;
  font-size: 1rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.9);
}

.job-details {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.78);
}

.job-rules {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  font-size: 0.875rem;
}

.job-rules-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.job-rule-row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  color: #ffffff;
}

.job-rule-row strong {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.job-rule-button {
  width: calc(100% + 0.5rem);
  background: none;
  border: none;
  border-radius: 6px;
  padding: 0.125rem 0.25rem;
  margin: 0 -0.25rem;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.job-rule-button i {
  color: rgba(255, 255, 255, 0.7);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.job-rule-button:hover,
.job-rule-button:focus-visible {
  background: rgba(255, 255, 255, 0.14);
}

.job-rule-button:hover i,
.job-rule-button:focus-visible i {
  opacity: 1;
}

/* Touch screens have no hover: keep the pencil visible so the rows look editable */
@media (hover: none) {
  .job-rule-button i {
    opacity: 1;
  }
}

.job-preview {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-top: 0.5rem;
  border-top: 1px dashed rgba(255, 255, 255, 0.35);
}

.job-preview-total strong {
  color: #ffffff;
}

.job-preview-surplus.is-surplus strong {
  color: #a7f3d0;
}

.job-preview-surplus.is-deficit strong {
  color: #fecaca;
}

.job-preview-surplus.is-deficit strong::before {
  content: '−';
}

.job-preview-hint {
  margin: 0;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.7);
}

.job-rules-empty {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  color: #fde68a;
}

.job-detail-item {
  display: flex;
  justify-content: space-between;
}

.job-detail-item strong {
  color: #ffffff;
  font-weight: 600;
}

.job-detail-item.fixed-pay strong {
  color: #a7f3d0;
}

/* The card sits in the narrow paycheck column: when both buttons do not fit side by side, the second one
   goes under the first instead of spilling out of the card */
.job-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.job-actions > * {
  flex: 1 1 auto;
}

@media (max-width: 640px) {
  .job-card {
    padding: 1rem;
  }

  .job-header {
    flex-direction: column;
    gap: 0.5rem;
  }

  .job-actions {
    flex-direction: column;
  }
}
</style>
