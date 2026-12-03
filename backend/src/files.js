const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const multer = require('multer')
const { UPLOADS_DIR, DEMO_MODE } = require('./config')

const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
}
const PDF_TYPES = { 'application/pdf': '.pdf' }

const MB = 1024 * 1024
// Hosted demo: small files, and a cap per sandbox so it can't be used as free storage
const DEMO_MAX_MB = 2
const DEMO_MAX_FILES = 10

for (const dir of ['photos', 'pdfs', 'attachments']) {
  fs.mkdirSync(path.join(UPLOADS_DIR, dir), { recursive: true })
}

class UploadError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

// The real type comes from the first bytes, never from the file name or the declared MIME type
function sniff(buf) {
  if (buf.subarray(0, 4).toString('latin1') === '%PDF') return { kind: 'pdf', ext: '.pdf' }
  if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { kind: 'image', ext: '.png' }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { kind: 'image', ext: '.jpg' }
  if (buf.subarray(0, 4).toString('latin1') === 'GIF8') return { kind: 'image', ext: '.gif' }
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return { kind: 'image', ext: '.webp' }
  return null
}

// After multer writes the file: its bytes must match the type the browser declared.
// On mismatch the global error handler deletes the file.
function checkContent(types) {
  return (req, res, next) => {
    if (!req.file) return next()
    const head = Buffer.alloc(12)
    const fd = fs.openSync(req.file.path, 'r')
    try { fs.readSync(fd, head, 0, 12, 0) } finally { fs.closeSync(fd) }
    if (sniff(head)?.ext !== types[req.file.mimetype]) return next(new UploadError('El contenido del archivo no coincide con su tipo'))
    next()
  }
}

// Demo only, after multer: counted when a file actually arrived (exams are multipart with or without one).
// On refusal the global error handler deletes the file.
// shortcut: replacing a pet photo also counts as a new file, fine for a demo.
function demoFileQuota(req, res, next) {
  if (!DEMO_MODE || !req.file) return next()
  const { petFileUrls } = require('./routes/pets') // required here: routes/pets requires this module
  const db = require('./db')
  const count = db.prepare('SELECT id FROM pets WHERE user_id = ?').all(req.user.id)
    .reduce((n, p) => n + petFileUrls(p.id).length, 0)
  if (count >= DEMO_MAX_FILES) return next(new UploadError(`Límite de la demo: ${DEMO_MAX_FILES} archivos`))
  next()
}

// Crea un middleware de multer que guarda en uploads/<subdir> con nombre aleatorio.
// La extensión sale del mimetype validado, nunca del nombre original del archivo.
function createUploader({ subdir, types, maxMb }) {
  const upload = multer({
    storage: multer.diskStorage({
      destination: path.join(UPLOADS_DIR, subdir),
      filename: (req, file, cb) => {
        cb(null, `${crypto.randomBytes(16).toString('hex')}${types[file.mimetype]}`)
      },
    }),
    limits: { fileSize: (DEMO_MODE ? Math.min(maxMb, DEMO_MAX_MB) : maxMb) * MB, files: 1 },
    fileFilter: (req, file, cb) => {
      if (types[file.mimetype]) return cb(null, true)
      cb(new UploadError('Tipo de archivo no permitido'))
    },
  })
  // Same call shape as multer (uploader.single('field')), plus the content check
  return { single: field => [upload.single(field), checkContent(types), demoFileQuota] }
}

const uploadPhoto = createUploader({ subdir: 'photos', types: IMAGE_TYPES, maxMb: 5 })
const uploadPdf = createUploader({ subdir: 'pdfs', types: PDF_TYPES, maxMb: 15 })
const uploadAttachment = createUploader({
  subdir: 'attachments',
  types: { ...IMAGE_TYPES, ...PDF_TYPES },
  maxMb: 10,
})

// Convierte una URL pública (/uploads/...) en ruta absoluta, sin salir de UPLOADS_DIR.
function resolveUploadPath(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return null
  const abs = path.resolve(UPLOADS_DIR, '.' + fileUrl.slice('/uploads'.length))
  return abs.startsWith(UPLOADS_DIR + path.sep) ? abs : null
}

// Sync: when the API answers "deleted", the file is already gone (no race with a backup or a test)
function removeFile(fileUrl) {
  const abs = resolveUploadPath(fileUrl)
  if (abs) fs.rmSync(abs, { force: true })
}

function removeFiles(fileUrls) {
  for (const url of fileUrls) removeFile(url)
}

module.exports = {
  uploadPhoto,
  uploadPdf,
  uploadAttachment,
  UploadError,
  sniff,
  resolveUploadPath,
  removeFile,
  removeFiles,
}
