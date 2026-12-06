<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { accountsApi, type CostSharingReport } from '../api/accounts'
import { serverErrorMessage } from '../utils/serverErrors'

// How the bills of a joint account are shared between the two people: each one's income, the part proposed in
// proportion to it, the part set today and the part really paid. « Appliquer » sets every bill of the account to the
// chosen split, each paycheck paying its part.
const props = withDefaults(defineProps<{
  isOpen: boolean
  account?: { id: string; name: string } | null
  // A person's name (« Toi » for the user)
  nameOf: (userId: string) => string
}>(), {
  isOpen: false,
  account: null
})

const emit = defineEmits<{
  close: []
  applied: []
}>()

const { t, locale } = useI18n()

type Mode = 'proportional' | 'equal' | 'custom'

const report = ref<CostSharingReport | null>(null)
const loading = ref(false)
const applying = ref(false)
const error = ref('')
const notice = ref('')
const mode = ref<Mode>('proportional')
// Incomes as the user may correct them (someone who deposits only part of their pay), and the custom parts
const incomes = ref<Record<string, number>>({})
const customParts = ref<Record<string, number>>({})

const money = (amount: number) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: report.value?.currency || 'CAD', maximumFractionDigits: 0 }).format(amount)

const load = async () => {
  if (!props.account) return
  loading.value = true
  error.value = ''
  notice.value = ''
  try {
    report.value = await accountsApi.getCostSharing(props.account.id)
    incomes.value = Object.fromEntries(report.value.people.map(p => [p.userId, p.annualIncome]))
    customParts.value = Object.fromEntries(report.value.people.map(p => [p.userId, p.currentPercent || p.proposedPercent]))
    mode.value = 'proportional'
  } catch (err) {
    error.value = serverErrorMessage(err, t, t('costSharing.loadFailed'))
  } finally {
    loading.value = false
  }
}

watch(() => [props.isOpen, props.account?.id], () => {
  if (props.isOpen) load()
}, { immediate: true })

const people = computed(() => report.value?.people ?? [])

// Parts in proportion to the (possibly corrected) incomes, one decimal, adding up to 100: same rule as the server
const proportional = (values: Record<string, number>): Record<string, number> => {
  const ids = Object.keys(values)
  if (ids.length === 0) return {}
  const total = ids.reduce((sum, id) => sum + Math.max(values[id] || 0, 0), 0)
  const parts = Object.fromEntries(ids.map(id => [
    id,
    total > 0 ? Math.round(Math.max(values[id] || 0, 0) / total * 1000) / 10 : Math.round(1000 / ids.length) / 10
  ]))
  const gap = Math.round((100 - ids.reduce((sum, id) => sum + parts[id], 0)) * 10) / 10
  if (gap !== 0) {
    const largest = ids.reduce((a, b) => (parts[b] > parts[a] ? b : a))
    parts[largest] = Math.round((parts[largest] + gap) * 10) / 10
  }
  return parts
}

const chosenParts = computed<Record<string, number>>(() => {
  if (mode.value === 'equal') return proportional(Object.fromEntries(people.value.map(p => [p.userId, 1])))
  if (mode.value === 'custom') return Object.fromEntries(people.value.map(p => [p.userId, Number(customParts.value[p.userId]) || 0]))
  return proportional(incomes.value)
})

const totalChosen = computed(() => Math.round(Object.values(chosenParts.value).reduce((a, b) => a + b, 0) * 10) / 10)

// What each person would put into the bills a month
const monthlyShare = (userId: string) => (report.value?.monthlyBills ?? 0) * (chosenParts.value[userId] ?? 0) / 100

// Applying needs 100 %, at least one bill, and a paycheck on the account for each person who pays a part
const blocker = computed(() => {
  if (!report.value) return ''
  if (report.value.billCount === 0) return t('costSharing.noBills')
  if (Math.abs(totalChosen.value - 100) > 0.05) return t('costSharing.notHundred', { total: totalChosen.value })
  const missing = people.value.find(p => !p.planId && (chosenParts.value[p.userId] ?? 0) > 0)
  if (missing) return t('costSharing.noPaycheck', { name: props.nameOf(missing.userId) })
  return ''
})

const sourceLabel = (source: string) => t(`costSharing.source.${source}`)

const apply = async () => {
  if (!props.account || blocker.value) return
  const summary = people.value.map(p => `${props.nameOf(p.userId)} ${chosenParts.value[p.userId]} %`).join(' · ')
  if (!confirm(t('costSharing.confirm', { split: summary, count: report.value?.billCount ?? 0 }))) return
  applying.value = true
  error.value = ''
  try {
    report.value = await accountsApi.applyCostSharing(props.account.id, chosenParts.value)
    customParts.value = Object.fromEntries(report.value.people.map(p => [p.userId, p.currentPercent]))
    notice.value = t('costSharing.applied')
    emit('applied')
  } catch (err) {
    error.value = serverErrorMessage(err, t, t('costSharing.applyFailed'))
  } finally {
    applying.value = false
  }
}
</script>

<template>
  <div v-if="isOpen" class="modal-overlay" @click.self="emit('close')">
    <div class="modal">
      <div class="modal-header">
        <h2>{{ t('costSharing.title', { account: account?.name ?? '' }) }}</h2>
        <button class="modal-close" :aria-label="t('costSharing.close')" @click="emit('close')">
          <i class="mdi mdi-close"></i>
        </button>
      </div>

      <div class="modal-body">
        <p v-if="loading" class="hint">{{ t('common.loading') }}</p>
        <p v-if="error" class="error-text">{{ error }}</p>
        <p v-if="notice" class="notice">{{ notice }}</p>

        <template v-if="report && !loading">
          <p class="intro">{{ t('costSharing.intro') }}</p>
          <p class="bills-total">
            {{ t('costSharing.billsTotal', { count: report.billCount, amount: money(report.monthlyBills) }, report.billCount) }}
          </p>

          <!-- Today: income, part set on the bills, part really paid -->
          <div class="table-wrap">
            <table class="sharing-table">
              <thead>
                <tr>
                  <th>{{ t('costSharing.person') }}</th>
                  <th>{{ t('costSharing.income') }}</th>
                  <th>{{ t('costSharing.current') }}</th>
                  <th>{{ t('costSharing.paid') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="person in people" :key="person.userId">
                  <td>
                    <strong>{{ nameOf(person.userId) }}</strong>
                    <small v-if="person.planName">{{ person.planName }}</small>
                  </td>
                  <td>
                    <span class="money-input small">
                      <input v-model.number="incomes[person.userId]" type="number" min="0" step="1000" :aria-label="t('costSharing.income')" />
                      <span>$</span>
                    </span>
                    <small>{{ sourceLabel(person.incomeSource) }}</small>
                  </td>
                  <td>{{ person.currentPercent }} %</td>
                  <td>
                    {{ person.paidPercent }} %
                    <small>{{ money(person.paidLast90Days) }}</small>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- The split to apply -->
          <h3 class="section">{{ t('costSharing.how') }}</h3>
          <div class="modes" role="radiogroup">
            <label class="mode" :class="{ selected: mode === 'proportional' }">
              <input v-model="mode" type="radio" value="proportional" />
              <span>
                <strong>{{ t('costSharing.modes.proportional.title') }}</strong>
                <small>{{ t('costSharing.modes.proportional.text') }}</small>
              </span>
            </label>
            <label class="mode" :class="{ selected: mode === 'equal' }">
              <input v-model="mode" type="radio" value="equal" />
              <span>
                <strong>{{ t('costSharing.modes.equal.title') }}</strong>
                <small>{{ t('costSharing.modes.equal.text') }}</small>
              </span>
            </label>
            <label class="mode" :class="{ selected: mode === 'custom' }">
              <input v-model="mode" type="radio" value="custom" />
              <span>
                <strong>{{ t('costSharing.modes.custom.title') }}</strong>
                <small>{{ t('costSharing.modes.custom.text') }}</small>
              </span>
            </label>
          </div>

          <!-- What each one would pay -->
          <div class="split">
            <div v-for="person in people" :key="person.userId" class="split-row">
              <span class="split-name">{{ nameOf(person.userId) }}</span>
              <span v-if="mode === 'custom'" class="money-input small">
                <input v-model.number="customParts[person.userId]" type="number" min="0" max="100" step="0.1" />
                <span>%</span>
              </span>
              <strong v-else class="split-part">{{ chosenParts[person.userId] }} %</strong>
              <span class="split-month">{{ t('costSharing.perMonth', { amount: money(monthlyShare(person.userId)) }) }}</span>
            </div>
            <div class="split-bar" aria-hidden="true">
              <span
                v-for="(person, index) in people"
                :key="person.userId"
                :class="`part-${index % 3}`"
                :style="{ width: `${Math.max(chosenParts[person.userId] ?? 0, 0)}%` }"
              ></span>
            </div>
          </div>

          <p v-if="blocker" class="hint warn">{{ blocker }}</p>
          <p class="hint">{{ t('costSharing.applyHint') }}</p>
        </template>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">{{ t('costSharing.close') }}</button>
        <button class="btn-primary" :disabled="!report || !!blocker || applying" @click="apply">
          <i class="mdi mdi-check"></i> {{ t('costSharing.apply') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Shell, header, footer, buttons and fields come from styles/modal.css */
.modal-overlay > .modal {
  max-width: 640px;
}

.intro,
.bills-total {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.9rem;
}

.bills-total {
  font-weight: 600;
  color: var(--text-primary);
}

.table-wrap {
  overflow-x: auto;
}

.sharing-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

.sharing-table th {
  text-align: left;
  padding: 0.5rem;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border);
}

.sharing-table td {
  padding: 0.6rem 0.5rem;
  vertical-align: top;
  border-bottom: 1px solid var(--border);
}

.sharing-table small {
  display: block;
  color: var(--text-muted);
  font-size: 0.75rem;
}

.money-input {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.money-input input {
  font-weight: 700;
}

.money-input > span {
  color: #475569;
  font-weight: 700;
}

.sharing-table .money-input input {
  width: 7.5rem;
}

.section {
  margin: 0.5rem 0 0;
  font-size: 1rem;
  color: var(--text-primary);
}

.modes {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mode {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  cursor: pointer;
}

.mode.selected {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.mode input {
  margin-top: 0.2rem;
}

.mode span {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.mode small {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.split {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border-radius: var(--radius-lg);
  background: var(--neutral-50);
}

.split-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.split-name {
  flex: 1;
  font-weight: 600;
}

.split-part {
  min-width: 4rem;
  text-align: right;
}

.split-month {
  min-width: 8rem;
  text-align: right;
  color: var(--text-muted);
  font-size: 0.85rem;
}

.split-row .money-input input {
  width: 4.5rem;
}

.split-bar {
  display: flex;
  height: 0.6rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--border);
}

.split-bar .part-0 {
  background: #2563eb;
}

.split-bar .part-1 {
  background: #7c3aed;
}

.split-bar .part-2 {
  background: #10b981;
}

.hint {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.8rem;
}

.hint.warn {
  color: #b45309;
  font-weight: 600;
}

.notice {
  margin: 0;
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-lg);
  background: #ecfdf5;
  color: #047857;
}

.error-text {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}
</style>
