module.exports = (req, res, next) => {
  const started = process.hrtime.bigint()
  res.on('finish', () => {
    const elapsed = Number(process.hrtime.bigint() - started) / 1e6
    console.log(`[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${elapsed.toFixed(2)} ms]`)
  })
  next()
}
