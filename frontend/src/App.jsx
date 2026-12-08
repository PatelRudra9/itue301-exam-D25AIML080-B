import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import NavBar from './components/NavBar.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import LoginPage from './pages/LoginPage.jsx'
import BookAppointmentPage from './pages/BookAppointmentPage.jsx'
import MyAppointmentsPage from './pages/MyAppointmentsPage.jsx'

const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'))
const AdminPanel = lazy(() => import('./pages/AdminPanel.jsx'))

export default function App() {
  return <AuthProvider><NavBar /><main className="container"><Suspense fallback={<p className="loading">Loading doctor panel…</p>}><Routes>
    <Route path="/" element={<LoginPage />} />
    <Route path="/book" element={<ProtectedRoute><BookAppointmentPage /></ProtectedRoute>} />
    <Route path="/my-appointments" element={<ProtectedRoute><MyAppointmentsPage /></ProtectedRoute>} />
    <Route path="/doctor" element={<ProtectedRoute requiredRole="doctor"><DoctorPanel /></ProtectedRoute>} />
    <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminPanel /></ProtectedRoute>} />
    <Route path="*" element={<section className="panel"><h1>Page not found</h1></section>} />
  </Routes></Suspense></main></AuthProvider>
}
