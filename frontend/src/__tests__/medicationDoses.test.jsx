// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { LanguageProvider } from '../context/LanguageContext'
import { FeedbackProvider } from '../context/FeedbackContext'

vi.mock('../api', () => ({ createDose: vi.fn(), deleteDose: vi.fn(), getDoses: vi.fn() }))
const { default: MedicationDoses } = await import('../components/MedicationDoses')
const { todayISO } = await import('../utils/format')

afterEach(cleanup)

const renderDoses = props => render(
  <LanguageProvider><FeedbackProvider><MedicationDoses canEdit {...props} /></FeedbackProvider></LanguageProvider>,
)

it('offers "Registrar dosis" during the course and hides it once the course is over', () => {
  const med = { id: 1, name: 'Doxiciclina', duration_days: 14, dose_count: 3, last_dose: '2025-03-12 08:00' }
  renderDoses({ medication: med, startedOn: todayISO() })
  expect(screen.queryByRole('button', { name: /Registrar dosis/ })).not.toBeNull()
  cleanup()

  renderDoses({ medication: med, startedOn: '2025-03-10' })
  expect(screen.queryByRole('button', { name: /Registrar dosis/ })).toBeNull()
  // The history stays reachable, so a wrong dose can still be undone
  expect(screen.getByRole('button', { name: /3 dosis/ })).toBeTruthy()
})
