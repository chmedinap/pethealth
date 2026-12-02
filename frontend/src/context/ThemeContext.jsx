import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

// Until the user picks a theme, follow the device: a phone in dark mode at night shouldn't open bright white.
// The choice is stored only when the user toggles it.
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (darkQuery()?.matches ? 'dark' : 'light'))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const query = darkQuery()
    if (!query || localStorage.getItem('theme')) return
    const follow = e => { if (!localStorage.getItem('theme')) setTheme(e.matches ? 'dark' : 'light') }
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  function toggleTheme() {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light'
      localStorage.setItem('theme', next)
      return next
    })
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
