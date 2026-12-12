import {
  addMonths,
  differenceInMonths,
  endOfMonth,
  format,
  getDate,
  parseISO,
  setDate,
  startOfMonth,
} from 'date-fns'

export type RecurringDay = number | 'last'

export function isRecurringDay(value: unknown): value is RecurringDay {
  return (
    value === 'last' ||
    (typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 31)
  )
}

/** 반복 원본의 회차 날짜. recurringDay가 없으면 date의 일자를 그대로 쓴다. */
export function occurrenceDate(
  templateDate: string,
  targetMonth: Date,
  recurringDay?: unknown,
): string {
  const base = parseISO(templateDate)
  const monthDiff = differenceInMonths(
    startOfMonth(targetMonth),
    startOfMonth(base),
  )

  if (!isRecurringDay(recurringDay)) {
    return format(addMonths(base, monthDiff), 'yyyy-MM-dd')
  }

  const monthAnchor = addMonths(startOfMonth(base), monthDiff)
  const lastDay = endOfMonth(monthAnchor).getDate()
  const day = recurringDay === 'last' ? lastDay : Math.min(recurringDay, lastDay)

  return format(setDate(monthAnchor, day), 'yyyy-MM-dd')
}

/** 연, 월은 유지하고 일자만 바꾼다. 그 달에 없는 일자는 말일로 맞춘다. */
export function dateKeepingMonth(source: Date, recurringDay: RecurringDay): Date {
  const lastDay = endOfMonth(source).getDate()
  const day = recurringDay === 'last' ? lastDay : Math.min(recurringDay, lastDay)

  return setDate(source, day)
}

export function recurringDayFromTemplate(item: {
  date: string
  recurringDay?: unknown
}): RecurringDay {
  if (isRecurringDay(item.recurringDay)) return item.recurringDay
  return getDate(parseISO(item.date))
}

export function recurringDayLabel(recurringDay: unknown, date: string): string {
  if (recurringDay === 'last') return '매월 말일'
  if (isRecurringDay(recurringDay)) return `매월 ${recurringDay}일`
  return `매월 ${getDate(parseISO(date))}일`
}
