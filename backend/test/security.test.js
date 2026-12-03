const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const path = require('node:path')
const { setupEnv, client } = require('./helpers')

setupEnv()
const app = require('../src/app')
const { request } = client(app)

describe('JWT_SECRET in production', () => {
  // Loads only config.js, the module that validates the secret, in a fresh process
  const start = (secret, nodeEnv = 'production') => spawnSync(process.execPath, ['-e', "require('./src/config')"], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, NODE_ENV: nodeEnv, JWT_SECRET: secret },
    encoding: 'utf8',
  })

  it('refuses the example values published in old docs', () => {
    for (const secret of ['change_this_to_a_long_random_secret', 'cambia_esto_por_una_clave_larga_y_segura', 'paste-the-output-of-openssl-rand-hex-32']) {
      const res = start(secret)
      assert.equal(res.status, 1, secret)
      assert.match(res.stderr, /openssl rand -hex 32/)
    }
  })

  it('refuses secrets shorter than 32 characters', () => {
    assert.equal(start('short-but-not-empty').status, 1)
  })

  it('accepts a long random secret', () => {
    assert.equal(start('a'.repeat(16) + 'b8f3c2d1e0f9a8b7c6d5e4f3a2b1c0d9').status, 0)
  })

  it('does not block local development', () => {
    assert.equal(start('dev', 'development').status, 0)
  })
})

describe('security headers', () => {
  for (const url of ['/api/health', '/api/pets', '/api/auth/config']) {
    it(`are sent on ${url}`, async () => {
      const res = await request().get(url)
      assert.match(res.headers['content-security-policy'] || '', /default-src 'self'/)
      assert.match(res.headers['content-security-policy'] || '', /frame-ancestors 'none'/)
      assert.equal(res.headers['x-frame-options'], 'DENY')
      assert.equal(res.headers['x-content-type-options'], 'nosniff')
      assert.equal(res.headers['x-powered-by'], undefined)
      assert.equal(res.headers['x-robots-tag'], undefined, 'noindex is only for the hosted demo')
    })
  }
})

describe('password hashing', () => {
  const db = require('../src/db')
  const bcrypt = require('bcryptjs')
  const hashOf = username => db.prepare('SELECT password_hash FROM users WHERE username = ?').get(username).password_hash

  it('hashes new passwords with cost 12', async () => {
    const res = await request().post('/api/auth/register').send({ username: 'hash12', password: 'password123' })
    assert.equal(res.status, 201)
    assert.match(hashOf('hash12'), /^\$2[aby]\$12\$/)
  })

  it('still accepts passwords hashed with the old cost 10', async () => {
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('old10', bcrypt.hashSync('password123', 10))
    assert.equal((await request().post('/api/auth/login').send({ username: 'old10', password: 'password123' })).status, 200)
    assert.equal((await request().post('/api/auth/login').send({ username: 'old10', password: 'wrong-pass' })).status, 401)
  })

  it('answers an unknown user the same way as a wrong password', async () => {
    const res = await request().post('/api/auth/login').send({ username: 'nobody-here', password: 'password123' })
    assert.equal(res.status, 401)
    assert.equal(res.body.error, 'Credenciales incorrectas')
  })
})
