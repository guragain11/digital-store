import { createContext, useContext, useEffect, useState } from 'react'
import { setToken, track } from './api.js'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const load = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d }
}

// NOTE: everything here is localStorage-only until the backend is connected.
export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => load('ns_cart', []))
  const [wishlist, setWishlist] = useState(() => load('ns_wish', []))
  const [user, setUser] = useState(() => load('ns_user', null))
  const [toast, setToast] = useState('')

  useEffect(() => { localStorage.setItem('ns_cart', JSON.stringify(cart)) }, [cart])
  useEffect(() => { localStorage.setItem('ns_wish', JSON.stringify(wishlist)) }, [wishlist])
  useEffect(() => { localStorage.setItem('ns_user', JSON.stringify(user)) }, [user])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const addToCart = (id, qty = 1, vid = null) => {
    setCart((c) => {
      const f = c.find((i) => i.id === id && (i.vid || null) === vid)
      return f ? c.map((i) => (i === f ? { ...i, qty: i.qty + qty } : i)) : [...c, { id, qty, ...(vid ? { vid } : {}) }]
    })
    setToast('Added to cart')
    track('cart')
  }
  const same = (i, id, vid) => i.id === id && (i.vid || null) === (vid || null)
  const setQty = (id, qty, vid = null) => setCart((c) => (qty <= 0 ? c.filter((i) => !same(i, id, vid)) : c.map((i) => (same(i, id, vid) ? { ...i, qty } : i))))
  const removeFromCart = (id, vid = null) => setCart((c) => c.filter((i) => !same(i, id, vid)))
  const clearCart = () => setCart([])
  const toggleWish = (id) => {
    setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))
  }
  const login = (u, token) => { setToken(token); setUser(u) }
  const logout = () => { setToken(null); setUser(null) }

  return (
    <Ctx.Provider value={{ cart, wishlist, user, toast, setToast, addToCart, setQty, removeFromCart, clearCart, toggleWish, login, logout }}>
      {children}
    </Ctx.Provider>
  )
}
