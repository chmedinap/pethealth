const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { setupEnv, client } = require('./helpers')

setupEnv()
const app = require('../src/app')
const { request, register, login, as } = client(app)

describe('cuenta admin por defecto', () => {
  let token

  before(async () => {
    token = await login('admin', 'admin123')
  })

  it('el login indica que debe cambiar la contraseña', async () => {
    const res = await request().post('/api/auth/login').send({ username: 'admin', password: 'admin123' })
    assert.equal(res.body.user.mustChangePassword, true)
  })

  it('bloquea el resto de la API hasta cambiarla', async () => {
    const res = await as(token).get('/api/pets')
    assert.equal(res.status, 403)
    assert.equal(res.body.code, 'PASSWORD_CHANGE_REQUIRED')
  })

  it('permite consultar /users/me mientras tanto', async () => {
    const res = await as(token).get('/api/users/me')
    assert.equal(res.status, 200)
    assert.equal(res.body.mustChangePassword, true)
  })

  it('rechaza repetir la misma contraseña', async () => {
    const res = await as(token).put('/api/users/me/password').send({ current_password: 'admin123', new_password: 'admin123' })
    assert.equal(res.status, 400)
  })

  it('al cambiarla se desbloquea, devuelve un token nuevo y revoca el anterior', async () => {
    const res = await as(token).put('/api/users/me/password').send({ current_password: 'admin123', new_password: 'nuevaClave99' })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.mustChangePassword, false)
    assert.ok(res.body.token)

    assert.equal((await as(token).get('/api/users/me')).status, 401, 'el token viejo ya no sirve')
    const pets = await as(res.body.token).get('/api/pets')
    assert.equal(pets.status, 200)
    assert.deepEqual(pets.body.map(p => p.name).sort(), ['Copito', 'Luna', 'Milo', 'Rocky'])
  })
})

describe('registro y login', () => {
  it('valida usuario y contraseña', async () => {
    assert.equal((await request().post('/api/auth/register').send({ username: 'ab', password: 'password123' })).status, 400)
    assert.equal((await request().post('/api/auth/register').send({ username: 'carla', password: '123' })).status, 400)
  })

  it('crea la cuenta e inicia sesión directamente', async () => {
    const res = await request().post('/api/auth/register').send({ username: 'carla', password: 'password123' })
    assert.equal(res.status, 201)
    assert.equal(res.body.user.mustChangePassword, false)
    assert.match(res.headers['set-cookie'][0], /ph_session=.*HttpOnly/)
  })

  it('rechaza usuarios duplicados', async () => {
    const res = await request().post('/api/auth/register').send({ username: 'carla', password: 'password123' })
    assert.equal(res.status, 409)
  })

  it('credenciales incorrectas → 401', async () => {
    const res = await request().post('/api/auth/login').send({ username: 'carla', password: 'incorrecta' })
    assert.equal(res.status, 401)
  })
})

describe('revocación de sesiones', () => {
  it('"cerrar otras sesiones" invalida los demás tokens pero no el actual', async () => {
    const t1 = await register('dani')
    const t2 = await login('dani', 'password123')

    const res = await as(t1).post('/api/users/me/sessions/revoke')
    assert.equal(res.status, 200)

    assert.equal((await as(t1).get('/api/pets')).status, 401)
    assert.equal((await as(t2).get('/api/pets')).status, 401)
    assert.equal((await as(res.body.token).get('/api/pets')).status, 200)
  })

  it('refresh emite un token válido', async () => {
    const t = await login('carla', 'password123')
    const res = await as(t).post('/api/auth/refresh')
    assert.equal(res.status, 200)
    assert.equal((await as(res.body.token).get('/api/pets')).status, 200)
  })
})

describe('file access cookie', () => {
  it('ignores a malformed cookie set by another app on the same host', async () => {
    const res = await request().post('/api/auth/register').send({ username: 'nora', password: 'password123' })
    const session = res.headers['set-cookie'][0].split(';')[0]
    const files = await request().get('/uploads/photos/missing.jpg').set('Cookie', `other_app=50%; ${session}`)
    assert.equal(files.status, 404, 'signed in and the file does not exist: not a 500')
  })
})

describe('API routes require a session', () => {
  it('answers 401 without a token, including unknown /api paths', async () => {
    for (const url of ['/api/pets', '/api/vets', '/api/reminders', '/api/checkups/1', '/api/does-not-exist']) {
      assert.equal((await request().get(url)).status, 401, url)
    }
  })

  it('keeps login, health and the calendar feed public', async () => {
    assert.equal((await request().get('/api/auth/config')).status, 200)
    assert.equal((await request().get('/api/health')).status, 200)
    assert.equal((await request().get(`/api/calendar/${'0'.repeat(48)}.ics`)).status, 404)
  })
})

describe('without DEMO_MODE', () => {
  it('has no demo endpoint and says so in the config', async () => {
    assert.equal((await request().post('/api/auth/demo')).status, 404)
    assert.equal((await request().get('/api/auth/config')).body.demo, false)
  })

  it('normal sessions keep their 7 days and no demo expiry', async () => {
    await register('noemi')
    const res = await request().post('/api/auth/login').send({ username: 'noemi', password: 'password123' })
    assert.equal(res.body.user.demoExpiresAt, undefined)
    assert.match(res.headers['set-cookie'].join(';'), /Max-Age=604800/)
  })
})
