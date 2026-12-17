// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LanguageProvider } from '../context/LanguageContext'

const api = vi.hoisted(() => ({
  getAuthConfig: vi.fn(),
  enterDemo: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}))
vi.mock('../api', () => api)

const auth = vi.hoisted(() => ({ isAuthenticated: false, login: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: () => {} }) }))

const { default: Login } = await import('../pages/Login')
const { default: DemoBanner } = await import('../components/DemoBanner')

const renderWithLang = ui => render(<MemoryRouter><LanguageProvider>{ui}</LanguageProvider></MemoryRouter>)

afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear() })

describe('login screen on the hosted demo', () => {
  it('shows only the demo button, no username or password', async () => {
    api.getAuthConfig.mockResolvedValue({ data: { demo: true, allowRegistration: false } })
    renderWithLang(<Login />)
    const button = await screen.findByRole('button', { name: 'Probar la demo' })
    expect(screen.queryByLabelText('Usuario')).toBeNull()

    api.enterDemo.mockResolvedValue({ data: { user: { id: 1, demoExpiresAt: '2026-12-03T02:30:00Z' } } })
    fireEvent.click(button)
    await waitFor(() => expect(auth.login).toHaveBeenCalledWith({ user: { id: 1, demoExpiresAt: '2026-12-03T02:30:00Z' } }))
    expect(api.enterDemo).toHaveBeenCalledWith('es')
  })

  it('asks for the example pets in the language on screen', async () => {
    localStorage.setItem('lang', 'en')
    api.getAuthConfig.mockResolvedValue({ data: { demo: true, allowRegistration: false } })
    api.enterDemo.mockResolvedValue({ data: { user: { id: 1 } } })
    renderWithLang(<Login />)
    fireEvent.click(await screen.findByRole('button', { name: 'Try the demo' }))
    await waitFor(() => expect(api.enterDemo).toHaveBeenCalledWith('en'))
  })

  it('shows the server message when the visitor is rate limited', async () => {
    api.getAuthConfig.mockResolvedValue({ data: { demo: true, allowRegistration: false } })
    api.enterDemo.mockRejectedValue({ response: { status: 429, data: { error: 'Demasiadas demos desde esta conexión.' } } })
    renderWithLang(<Login />)
    fireEvent.click(await screen.findByRole('button', { name: 'Probar la demo' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', '⚠️ Demasiadas demos desde esta conexión.')
  })

  it('keeps the normal form on a regular install', async () => {
    api.getAuthConfig.mockResolvedValue({ data: { demo: false, allowRegistration: false } })
    renderWithLang(<Login />)
    await waitFor(() => expect(api.getAuthConfig).toHaveBeenCalled())
    expect(screen.getByLabelText('Usuario')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Probar la demo' })).toBeNull()
  })
})

describe('DemoBanner', () => {
  it('says when the data goes and links to the install docs', () => {
    const noonToday = new Date()
    noonToday.setHours(12, 0, 0, 0)
    renderWithLang(<DemoBanner expiresAt={noonToday.toISOString()} />)
    expect(screen.getByRole('note').textContent).toMatch(/Se borran a las 12:00/)
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://pethealth.dev')
  })
})
