<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatRuleAmount, type DistributionRule } from '../utils/distributionRules'

interface Job {
  id: string
  name: string
  frequency: string
  isMainJob?: boolean
  rules?: DistributionRule[]
}

interface DepositData {
  amount: number
  accountBalance: number | null
  jobId?: string
  date?: string
}

// A bill due before the plan's next paycheck (from GET /jobs/plans/{id}/upcoming-bills)
interface UpcomingBill {
  envelopeId: string
  name: string
  dueDate: string
  amount?: { amount: number; currency: string } | null
  isPaid: boolean
}

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  job?: Job | null
  jobs?: Job[]
  upcomingBills?: UpcomingBill[]
}>(), {
  isOpen: false,
  submitError: '',
  job: null,
  jobs: () => [],
  upcomingBills: () => []
})

const emit = defineEmits<{
  close: []
  save: [data: DepositData]
  'job-change': [jobId: string]
}>()

const { t, locale } = useI18n()

const formatBillAmount = (amount: { amount: number; currency: string }) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: amount.currency }).format(amount.amount)

// Due dates come as yyyy-mm-dd: read them as local dates so they don't shift by a day
const formatDueDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(locale.value, { month: 'short', day: 'numeric' })

// Find the main job if available, otherwise use the pre-selected job
const defaultJobId = computed(() => {
  if (props.job?.id) return props.job.id
  const mainJob = props.jobs?.find(j => j.isMainJob)
  return mainJob?.id || ''
})

const formData = ref<DepositData>({
  amount: 0,
  accountBalance: null,
  jobId: defaultJobId.value,
  date: new Date().toISOString().split('T')[0]
})

// Distribution rules of the selected job, shown read-only so the user knows where the paycheck goes
const selectedJob = computed(() => props.jobs?.find(j => j.id === formData.value.jobId) ?? null)


watch(() => props.job, (newJob) => {
  if (newJob?.id) {
    formData.value.jobId = newJob.id
  }
}, { deep: true })

watch(() => defaultJobId.value, (newJobId) => {
  if (!formData.value.jobId && newJobId) {
    formData.value.jobId = newJobId
  }
})

// The parent loads the bills due before this source's next paycheck
watch(() => formData.value.jobId, (jobId) => {
  if (props.isOpen && jobId) emit('job-change', jobId)
})

const handleSubmit = () => {
  if (!formData.value.jobId || formData.value.amount <= 0 || formData.value.accountBalance === null) {
    console.error('Missing required fields for deposit')
    return
  }
  emit('save', formData.value)
}

const handleClose = () => {
  emit('close')
  formData.value = {
    amount: 0,
    accountBalance: null,
    jobId: props.job?.id,
    date: new Date().toISOString().split('T')[0]
  }
}
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="handleClose">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ t('paycheck.deposit.title') }}</h2>
        <button class="modal-close" @click="handleClose">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <!-- Job Selection (always shown) -->
        <div class="form-group">
          <label>{{ t('paycheck.deposit.source') }}</label>
          <select v-model="formData.jobId">
            <option value="">{{ t('paycheck.deposit.selectPlaceholder') }}</option>
            <option v-for="j in jobs" :key="j.id" :value="j.id">
              {{ j.name }}
            </option>
          </select>

          <!-- Distribution rules (read-only) -->
          <div v-if="selectedJob" class="rules-preview">
            <div class="rules-header">{{ t('paycheck.deposit.rules.header') }}</div>
            <ul v-if="selectedJob.rules?.length" class="rules-list">
              <li v-for="(rule, index) in selectedJob.rules" :key="index" class="rule-row">
                <span class="rule-envelope">{{ rule.envelopeName }}</span>
                <span class="rule-amount">{{ formatRuleAmount(rule) }}</span>
              </li>
            </ul>
            <p v-else class="rules-empty">
              <i class="mdi mdi-alert-outline"></i>
              {{ t('paycheck.deposit.rules.empty') }}
            </p>
          </div>
        </div>

        <!-- Bills due before the next paycheck, paid or not -->
        <div v-if="formData.jobId" class="upcoming-bills">
          <div class="rules-header">{{ t('paycheck.deposit.upcoming.header') }}</div>
          <ul v-if="upcomingBills.length" class="rules-list">
            <li v-for="bill in upcomingBills" :key="`${bill.envelopeId}-${bill.dueDate}`" class="rule-row">
              <span class="rule-envelope">{{ bill.name }} · {{ formatDueDate(bill.dueDate) }}</span>
              <span class="rule-amount">
                <template v-if="bill.amount">{{ formatBillAmount(bill.amount) }}</template>
                <span :class="bill.isPaid ? 'bill-paid' : 'bill-unpaid'">
                  {{ bill.isPaid ? t('paycheck.deposit.upcoming.paid') : t('paycheck.deposit.upcoming.unpaid') }}
                </span>
              </span>
            </li>
          </ul>
          <p v-else class="rules-empty">{{ t('paycheck.deposit.upcoming.empty') }}</p>
        </div>

        <!-- Amount Input -->
        <div class="form-group">
          <label>{{ t('paycheck.deposit.amount') }}</label>
          <input
            v-model.number="formData.amount"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
          />
        </div>

        <!-- Account Balance Input (after paycheck) -->
        <div class="form-group">
          <label>{{ t('paycheck.deposit.accountBalance') }}</label>
          <input
            v-model.number="formData.accountBalance"
            type="number"
            step="0.01"
            placeholder="0.00"
          />
        </div>

        <!-- Date Input -->
        <div class="form-group">
          <label>{{ t('paycheck.deposit.date') }}</label>
          <input
            v-model="formData.date"
            type="date"
          />
        </div>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div class="modal-footer">
        <button class="btn-secondary" @click="handleClose">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('common.save') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 500px;
}


/* Job Info Box */
.job-info-box {
  background: var(--surface);
  padding: var(--space-md) var(--space-lg);
  border-bottom: 1px solid var(--border);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-lg);
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-sm);
}

.info-label {
  font-weight: var(--font-weight-semibold);
  color: var(--text-muted);
}

.info-value {
  color: var(--text-primary);
  font-weight: var(--font-weight-medium);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.form-group label {
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  font-size: var(--font-size-sm);
}

.rules-preview {
  margin-top: var(--space-sm);
  padding: var(--space-md);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font-size: var(--font-size-sm);
}

.rules-header {
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  margin-bottom: var(--space-sm);
}

.rules-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-xs, 4px);
}

.rule-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
  color: var(--text-primary);
}

.rule-amount {
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.rules-empty {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
  color: var(--warning, #b45309);
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}
.upcoming-bills {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.bill-paid,
.bill-unpaid {
  margin-left: 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
}

.bill-paid {
  background: var(--success-bg, #e6f6ec);
  color: var(--success, #1f7a3f);
}

.bill-unpaid {
  background: var(--warning-bg, #fdf1e0);
  color: var(--warning, #9a5b00);
}
</style>
