module.exports = (error, req, res, _next) => {
  if (error.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: 'Validation failed', messages: Object.values(error.errors).map(item => item.message) })
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'field'
    return res.status(409).json({ success: false, message: `${field} already exists` })
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid ${error.path}: ${error.value}` })
  }
  const status = error.status && Number.isInteger(error.status) ? error.status : 500
  res.status(status).json({ success: false, message: status === 500 ? 'Internal server error' : error.message })
}
