// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter, useNavigate, useSearchParams } from 'react-router-dom'

// The real pages call the API: replace each with a stub that only shows its name
const stub = name => ({ default: () => <h1>{name}</h1> })
vi.mock('../pages/Login', () => stub('login'))
vi.mock('../pages/Dashboard', () => stub('dashboard'))
vi.mock('../pages/AddPet', () => stub('add-pet'))
vi.mock('../pages/PetProfile', () => stub('pet-profile'))
vi.mock('../pages/AddCheckup', () => stub('add-checkup'))
vi.mock('../pages/AddExam', () => stub('add-exam'))
vi.mock('../pages/Account', () => stub('account'))
vi.mock('../pages/PetReport', () => stub('pet-report'))
vi.mock('../pages/Vets', () => stub('vets'))

let auth
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))

const { AppRoutes } = await import('../App')

function renderAt(path, session) {
  auth = { isAuthenticated: false, sessionReady: false, user: null, ...session }
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}
const page = () => screen.getByRole('heading').textContent
const signedIn = { isAuthenticated: true, sessionReady: true, user: { mustChangePassword: false } }

afterEach(cleanup)

describe('routes', () => {
  it('sends a visitor without a session to /login', () => {
    renderAt('/pets/1', {})
    expect(page()).toBe('login')
  })

  it('renders the requested page for a signed-in user', () => {
    renderAt('/pets/7/report', signedIn)
    expect(page()).toBe('pet-report')
  })

  it('locks an account with the default password to /account', () => {
    renderAt('/vets', { ...signedIn, user: { mustChangePassword: true } })
    expect(page()).toBe('account')
  })

  it('redirects unknown paths to the dashboard', () => {
    renderAt('/does/not/exist', signedIn)
    expect(page()).toBe('dashboard')
  })

  it('renders nothing while the session is still loading', () => {
    const { container } = renderAt('/', { isAuthenticated: true, sessionReady: false })
    expect(container.innerHTML).toBe('')
  })
})

// The two router APIs PetProfile relies on for its ?tab= state and the "back" buttons
describe('router hooks', () => {
  function Probe() {
    const [params, setParams] = useSearchParams()
    const navigate = useNavigate()
    return (
      <>
        <p>tab={params.get('tab') ?? ''}</p>
        <button onClick={() => setParams({ tab: 'vaccines' }, { replace: true })}>tab</button>
        <button onClick={() => navigate(-1)}>back</button>
      </>
    )
  }

  it('updates search params and navigates back', async () => {
    render(<MemoryRouter initialEntries={['/a', '/b?tab=weight']} initialIndex={1}><Probe /></MemoryRouter>)
    expect(screen.getByText('tab=weight')).toBeTruthy()
    await act(async () => screen.getByText('tab').click())
    expect(screen.getByText('tab=vaccines')).toBeTruthy()
    await act(async () => screen.getByText('back').click())
    expect(screen.getByText('tab=')).toBeTruthy()
  })
})
