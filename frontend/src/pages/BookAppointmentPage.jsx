import { useEffect, useMemo, useState } from 'react'

const fallbackDoctors = [
	{ _id: 'd1', id: 'd1', name: 'Aarav Mehta', specialization: 'Cardiology', consultationFee: 800 },
	{ _id: 'd2', id: 'd2', name: 'Diya Patel', specialization: 'Dermatology', consultationFee: 600 },
	{ _id: 'd3', id: 'd3', name: 'Kabir Shah', specialization: 'General Medicine', consultationFee: 500 }
]

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30']

export default function BookAppointmentPage() {
	const [doctors, setDoctors] = useState(fallbackDoctors)
	const [loadingDoctors, setLoadingDoctors] = useState(true)
	const [doctorId, setDoctorId] = useState('d1')
	const [date, setDate] = useState('')
	const [timeSlot, setTimeSlot] = useState('09:00')
	const [visitType, setVisitType] = useState('in-person')
	const [message, setMessage] = useState('')

	useEffect(() => {
		const controller = new AbortController()
		async function loadDoctors() {
			try {
				const response = await fetch('/api/v1/doctors', { signal: controller.signal })
				if (!response.ok) throw new Error('Doctor service unavailable')
				const data = await response.json()
				if (Array.isArray(data) && data.length) {
					setDoctors(data)
					setDoctorId(data[0]._id || data[0].id)
				}
			} catch (error) {
				if (error.name !== 'AbortError') console.warn(error.message)
			} finally {
				setLoadingDoctors(false)
			}
		}
		loadDoctors()
		return () => controller.abort()
	}, [])

	const selectedDoctor = useMemo(() => doctors.find(d => (d._id || d.id) === doctorId), [doctors, doctorId])
	const payableFee = selectedDoctor ? Math.round(selectedDoctor.consultationFee * (visitType === 'video' ? 0.8 : 1)) : 0

	function submit(event) {
		event.preventDefault()
		setMessage(`Appointment request ready for Dr. ${selectedDoctor.name} on ${date} at ${timeSlot}. Payable fee: ₹${payableFee}.`)
	}

	return <div className="page-wrap">
		<div className="page-heading"><div><div className="eyebrow">A BETTER VISIT STARTS HERE</div><h1>Book an appointment</h1><p>Choose a doctor and a time that works for you.</p></div><span className="heading-mark">✳</span></div>
		{loadingDoctors && <p className="loading">Loading available doctors…</p>}
		<div className="booking-grid">
			<form className="panel booking-form" onSubmit={submit}>
				<label>Choose a doctor
					<select value={doctorId} onChange={e => { setDoctorId(e.target.value); setMessage('') }}>
						{doctors.map(d => <option key={d._id || d.id} value={d._id || d.id}>Dr. {d.name} · {d.specialization}</option>)}
					</select>
				</label>
				<div className="form-row">
					<label>Date<input type="date" value={date} onChange={e => { setDate(e.target.value); setMessage('') }} required min={new Date().toISOString().slice(0, 10)} /></label>
					<label>Time slot<select value={timeSlot} onChange={e => setTimeSlot(e.target.value)}>{slots.map(slot => <option key={slot}>{slot}</option>)}</select></label>
				</div>
				<label>Visit type
					<div className="visit-options">
						<button type="button" className={visitType === 'in-person' ? 'visit-option selected' : 'visit-option'} onClick={() => { setVisitType('in-person'); setMessage('') }}><span>⌂</span><strong>In person</strong><small>Visit the clinic</small></button>
						<button type="button" className={visitType === 'video' ? 'visit-option selected' : 'visit-option'} onClick={() => { setVisitType('video'); setMessage('') }}><span>▣</span><strong>Video</strong><small>Meet from anywhere</small></button>
					</div>
				</label>
				<button className="primary full">Confirm appointment <span>→</span></button>
				{message && <p className="success">{message}</p>}
			</form>
			<aside className="panel fee-panel">
				<div className="fee-icon">₹</div><div className="eyebrow">YOUR VISIT</div><h3>Fee summary</h3>
				<p className="muted">Consultation with<br /><strong>Dr. {selectedDoctor?.name}</strong></p>
				<div className="fee-line"><span>Consultation fee</span><span>₹{selectedDoctor?.consultationFee}</span></div>
				{visitType === 'video' && <div className="fee-line discount"><span>Video visit discount</span><span>−20%</span></div>}
				<div className="fee-total"><span>Payable fee</span><strong>₹{payableFee}</strong></div>
				<small>Final payment is collected at the clinic.</small>
			</aside>
		</div>
	</div>
}
