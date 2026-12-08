import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function NavBar() {
  const { token, role, logout } = useAuth()
  return (
    <header className="topbar">
      <Link className="brand" to="/">Medi<span>Slot</span></Link>
      <nav>
        {token && (
          <> 
            {role === 'patient' && <><NavLink to="/book">Book</NavLink><NavLink to="/my-appointments">My appointments</NavLink></>}
            {role === 'doctor' && <NavLink to="/doctor">Patient queue</NavLink>}
            {role === 'admin' && <NavLink to="/admin">Clinic history</NavLink>}
            <button className="link-button" onClick={logout}>Log out</button>
          </>
        )}
      </nav>
    </header>
  )
}
