const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { setupEnv, client } = require('./helpers')

// Settings a real install could have: DEMO_MODE must override all of them
setupEnv({
  DEMO_MODE: 'true',
  ALLOW_REGISTRATION: 'true',
  BACKUP_INTERVAL_HOURS: '24',
  SMTP_HOST: 'smtp.example.com',
})
const config = require('../src/config')
const db = require('../src/db')
const app = require('../src/app')
const { request } = client(app)

describe('DEMO_MODE startup', () => {
  it('forces registration, backups and email off', () => {
    assert.equal(config.DEMO_MODE, true)
    assert.equal(config.ALLOW_REGISTRATION, false)
    assert.equal(config.BACKUP_INTERVAL_HOURS, 0)
    assert.equal(config.SMTP.host, '')
    assert.equal(require('../src/notify').emailEnabled(), false)
  })

  it('uses the demo defaults: 12 h sandboxes, at most 50', () => {
    assert.equal(config.DEMO_TTL_MINUTES, 720)
    assert.equal(config.DEMO_MAX_SANDBOXES, 50)
  })

  it('creates no default admin and no seed', () => {
    assert.equal(db.prepare('SELECT COUNT(*) c FROM users').get().c, 0)
    assert.equal(db.prepare('SELECT COUNT(*) c FROM pets').get().c, 0)
  })

  it('asks search engines not to index anything', async () => {
    for (const url of ['/api/health', '/api/auth/config', '/']) {
      const res = await request().get(url)
      assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow', url)
    }
  })
})

describe('DEMO_MODE over a real installation', () => {
  // Loads db.js in a fresh process against its own data directory
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pethealth-demo-'))
  const start = env => spawnSync(process.execPath, ['-e', "require('./src/db')"], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, DATA_DIR: dataDir, DEMO_MODE: 'false', ...env },
    encoding: 'utf8',
  })

  it('refuses to start when the database has real users', () => {
    assert.equal(start({ DEMO_MODE: 'false' }).status, 0) // a normal first start creates admin
    const res = start({ DEMO_MODE: 'true' })
    assert.equal(res.status, 1)
    assert.match(res.stderr, /DEMO_MODE/)
  })
})
