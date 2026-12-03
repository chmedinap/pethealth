const path = require('path')

// En Docker: /app/src → /app/data. En local: backend/src → backend/data.
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '../data'))
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')

function intEnv(name, fallback) {
  const value = parseInt(process.env[name], 10)
  return Number.isFinite(value) && value >= 0 ? value : fallback
}

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  console.error('❌ JWT_SECRET no está configurado. Genera uno con: openssl rand -hex 32')
  process.exit(1)
}

// Example values from old docs: anyone who copied one has a public secret, and anyone can forge a session
const PUBLISHED_EXAMPLES = [
  'change_this_to_a_long_random_secret',
  'cambia_esto_por_una_clave_larga_y_segura',
  'paste-the-output-of-openssl-rand-hex-32', // pethealth.dev docs: 36 chars, passes the length check
]
if (process.env.NODE_ENV === 'production' && (JWT_SECRET.length < 32 || PUBLISHED_EXAMPLES.includes(JWT_SECRET))) {
  console.error('❌ JWT_SECRET is too weak: use at least 32 random characters, never an example value.')
  console.error('   Generate one with: openssl rand -hex 32  (every user will have to sign in again)')
  process.exit(1)
}

// Hosted public demo only: every visitor gets a throwaway sandbox user (see SPEC-demo.md)
const DEMO_MODE = process.env.DEMO_MODE === 'true'

const config = {
  DEMO_MODE,
  DEMO_TTL_MINUTES: intEnv('DEMO_TTL_MINUTES', 720),
  DEMO_MAX_SANDBOXES: intEnv('DEMO_MAX_SANDBOXES', 50),
  DATA_DIR,
  UPLOADS_DIR,
  DB_PATH: path.join(DATA_DIR, 'pethealth.db'),
  JWT_SECRET,
  JWT_EXPIRES_IN: '7d',
  SESSION_MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000,
  ALLOW_REGISTRATION: process.env.ALLOW_REGISTRATION === 'true',
  // Intentos fallidos de login/registro permitidos por IP cada 15 minutos
  LOGIN_RATE_LIMIT: intEnv('LOGIN_RATE_LIMIT', 10),
  // Copias de seguridad de la base de datos (0 desactiva)
  BACKUP_DIR: path.join(DATA_DIR, 'backups'),
  BACKUP_INTERVAL_HOURS: intEnv('BACKUP_INTERVAL_HOURS', 24),
  BACKUP_KEEP: intEnv('BACKUP_KEEP', 7),
  // Correo de recordatorios. Sin SMTP_HOST no se envía nada.
  SMTP: {
    host: process.env.SMTP_HOST || '',
    port: intEnv('SMTP_PORT', 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || '',
  },
  // Hora local (0–23) a partir de la cual se envía el resumen diario
  NOTIFY_HOUR: Math.min(intEnv('NOTIFY_HOUR', 8), 23),
  // URL pública de la app, para los enlaces de los correos (opcional)
  APP_URL: (process.env.APP_URL || '').replace(/\/+$/, ''),
}

// The demo is public and its data is throwaway: no sign-ups, no backups, no email, whatever the env says
if (DEMO_MODE) {
  config.ALLOW_REGISTRATION = false
  config.BACKUP_INTERVAL_HOURS = 0
  config.SMTP.host = ''
}

module.exports = config
