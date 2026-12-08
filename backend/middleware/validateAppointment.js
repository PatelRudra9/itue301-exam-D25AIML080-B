const mongoose = require('mongoose')
const allowedSlots = ['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30']

const localDate = (date) => {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const maxDate = () => {
  const today = new Date()
  const target = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 2, today.getUTCDate()))
  const monthEnd = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  if (target.getUTCDate() > monthEnd) target.setUTCDate(monthEnd)
  return localDate(target)
}

module.exports = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body
  if (!mongoose.isValidObjectId(doctorId)) return res.status(400).json({ success: false, message: 'A valid doctorId is required' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return res.status(400).json({ success: false, message: 'A valid date is required' })
  if (date < localDate(new Date())) return res.status(400).json({ success: false, message: 'Date cannot be in the past' })
  if (date > maxDate()) return res.status(400).json({ success: false, message: 'Appointments can be booked only within the next 2 months' })
  if (!allowedSlots.includes(timeSlot)) return res.status(400).json({ success: false, message: 'Invalid time slot' })
  if (!['in-person','video'].includes(visitType)) return res.status(400).json({ success: false, message: 'Invalid visit type' })
  next()
}
