// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LanguageProvider } from '../context/LanguageContext'
import { FeedbackProvider } from '../context/FeedbackContext'

const api = vi.hoisted(() => ({ createDose: vi.fn(), deleteDose: vi.fn() }))
vi.mock('../api', () => api)

const { default: RemindersPanel } = await import('../components/RemindersPanel')

afterEach(() => { cleanup(); vi.clearAllMocks() })

const data = {
  today: '2026-12-16',
  due: [],
  medications: [{
    type: 'medication', ref_id: 7, pet_id: 2, pet_name: 'Luna', title: 'Doxiciclina',
    frequency: 'Cada 24 horas', date: '2026-12-23', access: 'owner', doses_today: [],
  }],
}

it('the dose toast on the dashboard can undo the dose it logged', async () => {
  const dose = { id: 99, given_on: '2026-12-16', given_time: '08:00' }
  api.createDose.mockResolvedValue({ data: dose })
  api.deleteDose.mockResolvedValue({})
  const onDose = vi.fn()
  const onUndoDose = vi.fn()
  render(
    <MemoryRouter><LanguageProvider><FeedbackProvider>
      <RemindersPanel data={data} onDose={onDose} onUndoDose={onUndoDose} />
    </FeedbackProvider></LanguageProvider></MemoryRouter>,
  )

  fireEvent.click(screen.getByRole('button', { name: /Dar dosis: Luna · Doxiciclina/ }))
  await waitFor(() => expect(onDose).toHaveBeenCalledWith(7, dose))

  fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }))
  await waitFor(() => expect(onUndoDose).toHaveBeenCalledWith(7, 99))
  expect(api.deleteDose).toHaveBeenCalledWith(99)
  expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
})
