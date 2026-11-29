<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  type EnvelopeSummary,
  parseDateOnly,
  nextPaymentDate,
  daysUntil,
  formatShortDate,
  formatMoney,
  isBillPurpose
} from '../utils/envelopes'
import { isBillPaidForCycle } from '../utils/calendar'

const props = defineProps<{
  envelope: EnvelopeSummary
}>()

const { t } = useI18n()

const emit = defineEmits<{
  select: [envelope: EnvelopeSummary]
  edit: [envelope: EnvelopeSummary]
}>()

const balance = computed(() => props.envelope.balance?.amount ?? 0)
const currency = computed(() => props.envelope.balance?.currency ?? 'CAD')
const target = computed(() => props.envelope.targetAmount?.amount ?? 0)
const percentage = computed(() => (target.value > 0 ? Math.min((balance.value / target.value) * 100, 100) : 0))

const isBill = computed(() => isBillPurpose(props.envelope.purpose))
const purposeLabel = computed(() => t(`enums.envelopePurposes.${props.envelope.purpose}`))

// One icon per purpose, on a tile tinted with the envelope's colour
const purposeIcons: Record<string, string> = {
  GeneralReserve: 'mdi-shield-check-outline',
  Bill: 'mdi-file-document-outline',
  Mortgage: 'mdi-home-outline',
  SavingsGoal: 'mdi-piggy-bank-outline',
  DebtPayment: 'mdi-credit-card-outline',
  WeeklyExpenses: 'mdi-cart-outline'
}
const purposeIcon = computed(() => purposeIcons[props.envelope.purpose] ?? 'mdi-wallet-outline')
const color = computed(() => props.envelope.color || '#2563eb')
const iconStyle = computed(() => ({ color: color.value, background: `color-mix(in srgb, ${color.value} 16%, white)` }))

// Once the next due date is covered by a payment, the row says « Payée » instead of counting down to it
const lastPaid = computed(() => parseDateOnly(props.envelope.billLastPaidDate))
const paidForCycle = computed(() =>
  isBill.value && isBillPaidForCycle({ name: '', amount: 0, scheduleJson: props.envelope.billPaymentScheduleJson, lastPaidDate: props.envelope.billLastPaidDate })
)

// The next due date of a bill, shown as a chip whose tone says how close it is
const nextDue = computed(() => (isBill.value && !paidForCycle.value ? nextPaymentDate(props.envelope.billPaymentScheduleJson) : null))
const dueChip = computed(() => {
  if (!nextDue.value) return null
  const days = daysUntil(nextDue.value)
  const when = days === 0 ? t('envelopes.row.today') : days === 1 ? t('envelopes.row.tomorrow') : t('envelopes.row.inDays', { days })
  const tone = days <= 1 ? 'is-now' : days <= 7 ? 'is-soon' : 'is-later'
  return { text: t('envelopes.row.dueDate', { date: formatShortDate(nextDue.value), when }), tone }
})

// The other status lines: last payment, automatic withdrawal, target date
const statusLines = computed(() => {
  const lines: string[] = []
  // The paid chip already carries the date
  if (lastPaid.value && !paidForCycle.value) lines.push(t('envelopes.row.paidOn', { date: formatShortDate(lastPaid.value) }))
  if (props.envelope.isAutomaticWithdrawal && props.envelope.withdrawalFrequency) {
    const frequency = t(`enums.recurrenceFrequencies.${props.envelope.withdrawalFrequency}`)
    lines.push(t('envelopes.row.withdrawal', { frequency }))
  }
  const targetDate = parseDateOnly(props.envelope.targetDate)
  if (targetDate && !isBill.value) lines.push(t('envelopes.row.targetDate', { date: formatShortDate(targetDate) }))
  return lines
})
</script>

<template>
  <div class="envelope-row" @click="emit('select', envelope)">
    <div class="row-icon" :style="iconStyle">
      <i class="mdi" :class="purposeIcon"></i>
    </div>

    <div class="row-name">
      <div class="name">{{ envelope.name }}</div>
      <div class="purpose">
        <span class="chip chip-purpose">{{ purposeLabel }}</span>
        <span v-if="envelope.isShareable" class="chip chip-shared">{{ t('envelopes.row.shared') }}</span>
        <span v-if="envelope.linkedEnvelopeId" class="chip chip-linked">{{ t('envelopes.row.linked') }}</span>
      </div>
    </div>

    <div class="row-amount">
      <div class="amount">
        <strong>{{ formatMoney(balance, currency) }}</strong>
        <span v-if="target > 0" class="target"> / {{ formatMoney(target, currency) }}</span>
        <span v-if="target > 0" class="percent">{{ Math.round(percentage) }} %</span>
      </div>
      <div v-if="target > 0" class="progress">
        <div class="progress-fill" :style="{ width: percentage + '%', background: color }" :class="{ full: percentage >= 100 }"></div>
      </div>
    </div>

    <div class="row-status">
      <span v-if="paidForCycle && lastPaid" class="chip chip-paid">
        <i class="mdi mdi-check-circle"></i> {{ t('envelopes.row.paid', { date: formatShortDate(lastPaid) }) }}
      </span>
      <span v-else-if="dueChip" class="chip chip-due" :class="dueChip.tone">
        <i class="mdi mdi-calendar-clock"></i> {{ dueChip.text }}
      </span>
      <div v-for="line in statusLines" :key="line" class="status-line">{{ line }}</div>
    </div>

    <button class="edit-button" :title="t('envelopes.row.edit')" :aria-label="t('envelopes.row.edit')" @click.stop="emit('edit', envelope)">
      <i class="mdi mdi-pencil"></i>
    </button>
  </div>
</template>

<style scoped>
/* Each envelope is a soft tile on the white card: it lifts to white on hover */
.envelope-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1.6fr) minmax(0, 1.6fr) minmax(0, 1.6fr) auto;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 0.9rem;
  margin-bottom: 0.5rem;
  /* Light blue with a grey frame, so each envelope of the account stands out */
  background: #eaf2ff;
  border: 1px solid #cbd5e1;
  border-radius: 14px;
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast), transform var(--transition-fast);
}

.envelope-row:last-child {
  margin-bottom: 0;
}

.envelope-row:hover {
  background: #ffffff;
  border-color: #94a3b8;
  box-shadow: var(--shadow-md);
  transform: translateY(-1px);
}

.row-icon {
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  font-size: 1.3rem;
  flex-shrink: 0;
}

.row-name,
.row-amount,
.row-status {
  min-width: 0;
}

.name {
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.purpose {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.25rem;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.chip-purpose {
  background: #ffffff;
  border: 1px solid var(--border-light);
  color: var(--text-muted);
}

.chip-shared {
  background: #fef3c7;
  color: #92400e;
}

.chip-linked {
  background: #e0e7ff;
  color: #3730a3;
}

.amount {
  display: flex;
  align-items: baseline;
  gap: 0.25rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.amount strong {
  font-size: 1rem;
  font-weight: 800;
  color: var(--text-primary);
}

.target {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.percent {
  margin-left: auto;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted);
}

.progress {
  margin-top: 0.4rem;
  height: 7px;
  background: rgba(15, 23, 42, 0.08);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  transition: width var(--transition-slow);
}

.progress-fill.full {
  background: var(--success) !important;
}

.row-status {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
}

/* The due date: blue when far, amber within the week, rose today or tomorrow */
.chip-due.is-later {
  background: var(--primary-soft);
  color: var(--primary);
}

.chip-due.is-soon {
  background: #fef3c7;
  color: #92400e;
}

.chip-due.is-now {
  background: #ffe4e6;
  color: #9f1239;
}

.chip-paid {
  background: #d1fae5;
  color: #065f46;
}

.status-line {
  font-size: 0.78rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.edit-button {
  width: 36px;
  height: 36px;
  border: 1px solid var(--border-light);
  background: #ffffff;
  border-radius: 999px;
  cursor: pointer;
  color: var(--text-muted);
  font-size: 1.05rem;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.edit-button:hover {
  background: var(--primary-soft);
  border-color: var(--primary-border);
  color: var(--primary);
}

@media (max-width: 800px) {
  .envelope-row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    row-gap: 0.6rem;
  }

  .row-amount,
  .row-status {
    grid-column: 1 / -1;
  }

  /* The pencil stays beside the name instead of ending up alone on a last row */
  .edit-button {
    grid-column: 3;
    grid-row: 1;
  }
}
</style>
