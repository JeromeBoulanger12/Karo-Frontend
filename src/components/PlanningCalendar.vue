<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { calendarEvents, type BillInput, type JobInput, type CalendarEvent } from '../utils/calendar'

const { t } = useI18n()

const props = defineProps<{
  bills: BillInput[]
  jobs: JobInput[]
}>()

const now = new Date()
// First day of the month shown; the arrows move it by one month
const month = ref(new Date(now.getFullYear(), now.getMonth(), 1))

const monthEnd = computed(() =>
  new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0, 23, 59, 59)
)

const events = computed(() => calendarEvents(props.bills, props.jobs, month.value, monthEnd.value))

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

const eventsByDay = computed(() => {
  const map = new Map<string, CalendarEvent[]>()
  for (const event of events.value) {
    const key = dayKey(event.date)
    map.set(key, [...(map.get(key) ?? []), event])
  }
  return map
})

const formatCurrency = (value: number) =>
  // Whole dollars: the boxes are small and the amounts are estimates anyway
  new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(value)

// Sunday-first weekday names, from a known Sunday (7 Jan 2024)
const weekdays = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat('fr-CA', { weekday: 'short' }).format(new Date(2024, 0, 7 + i))
)

const monthTitle = computed(() =>
  month.value.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' })
)

interface Cell {
  key: string
  day: number | null
  date: Date | null
  isToday: boolean
  events: CalendarEvent[]
}

const cells = computed((): Cell[] => {
  const year = month.value.getFullYear()
  const monthIndex = month.value.getMonth()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  // Sunday-first: getDay() is already the number of blanks before day 1
  const leading = new Date(year, monthIndex, 1).getDay()

  const blanks: Cell[] = Array.from({ length: leading }, (_, i) => ({
    key: `blank-${i}`, day: null, date: null, isToday: false, events: []
  }))

  const days: Cell[] = Array.from({ length: daysInMonth }, (_, i) => {
    const date = new Date(year, monthIndex, i + 1)
    const dayEvents = eventsByDay.value.get(dayKey(date)) ?? []
    return {
      key: `day-${i + 1}`,
      day: i + 1,
      date,
      isToday: dayKey(date) === dayKey(now),
      events: dayEvents
    }
  })

  return [...blanks, ...days]
})

const shift = (delta: number) => {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + delta, 1)
}
</script>

<template>
  <section class="planning-calendar">
    <div class="cal-glow"></div>
    <div class="cal-head">
      <h3 class="cal-title">
        <i class="mdi mdi-calendar-month"></i>
        {{ t('dashboard.calendar.title') }}
      </h3>

      <div class="cal-nav">
        <button class="cal-arrow" :aria-label="t('dashboard.calendar.previous')" @click="shift(-1)">
          <i class="mdi mdi-chevron-left"></i>
        </button>
        <span class="cal-range">{{ monthTitle }}</span>
        <button class="cal-arrow" :aria-label="t('dashboard.calendar.next')" @click="shift(1)">
          <i class="mdi mdi-chevron-right"></i>
        </button>
      </div>
    </div>

    <div class="cal-grid">
      <span v-for="wd in weekdays" :key="wd" class="cal-weekday">{{ wd }}</span>
      <div
        v-for="cell in cells"
        :key="cell.key"
        class="cal-day"
        :class="{
          'is-today': cell.isToday,
          'is-empty': cell.day === null
        }"
      >
        <span v-if="cell.day !== null" class="cal-day-number">{{ cell.day }}</span>
        <!-- Each item of the day, written in the box: name and amount -->
        <div
          v-for="(event, index) in cell.events"
          :key="index"
          class="cal-event"
          :class="[event.kind, { paid: event.paid }]"
          :title="`${event.label} : ${formatCurrency(event.amount)}`"
        >
          <span class="cal-event-label">{{ event.label }}</span>
          <strong class="cal-event-amount">{{ formatCurrency(event.amount) }}</strong>
        </div>
      </div>
    </div>

    <div class="cal-legend">
      <span><i class="dot bill"></i> {{ t('dashboard.calendar.bills') }}</span>
      <span><i class="dot paid"></i> {{ t('dashboard.calendar.paidBills') }}</span>
      <span><i class="dot pay"></i> {{ t('dashboard.calendar.pays') }}</span>
    </div>

    <p v-if="!events.length" class="cal-empty">{{ t('dashboard.calendar.empty') }}</p>

    <p class="cal-note">{{ t('dashboard.calendar.estimate') }}</p>
  </section>
</template>

<style scoped>
/* The calendar wears the hero's dress: the deep gradient, white text and frosted-glass tiles */
.planning-calendar {
  position: relative;
  overflow: hidden;
  background: var(--gradient-deep);
  color: #ffffff;
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  padding: 1.5rem 2rem 1.25rem;
  margin-bottom: 1.5rem;
}

.cal-glow {
  position: absolute;
  top: -50%;
  left: -10%;
  width: 50%;
  height: 160%;
  background: radial-gradient(closest-side, rgba(255, 255, 255, 0.16), transparent);
  pointer-events: none;
}

.cal-head {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.cal-title {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0;
  color: #ffffff;
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.cal-title i {
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 1.1rem;
}

.cal-nav {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.cal-range {
  font-weight: 700;
  text-transform: capitalize;
  min-width: 11rem;
  text-align: center;
}

.cal-arrow {
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  font-size: 1.1rem;
  cursor: pointer;
  transition: background var(--transition-fast);
}

.cal-arrow:hover {
  background: rgba(255, 255, 255, 0.26);
}

.cal-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  text-align: center;
}

.cal-weekday {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.72);
  text-transform: uppercase;
  padding-bottom: 0.35rem;
}

.cal-day {
  min-width: 0;
  min-height: 5rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  padding: 0.3rem;
  font-size: 0.8125rem;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 2px;
  text-align: left;
  transition: background var(--transition-fast);
}

.cal-day:hover {
  background: rgba(255, 255, 255, 0.16);
}

.cal-day-number {
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.72);
}

.cal-day.is-today {
  background: rgba(255, 255, 255, 0.22);
  border-color: rgba(255, 255, 255, 0.7);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.18);
}

.cal-day.is-today .cal-day-number {
  color: #1e3a8a;
  background: #ffffff;
  border-radius: 999px;
  padding: 0 0.45rem;
  align-self: flex-start;
  font-weight: 800;
}

/* Each item in the box: a solid light chip, rose for a bill and mint for a pay, so it pops on the dark gradient
   like the envelope cards on the landing's hero */
.cal-event {
  display: flex;
  flex-direction: column;
  padding: 3px 6px;
  border-radius: 7px;
  border-left: 4px solid;
  font-size: 0.72rem;
  line-height: 1.25;
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.18);
}

.cal-event.bill {
  background: #ffe4e6;
  border-left-color: #f43f5e;
  color: #9f1239;
}

/* Paychecks: amber, apart from bills (rose) and paid bills (mint) */
.cal-event.pay {
  background: #fef3c7;
  border-left-color: #f59e0b;
  color: #92400e;
}

/* A bill already paid for this due date: mint, with a check before its name */
.cal-event.bill.paid {
  background: #d1fae5;
  border-left-color: #10b981;
  color: #065f46;
}

.cal-event.bill.paid .cal-event-label::before {
  content: '✓ ';
}

.cal-event-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.cal-event-amount {
  white-space: nowrap;
  font-weight: 800;
}

/* Phones: boxes are too narrow for the name, the amount stays (the full text is in the title) */
@media (max-width: 600px) {
  .planning-calendar {
    padding: 1.25rem 1rem 1rem;
  }

  .cal-event {
    padding: 1px 3px;
    font-size: 0.5625rem;
    overflow: hidden;
  }

  .cal-event-label {
    display: none;
  }
}

.cal-day.is-empty {
  background: transparent;
  border: none;
  backdrop-filter: none;
}

.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.dot.bill {
  background: #ffe4e6;
  box-shadow: 0 0 0 2px #f43f5e;
}

.dot.pay {
  background: #fef3c7;
  box-shadow: 0 0 0 2px #f59e0b;
}

.dot.paid {
  background: #10b981;
  box-shadow: 0 0 0 2px #d1fae5;
}

.cal-legend {
  position: relative;
  display: flex;
  gap: 1.25rem;
  justify-content: center;
  margin: 0.9rem 0 0.25rem;
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.8);
}

.cal-legend span {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.cal-empty,
.cal-note {
  position: relative;
  margin: 0.4rem 0 0;
  text-align: center;
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.7);
}
</style>
