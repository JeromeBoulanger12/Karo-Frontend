<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BalanceSuggestions from './BalanceSuggestions.vue'

const { t } = useI18n()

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
  source?: Envelope | null
  // What the next paycheck puts in this envelope (paid plans), or null when not known
  perPaycheck?: number | null
}>(), {
  isOpen: false,
  submitError: '',
  source: null,
  perPaycheck: null
})

const emit = defineEmits<{
  close: []
  withdraw: [payload: { amount: number; payee?: string; memo?: string }]
}>()

// Quick amounts: withdraw this share of the envelope's current balance
const PERCENT_STEPS = [25, 50, 75, 100]

const amount = ref<number | null>(null)
const payee = ref('')
const memo = ref('')
const error = ref('')

const balance = computed(() => props.source?.balance?.amount ?? 0)
const currency = computed(() => props.source?.balance?.currency ?? 'CAD')

// Share of the balance, rounded to the cent (never negative)
const amountOfPercent = (percent: number) => Math.max(0, Math.round(balance.value * percent) / 100)

const selectPercent = (percent: number) => {
  amount.value = amountOfPercent(percent)
  error.value = ''
}

const selectAmount = (value: number) => {
  amount.value = value
  error.value = ''
}

const remainingAfterWithdrawal = computed(() => {
  if (amount.value === null || Number.isNaN(amount.value)) return balance.value
  return balance.value - amount.value
})

watch(() => props.isOpen, (open) => {
  if (open && !props.submitError) {
    amount.value = null
    payee.value = ''
    memo.value = ''
    error.value = ''
  }
})

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: currency.value }).format(value)

const handleSubmit = () => {
  error.value = ''
  if (amount.value === null || amount.value <= 0) {
    error.value = t('envelopes.withdrawModal.errorPositive')
    return
  }
  if (amount.value > balance.value) {
    error.value = t('envelopes.withdrawModal.errorInsufficient', { amount: formatCurrency(balance.value) })
    return
  }
  emit('withdraw', {
    amount: amount.value,
    payee: payee.value.trim() || undefined,
    memo: memo.value.trim() || undefined
  })
}
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="() => emit('close')">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ t('envelopes.withdrawModal.title') }}</h2>
        <button class="modal-close" @click="emit('close')">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <p class="source-info">
          {{ t('envelopes.withdrawModal.from', { name: source?.name, amount: formatCurrency(balance) }) }}
        </p>
        <p class="hint">{{ t('envelopes.withdrawModal.hint') }}</p>

        <div v-if="balance > 0" class="percent-choices">
          <button
            v-for="percent in PERCENT_STEPS"
            :key="percent"
            type="button"
            class="percent-choice"
            @click="selectPercent(percent)"
          >
            {{ t('envelopes.withdrawModal.percentOfBalance', { percent }) }}
          </button>
        </div>

        <BalanceSuggestions
          mode="withdraw"
          :balance="balance"
          :currency="currency"
          :perPaycheck="perPaycheck"
          :total="source?.targetAmount?.amount ?? null"
          @select="selectAmount"
        />

        <div class="form-group">
          <label>{{ t('envelopes.withdrawModal.amount') }}</label>
          <input v-model.number="amount" type="number" step="0.01" min="0" :max="balance" />
        </div>

        <div class="form-group">
          <label>{{ t('envelopes.withdrawModal.payee') }}</label>
          <input v-model="payee" type="text" maxlength="200" />
        </div>

        <div class="form-group">
          <label>{{ t('envelopes.withdrawModal.memo') }}</label>
          <input v-model="memo" type="text" maxlength="200" />
        </div>

        <p class="remaining">
          {{ t('envelopes.withdrawModal.remaining', { amount: formatCurrency(remainingAfterWithdrawal) }) }}
        </p>

        <p v-if="error" class="error-text">{{ error }}</p>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('envelopes.withdrawModal.submit') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 500px;
}


.percent-choices {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.percent-choice {
  padding: 0.5rem 0.25rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text-primary);
  font-weight: 600;
  font-size: 0.875rem;
  cursor: pointer;
}

.percent-choice:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.source-info,
.hint,
.remaining {
  margin: 0;
  color: var(--text-muted);
}

.hint {
  font-size: 0.875rem;
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}

</style>
