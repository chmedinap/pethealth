import { createContext, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logoutUser, refreshSession } from '../api'

const AuthContext = createContext(null)

// The session itself is an httpOnly cookie set by the server. localStorage only keeps
// the public profile (name, currency…) so the UI can render before /refresh answers.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('user')
    return stored ? JSON.parse(stored) : null
  })
  const [sessionReady, setSessionReady] = useState(() => !localStorage.getItem('user'))
  const navigate = useNavigate()

  function login({ user }) {
    setUser(user)
    localStorage.setItem('user', JSON.stringify(user))
  }

  function clearUser() {
    setUser(null)
    localStorage.removeItem('user')
  }

  // Cambios de preferencias (moneda) sin emitir un token nuevo
  function updateUser(changes) {
    setUser(prev => {
      const next = { ...prev, ...changes }
      localStorage.setItem('user', JSON.stringify(next))
      return next
    })
  }

  // On load: confirm the cookie session is still valid and renew it.
  // Versions <= 1.2.x stored the token in localStorage: use it once to get the cookie, then drop it.
  useEffect(() => {
    const legacyToken = localStorage.getItem('token')
    localStorage.removeItem('token')
    if (!user) return
    refreshSession(legacyToken)
      .then(res => login(res.data))
      .catch(err => { if (err.response?.status === 401) clearUser() })
      .finally(() => setSessionReady(true))
  }, [])

  function logout() {
    logoutUser().catch(() => {})
    clearUser()
    navigate('/login')
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, sessionReady, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
