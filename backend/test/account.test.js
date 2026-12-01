const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { setupEnv, client, PNG } = require('./helpers')

const dataDir = setupEnv()
const app = require('../src/app')
const db = require('../src/db')
const { request, register, login, as, createPet } = client(app)

const onDisk = url => fs.existsSync(path.join(dataDir, url))

describe('deleting your own account', () => {
  let leo, ana, leoPet, anaPet, photoUrl, doseId

  before(async () => {
    leo = await register('leo')
    ana = await register('ana')
    leoPet = await createPet(leo, { name: 'Toby' })
    photoUrl = (await as(leo).post(`/api/pets/${leoPet.id}/photo`).attach('photo', PNG, { filename: 'a.png', contentType: 'image/png' })).body.photo_url
    await as(leo).post('/api/vets').send({ name: 'Dr. Leo' })
    // Ana shares her pet with Leo, and Leo logs a dose on it
    anaPet = await createPet(ana, { name: 'Nala' })
    await as(ana).post(`/api/pets/${anaPet.id}/shares`).send({ username: 'leo', role: 'editor' })
    const checkup = (await as(ana).post(`/api/pets/${anaPet.id}/checkups`).send({
      vet_name: 'V', checkup_date: '2026-01-01', reason: 'R', medications: [{ name: 'M', frequency: 'Cada 12 horas' }],
    })).body
    doseId = (await as(leo).post(`/api/medications/${checkup.medications[0].id}/doses`).send({ given_on: '2026-01-01' })).body.id
  })

  it('needs the current password', async () => {
    const res = await as(leo).delete('/api/users/me').send({ password: 'wrong-password' })
    assert.equal(res.status, 400)
    assert.equal((await as(leo).get('/api/users/me')).status, 200, 'still there')
  })

  it('deletes the user, their pets, files and vets, and signs them out', async () => {
    const res = await as(leo).delete('/api/users/me').send({ password: 'password123' })
    assert.equal(res.status, 200)
    assert.ok(res.headers['set-cookie'].some(c => /^ph_session=;/.test(c)), 'session cookie cleared')

    assert.equal((await as(leo).get('/api/users/me')).status, 401, 'old token is dead')
    await assert.rejects(login('leo', 'password123'))
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pets WHERE id = ?').get(leoPet.id).n, 0)
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM vets WHERE name = 'Dr. Leo'").get().n, 0)
    assert.equal(onDisk(photoUrl), false, 'photo removed from disk')
  })

  it("leaves other people's pets intact, without the deleted user", async () => {
    const pet = await as(ana).get(`/api/pets/${anaPet.id}`)
    assert.equal(pet.status, 200)
    assert.deepEqual((await as(ana).get(`/api/pets/${anaPet.id}/shares`)).body, [])
    const dose = db.prepare('SELECT given_by FROM medication_doses WHERE id = ?').get(doseId)
    assert.equal(dose.given_by, null, 'dose history kept, author removed')
  })
})
