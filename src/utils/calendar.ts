import { parseDateOnly } from './envelopes'

export interface CalendarEvent {
  date: Date
  kind: 'bill' | 'pay'
  label: string
  amount: number
  // A bill due date already covered by a payment
  paid?: boolean
}

export interface BillInput {
  name: string
  amount: number
  scheduleJson?: string | null
  // The last payment recorded on the bill (YYYY-MM-DD)
  lastPaidDate?: string | null
}

export interface JobInput {
  name: string
  amount: number
  // The real payday the schedule is counted from (YYYY-MM-DD)
  anchorDate?: string | null
  frequency?: string | null
  interval?: number | null
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

const DAY = 86400000

// The due date right before `before` (within the last 400 days), or null
function previousOccurrence(bill: BillInput, before: Date): Date | null {
  const events = rawOccurrences(bill, new Date(before.getTime() - 400 * DAY), new Date(before.getTime() - DAY))
  return events.length ? events[events.length - 1].date : null
}

// A due date counts as paid once a payment was recorded after the previous due date (early, on time or
// late). With no previous due date known, a payment in the five weeks before the due date counts.
function isPaidFor(bill: BillInput, due: Date): boolean {
  const lastPaid = parseDateOnly(bill.lastPaidDate)
  if (!lastPaid) return false
  const previous = previousOccurrence(bill, due)
  return previous ? lastPaid > previous : due.getTime() - lastPaid.getTime() <= 35 * DAY
}

// Whether the bill's next due date is already covered by a payment
export function isBillPaidForCycle(bill: BillInput, today: Date = startOfDay(new Date())): boolean {
  const next = rawOccurrences(bill, today, new Date(today.getTime() + 400 * DAY))[0]
  return next ? isPaidFor(bill, next.date) : false
}

// Due dates of a bill inside [from, to], each flagged when already paid
export function billOccurrences(bill: BillInput, from: Date, to: Date): CalendarEvent[] {
  return rawOccurrences(bill, from, to).map(event => ({ ...event, paid: isPaidFor(bill, event.date) }))
}

// Due dates of a bill inside [from, to]. Supports the schedules the app creates: a fixed day of
// the month, an explicit list of dates, and every 14 days from a first payment date
function rawOccurrences(bill: BillInput, from: Date, to: Date): CalendarEvent[] {
  if (!bill.scheduleJson) return []
  let schedule: { scheduleType?: string; dayOfMonth?: number; paymentDates?: string[]; anchorDate?: string }
  try {
    schedule = JSON.parse(bill.scheduleJson)
  } catch {
    return []
  }

  const make = (date: Date): CalendarEvent => ({ date, kind: 'bill', label: bill.name, amount: bill.amount })

  if (schedule.paymentDates?.length) {
    return schedule.paymentDates
      .map(parseDateOnly)
      .filter((d): d is Date => d !== null && d >= from && d <= to)
      .map(make)
  }

  if (schedule.scheduleType === 'Monthly' && schedule.dayOfMonth) {
    const events: CalendarEvent[] = []
    const cursor = new Date(from.getFullYear(), from.getMonth(), 1)
    while (cursor <= to) {
      // Clamp to the month's last day (e.g. the 31st in February)
      const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()
      const date = new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(schedule.dayOfMonth, daysInMonth))
      if (date >= from && date <= to) events.push(make(date))
      cursor.setMonth(cursor.getMonth() + 1)
    }
    return events
  }

  if (schedule.scheduleType === 'BiWeekly' && schedule.anchorDate) {
    const anchor = parseDateOnly(schedule.anchorDate)
    if (!anchor) return []
    const events: CalendarEvent[] = []
    // Every 14 days from the first payment, until the end of the window
    for (let step = 0; ; step++) {
      const date = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 14 * step)
      if (date > to) break
      if (date >= from) events.push(make(date))
    }
    return events
  }

  return []
}

// Paydays of a job inside [from, to], counted from its anchor date (a real payday chosen by the user)
// with its frequency and interval. Each payday is computed from the anchor, so month ends do not drift.
export function payOccurrences(job: JobInput, from: Date, to: Date): CalendarEvent[] {
  const anchor = job.anchorDate ? parseDateOnly(job.anchorDate) : null
  if (!anchor || !job.frequency) return []

  const step = Math.max(job.interval ?? 1, 1)
  const occurrenceAt = (index: number): Date => {
    const offset = index * step
    switch (job.frequency) {
      case 'Weekly': return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 7 * offset)
      case 'BiWeekly': return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 14 * offset)
      case 'SemiMonthly': return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 15 * offset)
      case 'Monthly':
      case 'Annually': {
        const months = job.frequency === 'Annually' ? 12 * offset : offset
        const year = anchor.getFullYear()
        const month = anchor.getMonth() + months
        // Clamp to the month's last day (e.g. the 31st in a 30-day month)
        const daysInTarget = new Date(year, month + 1, 0).getDate()
        return new Date(year, month, Math.min(anchor.getDate(), daysInTarget))
      }
      default: return anchor
    }
  }

  const events: CalendarEvent[] = []
  // Irregular (« Aucune ») has no schedule: nothing to show on the calendar
  if (job.frequency === 'Irregular') return []

  if (job.frequency === 'OneTime') {
    return anchor >= from && anchor <= to
      ? [{ date: startOfDay(anchor), kind: 'pay', label: job.name, amount: job.amount }]
      : []
  }

  for (let index = 0; index < 10000; index++) {
    const date = occurrenceAt(index)
    if (date > to) break
    if (date >= from) {
      events.push({ date: startOfDay(date), kind: 'pay', label: job.name, amount: job.amount })
    }
  }
  return events
}

// All bills and paydays inside [from, to], in date order
export function calendarEvents(bills: BillInput[], jobs: JobInput[], from: Date, to: Date): CalendarEvent[] {
  return [
    ...bills.flatMap(bill => billOccurrences(bill, from, to)),
    ...jobs.flatMap(job => payOccurrences(job, from, to))
  ].sort((a, b) => a.date.getTime() - b.date.getTime())
}
