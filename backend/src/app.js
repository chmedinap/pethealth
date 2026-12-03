const express = require('express')
const cors = require('cors')
const fs = require('fs')
const path = require('path')
const multer = require('multer')

const db = require('./db')
const authRouter = require('./routes/auth')
const usersRouter = require('./routes/users')
const petsRouter = require('./routes/pets')
const { petRouter: checkupPetRouter, checkupRouter, medicationRouter, doseRouter } = require('./routes/checkups')
const { petRouter: examPetRouter, examRouter, examValueRouter } = require('./routes/exams')
const { petRouter: vaccinePetRouter, vaccineRouter } = require('./routes/vaccines')
const { petRouter: weightPetRouter, weightRouter } = require('./routes/weights')
const { petRouter: parasitePetRouter, parasiteRouter } = require('./routes/parasites')
const { petRouter: conditionPetRouter, conditionRouter } = require('./routes/conditions')
const { petRouter: observationPetRouter, observationRouter } = require('./routes/observations')
const remindersRouter = require('./routes/reminders')
const vetsRouter = require('./routes/vets')
const calendarRouter = require('./routes/calendar')
const transferRouter = require('./routes/transfer')
const attachmentsRouter = require('./routes/attachments')
const { authMiddleware, fileAuthMiddleware } = require('./middleware/auth')
const { canReadFile } = require('./access')
const { UploadError, resolveUploadPath } = require('./files')
const { DEMO_MODE } = require('./config')

const app = express()
app.disable('x-powered-by')

// Security headers on every response, including the healthcheck and uploaded files.
// CSP: only our own scripts, styles and fonts; images may also be data:/blob: (photo previews).
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  })
  if (DEMO_MODE) res.set('X-Robots-Tag', 'noindex, nofollow') // keep sandboxes out of search engines
  next()
})

// Healthcheck de Docker: va antes del logger para no llenar los logs cada 30 s
app.get('/api/health', (req, res) => {
  db.prepare('SELECT 1').get()
  res.json({ ok: true })
})

// ── Request logger ────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use((req, res, next) => {
    const start = Date.now()
    res.on('finish', () => {
      const ms = Date.now() - start
      const level = res.statusCode >= 500 ? 'ERROR' : res.statusCode >= 400 ? 'WARN' : 'INFO'
      const ip = req.ip || req.socket.remoteAddress
      // The calendar URL is itself the secret: keep it out of the logs
      const url = req.originalUrl.replace(/^\/api\/calendar\/[^?]*/, '/api/calendar/***')
      console.log(`[${level}] ${req.method} ${url} → ${res.statusCode} (${ms}ms) [${ip}]`)
    })
    next()
  })
}

// ── Middlewares globales ──────────────────────────────────────────────────────
// Activar solo si hay un proxy/nginx delante (TRUST_PROXY=true). También hace
// que el límite de intentos de login use la IP real del cliente.
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1)
}

// El frontend se sirve desde el mismo origen; CORS solo hace falta en desarrollo
if (process.env.NODE_ENV === 'development') app.use(cors())
app.use(express.json({ limit: '1mb' }))

// ── Archivos subidos (requiere sesión y acceso a la mascota) ─────────────────
app.get('/uploads/*', fileAuthMiddleware, (req, res) => {
  const fileUrl = req.path
  const abs = resolveUploadPath(fileUrl)
  if (!abs || !canReadFile(fileUrl, req.user.id) || !fs.existsSync(abs)) {
    return res.status(404).end()
  }
  res.set('Cache-Control', 'private, max-age=3600')
  res.sendFile(abs)
})

// ── Rutas de API ──────────────────────────────────────────────────────────────
// Public: login/registration, and the .ics feed (calendar apps send no auth header; the token is in the URL)
app.use('/api/auth', authRouter)
app.use('/api/calendar', calendarRouter)

// Everything else under /api needs a session. One check here, so a new router can't forget it.
app.use('/api', authMiddleware)
if (DEMO_MODE) app.use('/api', require('./demo').demoGuard)

app.use('/api/users', usersRouter)

// /api/pets — mascotas + sub-recursos anidados por mascota
app.use('/api/pets', transferRouter)     // /api/pets/import, /api/pets/:id/export
app.use('/api/pets', petsRouter)
app.use('/api/pets', checkupPetRouter)   // /api/pets/:petId/checkups
app.use('/api/pets', examPetRouter)      // /api/pets/:petId/exams
app.use('/api/pets', vaccinePetRouter)   // /api/pets/:petId/vaccines
app.use('/api/pets', weightPetRouter)    // /api/pets/:petId/weights
app.use('/api/pets', parasitePetRouter)  // /api/pets/:petId/parasites
app.use('/api/pets', conditionPetRouter) // /api/pets/:petId/conditions
app.use('/api/pets', observationPetRouter) // /api/pets/:petId/observations

// Operaciones sobre registros individuales
app.use('/api/checkups', checkupRouter)
app.use('/api/medications', medicationRouter)
app.use('/api/exams', examRouter)
app.use('/api/exam-values', examValueRouter)
app.use('/api/vaccines', vaccineRouter)
app.use('/api/weights', weightRouter)
app.use('/api/doses', doseRouter)
app.use('/api/parasites', parasiteRouter)
app.use('/api/conditions', conditionRouter)
app.use('/api/observations', observationRouter)
app.use('/api/vets', vetsRouter)
app.use('/api/attachments', attachmentsRouter)

// Recordatorios de todas las mascotas del usuario
app.use('/api/reminders', remindersRouter)

// Rutas de API inexistentes → JSON, no el index.html de la SPA
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))

// ── Frontend compilado (SPA) ──────────────────────────────────────────────────
const publicDir = path.join(__dirname, '../public')
app.use(express.static(publicDir))

app.get('*', (req, res, next) => {
  const index = path.join(publicDir, 'index.html')
  if (!fs.existsSync(index)) return next()
  res.sendFile(index)
})

// ── Error handler global ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  // Si multer ya escribió el archivo antes del error, se elimina
  // Sync: the file must be gone before the response (a rejected upload never lingers on disk)
  if (req.file?.path) fs.rmSync(req.file.path, { force: true })

  if (err instanceof UploadError) return res.status(err.status).json({ error: err.message })
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'El archivo es demasiado grande' : 'Archivo inválido'
    return res.status(status).json({ error: message })
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Petición demasiado grande' })

  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message)
  console.error(err.stack)
  res.status(500).json({ error: 'Error interno del servidor' })
})

module.exports = app
