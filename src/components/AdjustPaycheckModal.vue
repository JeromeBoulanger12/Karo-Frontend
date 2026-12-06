<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

interface Paycheck {
  id: string
  amount: { amount: number; currency: string }
  occurredAt: string
}

const props = withDefaults(defineProps<{
  isOpen: boolean
  paycheck?: Paycheck | null
  submitError?: string
}>(), {
  isOpen: false,
  paycheck: null,
  submitError: ''
})

const emit = defineEmits<{
  close: []
  save: [actualAmount: number]
}>()

const { t, locale } = useI18n()

const actual = ref<number | null>(null)
const error = ref('')

const expected = computed(() => props.paycheck?.amount.amount ?? 0)
const currency = computed(() => props.paycheck?.amount.currency ?? 'CAD')
const difference = computed(() => (actual.value ?? expected.value) - expected.value)

const formatCurrency = (value: number) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: currency.value }).format(value)

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(locale.value, { year: 'numeric', month: 'short', day: 'numeric' })

// Start from the expected amount each time the modal opens; keep the typed value after an error
watch(() => props.isOpen, (open) => {
  if (open && !props.submitError) {
    actual.value = expected.value
    error.value = ''
  }
})

const handleSubmit = () => {
  error.value = ''
  if (actual.value === null || actual.value < 0) {
    error.value = t('paycheck.adjust.errors.negative')
    return
  }
  emit('save', actual.value)
}
</script>

<template>
  <div v-if="isOpen && paycheck" class="modal-overlay" v-overlay-close="() => emit('close')">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ t('paycheck.adjust.title') }}</h2>
        <button class="modal-close" @click="emit('close')">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <p class="info">
          {{ t('paycheck.adjust.expected') }} <strong>{{ formatCurrency(expected) }}</strong>
          {{ t('paycheck.adjust.on', { date: formatDate(paycheck.occurredAt) }) }}
        </p>

        <div class="form-group">
          <label>{{ t('paycheck.adjust.received') }}</label>
          <input v-model.number="actual" type="number" step="0.01" min="0" />
        </div>

        <p v-if="difference !== 0" class="difference" :class="difference > 0 ? 'is-up' : 'is-down'">
          {{ difference > 0 ? t('paycheck.adjust.added') : t('paycheck.adjust.removed') }} {{ formatCurrency(Math.abs(difference)) }}
        </p>
        <p class="hint">
          {{ t('paycheck.adjust.hint') }}
        </p>

        <p v-if="error || submitError" class="error-text">{{ error || submitError }}</p>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">{{ t('common.save') }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 480px;
}


.info,
.hint {
  margin: 0;
  color: var(--text-muted);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.difference {
  margin: 0;
  font-weight: 700;
}

.difference.is-up {
  color: var(--success);
}

.difference.is-down {
  color: var(--danger);
}

.hint {
  font-size: 0.75rem;
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}

</style>
