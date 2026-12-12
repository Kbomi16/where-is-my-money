import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  dateKeepingMonth,
  occurrenceDate,
  recurringDayLabel,
} from './recurringDay.ts'

describe('반복 일자로 회차 날짜 만들기', () => {
  it('필드가 없으면 원본 date의 일자를 쓰고, 그 달에 없으면 말일로 맞춘다', () => {
    assert.equal(occurrenceDate('2026-01-31', new Date(2026, 1, 1)), '2026-02-28')
    assert.equal(occurrenceDate('2026-01-31', new Date(2026, 2, 1)), '2026-03-31')
    assert.equal(occurrenceDate('2024-01-31', new Date(2024, 1, 1)), '2024-02-29')
    assert.equal(
      occurrenceDate('2026-01-31', new Date(2026, 1, 1), undefined),
      '2026-02-28',
    )
  })

  it('recurringDay 숫자가 있으면 date의 일자 대신 그 값을 쓴다', () => {
    assert.equal(
      occurrenceDate('2026-01-31', new Date(2026, 1, 1), 15),
      '2026-02-15',
    )
    assert.equal(
      occurrenceDate('2026-01-10', new Date(2026, 2, 1), 31),
      '2026-03-31',
    )
    assert.equal(
      occurrenceDate('2026-01-10', new Date(2026, 1, 1), 31),
      '2026-02-28',
    )
    assert.equal(
      occurrenceDate('2026-01-10', new Date(2026, 3, 1), 31),
      '2026-04-30',
    )
    assert.equal(
      occurrenceDate('2024-01-10', new Date(2024, 1, 1), 31),
      '2024-02-29',
    )
  })

  it("'last'면 매달 말일이다", () => {
    assert.equal(
      occurrenceDate('2026-01-15', new Date(2026, 1, 1), 'last'),
      '2026-02-28',
    )
    assert.equal(
      occurrenceDate('2026-01-15', new Date(2026, 3, 1), 'last'),
      '2026-04-30',
    )
    assert.equal(
      occurrenceDate('2026-01-15', new Date(2026, 11, 1), 'last'),
      '2026-12-31',
    )
    assert.equal(
      occurrenceDate('2024-01-15', new Date(2024, 1, 1), 'last'),
      '2024-02-29',
    )
  })

  it('범위 밖 값은 없는 필드로 보고 date의 일자를 쓴다', () => {
    assert.equal(occurrenceDate('2026-03-09', new Date(2026, 4, 1), 0), '2026-05-09')
    assert.equal(occurrenceDate('2026-03-09', new Date(2026, 4, 1), 32), '2026-05-09')
    assert.equal(
      occurrenceDate('2026-03-09', new Date(2026, 4, 1), 'end'),
      '2026-05-09',
    )
  })
})

function ymd(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

describe('반복 원본 저장 날짜', () => {
  it('연과 월은 유지하고 일자만 바꾸며, 없는 일자는 말일로 맞춘다', () => {
    const april = new Date(2026, 3, 10)
    assert.equal(ymd(dateKeepingMonth(april, 5)), '2026-04-05')
    assert.equal(ymd(dateKeepingMonth(april, 31)), '2026-04-30')
    assert.equal(ymd(dateKeepingMonth(april, 'last')), '2026-04-30')
    assert.equal(dateKeepingMonth(april, 5).getMonth(), april.getMonth())
    assert.equal(dateKeepingMonth(april, 31).getFullYear(), april.getFullYear())
  })
})

describe('반복 일자 표시', () => {
  it('말일이면 매월 말일, 숫자면 매월 N일, 없으면 date의 일자', () => {
    assert.equal(recurringDayLabel('last', '2026-03-09'), '매월 말일')
    assert.equal(recurringDayLabel(7, '2026-03-09'), '매월 7일')
    assert.equal(recurringDayLabel(undefined, '2026-03-09'), '매월 9일')
  })
})
