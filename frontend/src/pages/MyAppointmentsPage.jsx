import { useEffect, useState } from 'react'
import AppointmentCard from '../components/AppointmentCard.jsx'

const initial = [
	{
		appointmentNo: 'MS-24018',
		doctorName: 'Aarav Mehta',
		date: '2026-12-12',
		timeSlot: '10:00',
		visitType: 'in-person',
		status: 'booked',
		fee: 800,
	},
	{
		appointmentNo: 'MS-23964',
		doctorName: 'Diya Patel',
		date: '2026-12-16',
		timeSlot: '11:30',
		visitType: 'video',
		status: 'checked-in',
		fee: 480,
	},
]

export default function MyAppointmentsPage() {
	const [appointments, setAppointments] = useState(initial)
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		const controller = new AbortController()
		async function loadAppointments() {
			try {
				const response = await fetch('/api/v1/appointments/me', {
					signal: controller.signal,
				})
				if (!response.ok) throw new Error('Appointments unavailable')
				const data = await response.json()
				setAppointments(Array.isArray(data) ? data : data.appointments || [])
			} catch (error) {
				if (error.name !== 'AbortError') console.warn(error.message)
			} finally {
				setLoading(false)
			}
		}
		loadAppointments()
		return () => controller.abort()
	}, [])

	function cancel(number) {
		setAppointments((items) =>
			items.map((a) =>
				a.appointmentNo === number
					? { ...a, status: 'cancelled' }
					: a
			)
		)
	}

	return (
		<div className="page-wrap">
			<div className="page-heading">
				<div>
					<div className="eyebrow">YOUR CARE JOURNEY</div>
					<h1>My appointments</h1>
					<p>All your visits, together in one place.</p>
				</div>
				<span className="heading-mark">✳</span>
			</div>
			{loading && <p className="loading">Loading appointments…</p>}
			{appointments.length ? (
				<div className="appointments-grid">
					{appointments.map((item) => (
						<AppointmentCard
							key={item.appointmentNo}
							{...item}
							onCancel={cancel}
						/>
					))}
				</div>
			) : (
				<div className="panel empty-state">
					<h2>No appointments yet</h2>
					<p>Your future visits will show up here.</p>
				</div>
			)}
		</div>
	)
}
