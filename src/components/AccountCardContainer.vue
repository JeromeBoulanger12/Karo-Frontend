<script setup lang="ts">
import { ref, computed, inject, watch, onBeforeUnmount } from 'vue'
import KButton from './KButton.vue'
import Sortable from 'sortablejs'
import EnvelopeRow from './EnvelopeRow.vue'
import AccountBalanceChart from './AccountBalanceChart.vue'
import AccountSparkline from './AccountSparkline.vue'
import HelpTip from './HelpTip.vue'
import { useI18n } from 'vue-i18n'
import type { EnvelopeSummary } from '../utils/envelopes'
import { accountTypeKey, canTransferBetween, isCreditAccount, showsSurplus } from '../utils/accounts'
import { hasFeature } from '../utils/plans'

interface Account {
  id: string
  name: string
  type: string
  currency: string
  latestBalance?: { amount?: number }
  latestSnapshot?: { amount?: { amount?: number } }
  creditLimit?: { amount: number; currency?: string } | null
  // Joint account: shared with household members (jointWith names them)
  isJoint?: boolean
  jointWith?: string
}

const { t, locale } = useI18n()

// Closes the « ⋯ » menu once one of its actions was chosen
const closeMenu = (event: Event) => (event.currentTarget as HTMLElement).closest('details')?.removeAttribute('open')

const props = withDefaults(defineProps<{
  account: Account
  envelopes: EnvelopeSummary[]
  history?: { capturedAt: string; amount: { amount: number; currency: string } }[]
  // Balance minus the total of this account's envelopes; negative means a deficit
  surplus?: number | null
  // When the balance was last recorded; old or missing values are flagged as stale
  balanceDate?: string | null
}>(), { surplus: null, balanceDate: null })

const STALE_AFTER_DAYS = 7
const balanceAgeDays = computed(() => {
  if (!props.balanceDate) return null
  return Math.floor((Date.now() - new Date(props.balanceDate).getTime()) / (24 * 60 * 60 * 1000))
})
const isBalanceStale = computed(() => balanceAgeDays.value === null || balanceAgeDays.value > STALE_AFTER_DAYS)
const balanceFreshnessLabel = computed(() => {
  if (balanceAgeDays.value === null) return t('dashboard.account.balanceNone')
  if (balanceAgeDays.value === 0) return t('dashboard.account.balanceToday')
  return t('dashboard.account.balanceDaysAgo', { days: balanceAgeDays.value })
})

const emit = defineEmits<{
  'add-envelope': [accountId: string]
  'select-envelope': [envelope: EnvelopeSummary]
  'edit-envelope': [envelope: EnvelopeSummary]
  'pay-envelope': [envelope: EnvelopeSummary]
  'transfer-envelope': [envelope: EnvelopeSummary]
  'withdraw-envelope': [envelope: EnvelopeSummary]
  'edit-account': [account: Account]
  'edit-balance': [account: Account]
  'transfer-account': [account: Account]
  'view-history': [account: Account]
  // Joint account: how its bills are shared between the two people
  'cost-sharing': [account: Account]
  'reorder-envelopes': [accountId: string, envelopeIds: string[]]
}>()

// Drag and drop to arrange this account's envelopes. On a touch screen a short press starts the drag,
// so a plain swipe still scrolls the list.
const envelopeListEl = ref<HTMLElement | null>(null)
let sortable: Sortable | null = null

watch(envelopeListEl, (el) => {
  sortable?.destroy()
  sortable = el
    ? Sortable.create(el, {
        animation: 150,
        delay: 250,
        delayOnTouchOnly: true,
        touchStartThreshold: 5,
        disabled: !canArrange.value,
        onEnd: (evt) => {
          const oldIndex = evt.oldIndex ?? 0
          const newIndex = evt.newIndex ?? 0
          if (oldIndex === newIndex) return

          // Sortable moved the element in the DOM; put it back so Vue stays in charge of the list.
          // The new order is then applied from the data, and the dashboard reloads.
          evt.item.remove()
          evt.from.insertBefore(evt.item, evt.from.children[oldIndex] ?? null)

          const ids = props.envelopes.map(e => e.id)
          const [moved] = ids.splice(oldIndex, 1)
          ids.splice(newIndex, 0, moved)
          emit('reorder-envelopes', props.account.id, ids)
        }
      })
    : null
}, { flush: 'post' })

onBeforeUnmount(() => sortable?.destroy())

// Accounts start folded: the header shows the balance and surplus, and the envelopes open on demand
const isExpanded = ref(false)
// The full history chart is heavy; the header sparkline shows the trend, this opens the detail
const showHistory = ref(false)

// Balance history visuals are part of the paid tiers; provided by App.vue from the subscription
const subscriptionFeatures = inject('subscriptionFeatures', ref({ features: [] as string[] }))
const canShowHistory = computed(() => hasFeature(subscriptionFeatures.value, 'BalanceHistory'))

// Free plan: the envelopes stay in their order but cannot be dragged. Declared after subscriptionFeatures,
// because the watch below reads it during setup.
const canArrange = computed(() => hasFeature(subscriptionFeatures.value, 'EnvelopeCustomization'))
watch(canArrange, (allowed) => sortable?.option('disabled', !allowed))

const accountBalance = computed(() => {
  return props.account.latestBalance?.amount ?? props.account.latestSnapshot?.amount?.amount ?? 0
})

// A credit card's balance is what is owed: shown in red, and no surplus
const isCredit = computed(() => isCreditAccount(props.account.type))

const showSurplus = computed(() => showsSurplus(props.account.type))

// Transfers are a paid-tier feature, and never from a credit card or another debt account
const canTransfer = computed(() => hasFeature(subscriptionFeatures.value, 'Transfers') && canTransferBetween(props.account.type))

// The account type in the user's language; an unknown type is shown as it is
const typeLabel = computed(() => {
  const key = accountTypeKey(props.account.type)
  return key ? t(`enums.accountTypes.${key}`) : props.account.type
})

// Credit utilisation: the amount owed against the credit limit. Below 30% is good, 30% to 50% is a
// warning and 50% or more is high, the usual guideline for a card's standing.
const creditLimit = computed(() => props.account.creditLimit?.amount ?? null)
const creditUsage = computed(() => {
  if (!isCredit.value || !creditLimit.value || creditLimit.value <= 0) return null
  return (accountBalance.value / creditLimit.value) * 100
})
const creditUsageLevel = computed(() => {
  const percent = creditUsage.value
  if (percent === null) return null
  if (percent < 30) return 'good'
  if (percent < 50) return 'warning'
  return 'danger'
})

const envelopesCount = computed(() => {
  return props.envelopes.length
})

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: props.account.currency || 'CAD'
  }).format(value)
}

const getAccountIcon = (type: string) => {
  const typeMap: Record<string, string> = {
    checking: 'mdi-bank',
    savings: 'mdi-piggy-bank',
    credit: 'mdi-credit-card',
    creditcard: 'mdi-credit-card',
    investment: 'mdi-chart-line'
  }
  return typeMap[type?.toLowerCase()] || 'mdi-bank'
}

const getIconBackground = (type: string) => {
  const typeMap: Record<string, string> = {
    checking: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)',
    savings: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
    credit: 'linear-gradient(135deg, #fecaca 0%, #fca5a5 100%)',
    creditcard: 'linear-gradient(135deg, #fecaca 0%, #fca5a5 100%)',
    investment: 'linear-gradient(135deg, #e9d5ff 0%, #d8b4fe 100%)'
  }
  return typeMap[type?.toLowerCase()] || 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)'
}

const getIconColor = (type: string) => {
  const typeMap: Record<string, string> = {
    checking: 'var(--primary)',
    savings: 'var(--success)',
    credit: 'var(--danger)',
    creditcard: 'var(--danger)',
    investment: 'var(--secondary)'
  }
  return typeMap[type?.toLowerCase()] || 'var(--primary)'
}

const toggleExpand = () => {
  isExpanded.value = !isExpanded.value
}
</script>

<template>
  <div class="account-container">
    <!-- Account Header -->
    <div class="account-header-main" :class="{ expanded: isExpanded }" @click="toggleExpand">
      <div class="account-info">
        <div class="account-leading">
          <div class="account-icon" :style="{ background: getIconBackground(account.type), color: getIconColor(account.type) }">
            <i :class="`mdi ${getAccountIcon(account.type)}`"></i>
          </div>
        </div>
        <div class="account-info-text">
          <div class="account-name">
            {{ account.name }}
            <!-- Joint account: who shares it (the owner, for a co-holder; the co-holders, for the owner) -->
            <span v-if="account.isJoint" class="badge-joint" :title="account.jointWith">
              <i class="mdi mdi-account-multiple"></i>
              {{ t('jointAccount.badge') }}
            </span>
          </div>
          <div v-if="account.isJoint && account.jointWith" class="account-joint-with">
            {{ t('jointAccount.with', { names: account.jointWith }) }}
          </div>
          <div class="account-meta">
            <span><i class="mdi mdi-globe" style="font-size: 0.75rem;"></i> {{ account.currency || 'CAD' }}</span>
            <span>{{ typeLabel }}</span>
          </div>
        </div>
      </div>
      <AccountSparkline v-if="canShowHistory" :account-id="account.id" :history="history" />
      <div class="account-balance-section">
        <div class="account-balance">
          <div class="account-balance-label">{{ t('dashboard.account.balance') }}</div>
          <div class="account-balance-amount" :class="{ 'is-debt': isCredit }">{{ formatCurrency(accountBalance) }}</div>
          <div v-if="creditUsage !== null" class="credit-usage" :class="`is-${creditUsageLevel}`">
            <div class="credit-usage-text">
              <span>{{ t('debtTerms.usage', { amount: formatCurrency(accountBalance), limit: formatCurrency(creditLimit ?? 0) }) }}</span>
              <span class="credit-usage-percent">{{ Math.round(creditUsage) }} %</span>
            </div>
            <div class="credit-usage-track">
              <div class="credit-usage-fill" :style="{ width: `${Math.min(creditUsage, 100)}%` }"></div>
            </div>
          </div>
          <div v-else-if="isCredit" class="credit-usage-missing">{{ t('debtTerms.creditLimitMissing') }}</div>
          <div class="balance-freshness" :class="{ 'is-stale': isBalanceStale }">{{ balanceFreshnessLabel }}</div>
          <div v-if="surplus !== null && showSurplus" class="surplus-box" :class="surplus < 0 ? 'is-deficit' : 'is-surplus'">
            <i class="mdi" :class="surplus < 0 ? 'mdi-alert-circle' : 'mdi-check-circle'"></i>
            <div class="surplus-text">
              <span class="surplus-label">
                {{ surplus < 0 ? t('dashboard.stats.deficit') : t('dashboard.stats.surplus') }}
                <HelpTip topic="surplus" faq="surplus" />
              </span>
              <span class="surplus-amount">{{ formatCurrency(Math.abs(surplus)) }}</span>
            </div>
          </div>
        </div>
        <div class="balance-actions">
          <KButton variant="white" size="sm" @click.stop="emit('edit-balance', account)">
            {{ t('dashboard.account.adjustBalance') }}
          </KButton>
          <!-- The rarer actions sit behind one « ⋯ » button, so the header stays readable -->
          <details class="more-menu" @click.stop>
            <summary :title="t('dashboard.account.editAccount')" :aria-label="t('dashboard.account.editAccount')">
              <i class="mdi mdi-dots-horizontal"></i>
            </summary>
            <div class="more-menu-list">
              <button type="button" @click="closeMenu($event); emit('edit-account', account)">
                <i class="mdi mdi-pencil-outline"></i> {{ t('dashboard.account.editAccount') }}
              </button>
              <button v-if="canTransfer" type="button" @click="closeMenu($event); emit('transfer-account', account)">
                <i class="mdi mdi-swap-horizontal"></i> {{ t('dashboard.account.transfer') }}
              </button>
              <button v-if="canShowHistory" type="button" @click="closeMenu($event); emit('view-history', account)">
                <i class="mdi mdi-history"></i> {{ t('dashboard.account.history') }}
              </button>
              <button v-if="account.isJoint" type="button" @click="closeMenu($event); emit('cost-sharing', account)">
                <i class="mdi mdi-scale-balance"></i> {{ t('costSharing.menu') }}
              </button>
            </div>
          </details>
        </div>
      </div>
      <button class="expand-toggle" :class="{ rotated: isExpanded }" @click.stop="toggleExpand">
        <i class="mdi mdi-chevron-up"></i>
      </button>
    </div>

    <!-- Account Body (Envelopes) -->
    <div v-show="isExpanded" class="account-body" :class="{ expanded: isExpanded }">
      <div class="section-header">
        <h4 class="section-subtitle">{{ t('dashboard.account.envelopesCount', { count: envelopesCount }) }}</h4>
        <button v-if="canShowHistory" class="btn-link" @click="showHistory = !showHistory">
          <i class="mdi" :class="showHistory ? 'mdi-chart-line-variant' : 'mdi-chart-line'"></i>
          {{ showHistory ? t('dashboard.account.hideHistory') : t('dashboard.account.showHistory') }}
        </button>
      </div>

      <div v-if="canShowHistory && showHistory" class="chart-section">
        <AccountBalanceChart :account-id="account.id" :days="30" />
      </div>

      <div v-if="envelopes.length === 0" class="empty-envelopes">
        <i class="mdi mdi-inbox-outline"></i>
        <p>{{ t('dashboard.account.noEnvelopes') }}</p>
      </div>

      <div v-else ref="envelopeListEl" class="envelope-list">
        <EnvelopeRow
          v-for="envelope in envelopes"
          :data-id="envelope.id"
          :key="envelope.id"
          :envelope="envelope"
          @select="emit('select-envelope', $event)"
          @edit="emit('edit-envelope', $event)"
          @pay="emit('pay-envelope', $event)"
          @transfer="emit('transfer-envelope', $event)"
          @withdraw="emit('withdraw-envelope', $event)"
        />
      </div>

      <div class="account-actions">
        <KButton size="sm" icon="mdi-plus" @click="emit('add-envelope', account.id)">
          {{ t('dashboard.account.addEnvelope') }}
        </KButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The account wears the hero's gradient; its envelopes stay on white, where a list reads best */
.account-container {
  background: white;
  border-radius: var(--radius-xl);
  overflow: visible;
  margin-bottom: 1.5rem;
  box-shadow: var(--shadow-xl);
  transition: box-shadow var(--transition-base);
}

.account-header-main {
  padding: 1.25rem 1.5rem;
  display: flex;
  align-items: center;
  gap: 1.5rem;
  cursor: pointer;
  border-radius: var(--radius-xl);
  background: var(--gradient-deep);
  color: #ffffff;
}

.account-header-main.expanded {
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
}

.account-info {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1rem;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.credit-usage {
  --usage-color: #6ee7b7;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-top: 0.5rem;
  min-width: 220px;
}

.credit-usage.is-warning {
  --usage-color: #fde68a;
}

.credit-usage.is-danger {
  --usage-color: #fca5a5;
}

.credit-usage-text {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.8);
}

.credit-usage-percent {
  font-weight: 700;
  color: var(--usage-color);
}

.credit-usage-track {
  height: 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.2);
  overflow: hidden;
}

.credit-usage-fill {
  height: 100%;
  background: var(--usage-color);
  transition: width var(--transition-slow);
}

.credit-usage-missing {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.72);
  font-style: italic;
}

.account-leading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.account-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  flex-shrink: 0;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.2);
}

.account-info-text {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.account-name {
  font-size: 1.125rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: #ffffff;
}

.badge-joint {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  margin-left: 0.5rem;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0;
  vertical-align: middle;
  white-space: nowrap;
}

.account-joint-with {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.85);
}

.account-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.75);
}

.account-balance-section {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.account-balance {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
}

.account-balance-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.75);
}

.balance-freshness {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.7);
}

.balance-freshness.is-stale {
  color: #fde68a;
  font-weight: 600;
}

/* Surplus / deficit: a solid light chip, so it pops on the gradient */
.surplus-box {
  margin-top: 0.5rem;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.85rem 0.35rem 0.6rem;
  border-radius: 999px;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.18);
}

.surplus-box > .mdi {
  font-size: 1.25rem;
}

.surplus-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.surplus-label {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.surplus-amount {
  font-size: 1.15rem;
  font-weight: 800;
}

.surplus-box.is-surplus {
  background: #d1fae5;
  color: #065f46;
}

.surplus-box.is-deficit {
  background: #ffe4e6;
  color: #9f1239;
}

.surplus-box.is-deficit .surplus-amount::before {
  content: '−';
}

.account-balance-amount {
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.account-balance-amount.is-debt {
  color: #fecaca;
}

.balance-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

/* « ⋯ » menu: a native <details>, so it needs no script to open, close or stay keyboard-friendly */
.more-menu {
  position: relative;
}

.more-menu summary {
  list-style: none;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  font-size: 1.25rem;
  cursor: pointer;
  transition: background var(--transition-fast);
}

.more-menu summary::-webkit-details-marker {
  display: none;
}

.more-menu summary:hover,
.more-menu[open] summary {
  background: rgba(255, 255, 255, 0.26);
}

.more-menu-list {
  position: absolute;
  right: 0;
  top: calc(100% + 0.35rem);
  z-index: 20;
  min-width: 13rem;
  padding: 0.35rem;
  background: white;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
}

.more-menu-list button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-primary);
  font-size: 0.875rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.more-menu-list button:hover {
  background: var(--primary-soft);
  color: var(--primary);
}

.more-menu-list i {
  color: var(--text-muted);
}

.expand-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.3);
  cursor: pointer;
  color: #ffffff;
  transition: background var(--transition-fast), transform var(--transition-base);
  font-size: 1.35rem;
  flex-shrink: 0;
}

.expand-toggle:hover {
  background: rgba(255, 255, 255, 0.26);
}

.expand-toggle.rotated {
  transform: rotate(180deg);
}

.account-body {
  padding: 1rem 1.5rem 1.25rem;
  background: white;
  border-radius: 0 0 var(--radius-xl) var(--radius-xl);
  display: none;
}

.account-body.expanded {
  display: block;
  animation: slideDown 0.3s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.section-subtitle {
  color: var(--text-primary);
  font-size: 1rem;
  font-weight: 600;
  margin: 0;
}

.btn-link {
  background: none;
  border: none;
  color: var(--primary);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.btn-link:hover {
  text-decoration: underline;
}

.chart-section {
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--border);
}

.empty-envelopes {
  text-align: center;
  padding: 2rem 1rem;
  color: var(--text-muted);
}

.empty-envelopes i {
  font-size: 2rem;
  display: block;
  margin-bottom: 0.5rem;
  color: var(--primary-border);
}

/* A divided list, not a stack of boxes: the card is the frame */
.envelope-list {
  display: flex;
  flex-direction: column;
  margin-bottom: 1rem;
}

.account-actions {
  display: flex;
  gap: 0.75rem;
}

@media (max-width: 1024px) {
  .account-header-main {
    flex-wrap: wrap;
  }
}

@media (max-width: 640px) {
  .account-header-main {
    padding: 1rem;
    flex-direction: column;
    align-items: stretch;
    position: relative;
  }

  .account-info {
    grid-template-columns: 1fr;
  }

  .account-balance-section {
    justify-content: space-between;
    flex-wrap: wrap;
  }

  .account-balance {
    text-align: left;
    order: -1;
  }

  .expand-toggle {
    position: absolute;
    top: 1rem;
    right: 1rem;
  }

  .account-body {
    padding: 1rem;
  }

  .account-actions {
    flex-direction: column;
  }
}
</style>
