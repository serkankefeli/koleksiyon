import { useContext } from 'react'
import { AdminAuthContext } from '../context/AdminAuthContext'

export default function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth, AdminAuthProvider içinde kullanılmalıdır.')
  return ctx
}
