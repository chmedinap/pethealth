// Hosted public demo (DEMO_MODE): every visitor gets a sandbox, a throwaway user with the example pets.
const crypto = require('crypto')
const db = require('./db')
const { DEMO_MAX_SANDBOXES } = require('./config')
const { seedDemo } = require('./seed')
const { deleteUser } = require('./routes/pets')

// Not a bcrypt hash, so no password ever matches it (bcrypt.compare answers false)
const NO_PASSWORD = '!demo-sandbox'

// Creates a sandbox and returns its user row. When the demo is full, the oldest sandboxes make room:
// with a 12 h lifetime, their visitors are almost always gone.
function createSandbox() {
  const ids = db.prepare('SELECT id FROM users WHERE is_demo = 1 ORDER BY id').all().map(u => u.id)
  for (const id of ids.slice(0, Math.max(0, ids.length - DEMO_MAX_SANDBOXES + 1))) deleteUser(id)

  const username = `demo-${crypto.randomBytes(6).toString('hex')}`
  const id = db.transaction(() => {
    const userId = db.prepare('INSERT INTO users (username, password_hash, is_demo) VALUES (?, ?, 1)')
      .run(username, NO_PASSWORD).lastInsertRowid
    seedDemo(db, userId)
    return userId
  })()
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id)
}

module.exports = { createSandbox }
