<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EnvelopeSummary } from '../utils/envelopes'
import BalanceSuggestions from './BalanceSuggestions.vue'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  envelope?: EnvelopeSummary | null
  // What the next paycheck puts in this envelope (paid plans), or null when not known
  perPaycheck?: number | null
}>(), {
  isOpen: false,
  submitError: '',
  envelope: null,
  perPaycheck: null
})

const emit = defineEmits<{
  close: []
  add: [payload: { amount: number; memo?: string }]
}>()

// Quick targets: reach this share of the envelope's target amount (e.g. 50% of the next bill)
const PERCENT_STEPS = [25, 50, 75, 100]

const amount = ref<number | null>(null)
const memo = ref('')
const error = ref('')

const balance = computed(() => props.envelope?.balance?.amount ?? 0)
const currency = computed(() => props.envelope?.balance?.currency ?? 'CAD')
const target = computed(() => props.envelope?.targetAmount?.amount ?? 0)

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: currency.value }).format(value)

// Amount still needed to reach the given share of the target (never negative)
const amountToReach = (percent: number) => Math.max(0, Math.round((target.value * percent / 100 - balance.value) * 100) / 100)

const balanceAfterAdd = computed(() => {
  if (amount.value === null || Number.isNaN(amount.value)) return balance.value
  return balance.value + amount.value
})

const selectPercent = (percent: number) => {
  amount.value = amountToReach(percent)
  error.value = ''
}

const selectAmount = (value: number) => {
  amount.value = value
  error.value = ''
}

watch(() => props.isOpen, (open) => {
  if (open && !props.submitError) {
    amount.value = null
    memo.value = ''
    error.value = ''
  }
})

const handleSubmit = () => {
  error.value = ''
  if (amount.value === null || amount.value <= 0) {
    error.value = t('envelopes.addModal.errorPositive')
    return
  }
  emit('add', {
    amount: amount.value,
    memo: memo.value.trim() || undefined
  })
}
</script>

<template>
  <div v-if="isOpen && envelope" class="modal-overlay" v-overlay-close="() => emit('close')">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ t('envelopes.addModal.title') }}</h2>
        <button class="modal-close" @click="emit('close')">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <p class="source-info">
          {{ t('envelopes.addModal.to', { name: envelope.name, amount: formatCurrency(balance) }) }}
        </p>

        <template v-if="target > 0">
          <p class="target-info">
            {{ t('envelopes.addModal.target', { amount: formatCurrency(target) }) }}
          </p>
          <div class="percent-choices">
            <button
              v-for="percent in PERCENT_STEPS"
              :key="percent"
              type="button"
              class="percent-choice"
              :disabled="amountToReach(percent) <= 0"
              @click="selectPercent(percent)"
            >
              {{ t('envelopes.addModal.percentOfTarget', { percent }) }}
            </button>
          </div>
        </template>

        <BalanceSuggestions
          mode="add"
          :balance="balance"
          :currency="currency"
          :perPaycheck="perPaycheck"
          :total="target"
          @select="selectAmount"
        />

        <div class="form-group">
          <label>{{ t('envelopes.addModal.amount') }}</label>
          <input v-model.number="amount" type="number" step="0.01" min="0" />
        </div>

        <div class="form-group">
          <label>{{ t('envelopes.addModal.memo') }}</label>
          <input v-model="memo" type="text" maxlength="200" />
        </div>

        <p class="remaining">
          {{ t('envelopes.addModal.after', { amount: formatCurrency(balanceAfterAdd) }) }}
        </p>

        <p v-if="error" class="error-text">{{ error }}</p>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('envelopes.addModal.submit') }}</button>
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

.percent-choice:hover:not(:disabled) {
  border-color: var(--primary);
  color: var(--primary);
}

.percent-choice:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.source-info,
.target-info,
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
