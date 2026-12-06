<script setup lang="ts">
import { ref, computed, watch, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatRuleAmount, type DistributionRule } from '../utils/distributionRules'
import { hasFeature } from '../utils/plans'

interface Job {
  id?: string
  name: string
  frequency: string
  homeAccountId: string
  lastPayment?: string
  // A real payday; the following ones are counted from it with the frequency (YYYY-MM-DD)
  anchorDate?: string
  // Fixed paycheck from the dashboard (amount and currency); the form works with a plain number
  fixedAmount?: { amount: number; currency: string } | null
  rules?: DistributionRule[]
}

// What the form emits: the fixed amount is a plain number, or null when fixed pay is off
interface JobSavePayload extends Omit<Job, 'fixedAmount'> {
  fixedAmount: number | null
}

const validationError = ref<string>('')

// Fixed pay: deposited automatically on each payday, instead of entered by hand (paid plans only)
const subscriptionFeatures = inject('subscriptionFeatures', ref({ features: [] as string[] }))
const canUseFixedPay = computed(() => hasFeature(subscriptionFeatures.value, 'AutomaticPaychecks'))
const isIrregular = computed(() => formData.value.frequency === 'irregular')
const fixedPayEnabled = ref(false)
const fixedPayAmount = ref<number | null>(null)

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  job?: Job | null
  accountId: string
}>(), {
  isOpen: false,
  submitError: '',
  job: null
})

const emit = defineEmits<{
  close: []
  save: [job: JobSavePayload]
  delete: []
}>()

const { t, locale } = useI18n()

// The backend sends the frequency in PascalCase (BiWeekly, Irregular); the select uses the lowercase values above
const FORM_FREQUENCY_BY_BACKEND: Record<string, string> = {
  weekly: 'weekly',
  biweekly: 'biweekly',
  semimonthly: 'semimonthly',
  monthly: 'monthly',
  annually: 'annual',
  annual: 'annual',
  irregular: 'irregular'
}

const normalizeFrequency = (raw?: string | null) => FORM_FREQUENCY_BY_BACKEND[(raw ?? '').toLowerCase()] ?? 'biweekly'

// Today in local time as YYYY-MM-DD (toISOString would give the UTC date)
const todayIso = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const formData = ref<Job>({
  name: props.job?.name || '',
  frequency: normalizeFrequency(props.job?.frequency),
  homeAccountId: props.accountId,
  anchorDate: props.job?.anchorDate || todayIso()
})

// Watch for changes to job prop to update form data
watch(() => props.job, (newJob) => {
  if (newJob && newJob.id) {
    formData.value = {
      id: newJob.id,
      name: newJob.name || '',
      frequency: normalizeFrequency(newJob.frequency),
      homeAccountId: newJob.homeAccountId || props.accountId,
      lastPayment: newJob.lastPayment,
      anchorDate: newJob.anchorDate || todayIso()
    }
  } else {
    // Reset form for new job
    formData.value = {
      name: '',
      frequency: 'biweekly',
      homeAccountId: props.accountId,
      anchorDate: todayIso()
    }
  }
}, { deep: true, immediate: true })

// Watch for changes to accountId prop to update form data
watch(() => props.accountId, (newAccountId) => {
  if (newAccountId && !props.job?.id) {
    // Only update if creating a new job (not editing)
    formData.value.homeAccountId = newAccountId
  }
})

// Fixed pay state follows the job being edited; a new job starts with fixed pay off
watch(() => props.job, (newJob) => {
  fixedPayEnabled.value = !!newJob?.id && !!newJob.fixedAmount
  fixedPayAmount.value = newJob?.id ? newJob.fixedAmount?.amount ?? null : null
}, { immediate: true })

const isEditing = computed(() => !!props.job?.id)

// Deleting is two steps: the warning only appears once the user asks for it
const confirmingDelete = ref(false)

const handleSubmit = () => {
  // Validate required fields
  validationError.value = ''

  if (!formData.value.name || !formData.value.name.trim()) {
    validationError.value = t('jobForm.errors.nameRequired')
    return
  }

  if (!formData.value.homeAccountId) {
    validationError.value = t('jobForm.errors.accountRequired')
    return
  }

  if (!isIrregular.value && fixedPayEnabled.value && !(fixedPayAmount.value && fixedPayAmount.value > 0)) {
    validationError.value = t('jobForm.errors.fixedAmountInvalid')
    return
  }

  emit('save', {
    ...formData.value,
    fixedAmount: !isIrregular.value && fixedPayEnabled.value ? fixedPayAmount.value : null
  })
}

const handleClose = () => {
  emit('close')
  confirmingDelete.value = false
  formData.value = {
    name: '',
    frequency: 'biweekly',
    amount: { amount: 0, currency: 'CAD' },
    homeAccountId: props.accountId
  }
}

const frequencies = computed(() => [
  { value: 'weekly', label: t('jobForm.frequency.weekly') },
  { value: 'biweekly', label: t('jobForm.frequency.biweekly') },
  { value: 'monthly', label: t('jobForm.frequency.monthly') },
  { value: 'annual', label: t('jobForm.frequency.annual') },
  { value: 'irregular', label: t('jobForm.frequency.irregular') }
])

const getFrequencyLabel = (freq: string) => {
  const found = frequencies.value.find(f => f.value === freq)
  return found?.label || freq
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
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="handleClose">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ isEditing ? t('jobForm.title.edit') : t('jobForm.title.add') }}</h2>
        <button class="modal-close" @click="handleClose">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <!-- Info Box (only when editing) -->
      <div v-if="isEditing" class="job-info-box">
        <div class="info-row">
          <span class="info-label">{{ t('jobForm.info.name') }}</span>
          <span class="info-value">{{ formData.name }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">{{ t('jobForm.info.frequency') }}</span>
          <span class="info-value">{{ getFrequencyLabel(formData.frequency) }}</span>
        </div>
        <div v-if="formData.lastPayment" class="info-row">
          <span class="info-label">{{ t('jobForm.info.lastPayment') }}</span>
          <span class="info-value">{{ formatDate(formData.lastPayment) }}</span>
        </div>
      </div>

      <div class="modal-body">
        <div v-if="validationError" class="error-message">
          {{ validationError }}
        </div>

        <div class="form-group">
          <label>{{ t('jobForm.form.name') }}</label>
          <input v-model="formData.name" type="text" :placeholder="t('jobForm.form.namePlaceholder')" />
        </div>

        <div class="form-group">
          <label>{{ t('jobForm.form.frequency') }}</label>
          <select v-model="formData.frequency">
            <option v-for="freq in frequencies" :key="freq.value" :value="freq.value">
              {{ freq.label }}
            </option>
          </select>
        </div>

        <template v-if="!isIrregular">
        <div class="form-group">
          <label>{{ t('jobForm.form.anchorDate') }}</label>
          <input v-model="formData.anchorDate" type="date" required />
          <small class="hint">
            {{ t('jobForm.form.anchorDateHint') }}
          </small>
        </div>

        <div class="form-group">
          <label class="checkbox-row">
            <!-- A plan that already has fixed pay can still be switched off, even after a downgrade -->
            <input v-model="fixedPayEnabled" type="checkbox" :disabled="!canUseFixedPay && !fixedPayEnabled" />
            {{ t('jobForm.form.fixedPay') }}
          </label>
          <input
            v-if="fixedPayEnabled"
            v-model.number="fixedPayAmount"
            type="number"
            step="0.01"
            min="0"
            :placeholder="t('jobForm.form.fixedAmountPlaceholder')"
          />
          <small v-if="!canUseFixedPay" class="hint">
            {{ t('jobForm.form.fixedPayPaidOnly') }}
          </small>
          <small v-else class="hint">
            {{ t('jobForm.form.fixedPayHint') }}
          </small>
        </div>
        </template>

        <!-- Distribution rules (read-only; rules are added from the envelope form) -->
        <div v-if="isEditing" class="rules-preview">
          <div class="rules-header">{{ t('jobForm.rules.header') }}</div>
          <ul v-if="job?.rules?.length" class="rules-list">
            <li v-for="(rule, index) in job.rules" :key="index" class="rule-row">
              <span class="rule-envelope">{{ rule.envelopeName }}</span>
              <span class="rule-amount">{{ formatRuleAmount(rule) }}</span>
            </li>
          </ul>
          <p v-else class="rules-empty">
            <i class="mdi mdi-alert-outline"></i>
            {{ t('jobForm.rules.empty') }}
          </p>
        </div>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div v-if="isEditing" class="delete-zone">
        <button v-if="!confirmingDelete" class="btn-danger" @click="confirmingDelete = true">
          {{ t('entityDelete.delete') }}
        </button>
        <template v-else>
          <p class="delete-warning">{{ t('entityDelete.confirmJob') }}</p>
          <div class="delete-actions">
            <button class="btn-danger" @click="emit('delete')">{{ t('entityDelete.confirmButton') }}</button>
            <button class="btn-secondary" @click="confirmingDelete = false">{{ t('common.cancel') }}</button>
          </div>
        </template>
      </div>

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
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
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

.error-message {
  background: #fee;
  border: 1px solid #fcc;
  color: #c33;
  padding: 12px 15px;
  border-radius: 6px;
  font-size: 14px;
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

.delete-zone {
  padding: var(--space-md) var(--space-lg);
  border-top: 1px solid var(--border);
}

.delete-warning {
  margin: 0 0 var(--space-sm);
  color: var(--text-muted);
  font-size: 0.9rem;
}

.delete-actions {
  display: flex;
  gap: var(--space-md);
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
.hint {
  display: block;
  margin-top: 0.25rem;
  color: var(--text-muted);
  font-size: 0.75rem;
}
.checkbox-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
}
</style>
