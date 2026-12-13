<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// Amounts that bring an envelope's balance back to what the next paycheck puts in it, or to its total.
// "add" offers what is missing, "withdraw" what is above; a reference the balance already matches is left out.
const props = withDefaults(defineProps<{
  mode: 'add' | 'withdraw'
  balance: number
  currency: string
  perPaycheck?: number | null
  total?: number | null
}>(), {
  perPaycheck: null,
  total: null
})

const emit = defineEmits<{
  select: [amount: number]
}>()

const { t } = useI18n()

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: props.currency }).format(value)

// The gap with a reference, in the direction of the modal, rounded to the cent (null when none)
const gapTo = (reference: number | null) => {
  if (!reference || reference <= 0) return null
  const gap = props.mode === 'add' ? reference - props.balance : props.balance - reference
  const rounded = Math.round(gap * 100) / 100
  return rounded > 0 ? rounded : null
}

const suggestions = computed(() => [
  { key: 'perPaycheck', reference: props.perPaycheck, amount: gapTo(props.perPaycheck) },
  { key: 'total', reference: props.total, amount: gapTo(props.total) }
].filter((s): s is { key: string; reference: number; amount: number } => s.amount !== null))
</script>

<template>
  <div v-if="suggestions.length" class="suggestions">
    <p class="suggestions-title">
      <i class="mdi mdi-lightbulb-outline"></i>{{ t('envelopes.suggestions.title') }}
    </p>
    <button
      v-for="suggestion in suggestions"
      :key="suggestion.key"
      type="button"
      class="suggestion"
      @click="emit('select', suggestion.amount)"
    >
      <strong>{{ mode === 'add' ? '+' : '−' }}{{ formatCurrency(suggestion.amount) }}</strong>
      <span>{{ t(`envelopes.suggestions.${mode}.${suggestion.key}`, { amount: formatCurrency(suggestion.reference) }) }}</span>
    </button>
  </div>
</template>

<style scoped>
.suggestions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.suggestions-title {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-muted);
}

.suggestion {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 0.875rem;
  text-align: left;
  cursor: pointer;
}

.suggestion:hover {
  border-color: var(--primary);
}

.suggestion strong {
  color: var(--primary);
  white-space: nowrap;
}

.suggestion span {
  color: var(--text-muted);
}
</style>
