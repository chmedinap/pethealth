const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const jwt = require('jsonwebtoken')
const { setupEnv, client, PNG, PDF } = require('./helpers')

// Small cap so eviction is cheap to test; behind a proxy, like the hosted demo
const dataDir = setupEnv({ DEMO_MODE: 'true', DEMO_MAX_SANDBOXES: '3', TRUST_PROXY: 'true' })
const db = require('../src/db')
const app = require('../src/app')
const { request, as } = client(app)

const TTL_MS = 720 * 60 * 1000
let ipCounter = 0
// Each call comes from a new IP unless one is given, so the rate limit only matters where tested
const enter = (ip = `10.0.0.${++ipCounter}`) => request().post('/api/auth/demo').set('X-Forwarded-For', ip)

async function sandbox() {
  const res = await enter()
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body
}

describe('POST /api/auth/demo', () => {
  it('creates a sandbox user with the 4 example pets and signs it in', async () => {
    const before = Date.now()
    const res = await enter()
    assert.equal(res.status, 201)
    assert.match(res.body.user.username, /^demo-[0-9a-f]{12}$/)
    assert.equal(res.body.user.mustChangePassword, false)

    const expires = Date.parse(res.body.user.demoExpiresAt)
    assert.ok(Math.abs(expires - (before + TTL_MS)) < 5000, 'expires 12 h after creation')

    // Browser session: cookie lasts as long as the sandbox, not 7 days
    const cookie = res.headers['set-cookie'].find(c => c.startsWith('ph_session='))
    const maxAge = Number(cookie.match(/Max-Age=(\d+)/)[1])
    assert.ok(Math.abs(maxAge - TTL_MS / 1000) < 5, `Max-Age ${maxAge}`)
    assert.ok(jwt.decode(res.body.token).exp * 1000 <= expires + 1000, 'token expires with the sandbox')

    const pets = await as(res.body.token).get('/api/pets')
    assert.equal(pets.body.length, 4)
    const user = db.prepare('SELECT is_demo FROM users WHERE id = ?').get(res.body.user.id)
    assert.equal(user.is_demo, 1)
  })

  it('seeds the example pets in the language of the entry screen', async () => {
    const english = await enter().send({ lang: 'en' })
    assert.equal(english.status, 201)
    const pets = (await as(english.body.token).get('/api/pets')).body
    assert.equal(pets.find(p => p.name === 'Luna').breed, 'Siamese')
    const me = (await as(english.body.token).get('/api/users/me')).body
    assert.equal(me.lang, 'en', 'emails and the account page follow the same language')

    // Anything but 'en' keeps the Spanish data, as before
    for (const body of [{}, { lang: 'fr' }, { lang: ['en'] }]) {
      const res = await enter().send(body)
      assert.equal(res.status, 201)
      const luna = (await as(res.body.token).get('/api/pets')).body.find(p => p.name === 'Luna')
      assert.equal(luna.breed, 'Siamesa', JSON.stringify(body))
    }
  })

  it('refreshing the session never extends it past the sandbox', async () => {
    const { token, user } = await sandbox()
    const res = await as(token).post('/api/auth/refresh')
    assert.equal(res.status, 200)
    assert.ok(jwt.decode(res.body.token).exp * 1000 <= Date.parse(user.demoExpiresAt) + 1000)
    assert.equal(res.body.user.demoExpiresAt, user.demoExpiresAt)
  })

  it('a sandbox can never sign in with a password', async () => {
    const { user } = await sandbox()
    for (const password of ['', 'password123', '!demo']) {
      const res = await request().post('/api/auth/login').send({ username: user.username, password })
      assert.ok([400, 401].includes(res.status), `${JSON.stringify(password)} → ${res.status}`)
    }
  })

  it('two sandboxes cannot see each other', async () => {
    const a = await sandbox()
    const b = await sandbox()
    const aPet = (await as(a.token).get('/api/pets')).body[0]
    const photo = await as(a.token).post(`/api/pets/${aPet.id}/photo`).attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
    assert.equal(photo.status, 200)

    const bPets = (await as(b.token).get('/api/pets')).body
    assert.ok(!bPets.some(p => p.id === aPet.id))
    assert.equal((await as(b.token).get(`/api/pets/${aPet.id}`)).status, 404)
    assert.equal((await as(b.token).get(photo.body.photo_url)).status, 404)
  })

  it('when full, deletes the oldest sandbox with its files', async () => {
    const first = await sandbox()
    const pet = (await as(first.token).get('/api/pets')).body[0]
    const photo = await as(first.token).post(`/api/pets/${pet.id}/photo`).attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
    const file = path.join(dataDir, photo.body.photo_url)
    assert.ok(fs.existsSync(file))

    // Fill up to the cap (3) and one more: `first` and every older one go
    for (let i = 0; i < 3; i++) await sandbox()
    assert.equal(db.prepare('SELECT COUNT(*) c FROM users WHERE is_demo = 1').get().c, 3)
    assert.equal((await as(first.token).get('/api/pets')).status, 401)
    assert.ok(!fs.existsSync(file), 'its photo is deleted too')
  })

  it('limits new sandboxes per IP (the real one, behind the proxy)', async () => {
    for (let i = 0; i < 10; i++) assert.equal((await enter('203.0.113.7')).status, 201)
    const blocked = await enter('203.0.113.7')
    assert.equal(blocked.status, 429)
    assert.ok(blocked.body.error)
    assert.equal((await enter('203.0.113.8')).status, 201, 'another visitor is not affected')
  })
})

it('GET /api/auth/config tells the UI it is the demo', async () => {
  const res = await request().get('/api/auth/config')
  assert.equal(res.body.demo, true)
  assert.equal(res.body.allowRegistration, false)
})

describe('disabled in the demo', () => {
  const BLOCKED = [
    ['put', '/api/users/me/password'],
    ['post', '/api/users/me/sessions/revoke'],
    ['delete', '/api/users/me'],
    ['post', '/api/users/me/calendar-token'],
    ['delete', '/api/users/me/calendar-token'],
    ['post', '/api/users/me/test-email'],
    ['post', '/api/pets/:id/shares'],
    ['post', '/api/pets/import'],
  ]

  it('answers 403 DEMO, including case and trailing-slash variants Express would route', async () => {
    const { token } = await sandbox()
    const pet = (await as(token).get('/api/pets')).body[0]
    for (const [method, url] of BLOCKED) {
      for (const variant of [url, url.toUpperCase().replace('/API/', '/api/') + '/']) {
        const res = await as(token)[method](variant.replace(/:id/i, pet.id)).send({ password: 'x', username: 'x', role: 'viewer' })
        assert.equal(res.status, 403, `${method} ${variant}`)
        assert.equal(res.body.code, 'DEMO', `${method} ${variant}`)
      }
    }
    assert.equal((await as(token).get('/api/pets')).body.length, 4, 'nothing was deleted')
  })

  it('keeps everything else working', async () => {
    const { token } = await sandbox()
    const pet = (await as(token).get('/api/pets')).body[0]
    assert.equal((await as(token).get('/api/users/me')).status, 200)
    assert.equal((await as(token).put('/api/users/me').send({ lang: 'en' })).status, 200)
    assert.equal((await as(token).get(`/api/pets/${pet.id}/shares`)).status, 200)
    assert.equal((await as(token).get(`/api/pets/${pet.id}/export`)).status, 200)
    assert.equal((await as(token).put(`/api/pets/${pet.id}`).send({ name: 'Renamed' })).status, 200)
  })
})

describe('uploads in the demo', () => {
  const pdfExam = (token, petId, pdf = PDF) => as(token).post(`/api/pets/${petId}/exams`)
    .field('exam_type', 'Blood').field('exam_date', '2026-01-01')
    .attach('pdf', pdf, { filename: 'r.pdf', contentType: 'application/pdf' })

  it('accepts at most 2 MB per file', async () => {
    const { token } = await sandbox()
    const pet = (await as(token).get('/api/pets')).body[0]
    const big = Buffer.concat([PDF, Buffer.alloc(2 * 1024 * 1024 + 1 - PDF.length)])
    assert.equal((await pdfExam(token, pet.id, big)).status, 413)
    assert.equal((await pdfExam(token, pet.id)).status, 201, 'a small file still works')
  })

  it('accepts at most 10 files per sandbox, and the 11th leaves nothing on disk', async () => {
    const { token } = await sandbox()
    const pet = (await as(token).get('/api/pets')).body[0]
    for (let i = 0; i < 10; i++) assert.equal((await pdfExam(token, pet.id)).status, 201, `file ${i + 1}`)

    const before = fs.readdirSync(path.join(dataDir, 'uploads/pdfs')).length
    const res = await pdfExam(token, pet.id)
    assert.equal(res.status, 400)
    assert.match(res.body.error, /10/)
    assert.equal(fs.readdirSync(path.join(dataDir, 'uploads/pdfs')).length, before)

    const photo = await as(token).post(`/api/pets/${pet.id}/photo`).attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
    assert.equal(photo.status, 400, 'every kind of upload counts')

    const noFile = await as(token).post(`/api/pets/${pet.id}/exams`).field('exam_type', 'Urine').field('exam_date', '2026-01-02')
    assert.equal(noFile.status, 201, 'records without a file are not limited')
  })
})

describe('sweep', () => {
  it('deletes sandboxes older than the TTL with their files, and nothing else', async () => {
    const { sweepSandboxes } = require('../src/demo')
    const old = await sandbox()
    const fresh = await sandbox()
    const pet = (await as(old.token).get('/api/pets')).body[0]
    const photo = await as(old.token).post(`/api/pets/${pet.id}/photo`).attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
    const file = path.join(dataDir, photo.body.photo_url)

    db.prepare("UPDATE users SET created_at = datetime('now', '-721 minutes') WHERE id = ?").run(old.user.id)
    // A non-demo row can't exist in a real demo (startup refuses it), but the sweep must never touch one
    const realId = db.prepare("INSERT INTO users (username, password_hash, created_at) VALUES ('real', 'x', '2020-01-01 00:00:00')").run().lastInsertRowid

    assert.equal(sweepSandboxes(), 1)
    assert.equal(db.prepare('SELECT COUNT(*) c FROM users WHERE id = ?').get(old.user.id).c, 0)
    assert.equal(db.prepare('SELECT COUNT(*) c FROM pets WHERE user_id = ?').get(old.user.id).c, 0)
    assert.ok(!fs.existsSync(file), 'its files are gone')
    assert.equal((await as(fresh.token).get('/api/pets')).status, 200, 'a fresh sandbox stays')
    assert.ok(db.prepare('SELECT 1 FROM users WHERE id = ?').get(realId))
    db.prepare('DELETE FROM users WHERE id = ?').run(realId)
  })
})
