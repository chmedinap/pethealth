// Cuántas dosis al día implica una frecuencia escrita a mano ("Cada 8 horas",
// "Dos veces al día", "Twice daily"…). null si no es diaria o no se reconoce:
// en ese caso la app no muestra un objetivo, solo las dosis registradas.
const WORDS = { una: 1, un: 1, uno: 1, once: 1, dos: 2, twice: 2, two: 2, tres: 3, three: 3, thrice: 3, cuatro: 4, four: 4 }

export function dosesPerDay(frequency) {
  const f = String(frequency ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (!f.trim()) return null
  if (/seman|week|mensual|mes\b|month|unica|single|once only|segun|as needed|demanda/.test(f)) return null
  // "cada 2 días" is every other day, not 2 a day; only "cada 1 día" is daily
  const everyDays = f.match(/(?:cada|every)\s*(\d+(?:[.,]\d+)?)\s*(?:dia|day)/)
  if (everyDays) return parseFloat(everyDays[1].replace(',', '.')) === 1 ? 1 : null

  const hours = f.match(/(?:cada|every)\s*(\d+(?:[.,]\d+)?)\s*(?:h|hora|hour)/)
  if (hours) {
    const h = parseFloat(hours[1].replace(',', '.'))
    return h > 0 && h <= 24 ? Math.max(1, Math.floor(24 / h)) : null
  }

  const times = f.match(/(\d+|una|un|uno|dos|tres|cuatro|once|twice|thrice|two|three|four)\s*(?:veces|vez|times|x)?\s*(?:al|a|per|por|each|a)?\s*(?:dia|day|daily)/)
  if (times) return WORDS[times[1]] ?? (parseInt(times[1], 10) || null)
  if (/\b(twice|thrice)\b/.test(f)) return WORDS[f.match(/\b(twice|thrice)\b/)[1]]
  if (/diari|daily|al dia|a day|per day|cada dia|every day/.test(f)) return 1
  return null
}

// True once the last day of a course (start + duration − 1) is before today, the same rule as the
// reminders. Dates are 'YYYY-MM-DD'. Without a duration the end is unknown, so never ended.
export function treatmentEnded(startedOn, durationDays, today) {
  if (!startedOn || !(durationDays > 0)) return false
  const last = new Date(`${startedOn.slice(0, 10)}T00:00:00Z`)
  last.setUTCDate(last.getUTCDate() + durationDays - 1)
  return last.toISOString().slice(0, 10) < today
}
