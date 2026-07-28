import { useContext } from 'react'
import { CustomerAuthContext } from '../context/CustomerAuthContext'

export default function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext)
  if (!ctx) throw new Error('useCustomerAuth, CustomerAuthProvider içinde kullanılmalıdır.')
  return ctx
}
