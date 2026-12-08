require('dotenv').config()
const express = require('express')
const cors = require('cors')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const NodeCache = require('node-cache')
const { EventEmitter } = require('events')
const mongoose = require('mongoose')
const { User, Doctor, Appointment, allowedSlots } = require('./models')

const app = express()
const cache = new NodeCache({ stdTTL: 60 })
const clinicEvents = new EventEmitter()
app.use(cors())
app.use(express.json())

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`)
  next()
})

const authGuard = (req, res, next) => {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null
  if (!token) return res.status(401).json({ message: 'Authentication required' })
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next() }
  catch { res.status(401).json({ message: 'Invalid or expired token' }) }
}
const authorize = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden for this role' })

clinicEvents.on('appointment.created', (appointment) => {
  setTimeout(() => console.log(`[async] Confirmation prepared for ${appointment.appointmentNo}`), 50)
})

const formatAppointment = async (appointment) => {
  await appointment.populate(['patientId', 'doctorId'])
  return {
    _id: appointment._id,
    appointmentNo: appointment.appointmentNo,
    doctorName: appointment.doctorId?.name,
    doctorId: appointment.doctorId?._id,
    patientName: appointment.patientId?.name,
    date: appointment.date,
    timeSlot: appointment.timeSlot,
    visitType: appointment.visitType,
    status: appointment.status,
    fee: appointment.fee
  }
}

app.get('/api/v1/health', (req, res) => res.json({ status: 'ok', cache: 'NodeCache', events: 'Node EventEmitter' }))

app.post('/api/v1/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone, role = 'patient' } = req.body
    if (!['patient','doctor','admin'].includes(role)) return res.status(400).json({ message: 'Invalid role' })
    const existing = await User.findOne({ email })
    if (existing) return res.status(409).json({ message: 'Email already registered' })
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email, password: passwordHash, phone, role })
    const token = jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' })
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } })
  } catch (error) { res.status(400).json({ message: error.message }) }
})

app.post('/api/v1/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email })
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Invalid email or password' })
    const token = jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' })
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } })
  } catch (error) { res.status(500).json({ message: 'Login failed' }) }
})

app.get('/api/v1/doctors', async (req, res) => {
  const start = process.hrtime.bigint()
  const cached = cache.get('doctors')
  if (cached) {
    const elapsed = Number(process.hrtime.bigint() - start) / 1e6
    res.set('X-Cache', 'HIT').set('X-Response-Time-MS', elapsed.toFixed(3)); return res.json(cached)
  }
  const doctors = await Doctor.find({ isAvailable: true }).select('name specialization consultationFee isAvailable')
  cache.set('doctors', doctors)
  const elapsed = Number(process.hrtime.bigint() - start) / 1e6
  res.set('X-Cache', 'MISS').set('X-Response-Time-MS', elapsed.toFixed(3)).json(doctors)
})

app.post('/api/v1/appointments', authGuard, authorize('patient','admin'), async (req, res) => {
  try {
    const { doctorId, date, timeSlot, visitType } = req.body
    if (!allowedSlots.includes(timeSlot)) return res.status(400).json({ message: 'Invalid time slot' })
    if (!['in-person','video'].includes(visitType)) return res.status(400).json({ message: 'Invalid visit type' })
    const doctor = await Doctor.findById(doctorId)
    if (!doctor || !doctor.isAvailable) return res.status(404).json({ message: 'Doctor unavailable' })
    const today = localDateString(new Date())
    if (date < today || date > maxBookingDate()) return res.status(400).json({ message: 'Appointments can be booked only within the next 2 months' })
    const taken = await Appointment.exists({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } })
    if (taken) return res.status(409).json({ message: 'This doctor and time slot is already taken' })
    const fee = visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee
    const appointmentNo = `MS-${Date.now().toString().slice(-7)}`
    const appointment = await Appointment.create({ appointmentNo, patientId: req.user.sub, doctorId, date, timeSlot, visitType, fee, status: 'booked' })
    clinicEvents.emit('appointment.created', appointment)
    res.status(201).json(await formatAppointment(appointment))
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'This doctor and time slot is already taken' })
    res.status(400).json({ message: error.message })
  }
})

app.get('/api/v1/appointments/my', authGuard, authorize('patient','admin','doctor'), async (req, res) => {
  const query = req.user.role === 'patient' ? { patientId: req.user.sub } : req.user.role === 'doctor' ? { doctorId: req.user.sub } : {}
  const appointments = await Appointment.find(query).populate('doctorId patientId').sort({ date: 1, timeSlot: 1 })
  res.json(appointments.map(a => ({ _id: a._id, appointmentNo: a.appointmentNo, doctorName: a.doctorId?.name, patientName: a.patientId?.name, date: a.date, timeSlot: a.timeSlot, visitType: a.visitType, status: a.status, fee: a.fee })))
})

app.patch('/api/v1/appointments/:id/cancel', authGuard, authorize('patient','admin'), async (req, res) => {
  const appointment = await Appointment.findOne({ _id: req.params.id, patientId: req.user.sub })
  if (!appointment) return res.status(404).json({ message: 'Appointment not found' })
  if (appointment.status !== 'booked') return res.status(400).json({ message: 'Only booked appointments can be cancelled' })
  appointment.status = 'cancelled'; await appointment.save()
  res.json(await formatAppointment(appointment))
})

app.get('/api/v1/doctor/appointments', authGuard, authorize('doctor'), async (req, res) => {
  const appointments = await Appointment.find({}).populate('patientId doctorId').sort({ date: 1, timeSlot: 1 })
  res.json(appointments.map(a => ({ _id: a._id, appointmentNo: a.appointmentNo, patientName: a.patientId?.name, date: a.date, timeSlot: a.timeSlot, visitType: a.visitType, status: a.status, fee: a.fee })))
})

app.patch('/api/v1/doctor/appointments/:id/status', authGuard, authorize('doctor'), async (req, res) => {
  const allowed = ['checked-in','in-consultation','completed','cancelled']
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid appointment status' })
  const appointment = await Appointment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true })
  if (!appointment) return res.status(404).json({ message: 'Appointment not found' })
  res.json(await formatAppointment(appointment))
})

app.use((req, res) => res.status(404).json({ message: 'Endpoint not found' }))

async function start() {
  await mongoose.connect(process.env.MONGO_URI)
  const doctors = [
    { name:'Aarav Mehta', specialization:'Cardiology', consultationFee:800, isAvailable:true },
    { name:'Diya Patel', specialization:'Dermatology', consultationFee:600, isAvailable:true },
    { name:'Kabir Shah', specialization:'General Medicine', consultationFee:500, isAvailable:true }
  ]
  for (const doctor of doctors) await Doctor.updateOne({ name: doctor.name }, { $set: doctor }, { upsert: true })
  const demoUsers = [
    { name:'Demo Patient', email:'patient@medislot.com', password:'patient123', phone:'9876543210', role:'patient' },
    { name:'Dr. Aarav Mehta', email:'doctor@medislot.com', password:'doctor123', phone:'9876543211', role:'doctor' }
  ]
  for (const demo of demoUsers) {
    const existing = await User.findOne({ email: demo.email })
    if (!existing) await User.create({ ...demo, password: await bcrypt.hash(demo.password, 10) })
  }
  app.listen(process.env.PORT || 5000, () => console.log(`MediSlot API listening on port ${process.env.PORT || 5000}`))
}
start().catch(error => { console.error('MongoDB connection failed:', error.message); process.exit(1) })

const localDateString = (date) => {
  const year = date.getUTCFullYear(); const month = String(date.getUTCMonth() + 1).padStart(2, '0'); const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const maxBookingDate = () => {
  const today = new Date(); const day = today.getUTCDate()
  const target = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 2, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return localDateString(target)
}
