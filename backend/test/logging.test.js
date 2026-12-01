const { describe, it, after } = require('node:test')
const assert = require('node:assert/strict')
const { setupEnv, client } = require('./helpers')

// The request logger is off when NODE_ENV=test, so this file runs the app as production
setupEnv({ NODE_ENV: 'production', SEED_DEMO: 'false' })
const app = require('../src/app')
const { register, as, request } = client(app)

const lines = []
const realLog = console.log
console.log = (...args) => lines.push(args.join(' '))
after(() => { console.log = realLog })

describe('request log', () => {
  it('masks the calendar feed token, which is a secret', async () => {
    const token = await register('lola')
    const calendarToken = (await as(token).post('/api/users/me/calendar-token')).body.calendarToken
    assert.match(calendarToken, /^[a-f0-9]{48}$/)

    const res = await request().get(`/api/calendar/${calendarToken}.ics`)
    assert.equal(res.status, 200)
    await new Promise(r => setImmediate(r)) // the logger writes on the response 'finish' event

    const logged = lines.filter(l => l.includes('/api/calendar/'))
    assert.ok(logged.some(l => l.includes('GET /api/calendar/*** → 200')), logged.join('\n'))
    assert.ok(lines.every(l => !l.includes(calendarToken)), 'the token never reaches the log')
  })
})
