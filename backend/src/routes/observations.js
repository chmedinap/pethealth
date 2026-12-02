const express = require('express')
const db = require('../db')
const { requireAccess } = require('../access')
const { clean, isISODate, isBlank } = require('../validate')
const { getAttachments, attachmentRoutes } = require('./attachments')
const { removeFiles } = require('../files')

// Owner observations between vet visits (GitHub issue #1): a dated note, optional time,
// optionally linked to one of the pet's conditions, with up to 3 photos (attachments).
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const MAX_TEXT = 5000
const FIELDS = ['observed_on', 'observed_time', 'text', 'condition_id']

const OBSERVATION_SQL = `
  SELECT o.*, c.name AS condition_name, c.kind AS condition_kind, u.username AS created_by_username
  FROM pet_observations o
  LEFT JOIN pet_conditions c ON c.id = o.condition_id
  LEFT JOIN users u ON u.id = o.created_by`

const withAttachments = o => ({ ...o, attachments: getAttachments('observation', o.id) })
const getObservation = id => withAttachments(db.prepare(`${OBSERVATION_SQL} WHERE o.id = ?`).get(id))

function validate(o, petId) {
  if (!isISODate(o.observed_on)) return 'observed_on debe tener formato YYYY-MM-DD'
  if (clean(o.observed_time) != null && !TIME_RE.test(o.observed_time)) return 'observed_time debe tener formato HH:MM'
  if (isBlank(o.text)) return 'text es requerido'
  if (String(o.text).length > MAX_TEXT) return `text admite como máximo ${MAX_TEXT} caracteres`
  if (clean(o.condition_id) != null && !db.prepare('SELECT 1 FROM pet_conditions WHERE id = ? AND pet_id = ?').get(o.condition_id, petId)) {
    return 'condition_id no pertenece a esta mascota'
  }
  return null
}

const normalize = (field, value) => (field === 'text' ? String(value).trim() : clean(value))

// ── Router montado en /api/pets ───────────────────────────────────────────────
const petRouter = express.Router()

petRouter.get('/:petId/observations', requireAccess('pet', 'viewer', 'petId'), (req, res) => {
  const rows = db.prepare(`${OBSERVATION_SQL} WHERE o.pet_id = ? ORDER BY o.observed_on DESC, o.observed_time DESC, o.id DESC`).all(req.pet.id)
  res.json(rows.map(withAttachments))
})

petRouter.post('/:petId/observations', requireAccess('pet', 'editor', 'petId'), (req, res) => {
  const error = validate(req.body, req.pet.id)
  if (error) return res.status(400).json({ error })
  const result = db.prepare(`
    INSERT INTO pet_observations (pet_id, ${FIELDS.join(', ')}, created_by) VALUES (?, ${FIELDS.map(() => '?').join(', ')}, ?)
  `).run(req.pet.id, ...FIELDS.map(f => normalize(f, req.body[f])), req.user.id)
  res.status(201).json(getObservation(result.lastInsertRowid))
})

// ── Router montado en /api/observations ───────────────────────────────────────
const observationRouter = express.Router()

observationRouter.put('/:id', requireAccess('observation', 'editor'), (req, res) => {
  const fields = Object.keys(req.body).filter(k => FIELDS.includes(k))
  if (fields.length === 0) return res.status(400).json({ error: 'No hay campos para actualizar' })
  const error = validate({ ...req.observation, ...req.body }, req.observation.pet_id)
  if (error) return res.status(400).json({ error })
  db.prepare(`UPDATE pet_observations SET ${fields.map(f => `${f} = ?`).join(', ')} WHERE id = ?`)
    .run(...fields.map(f => normalize(f, req.body[f])), req.observation.id)
  res.json(getObservation(req.observation.id))
})

observationRouter.delete('/:id', requireAccess('observation', 'editor'), (req, res) => {
  const files = getAttachments('observation', req.observation.id).map(a => a.file_url)
  // The trigger trg_observation_attachments deletes the attachment rows
  db.prepare('DELETE FROM pet_observations WHERE id = ?').run(req.observation.id)
  removeFiles(files)
  res.json({ message: 'Observación eliminada' })
})

attachmentRoutes(observationRouter, 'observation', 'observación')

module.exports = { petRouter, observationRouter }
