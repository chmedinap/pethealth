const jwt = require('jsonwebtoken')
const db = require('../db')
const { JWT_SECRET } = require('../config')
const { SESSION_COOKIE } = require('../session')

// Rutas permitidas mientras el usuario tiene pendiente cambiar la contraseña
const PASSWORD_CHANGE_ALLOWED = new Set(['/api/users/me', '/api/users/me/password', '/api/auth/refresh'])

function parseCookies(header = '') {
  const out = {}
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    // No decoding: our JWT is URL-safe, and other apps on the same host may send malformed "%" values
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  return out
}

function verifyToken(token) {
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const user = db.prepare(
      'SELECT id, username, must_change_password, token_version, is_demo, created_at FROM users WHERE id = ?'
    ).get(payload.id)
    // Usuario eliminado, o token emitido antes de revocar las sesiones
    if (!user || (payload.tv || 0) !== user.token_version) return null
    return user
  } catch {
    return null
  }
}

// The browser sends the httpOnly session cookie; scripts send "Authorization: Bearer <token>"
function sessionToken(req) {
  const header = req.headers['authorization']
  if (header && header.startsWith('Bearer ')) return { token: header.slice(7), via: 'bearer' }
  const cookie = parseCookies(req.headers.cookie)[SESSION_COOKIE]
  return cookie ? { token: cookie, via: 'cookie' } : null
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function authMiddleware(req, res, next) {
  const session = sessionToken(req)
  const user = session && verifyToken(session.token)
  if (!user) return res.status(401).json({ error: 'Token inválido o expirado' })

  // CSRF: the browser attaches the cookie on its own, even to requests started by another site
  // (or another app on this host). A custom header can only come from our own pages: no CORS allows it.
  if (session.via === 'cookie' && !SAFE_METHODS.has(req.method) && !req.get('X-PetHealth')) {
    return res.status(403).json({ error: 'Petición rechazada', code: 'CSRF' })
  }

  const path = req.originalUrl.split('?')[0]
  if (user.must_change_password && !PASSWORD_CHANGE_ALLOWED.has(path)) {
    return res.status(403).json({ error: 'Debes cambiar tu contraseña antes de continuar', code: 'PASSWORD_CHANGE_REQUIRED' })
  }

  req.user = user
  req.authVia = session.via
  next()
}

// Files (/uploads): <img> tags and links send the cookie. Read-only, so no CSRF header needed.
function fileAuthMiddleware(req, res, next) {
  const session = sessionToken(req)
  const user = session && verifyToken(session.token)
  if (!user) return res.status(401).end()
  req.user = user
  next()
}

module.exports = { authMiddleware, fileAuthMiddleware }
