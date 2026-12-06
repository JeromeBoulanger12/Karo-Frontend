<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

interface Money {
  amount: number
  currency: string
}

interface Envelope {
  id: string
  name: string
  balance?: Money
  targetAmount?: Money | null
}

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  bill?: Envelope | null
  title?: string
  // Amount owed on the credit card a debt envelope pays; null for a plain bill
  debtOwed?: number | null
}>(), {
  isOpen: false,
  submitError: '',
  bill: null,
  title: '',
  debtOwed: null
})

const emit = defineEmits<{
  close: []
  pay: [amount: number]
}>()

const amount = ref<number | null>(null)
const error = ref('')

const balance = computed(() => props.bill?.balance?.amount ?? 0)
const currency = computed(() => props.bill?.balance?.currency ?? 'CAD')

const isDebt = computed(() => props.debtOwed !== null)
const paid = computed(() => (amount.value === null || Number.isNaN(amount.value) ? 0 : amount.value))
const remainingAfterPayment = computed(() => balance.value - paid.value)
const owedAfterPayment = computed(() => (props.debtOwed ?? 0) - paid.value)

// A bill starts with its amount, so what the envelope holds beyond it stays for the next one
const billAmount = computed(() => {
  const target = props.bill?.targetAmount?.amount ?? 0
  return target > 0 ? Math.min(target, balance.value) : balance.value
})

// A card starts with what is owed on it
watch(() => props.isOpen, (open) => {
  if (open && !props.submitError) {
    amount.value = isDebt.value ? props.debtOwed : billAmount.value
    error.value = ''
  }
})

const formatCurrency = (value: number) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: currency.value }).format(value)

const handleSubmit = () => {
  error.value = ''
  if (amount.value === null || amount.value <= 0) {
    error.value = t('envelopes.payModal.errorPositive')
    return
  }
  if (amount.value > balance.value) {
    const key = isDebt.value ? 'envelopes.payModal.errorExceedsEnvelope' : 'envelopes.payModal.errorExceeds'
    error.value = t(key, { amount: formatCurrency(balance.value) })
    return
  }
  if (isDebt.value && amount.value > (props.debtOwed ?? 0)) {
    error.value = t('envelopes.payModal.errorExceedsOwed', { amount: formatCurrency(props.debtOwed ?? 0) })
    return
  }
  emit('pay', amount.value)
}
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="() => emit('close')">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ title || t('envelopes.payModal.title') }}</h2>
        <button class="modal-close" @click="emit('close')">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <p class="bill-info">
          <strong>{{ bill?.name }}</strong>{{ t('payModal.billSeparator') }}{{ t('envelopes.payModal.balanceLine') }}{{ t('payModal.balanceColon') }}<strong>{{ formatCurrency(balance) }}</strong>
        </p>
        <p v-if="isDebt" class="bill-info">
          {{ t('envelopes.payModal.cardBalance') }}{{ t('payModal.balanceColon') }}<strong>{{ formatCurrency(debtOwed ?? 0) }}</strong>
        </p>

        <div class="form-group">
          <label>{{ t('envelopes.payModal.amountPaid') }}</label>
          <input v-model.number="amount" type="number" step="0.01" min="0" />
        </div>

        <p class="remaining">
          {{ t('envelopes.payModal.remaining', { amount: formatCurrency(remainingAfterPayment) }) }}
        </p>
        <p v-if="isDebt" class="remaining">
          {{ t('envelopes.payModal.remainingOwed', { amount: formatCurrency(owedAfterPayment) }) }}
        </p>

        <p v-if="error" class="error-text">{{ error }}</p>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('envelopes.payModal.submit') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 500px;
}


.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.bill-info,
.remaining {
  margin: 0;
  color: var(--text-muted);
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}

</style>
