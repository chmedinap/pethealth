const jwt = require('jsonwebtoken')
const { JWT_SECRET, JWT_EXPIRES_IN, SESSION_MAX_AGE_MS } = require('./config')

const SESSION_COOKIE = 'ph_session'

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    mustChangePassword: !!user.must_change_password,
    currency: user.currency || 'USD',
  }
}

// Issues the JWT as an httpOnly cookie for the whole app (the browser session).
// `tv` is the user's token_version: bumping it invalidates every token issued before
// (password change, "sign out other devices").
// The token also goes in the body for login/register and Bearer clients (scripts), but never
// for a cookie request: otherwise any script on the page could read it from /refresh.
function issueSession(req, res, user) {
  const token = jwt.sign(
    { id: user.id, username: user.username, tv: user.token_version || 0 },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  )
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  })
  res.clearCookie(SESSION_COOKIE, { path: '/uploads' }) // cookie from versions <= 1.2.x
  return req.authVia === 'cookie' ? { user: publicUser(user) } : { token, user: publicUser(user) }
}

function clearSession(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/' })
  res.clearCookie(SESSION_COOKIE, { path: '/uploads' })
}

module.exports = { SESSION_COOKIE, issueSession, clearSession, publicUser }
