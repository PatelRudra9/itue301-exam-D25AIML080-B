const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, required: true, minlength: 6, select: false },
  phone: { type: String, required: true, match: /^[0-9]{10}$/ },
  role: { type: String, required: true, enum: ['patient', 'doctor', 'admin'], default: 'patient' }
}, { timestamps: true, collection: 'User' });

const doctorSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  specialization: { type: String, required: true, trim: true },
  consultationFee: { type: Number, required: true, min: 100, max: 5000 },
  isAvailable: { type: Boolean, default: true }
}, { timestamps: true, collection: 'Doctor' });

const allowedSlots = ['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30'];
const appointmentSchema = new mongoose.Schema({
  appointmentNo: { type: String, required: true, unique: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  date: { type: Date, required: true },
  timeSlot: { type: String, required: true, enum: allowedSlots },
  visitType: { type: String, enum: ['in-person', 'video'], default: 'in-person' },
  fee: { type: Number, min: 0 },
  status: { type: String, enum: ['booked','checked-in','in-consultation','completed','cancelled'], default: 'booked' }
}, { timestamps: true, collection: 'Appointment' });
appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 });
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = {
  User: mongoose.model('User', userSchema),
  Doctor: mongoose.model('Doctor', doctorSchema),
  Appointment: mongoose.model('Appointment', appointmentSchema),
  allowedSlots
};
