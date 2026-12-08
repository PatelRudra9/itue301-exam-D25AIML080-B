const jwt = require('jsonwebtoken')

module.exports = (req, res, next) => {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authentication required' })
  }
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET)
    req.user = { id: payload.id || payload.sub, role: payload.role }
    next()
  } catch (_error) {
    res.status(401).json({ success: false, message: 'Invalid or expired token' })
  }
}
