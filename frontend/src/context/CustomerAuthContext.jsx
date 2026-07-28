import { createContext, useEffect, useState, useCallback } from 'react'
import api from '../api/axios'

export const CustomerAuthContext = createContext(null)

export function CustomerAuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const onInvalid = () => setUser(null)
    window.addEventListener('customer-auth-invalid', onInvalid)
    return () => window.removeEventListener('customer-auth-invalid', onInvalid)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('customerToken')
    if (!token) { setLoading(false); return }
    api.get('/customer-auth/me')
      .then(r => setUser(r.data))
      .catch(() => { localStorage.removeItem('customerToken'); localStorage.removeItem('customerUser') })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/customer-auth/login', { email, password })
    localStorage.setItem('customerToken', data.token)
    localStorage.setItem('customerUser', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/customer-auth/register', payload)
    localStorage.setItem('customerToken', data.token)
    localStorage.setItem('customerUser', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    api.post('/customer-auth/logout').catch(() => {})
    localStorage.removeItem('customerToken')
    localStorage.removeItem('customerUser')
    setUser(null)
  }, [])

  return (
    <CustomerAuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  )
}
