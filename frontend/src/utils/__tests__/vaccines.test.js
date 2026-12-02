import { describe, it, expect } from 'vitest'
import { vaccineStatus, latestDoseIds, boosterDueDate } from '../vaccines'

const TODAY = '2026-10-22'

describe('vaccineStatus', () => {
  it.each([
    [null, 'none'],
    ['2026-10-21', 'overdue'],
    ['2026-10-22', 'soon'],
    ['2026-11-21', 'soon'],
    ['2026-11-22', 'ok'],
  ])('refuerzo %s → %s', (due, expected) => {
    expect(vaccineStatus({ next_due_date: due }, TODAY)).toBe(expected)
  })
})

describe('latestDoseIds', () => {
  it('se queda con la dosis más reciente de cada vacuna', () => {
    const ids = latestDoseIds([
      { id: 1, name: 'Rabia', date_given: '2023-01-01' },
      { id: 2, name: 'rabia ', date_given: '2024-01-01' },
      { id: 3, name: 'Triple', date_given: '2022-05-01' },
    ])
    expect([...ids].sort()).toEqual([2, 3])
  })
})

describe('boosterDueDate', () => {
  it.each([
    ['2025-10-22', '2026-10-22', '2026-12-01', '2027-12-01'], // yearly booster keeps a 365-day interval
    ['2026-09-01', '2026-10-01', '2026-12-01', '2026-12-31'], // 30 days
    ['2024-02-29', '2025-02-28', '2026-03-01', '2027-03-01'],
    ['2026-01-01', null, '2026-12-01', ''],                     // no previous due date: nothing to repeat
    ['2026-01-01', '2025-12-01', '2026-12-01', ''],             // due before given: ignore
    ['', '2026-01-01', '2026-12-01', ''],
  ])('given %s, due %s, today %s → %s', (given, due, today, expected) => expect(boosterDueDate(given, due, today)).toBe(expected))
})
