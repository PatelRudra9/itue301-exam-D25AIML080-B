const statusColors = { booked: 'blue', 'checked-in': 'teal', 'in-consultation': 'orange', completed: 'green', cancelled: 'grey' }
function formatDate(value) {
  if (!value) return '—'
  const d = new Date(/T/.test(value) ? value : `${value}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? value : `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
}
export default function AppointmentCard({ appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel = () => {} }) {
  return <article className="appointment-card"><div className="card-head"><span className="appointment-number">{appointmentNo}</span><span className={`badge ${statusColors[status] || 'grey'}`}>{status}</span></div><h3>Dr. {doctorName}</h3><p className="appointment-date">{formatDate(date)} <span>·</span> {timeSlot}</p><div className="card-foot"><span>{visitType === 'video' && <b className="video-tag">VIDEO</b>}{visitType === 'in-person' ? 'In person' : visitType === 'video' ? '' : visitType}</span><strong>₹{fee}</strong></div>{status === 'booked' && <button className="cancel-button" onClick={() => onCancel(appointmentNo)}>Cancel appointment</button>}</article>
}
