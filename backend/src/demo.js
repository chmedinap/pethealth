// Hosted public demo (DEMO_MODE): every visitor gets a sandbox, a throwaway user with the example pets.
const crypto = require('crypto')
const db = require('./db')
const { DEMO_MAX_SANDBOXES, DEMO_TTL_MINUTES } = require('./config')
const { seedDemo } = require('./seed')
const { deleteUser } = require('./routes/pets')

// Not a bcrypt hash, so no password ever matches it (bcrypt.compare answers false)
const NO_PASSWORD = '!demo-sandbox'

// Creates a sandbox and returns its user row. When the demo is full, the oldest sandboxes make room:
// with a 12 h lifetime, their visitors are almost always gone. lang: 'es' or 'en'.
function createSandbox(lang = 'es') {
  const ids = db.prepare('SELECT id FROM users WHERE is_demo = 1 ORDER BY id').all().map(u => u.id)
  for (const id of ids.slice(0, Math.max(0, ids.length - DEMO_MAX_SANDBOXES + 1))) deleteUser(id)

  const username = `demo-${crypto.randomBytes(6).toString('hex')}`
  const id = db.transaction(() => {
    const userId = db.prepare('INSERT INTO users (username, password_hash, is_demo, lang) VALUES (?, ?, 1, ?)')
      .run(username, NO_PASSWORD, lang).lastInsertRowid
    seedDemo(db, userId, lang)
    return userId
  })()
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id)
}

// Off in the demo: no password to change, nothing to share with other visitors, nothing that leaves
// the server (email, the public calendar link), and no ZIP import (large ZIPs in memory were never audited).
// Case-insensitive and with an optional trailing slash, like Express routing.
const DISABLED = [
  ['PUT', /^\/api\/users\/me\/password\/?$/i],
  ['POST', /^\/api\/users\/me\/sessions\/revoke\/?$/i],
  ['DELETE', /^\/api\/users\/me\/?$/i],
  ['POST', /^\/api\/users\/me\/calendar-token\/?$/i],
  ['DELETE', /^\/api\/users\/me\/calendar-token\/?$/i],
  ['POST', /^\/api\/users\/me\/test-email\/?$/i],
  ['POST', /^\/api\/pets\/[^/]+\/shares\/?$/i],
  ['POST', /^\/api\/pets\/import\/?$/i],
]

function demoGuard(req, res, next) {
  const path = req.originalUrl.split('?')[0]
  if (DISABLED.some(([method, re]) => req.method === method && re.test(path))) {
    return res.status(403).json({ error: 'No disponible en la demo', code: 'DEMO' })
  }
  next()
}

// Deletes the sandboxes past their lifetime, with their files. Returns how many.
function sweepSandboxes() {
  const expired = db.prepare("SELECT id FROM users WHERE is_demo = 1 AND created_at <= datetime('now', ?)")
    .all(`-${DEMO_TTL_MINUTES} minutes`)
  for (const { id } of expired) deleteUser(id)
  return expired.length
}

const SWEEP_EVERY_MS = 5 * 60 * 1000

function startDemoSweep() {
  const run = () => {
    try {
      const n = sweepSandboxes()
      if (n) console.log(`[DEMO] ${n} expired sandbox(es) deleted`)
    } catch (err) {
      console.error('[ERROR] demo sweep:', err.message) // keep the timer alive; the next run retries
    }
  }
  run()
  setInterval(run, SWEEP_EVERY_MS).unref()
}

module.exports = { createSandbox, demoGuard, sweepSandboxes, startDemoSweep }
