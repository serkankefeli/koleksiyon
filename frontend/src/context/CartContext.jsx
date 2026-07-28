import { createContext, useEffect, useState, useCallback, useMemo } from 'react'

export const CartContext = createContext(null)

const STORAGE_KEY = 'koleksiyon_cart'

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch { return [] }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addItem = useCallback((item, qty = 1) => {
    setItems(prev => {
      const existing = prev.find(i => i.variantId === item.variantId)
      if (existing) {
        return prev.map(i => i.variantId === item.variantId
          ? { ...i, qty: Math.min(i.qty + qty, item.maxStock ?? 999) }
          : i)
      }
      return [...prev, { ...item, qty: Math.min(qty, item.maxStock ?? 999) }]
    })
  }, [])

  const updateQty = useCallback((variantId, qty) => {
    setItems(prev => prev
      .map(i => i.variantId === variantId ? { ...i, qty: Math.max(1, Math.min(qty, i.maxStock ?? 999)) } : i)
    )
  }, [])

  const removeItem = useCallback((variantId) => {
    setItems(prev => prev.filter(i => i.variantId !== variantId))
  }, [])

  const clearCart = useCallback(() => setItems([]), [])

  const itemCount = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items])
  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.price * i.qty, 0), [items])

  const value = { items, addItem, updateQty, removeItem, clearCart, itemCount, subtotal }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
