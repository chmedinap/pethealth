import { describe, it, expect, vi, afterEach } from 'vitest'
import { calcAge, countList, formatDate, formatDemoEnd, formatTimestamp, relativeDate, todayISO } from '../format'

const tc = { unknownAge: '?', year: 'año', years: 'años', month: 'mes', months: 'meses', and: 'y' }

afterEach(() => vi.useRealTimers())

describe('formatDate', () => {
  it('interpreta la fecha como local (sin desfase de zona horaria)', () => {
    expect(formatDate('2024-11-15', 'es')).toBe('15/11/2024')
    expect(formatDate('2024-11-15 23:59:00', 'en')).toBe('11/15/2024')
  })
  it('devuelve null con fechas vacías o inválidas', () => {
    expect(formatDate(null)).toBeNull()
    expect(formatDate('ayer')).toBeNull()
  })
})

describe('calcAge', () => {
  it('cuenta años y meses completos', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 22) })
    expect(calcAge('2019-06-10', tc)).toBe('7 años y 4 meses')
    expect(calcAge('2026-03-22', tc)).toBe('7 meses')
    expect(calcAge('2025-10-22', tc)).toBe('1 año')
  })
  it('no cuenta el mes si aún no llegó el día', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 5) })
    // Del 10/10/2025 al 05/10/2026 faltan 5 días para cumplir el año
    expect(calcAge('2025-10-10', tc)).toBe('11 meses')
  })
  it('fechas futuras o vacías → edad desconocida', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 22) })
    expect(calcAge('2030-01-01', tc)).toBe('?')
    expect(calcAge('', tc)).toBe('?')
  })
})

describe('relativeDate', () => {
  it('redondea a la unidad más cercana', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 22, 15) })
    expect(relativeDate('2026-10-21', 'en')).toBe('yesterday')
    expect(relativeDate('2024-11-15', 'en')).toBe('2 years ago')
    expect(relativeDate('2026-11-05', 'en')).toBe('in 2 weeks')
  })
})

describe('todayISO', () => {
  it('usa la fecha local, no UTC', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 22, 23, 30) })
    expect(todayISO()).toBe('2026-10-22')
  })
})

describe('formatDemoEnd', () => {
  // Run with TZ=America/Bogota (UTC-5), like CI
  it('shows only the local time when the sandbox ends today', () => {
    const now = new Date('2026-12-02T15:00:00Z') // 10:00 in Bogotá
    expect(formatDemoEnd('2026-12-03T02:30:00Z', 'es', now)).toBe('21:30')
    expect(formatDemoEnd('2026-12-03T02:30:00Z', 'en', now)).toBe('9:30 PM')
  })
  it('adds the date when it ends on another day', () => {
    const now = new Date('2026-12-03T02:00:00Z') // 21:00 in Bogotá
    expect(formatDemoEnd('2026-12-03T14:00:00Z', 'es', now)).toBe('03/12/2026, 9:00')
  })
})

describe('formatTimestamp', () => {
  // SQLite's CURRENT_TIMESTAMP is UTC: 02:14 UTC on the 2nd is still the 1st in Bogotá (the tests run there)
  it('shows a UTC timestamp on the local day', () => {
    expect(formatTimestamp('2026-12-02 02:14:36', 'es')).toBe('01/12/2026')
    expect(formatTimestamp('2026-12-02 12:00:00', 'en')).toBe('12/02/2026')
  })
  it('returns null for an empty or broken value', () => {
    expect(formatTimestamp(null)).toBeNull()
    expect(formatTimestamp('not a date')).toBeNull()
  })
})

describe('countList', () => {
  const labels = { checkups: ['consulta', 'consultas'], exams: ['examen', 'exámenes'], vaccines: ['vacuna', 'vacunas'] }
  it('lists what there is, singular or plural, and skips what there is not', () => {
    expect(countList({ checkups: 2, exams: 0, vaccines: 1 }, labels, 'es')).toBe('2 consultas y 1 vacuna')
    expect(countList({ checkups: 1, exams: 3, vaccines: 5 }, labels, 'es')).toBe('1 consulta, 3 exámenes y 5 vacunas')
    expect(countList({ checkups: 1, exams: 3, vaccines: 5 }, { checkups: ['visit', 'visits'], exams: ['exam', 'exams'], vaccines: ['vaccine', 'vaccines'] }, 'en'))
      .toBe('1 visit, 3 exams, and 5 vaccines')
  })
  it('is empty when there is nothing', () => {
    expect(countList({ checkups: 0 }, labels, 'es')).toBe('')
  })
})
