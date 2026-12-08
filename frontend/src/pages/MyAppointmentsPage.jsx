import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppointmentCard from '../components/AppointmentCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function MyAppointmentsPage() {
	const { token, logout } = useAuth()
	const navigate = useNavigate()
	const [appointments, setAppointments] = useState([])
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState('')
	const [statusFilter, setStatusFilter] = useState('All')
	const [visitFilter, setVisitFilter] = useState('All')

	useEffect(() => {
		const controller = new AbortController()
		async function loadAppointments() {
			setLoading(true)
			setError('')
			try {
				const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/appointments/my`, {
					signal: controller.signal,
					headers: { Authorization: `Bearer ${token}` }
				})
				if (response.status === 401) {
					logout()
					navigate('/', { replace: true })
					return
				}
				if (!response.ok) throw new Error('Unable to load your appointments. Please try again.')
				const data = await response.json()
				setAppointments(Array.isArray(data) ? data : data.appointments || [])
			} catch (requestError) {
				if (requestError.name !== 'AbortError') setError('Unable to load your appointments. Please try again.')
			} finally {
				setLoading(false)
			}
		}
		loadAppointments()
		return () => controller.abort()
	}, [token, logout, navigate])

	async function cancel(appointmentNo) {
		const appointment = appointments.find((item) => item.appointmentNo === appointmentNo)
		if (!appointment?._id) return
		try {
			const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/appointments/${appointment._id}/cancel`, {
				method: 'PATCH',
				headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
			})
			if (response.status === 401) { logout(); navigate('/', { replace: true }); return }
			const data = await response.json()
			if (!response.ok) throw new Error(data.message || 'Unable to cancel appointment')
			const updated = data.appointment || data
			setAppointments((items) => items.map((item) => item.appointmentNo === appointmentNo ? updated : item))
		} catch (requestError) {
			setError(requestError.message)
		}
	}

	const filtered = appointments.filter((a) =>
		(statusFilter === 'All' || a.status === statusFilter) &&
		(visitFilter === 'All' || a.visitType === visitFilter)
	)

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
			<div className="appointment-filters panel">
				<label>
					Status
					<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
						<option>All</option>
						<option>booked</option>
						<option>checked-in</option>
						<option>in-consultation</option>
						<option>completed</option>
						<option>cancelled</option>
					</select>
				</label>
				<label>
					Visit type
					<select value={visitFilter} onChange={(e) => setVisitFilter(e.target.value)}>
						<option>All</option>
						<option value="in-person">in-person</option>
						<option value="video">video</option>
					</select>
				</label>
			</div>
			{loading && <p className="loading">Loading appointments…</p>}
			{error && <p className="error" role="alert">{error}</p>}
			{!loading && !error && (filtered.length ? (
				<div className="appointments-grid">
					{filtered.map((item) => (
						<AppointmentCard
							key={item.appointmentNo}
							{...item}
							onCancel={cancel}
						/>
					))}
				</div>
			) : (
				<div className="panel empty-state">
					<h2>No appointments found</h2>
					<p>Try changing the filters or book a new visit.</p>
				</div>
			))}
		</div>
	)
}
