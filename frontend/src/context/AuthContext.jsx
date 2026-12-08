import { createContext, useContext, useMemo, useState } from 'react'

const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => { try { return JSON.parse(localStorage.getItem('medislot-auth')) || { user: null, token: null, role: null } } catch { return { user: null, token: null, role: null } } })
  const login = (user, token, role = user?.role || 'patient') => { const next = { user, token, role }; setAuth(next); localStorage.setItem('medislot-auth', JSON.stringify(next)) }
  const logout = () => { setAuth({ user: null, token: null, role: null }); localStorage.removeItem('medislot-auth') }
  const value = useMemo(() => ({ ...auth, login, logout }), [auth])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used within AuthProvider'); return value }
