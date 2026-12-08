module.exports = (error, req, res, _next) => {
  const status = error.status || (error.name === 'ValidationError' ? 400 : error.name === 'CastError' ? 400 : 500)
  res.status(status).json({ success: false, message: status === 500 ? 'Internal server error' : error.message })
}
