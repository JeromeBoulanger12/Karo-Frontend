<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

interface Account {
  id: string
  name: string
  latestBalance?: { amount?: number }
  latestSnapshot?: { amount?: { amount?: number } }
}

const props = withDefaults(defineProps<{
  isOpen: boolean
  submitError?: string
  account?: Account | null
}>(), {
  isOpen: false,
  submitError: '',
  account: null
})

const emit = defineEmits<{
  close: []
  save: [payload: { balance: number; note?: string }]
}>()

const { t, locale } = useI18n()

// Same source as the account card: the latest balance, else the latest snapshot
const balanceOf = (account?: Account | null) =>
  account?.latestBalance?.amount ?? account?.latestSnapshot?.amount?.amount ?? 0

const formData = ref<{ balance: number }>({
  balance: balanceOf(props.account)
})
const note = ref('')

// 'set' types the new balance; 'adjust' adds or removes an amount from the current balance
const mode = ref<'set' | 'adjust'>('set')
const adjustment = ref<number>(0)

const currentBalance = computed(() => balanceOf(props.account))
const newBalance = computed(() => {
  const value = mode.value === 'set' ? formData.value.balance : currentBalance.value + (adjustment.value || 0)
  return Math.round((value || 0) * 100) / 100
})

// Setting the balance to 0 is often a typing mistake: it must be confirmed once before saving
const needsZeroConfirmation = computed(() => newBalance.value === 0 && currentBalance.value !== 0)
const zeroConfirmed = ref(false)
watch(newBalance, () => { zeroConfirmed.value = false })

watch(() => props.account, (newAccount) => {
  if (newAccount) {
    formData.value.balance = balanceOf(newAccount)
    adjustment.value = 0
  }
}, { deep: true, immediate: true })

// Start each fresh entry with an empty note; keep what was typed when reopened after an error
watch(() => props.isOpen, (open) => {
  if (open && !props.submitError) note.value = ''
})

// Called by the Save button and by Enter in any field; a balance of 0 still needs a second press to confirm
const handleSubmit = () => {
  if (needsZeroConfirmation.value && !zeroConfirmed.value) {
    zeroConfirmed.value = true
    return
  }
  emit('save', { balance: newBalance.value, note: note.value.trim() || undefined })
}

const handleClose = () => {
  emit('close')
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'CAD'
  }).format(value)
}
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" v-overlay-close="handleClose">
    <div class="modal" @click.stop>
      <div class="modal-header">
        <h2>{{ t('accountBalance.title') }}</h2>
        <button class="modal-close" @click="handleClose">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <div class="account-info">
          <p class="account-name">{{ account?.name }}</p>
          <p class="account-current">
            {{ t('accountBalance.currentBalance') }} <strong>{{ formatCurrency(currentBalance) }}</strong>
          </p>
        </div>

        <div class="mode-switch">
          <button type="button" :class="{ active: mode === 'set' }" @click="mode = 'set'">
            {{ t('accountBalance.modeSet') }}
          </button>
          <button type="button" :class="{ active: mode === 'adjust' }" @click="mode = 'adjust'">
            {{ t('accountBalance.modeAdjust') }}
          </button>
        </div>

        <div v-if="mode === 'set'" class="form-group">
          <label>{{ t('accountBalance.newBalanceLabel') }}</label>
          <input v-model.number="formData.balance" type="number" step="0.01" placeholder="0.00" @keydown.enter.prevent="handleSubmit" />
        </div>

        <div v-else class="form-group">
          <label>{{ t('accountBalance.adjustLabel') }}</label>
          <input v-model.number="adjustment" type="number" step="0.01" placeholder="0.00" @keydown.enter.prevent="handleSubmit" />
          <small class="form-hint">{{ t('accountBalance.adjustHint') }}</small>
        </div>

        <div class="balance-preview">
          <span class="preview-label">{{ t('accountBalance.previewLabel') }}</span>
          <span class="preview-value">{{ formatCurrency(newBalance) }}</span>
        </div>

        <p v-if="needsZeroConfirmation && zeroConfirmed" class="zero-warning">
          {{ t('accountBalance.zeroWarning') }}
        </p>

        <div class="form-group">
          <label>{{ t('accountBalance.noteLabel') }}</label>
          <input v-model="note" type="text" maxlength="500" :placeholder="t('accountBalance.notePlaceholder')" @keydown.enter.prevent="handleSubmit" />
        </div>
      </div>

        <p v-if="submitError" class="error-text">{{ submitError }}</p>

      <div class="modal-footer">
        <button class="btn-secondary" @click="handleClose">{{ t('common.cancel') }}</button>
        <button class="btn-primary" @click="handleSubmit">
          {{ needsZeroConfirmation && zeroConfirmed ? t('accountBalance.confirmZero') : t('common.save') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 500px;
}


.account-info {
  background: var(--surface);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  border-left: 4px solid var(--primary);
}

.account-name {
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  color: var(--text-primary);
  margin: 0 0 0.5rem 0;
}

.account-current {
  font-size: var(--font-size-sm);
  color: var(--text-muted);
  margin: 0;
}

.account-current strong {
  color: var(--text-primary);
  font-weight: var(--font-weight-semibold);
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

.mode-switch {
  display: flex;
  gap: var(--space-sm);
  margin-bottom: var(--space-md);
}

.mode-switch button {
  flex: 1;
  padding: var(--space-sm);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
}

.mode-switch button.active {
  border-color: var(--primary);
  color: var(--primary);
  font-weight: 600;
}

.zero-warning {
  color: var(--danger);
  font-size: var(--font-size-sm);
  margin: var(--space-sm) 0 0;
}

.balance-preview {
  background: var(--surface);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.preview-label {
  font-size: var(--font-size-sm);
  color: var(--text-muted);
  font-weight: var(--font-weight-semibold);
}

.preview-value {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  color: var(--primary);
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
</style>
