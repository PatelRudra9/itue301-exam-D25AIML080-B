import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function LoginPage() {
	const [mode, setMode] = useState('login')
	const [name, setName] = useState('')
	const [phone, setPhone] = useState('')
	const [email, setEmail] = useState('patient@medislot.com')
	const [password, setPassword] = useState('patient123')
	const [error, setError] = useState('')
	const [loading, setLoading] = useState(false)
	const { login, token, role } = useAuth()
	const navigate = useNavigate()

	if (token) {
		return (
			<section className="welcome panel">
				<div className="eyebrow">WELCOME BACK</div>
				<h1>Your care, <em>in sync.</em></h1>
				<p>{role === 'doctor' ? 'Review your assigned patient queue and move visits through each stage.' : role === 'admin' ? 'View clinic-wide appointments, doctors, patients, and status history.' : 'Book a visit or keep track of your upcoming appointments.'}</p>
				<button onClick={() => navigate(role === 'doctor' ? '/doctor' : role === 'admin' ? '/admin' : '/book')}>{role === 'doctor' ? 'Open patient queue' : role === 'admin' ? 'Open clinic history' : 'Book an appointment'} <span>→</span></button>
			</section>
		)
	}

	async function submit(event) {
		event.preventDefault()
		setError('')
		setLoading(true)
		try {
			const endpoint = mode === 'signup' ? '/api/v1/auth/register' : '/api/v1/auth/login'
			const body = mode === 'signup'
				? { name, email, phone, password, role: 'patient' }
				: { email, password }
			const response = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			})
			const data = await response.json()
			if (!response.ok) throw new Error(data.message || 'Authentication failed')
			login(data.user, data.token, data.user.role)
			navigate(data.user.role === 'doctor' ? '/doctor' : data.user.role === 'admin' ? '/admin' : '/book')
		} catch (requestError) {
			setError(requestError.message)
		} finally {
			setLoading(false)
		}
	}

	function changeMode(nextMode) {
		setMode(nextMode)
		setError('')
	}

	return (
		<section className="login-layout">
			<div className="welcome">
				<div className="eyebrow">YOUR HEALTH, MADE SIMPLE</div>
				<h1>Good care starts with a <em>good connection.</em></h1>
				<p>Find the right doctor, choose a time, and make space for feeling better.</p>
				<div className="welcome-note"><span>✳</span> Thoughtful care, on your schedule.</div>
			</div>
			<form className="panel login-form" onSubmit={submit}>
				<div className="auth-switch" role="tablist" aria-label="Authentication mode">
					<button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>Sign in</button>
					<button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => changeMode('signup')}>Create account</button>
				</div>
				<div className="eyebrow">MEDISLOT ACCOUNT</div>
				<h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
				<p className="muted">{mode === 'login' ? 'Sign in to manage your care.' : 'Register to book and track appointments.'}</p>
				{mode === 'signup' && (
					<>
						<label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength="2" required /></label>
						<label>Phone number<input value={phone} onChange={e => setPhone(e.target.value)} pattern="[0-9]{10}" title="Enter a 10-digit phone number" required /></label>
					</>
				)}
				<label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
				<label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength="6" required /></label>
				{error && <p className="error" role="alert">{error}</p>}
				<button className="primary full" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <span>→</span></button>
				{mode === 'login' && (
					<small className="demo-access">
						Patient — patient@medislot.com / patient123<br />
						Doctor — doctor@medislot.com / doctor123<br />
						Admin — admin@medislot.com / admin123
					</small>
				)}
			</form>
		</section>
	)
}
