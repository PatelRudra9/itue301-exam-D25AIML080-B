require('dotenv').config()
const express = require('express')
const cors = require('cors')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const NodeCache = require('node-cache')
const mongoose = require('mongoose')
const { EventEmitter } = require('events')

const { User, Doctor, Appointment } = require('./models')
const requestLogger = require('./middleware/requestLogger')
const authGuard = require('./middleware/authGuard')
const authorize = require('./middleware/authorize')
const validateAppointment = require('./middleware/validateAppointment')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')

const app = express()
const cache = new NodeCache({ stdTTL: 60 })
const clinicEvents = new EventEmitter()

app.use(cors())
app.use(express.json())
app.use(requestLogger)

clinicEvents.on('appointment.created', (appointment) => {
  setTimeout(() => console.log(`[async] Confirmation queued for ${appointment.appointmentNo}`), 50)
})

const safeUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone })
const appointmentView = (appointment) => ({
  _id: appointment._id,
  appointmentNo: appointment.appointmentNo,
  patientId: appointment.patientId?._id || appointment.patientId,
  doctorId: appointment.doctorId?._id || appointment.doctorId,
  patientName: appointment.patientId?.name,
  doctorName: appointment.doctorId?.name,
  date: appointment.date instanceof Date ? appointment.date.toISOString().slice(0, 10) : appointment.date,
  timeSlot: appointment.timeSlot,
  visitType: appointment.visitType,
  status: appointment.status,
  fee: appointment.fee
})

app.post('/api/v1/auth/register', async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body
    if (!name || !email || !password || !phone) return res.status(400).json({ success: false, message: 'Name, email, password and phone are required' })
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ success: false, message: 'Email already registered' })
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email, password: passwordHash, phone, role: 'patient' })
    const token = jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' })
    res.status(201).json({ success: true, token, user: safeUser(user) })
  } catch (error) { next(error) }
})

app.post('/api/v1/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email: email?.toLowerCase() }).select('+password')
    if (!user || !(await bcrypt.compare(password || '', user.password))) return res.status(401).json({ success: false, message: 'Invalid email or password' })
    const token = jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' })
    res.json({ success: true, token, user: safeUser(user) })
  } catch (error) { next(error) }
})

app.get('/api/v1/doctors', async (req, res, next) => {
  try {
    const cached = cache.get('doctors')
    if (cached) return res.set('X-Cache', 'HIT').json({ success: true, doctors: cached })
    const doctors = await Doctor.find({ isAvailable: true }).select('name specialization consultationFee isAvailable')
    cache.set('doctors', doctors)
    res.set('X-Cache', 'MISS').json({ success: true, doctors })
  } catch (error) { next(error) }
})

app.patch('/api/v1/doctors/:id', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid doctor id' })
    const doctor = await Doctor.findById(req.params.id)
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })
    if (typeof req.body.isAvailable !== 'boolean') return res.status(400).json({ success: false, message: 'isAvailable must be a Boolean' })
    doctor.isAvailable = req.body.isAvailable
    await doctor.save()
    cache.del('doctors')
    res.json({ success: true, doctor })
  } catch (error) { next(error) }
})

app.post('/api/v1/appointments', authGuard, authorize('patient'), validateAppointment, async (req, res, next) => {
  try {
    const { doctorId, date, timeSlot, visitType } = req.body
    const doctor = await Doctor.findById(doctorId)
    if (!doctor || !doctor.isAvailable) return res.status(400).json({ success: false, message: 'Doctor does not exist or is unavailable' })
    const bookingDate = new Date(`${date}T00:00:00.000Z`)
    const clash = await Appointment.findOne({ doctorId, date: bookingDate, timeSlot, status: { $ne: 'cancelled' } })
    if (clash) return res.status(409).json({ success: false, message: 'This doctor and time slot is already taken' })
    const fee = visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee
    const appointmentNo = `MS${Date.now()}${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`
    const appointment = await Appointment.create({ appointmentNo, patientId: req.user.id, doctorId, date: bookingDate, timeSlot, visitType, fee, status: 'booked' })
    await appointment.populate(['patientId','doctorId'])
    clinicEvents.emit('appointment.created', appointment)
    res.status(201).json({ success: true, appointment: appointmentView(appointment) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'This doctor and time slot is already taken' })
    next(error)
  }
})

app.get('/api/v1/appointments/my', authGuard, authorize('patient','doctor','admin'), async (req, res, next) => {
  try {
    let query = {}
    if (req.user.role === 'patient') query = { patientId: req.user.id }
    if (req.user.role === 'doctor') {
      const doctorUser = await User.findById(req.user.id).select('name')
      const doctorName = doctorUser?.name?.replace(/^Dr\.\s*/i, '')
      const doctor = await Doctor.findOne({ name: doctorName })
      query = doctor ? { doctorId: doctor._id } : { doctorId: null }
    }
    const appointments = await Appointment.find(query)
      .populate('patientId', 'name')
      .populate('doctorId', 'name specialization')
      .sort({ date: -1, timeSlot: -1 })
    res.json({ success: true, appointments: appointments.map(appointmentView) })
  } catch (error) { next(error) }
})

app.patch('/api/v1/appointments/:id/cancel', authGuard, authorize('patient','admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment id' })
    const appointment = await Appointment.findById(req.params.id)
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' })
    if (appointment.patientId.toString() !== req.user.id) return res.status(403).json({ success: false, message: 'You can only cancel your own appointment' })
    if (appointment.status !== 'booked') return res.status(400).json({ success: false, message: 'Only booked appointments can be cancelled' })
    appointment.status = 'cancelled'
    await appointment.save()
    await appointment.populate(['patientId','doctorId'])
    res.json({ success: true, appointment: appointmentView(appointment) })
  } catch (error) { next(error) }
})

app.patch('/api/v1/appointments/:id/status', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment id' })
    const appointment = await Appointment.findById(req.params.id)
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' })
    const nextStatus = { booked: 'checked-in', 'checked-in': 'in-consultation', 'in-consultation': 'completed' }[appointment.status]
    if (!nextStatus) return res.status(400).json({ success: false, message: 'Appointment is already completed or cancelled' })
    if (!req.body.status || req.body.status !== nextStatus) return res.status(400).json({ success: false, message: `Backward or skipped status move rejected. Next status is ${nextStatus}` })
    appointment.status = nextStatus
    await appointment.save()
    await appointment.populate(['patientId','doctorId'])
    res.json({ success: true, appointment: appointmentView(appointment) })
  } catch (error) { next(error) }
})

app.get('/api/v1/admin/appointments', authGuard, authorize('admin'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({}).populate(['patientId','doctorId']).sort({ date: -1, timeSlot: 1 })
    res.json({ success: true, appointments: appointments.map(appointmentView) })
  } catch (error) { next(error) }
})

app.use(notFound)
app.use(errorHandler)

async function start() {
  await mongoose.connect(process.env.MONGO_URI)
  const doctors = [
    { name:'Aarav Mehta', specialization:'Cardiology', consultationFee:800, isAvailable:true },
    { name:'Diya Patel', specialization:'Dermatology', consultationFee:600, isAvailable:true },
    { name:'Kabir Shah', specialization:'General Medicine', consultationFee:500, isAvailable:false }
  ]
  for (const doctor of doctors) await Doctor.updateOne({ name: doctor.name }, { $set: doctor }, { upsert: true })
  const demoUsers = [
    { name:'Demo Patient', email:'patient@medislot.com', phone:'9876543210', role:'patient', password:'patient123' },
    { name:'Dr. Aarav Mehta', email:'doctor@medislot.com', phone:'9876543211', role:'doctor', password:'doctor123' },
    { name:'Clinic Admin', email:'admin@medislot.com', phone:'9876543212', role:'admin', password:'admin123' }
  ]
  for (const demo of demoUsers) {
    const password = await bcrypt.hash(demo.password, 10)
    await User.updateOne({ email: demo.email }, { $set: { name:demo.name, email:demo.email, phone:demo.phone, role:demo.role, password } }, { upsert:true })
  }
  const patient = await User.findOne({ email: 'patient@medislot.com' })
  const aarav = await Doctor.findOne({ name: 'Aarav Mehta' })
  if (patient && aarav) {
    await Appointment.updateOne(
      { appointmentNo: 'MS-DEMO-1001' },
      { $setOnInsert: { appointmentNo:'MS-DEMO-1001', patientId:patient._id, doctorId:aarav._id, date:new Date('2026-12-10T00:00:00.000Z'), timeSlot:'10:00', visitType:'in-person', fee:800, status:'booked' } },
      { upsert:true }
    )
  }
  app.listen(process.env.PORT || 5000, () => console.log(`MediSlot API listening on port ${process.env.PORT || 5000}`))
}

start().catch((error) => { console.error('MongoDB connection failed:', error.message); process.exit(1) })
