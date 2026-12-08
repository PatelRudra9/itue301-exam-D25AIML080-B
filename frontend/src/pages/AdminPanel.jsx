import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

export default function AdminPanel() {
  const { token } = useAuth()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/admin/appointments`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` }
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Unable to load clinic history')
        setAppointments(data.appointments || [])
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      } finally { setLoading(false) }
    }
    load()
    return () => controller.abort()
  }, [token])

  return <section className="page-wrap">
    <div className="page-heading"><div><div className="eyebrow">CLINIC ADMINISTRATION</div><h1>Clinic history</h1><p>View every appointment across all patients and doctors.</p></div><span className="heading-mark">◎</span></div>
    {loading && <p className="loading">Loading clinic history…</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {!loading && <div className="appointments-grid">{appointments.map(item => <article className="appointment-card" key={item._id}><div className="card-head"><span className="appointment-number">{item.appointmentNo}</span><span className="badge teal">{item.status}</span></div><h3>{item.patientName || 'Patient'} → Dr. {item.doctorName || 'Doctor'}</h3><p className="appointment-date">{item.date} <span>·</span> {item.timeSlot}</p><div className="card-foot"><span>{item.visitType}</span><strong>₹{item.fee}</strong></div></article>)}</div>}
  </section>
}
