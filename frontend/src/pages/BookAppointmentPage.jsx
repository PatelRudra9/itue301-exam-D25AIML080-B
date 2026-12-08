import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30']

function localDateString(date) {
	const year = date.getFullYear()
	const month = String(date.getMonth() + 1).padStart(2, '0')
	const day = String(date.getDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

function getMaxBookingDate() {
	const today = new Date()
	const day = today.getDate()
	const target = new Date(today.getFullYear(), today.getMonth() + 2, 1)
	const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
	target.setDate(Math.min(day, lastDay))
	return localDateString(target)
}

export default function BookAppointmentPage() {
	const { token } = useAuth()
	const [doctors, setDoctors] = useState([])
	const [loadingDoctors, setLoadingDoctors] = useState(true)
	const [doctorId, setDoctorId] = useState('')
	const [date, setDate] = useState('')
	const [timeSlot, setTimeSlot] = useState('09:00')
	const [visitType, setVisitType] = useState('in-person')
	const [message, setMessage] = useState('')
	const [error, setError] = useState('')

	useEffect(() => {
		const controller = new AbortController()
		async function loadDoctors() {
			try {
				const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/doctors`, { signal: controller.signal })
				if (!response.ok) throw new Error('Doctor service unavailable')
				const data = await response.json()
				const list = Array.isArray(data) ? data : data.doctors || []
				setDoctors(list)
				if (list[0]) setDoctorId(list[0]._id)
			} catch (requestError) {
				if (requestError.name !== 'AbortError') setError('Unable to load doctors.')
			} finally { setLoadingDoctors(false) }
		}
		loadDoctors()
		return () => controller.abort()
	}, [])

	const selectedDoctor = useMemo(() => doctors.find(d => d._id === doctorId), [doctors, doctorId])
	const payableFee = selectedDoctor ? Math.round(selectedDoctor.consultationFee * (visitType === 'video' ? 0.8 : 1)) : 0

	async function submit(event) {
		event.preventDefault()
		setError(''); setMessage('')
		if (date < localDateString(new Date()) || date > getMaxBookingDate()) {
			setError('Appointments can be booked only within the next 2 months.')
			return
		}
		try {
			const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/appointments`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
				body: JSON.stringify({ doctorId, date, timeSlot, visitType })
			})
			const data = await response.json()
			if (!response.ok) throw new Error(data.message || 'Could not book appointment')
			setMessage(`Appointment confirmed: ${data.appointment?.appointmentNo || data.appointmentNo}`)
		} catch (requestError) { setError(requestError.message) }
	}

	return <div className="page-wrap">
		<div className="page-heading"><div><div className="eyebrow">A BETTER VISIT STARTS HERE</div><h1>Book an appointment</h1><p>Choose a doctor and a time that works for you.</p></div><span className="heading-mark">✳</span></div>
		{loadingDoctors && <p className="loading">Loading available doctors…</p>}
		<div className="booking-grid">
			<form className="panel booking-form" onSubmit={submit}>
				<label>Choose a doctor<select value={doctorId} onChange={e => { setDoctorId(e.target.value); setError(''); setMessage('') }} required>{doctors.map(d => <option key={d._id} value={d._id}>Dr. {d.name} · {d.specialization}</option>)}</select></label>
				<div className="form-row">
					<label>Date<input type="date" value={date} onChange={e => { setDate(e.target.value); setError(''); setMessage('') }} required min={localDateString(new Date())} max={getMaxBookingDate()} /></label>
					<label>Time slot<select value={timeSlot} onChange={e => setTimeSlot(e.target.value)}>{slots.map(slot => <option key={slot}>{slot}</option>)}</select></label>
				</div>
				<label>Visit type<div className="visit-options"><button type="button" className={visitType === 'in-person' ? 'visit-option selected' : 'visit-option'} onClick={() => setVisitType('in-person')}><span>⌂</span><strong>In person</strong><small>Visit the clinic</small></button><button type="button" className={visitType === 'video' ? 'visit-option selected' : 'visit-option'} onClick={() => setVisitType('video')}><span>▣</span><strong>Video</strong><small>Meet from anywhere</small></button></div></label>
				<button className="primary full" disabled={loadingDoctors || !doctorId}>Confirm appointment <span>→</span></button>
				{message && <p className="success">{message}</p>}{error && <p className="error" role="alert">{error}</p>}
			</form>
			<aside className="panel fee-panel"><div className="fee-icon">₹</div><div className="eyebrow">YOUR VISIT</div><h3>Fee summary</h3><p className="muted">Consultation with<br /><strong>Dr. {selectedDoctor?.name}</strong></p><div className="fee-line"><span>Consultation fee</span><span>₹{selectedDoctor?.consultationFee}</span></div>{visitType === 'video' && <div className="fee-line discount"><span>Video visit discount</span><span>−20%</span></div>}<div className="fee-total"><span>Payable fee</span><strong>₹{payableFee}</strong></div><small>Final payment is collected at the clinic.</small></aside>
		</div>
	</div>
}
