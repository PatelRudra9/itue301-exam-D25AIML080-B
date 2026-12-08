import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function LoginPage() {
	const [email, setEmail] = useState('patient@medislot.com')
	const [password, setPassword] = useState('patient123')
	const [error, setError] = useState('')
	const [loading, setLoading] = useState(false)
	const { login, token } = useAuth()
	const navigate = useNavigate()

	if (token) {
		return (
			<section className="welcome panel">
				<div className="eyebrow">WELCOME BACK</div>
				<h1>Your care, <em>in sync.</em></h1>
				<p>Book a visit or keep track of your upcoming appointments.</p>
				<button onClick={() => navigate('/book')}>Book an appointment <span>→</span></button>
			</section>
		)
	}

	async function submit(event) {
		event.preventDefault()
		setError('')
		setLoading(true)
		try {
			const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/login`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password })
			})
			const data = await response.json()
			if (!response.ok) throw new Error(data.message || 'Login failed')
			login(data.user, data.token, data.user.role)
			navigate(data.user.role === 'doctor' ? '/doctor' : '/book')
		} catch (requestError) {
			setError(requestError.message)
		} finally {
			setLoading(false)
		}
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
				<div className="eyebrow">MEDISLOT ACCOUNT</div>
				<h2>Welcome back</h2>
				<p className="muted">Sign in to manage your care.</p>
				<label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
				<label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
				{error && <p className="error">{error}</p>}
				<button className="primary full" disabled={loading}>{loading ? 'Signing in…' : 'Continue'} <span>→</span></button>
				<small>Demo patient: patient@medislot.com / patient123</small>
			</form>
		</section>
	)
}
