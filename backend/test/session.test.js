const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { setupEnv, client } = require('./helpers')

setupEnv()
const app = require('../src/app')
const { request, register } = client(app)

// The browser keeps the session in an httpOnly cookie; scripts can still use a Bearer token
let cookie, setCookie

before(async () => {
  await register('mara')
  const res = await request().post('/api/auth/login').send({ username: 'mara', password: 'password123' })
  setCookie = res.headers['set-cookie'].find(c => c.startsWith('ph_session='))
  cookie = setCookie.split(';')[0]
})

describe('cookie session', () => {
  it('is httpOnly, SameSite=Lax and valid for the whole app', () => {
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /SameSite=Lax/)
    assert.match(setCookie, /Path=\/;|Path=\/$/)
  })

  it('authenticates API reads', async () => {
    assert.equal((await request().get('/api/pets').set('Cookie', cookie)).status, 200)
  })

  it('requires the X-PetHealth header for changes (CSRF), not for reads', async () => {
    const forged = await request().post('/api/pets').set('Cookie', cookie).send({ name: 'Evil', species: 'cat' })
    assert.equal(forged.status, 403)
    assert.equal(forged.body.code, 'CSRF')

    const ok = await request().post('/api/pets').set('Cookie', cookie).set('X-PetHealth', '1').send({ name: 'Kiwi', species: 'cat' })
    assert.equal(ok.status, 201)
  })

  it('never puts the token in a response body for a cookie request', async () => {
    const refresh = await request().post('/api/auth/refresh').set('Cookie', cookie).set('X-PetHealth', '1')
    assert.equal(refresh.status, 200)
    assert.equal(refresh.body.token, undefined)
    assert.equal(refresh.body.user.username, 'mara')

    const revoke = await request().post('/api/users/me/sessions/revoke').set('Cookie', cookie).set('X-PetHealth', '1')
    assert.equal(revoke.status, 200)
    assert.equal(revoke.body.token, undefined)
    cookie = revoke.headers['set-cookie'].find(c => c.startsWith('ph_session=')).split(';')[0]
  })

  it('logout clears the cookie', async () => {
    const res = await request().post('/api/auth/logout').set('Cookie', cookie).set('X-PetHealth', '1')
    assert.ok(res.headers['set-cookie'].some(c => /^ph_session=;/.test(c) && /Path=\//.test(c)))
  })
})

describe('Bearer token (scripts and the API docs)', () => {
  it('login still returns a token that works without cookies or the CSRF header', async () => {
    const { token } = (await request().post('/api/auth/login').send({ username: 'mara', password: 'password123' })).body
    assert.ok(token)
    const res = await request().post('/api/pets').set('Authorization', `Bearer ${token}`).send({ name: 'Bot', species: 'dog' })
    assert.equal(res.status, 201)
    assert.ok((await request().post('/api/auth/refresh').set('Authorization', `Bearer ${token}`)).body.token, 'refresh via Bearer returns a new token')
  })
})
