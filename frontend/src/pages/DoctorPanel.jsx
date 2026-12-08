import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

const nextStatus = { booked: 'checked-in', 'checked-in': 'in-consultation', 'in-consultation': 'completed' }

export default function DoctorPanel() {
  const { token } = useAuth()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/appointments/my`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` }
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Unable to load patient queue')
        setAppointments(data.appointments || [])
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      } finally { setLoading(false) }
    }
    load()
    return () => controller.abort()
  }, [token])

  async function advance(appointment) {
    const status = nextStatus[appointment.status]
    if (!status) return
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/appointments/${appointment._id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setAppointments(items => items.map(item => item._id === appointment._id ? data.appointment : item))
    } catch (requestError) { setError(requestError.message) }
  }

  return (
    <section className="page-wrap">
      <div className="page-heading"><div><div className="eyebrow">CLINIC WORKSPACE</div><h1>Doctor panel</h1><p>Manage today's patient queue and visit flow.</p></div><span className="heading-mark">✚</span></div>
      {loading && <p className="loading">Loading patient queue…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !appointments.length && <div className="panel empty-state"><h2>No patients assigned</h2><p>Your upcoming appointment queue is empty.</p></div>}
      <div className="appointments-grid">
        {appointments.map(appointment => (
          <article className="appointment-card" key={appointment._id || appointment.appointmentNo}>
            <div className="card-head"><span className="appointment-number">{appointment.appointmentNo}</span><span className={`badge ${appointment.status === 'completed' ? 'green' : 'teal'}`}>{appointment.status}</span></div>
            <h3>{appointment.patientName || 'Patient'}</h3>
            <p className="appointment-date">{appointment.date} <span>·</span> {appointment.timeSlot}</p>
            <div className="card-foot"><span>{appointment.visitType}</span><strong>₹{appointment.fee}</strong></div>
            {nextStatus[appointment.status] && <button className="primary" style={{ marginTop: '14px', width: '100%' }} onClick={() => advance(appointment)}>Move to {nextStatus[appointment.status]}</button>}
          </article>
        ))}
      </div>
    </section>
  )
}
