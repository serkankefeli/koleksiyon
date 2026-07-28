import { createContext, useEffect, useState, useCallback } from 'react'
import api from '../api/axios'
import useCustomerAuth from '../hooks/useCustomerAuth'

export const WishlistContext = createContext(null)

export function WishlistProvider({ children }) {
  const { user } = useCustomerAuth()
  const [ids, setIds] = useState(new Set())

  useEffect(() => {
    if (!user) { setIds(new Set()); return }
    api.get('/customers/wishlist/ids').then(r => setIds(new Set(r.data))).catch(() => {})
  }, [user])

  const has = useCallback((productId) => ids.has(productId), [ids])

  const toggle = useCallback(async (productId) => {
    if (!user) return false
    if (ids.has(productId)) {
      setIds(prev => { const next = new Set(prev); next.delete(productId); return next })
      await api.delete(`/customers/wishlist/${productId}`).catch(() => {})
      return false
    } else {
      setIds(prev => new Set(prev).add(productId))
      await api.post('/customers/wishlist', { productId }).catch(() => {})
      return true
    }
  }, [ids, user])

  return (
    <WishlistContext.Provider value={{ has, toggle, count: ids.size }}>
      {children}
    </WishlistContext.Provider>
  )
}
