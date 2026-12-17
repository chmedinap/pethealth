const express = require('express')
const bcrypt = require('bcryptjs')
const rateLimit = require('express-rate-limit')
const db = require('../db')
const { ALLOW_REGISTRATION, LOGIN_RATE_LIMIT, DEMO_MODE } = require('../config')
const { authMiddleware } = require('../middleware/auth')
const { issueSession, clearSession } = require('../session')
const { createSandbox } = require('../demo')

const router = express.Router()

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/
const MIN_PASSWORD = 8
// bcryptjs is pure JS: always use the async calls, the sync ones freeze the whole server for each login
const BCRYPT_COST = 12
// Compared against when the user doesn't exist, so that answer takes as long as a wrong password
const DUMMY_HASH = '$2a$12$WUs.F9hL4EGtCyUN5pNWi.UJf/NZCe.p6NgPmEzYzYkdFkcFrpb/2'

// Frena ataques de fuerza bruta: solo cuentan los intentos fallidos, por IP.
// Detrás de un proxy hace falta TRUST_PROXY=true para que la IP sea la real.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: LOGIN_RATE_LIMIT,
  skip: () => LOGIN_RATE_LIMIT === 0,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
})

// GET /api/auth/config — opciones públicas que necesita la pantalla de login
router.get('/config', (req, res) => {
  res.json({ allowRegistration: ALLOW_REGISTRATION, demo: DEMO_MODE })
})

// New demo sandboxes per IP: every request counts, not only failures.
// Behind a proxy it needs TRUST_PROXY=true to see the visitor's IP.
const demoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Demasiadas demos desde esta conexión. Espera unos minutos.' },
})

// POST /api/auth/demo — hosted demo only: creates a sandbox and signs the visitor in
router.post('/demo', (req, res, next) => {
  if (!DEMO_MODE) return res.status(404).json({ error: 'Ruta no encontrada' })
  next()
}, demoLimiter, (req, res) => {
  // The example pets come in the language of the entry screen; anything else gets the Spanish ones
  const user = createSandbox(req.body?.lang === 'en' ? 'en' : 'es')
  // One line per visitor: the only usage count the demo keeps
  if (process.env.NODE_ENV !== 'test') console.log(`[DEMO] sandbox ${user.username} created`)
  res.status(201).json(issueSession(req, res, user))
})

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.status(400).json({ error: 'username y password son requeridos' })
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).trim())
    const ok = await bcrypt.compare(String(password), user?.password_hash ?? DUMMY_HASH)
    if (!user || !ok) {
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }

    res.json(issueSession(req, res, user))
  } catch (err) {
    next(err) // Express 4 doesn't catch errors from async handlers
  }
})

router.post('/register', authLimiter, async (req, res, next) => {
  if (!ALLOW_REGISTRATION) {
    return res.status(403).json({ error: 'El registro está deshabilitado' })
  }

  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'El usuario debe tener 3–32 caracteres (letras, números, _ . -)' })
  }
  if (password.length < MIN_PASSWORD) {
    return res.status(400).json({ error: `El password debe tener al menos ${MIN_PASSWORD} caracteres` })
  }

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
    const result = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, passwordHash)
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid)
    res.status(201).json(issueSession(req, res, user))
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'El usuario ya existe' })
    }
    next(err)
  }
})

// POST /api/auth/refresh — renueva el token y la cookie de archivos
router.post('/refresh', authMiddleware, (req, res) => {
  res.json(issueSession(req, res, req.user))
})

router.post('/logout', (req, res) => {
  clearSession(res)
  res.json({ message: 'Sesión cerrada' })
})

module.exports = router
module.exports.MIN_PASSWORD = MIN_PASSWORD
module.exports.BCRYPT_COST = BCRYPT_COST
