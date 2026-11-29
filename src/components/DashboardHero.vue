<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import KButton from './KButton.vue'
import { notificationsApi } from '../api/notifications'
import { userSettingsApi } from '../api/userSettings'

interface Money {
  amount: number
  currency: string
}

// The summary band at the top of the dashboard: the three numbers that say where the budget stands,
// before any account is opened. The amounts come from the dashboard; the name and the alerts are loaded here.
const props = defineProps<{
  available: Money | null
  nextPayday: { date: string; amount: Money | null; name: string } | null
  tier: 'Free' | 'Pro' | 'Family'
  showDeposit: boolean
}>()

const emit = defineEmits<{ (e: 'deposit'): void }>()

const { t, locale } = useI18n()

const firstName = ref('')
const billAlerts = ref<number | null>(null)

onMounted(async () => {
  // Both are decoration: the band shows without them
  try {
    const { data } = await userSettingsApi.getProfile()
    firstName.value = data?.firstName?.trim() ?? ''
  } catch {
    firstName.value = ''
  }
  try {
    const { data } = await notificationsApi.list()
    billAlerts.value = data.filter((n) => n.kind === 'BillOverdue' || n.kind === 'BillDueSoon').length
  } catch {
    billAlerts.value = null
  }
})

const intlLocale = computed(() => (locale.value === 'en' ? 'en-CA' : 'fr-CA'))

const greeting = computed(() => {
  const hour = new Date().getHours()
  const key = hour >= 18 || hour < 5 ? 'greetingEvening' : 'greetingMorning'
  return firstName.value ? t(`dashboardPage.hero.${key}`, { name: firstName.value }) : t('dashboardPage.hero.greetingNoName')
})

const formatMoney = (money: Money) =>
  new Intl.NumberFormat(intlLocale.value, { style: 'currency', currency: money.currency || 'CAD', maximumFractionDigits: 0 }).format(money.amount)

const formatDay = (value: string) =>
  new Intl.DateTimeFormat(intlLocale.value, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${value.slice(0, 10)}T12:00:00`))

const isDeficit = computed(() => (props.available?.amount ?? 0) < 0)
const availableText = computed(() =>
  props.available ? formatMoney({ ...props.available, amount: Math.abs(props.available.amount) }) : '—'
)
</script>

<template>
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-glow"></div>
    <div class="hero-top">
      <div>
        <h1 id="hero-title">{{ greeting }}</h1>
        <p class="tagline">{{ t('dashboardPage.hero.tagline') }}</p>
      </div>
      <div class="hero-actions">
        <span class="plan-pill"><i class="mdi mdi-star"></i> {{ t('dashboardPage.hero.plan', { tier }) }}</span>
        <KButton variant="ghost" size="sm" to="/faq" icon="mdi-help-circle-outline" class="on-dark">{{ t('faq.link') }}</KButton>
        <KButton v-if="showDeposit" size="sm" icon="mdi-plus-circle" class="on-dark-primary" @click="emit('deposit')">
          {{ t('dashboardPage.actions.depositPaycheck') }}
        </KButton>
      </div>
    </div>

    <div class="tiles">
      <div class="tile" :class="{ 'is-deficit': isDeficit }">
        <span class="tile-label">
          <i class="mdi" :class="isDeficit ? 'mdi-alert-circle' : 'mdi-wallet-outline'"></i>
          {{ isDeficit ? t('dashboardPage.hero.deficit') : t('dashboardPage.hero.available') }}
        </span>
        <span class="tile-value">{{ availableText }}</span>
        <span class="tile-hint">{{ t('dashboardPage.hero.availableHint') }}</span>
      </div>

      <div class="tile">
        <span class="tile-label"><i class="mdi mdi-calendar-check"></i> {{ t('dashboardPage.hero.nextPayday') }}</span>
        <template v-if="nextPayday">
          <span class="tile-value is-date">{{ formatDay(nextPayday.date) }}</span>
          <span class="tile-hint">
            {{ nextPayday.name }}<template v-if="nextPayday.amount"> · {{ formatMoney(nextPayday.amount) }}</template>
          </span>
        </template>
        <template v-else>
          <span class="tile-value is-date">—</span>
          <span class="tile-hint">{{ t('dashboardPage.hero.noPayday') }}</span>
        </template>
      </div>

      <div class="tile">
        <span class="tile-label"><i class="mdi mdi-receipt-text-clock"></i> {{ t('dashboardPage.hero.bills') }}</span>
        <span class="tile-value">{{ billAlerts ?? '—' }}</span>
        <span class="tile-hint">
          {{ billAlerts === null ? t('dashboardPage.hero.billsPaid') : billAlerts === 0 ? t('dashboardPage.hero.billsNone') : t('dashboardPage.hero.billsSome', { count: billAlerts }) }}
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  margin-bottom: 1.5rem;
  padding: 1.75rem 2rem;
  border-radius: var(--radius-xl);
  background: var(--gradient-deep);
  color: #ffffff;
  box-shadow: var(--shadow-xl);
}

.hero-glow {
  position: absolute;
  top: -40%;
  right: -10%;
  width: 55%;
  height: 160%;
  background: radial-gradient(closest-side, rgba(255, 255, 255, 0.18), transparent);
  pointer-events: none;
}

.hero-top {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #ffffff;
}

.tagline {
  margin: 0.25rem 0 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.95rem;
  line-height: 1.4;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.plan-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 0.8rem;
  font-weight: 600;
}

/* The shared buttons, on a dark background */
.hero :deep(.on-dark) {
  color: #ffffff;
}

.hero :deep(.on-dark:hover) {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

.hero :deep(.on-dark-primary) {
  color: #1e3a8a;
  background: #ffffff;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
}

.tiles {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.tile {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 1rem 1.25rem;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(12px);
}

.tile.is-deficit {
  background: rgba(254, 226, 226, 0.22);
  border-color: rgba(254, 202, 202, 0.5);
}

.tile-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.78);
}

.tile-value {
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.tile-value.is-date {
  font-size: 1.25rem;
  text-transform: capitalize;
}

.tile-hint {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.72);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .tiles {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .hero {
    padding: 1.25rem 1.25rem;
  }

  h1 {
    font-size: 1.4rem;
  }
}
</style>
