const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { setupEnv, client, PNG } = require('./helpers')

const dataDir = setupEnv()
const app = require('../src/app')
const { request, register, as, createPet } = client(app)

const onDisk = url => fs.existsSync(path.join(dataDir, url))
const photo = (who, obsId) => as(who).post(`/api/observations/${obsId}/attachments`).attach('file', PNG, { filename: 'p.png', contentType: 'image/png' })

let owner, viewer, stranger, pet, otherPet, condition, otherCondition

before(async () => {
  owner = await register('olga')
  viewer = await register('vera')
  stranger = await register('sam')
  pet = await createPet(owner, { name: 'Kira', species: 'dog' })
  otherPet = await createPet(owner, { name: 'Tom', species: 'cat' })
  await as(owner).post(`/api/pets/${pet.id}/shares`).send({ username: 'vera', role: 'viewer' })
  condition = (await as(owner).post(`/api/pets/${pet.id}/conditions`).send({ kind: 'chronic', name: 'Dermatitis' })).body
  otherCondition = (await as(owner).post(`/api/pets/${otherPet.id}/conditions`).send({ kind: 'allergy', name: 'Pollo' })).body
})

describe('observations', () => {
  let obs

  it('an editor logs an observation linked to a condition', async () => {
    const res = await as(owner).post(`/api/pets/${pet.id}/observations`)
      .send({ observed_on: '2026-11-30', observed_time: '21:15', text: 'Se rasca mucho la oreja izquierda', condition_id: condition.id })
    assert.equal(res.status, 201)
    obs = res.body
    assert.equal(obs.text, 'Se rasca mucho la oreja izquierda')
    assert.equal(obs.condition_name, 'Dermatitis')
    assert.equal(obs.created_by_username, 'olga')
    assert.deepEqual(obs.attachments, [])
  })

  it('lists newest first, with condition and author', async () => {
    await as(owner).post(`/api/pets/${pet.id}/observations`).send({ observed_on: '2026-11-01', text: 'Normal' })
    const list = (await as(owner).get(`/api/pets/${pet.id}/observations`)).body
    assert.deepEqual(list.map(o => o.observed_on), ['2026-11-30', '2026-11-01'])
    assert.equal(list[0].condition_kind, 'chronic')
  })

  it('validates date, time, text and that the condition belongs to the pet', async () => {
    const post = body => as(owner).post(`/api/pets/${pet.id}/observations`).send(body)
    assert.equal((await post({ observed_on: '2026-11-30' })).status, 400, 'text required')
    assert.equal((await post({ text: 'x', observed_on: '30/11/2026' })).status, 400, 'ISO date')
    assert.equal((await post({ text: 'x', observed_on: '2026-11-30', observed_time: '25:00' })).status, 400, 'HH:MM')
    assert.equal((await post({ text: 'x', observed_on: '2026-11-30', condition_id: otherCondition.id })).status, 400, 'condition of another pet')
    assert.equal((await post({ text: 'x'.repeat(5001), observed_on: '2026-11-30' })).status, 400, 'length cap')
  })

  it('edits and clears the condition link', async () => {
    const res = await as(owner).put(`/api/observations/${obs.id}`).send({ text: 'Se rasca menos', condition_id: null })
    assert.equal(res.status, 200)
    assert.equal(res.body.text, 'Se rasca menos')
    assert.equal(res.body.condition_id, null)
    await as(owner).put(`/api/observations/${obs.id}`).send({ condition_id: condition.id })
  })

  it('a viewer reads but cannot write; a stranger gets 404', async () => {
    assert.equal((await as(viewer).get(`/api/pets/${pet.id}/observations`)).status, 200)
    assert.equal((await as(viewer).post(`/api/pets/${pet.id}/observations`).send({ observed_on: '2026-11-30', text: 'x' })).status, 403)
    assert.equal((await as(viewer).put(`/api/observations/${obs.id}`).send({ text: 'x' })).status, 403)
    assert.equal((await as(stranger).get(`/api/pets/${pet.id}/observations`)).status, 404)
    assert.equal((await as(stranger).put(`/api/observations/${obs.id}`).send({ text: 'x' })).status, 404)
    assert.equal((await as(stranger).delete(`/api/observations/${obs.id}`)).status, 404)
  })

  it('takes up to 3 photos, readable by people with access only', async () => {
    const first = await photo(owner, obs.id)
    assert.equal(first.status, 201)
    await photo(owner, obs.id); await photo(owner, obs.id)
    assert.equal((await photo(owner, obs.id)).status, 400, 'fourth photo rejected')
    assert.equal((await photo(viewer, obs.id)).status, 403)

    const url = first.body.file_url
    assert.equal((await as(viewer).get(url)).status, 200)
    assert.equal((await as(stranger).get(url)).status, 404)
    assert.equal((await as(owner).get(`/api/pets/${pet.id}/observations`)).body[0].attachments.length, 3)
  })

  it('deleting a condition keeps its observations, without the link', async () => {
    await as(owner).delete(`/api/conditions/${condition.id}`)
    const list = (await as(owner).get(`/api/pets/${pet.id}/observations`)).body
    assert.equal(list.length, 2)
    assert.equal(list[0].condition_id, null)
  })

  it('deleting an observation deletes its photos from disk', async () => {
    const urls = (await as(owner).get(`/api/pets/${pet.id}/observations`)).body[0].attachments.map(a => a.file_url)
    assert.ok(urls.every(onDisk))
    assert.equal((await as(owner).delete(`/api/observations/${obs.id}`)).status, 200)
    assert.ok(urls.every(u => !onDisk(u)))
  })

  it('deleting the pet deletes the photos of its observations', async () => {
    const o = (await as(owner).post(`/api/pets/${otherPet.id}/observations`).send({ observed_on: '2026-11-30', text: 'Vomitó' })).body
    const url = (await photo(owner, o.id)).body.file_url
    assert.ok(onDisk(url))
    await as(owner).delete(`/api/pets/${otherPet.id}`)
    assert.equal(onDisk(url), false)
  })
})
