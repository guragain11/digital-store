import { PRODUCTS } from './data.js'

const base = '/api'
export const getToken = () => localStorage.getItem('ns_token')
export const setToken = (t) => (t ? localStorage.setItem('ns_token', t) : localStorage.removeItem('ns_token'))

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (getToken()) headers.Authorization = 'Bearer ' + getToken()
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  // A stored token the server rejects (expired / secret changed): drop the session and go to login.
  if (res.status === 401 && headers.Authorization && !path.startsWith('/auth/')) {
    setToken(null); localStorage.removeItem('ns_user')
    location.assign('/login?next=' + encodeURIComponent(location.pathname))
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data
}

export function sid() {
  let s = localStorage.getItem('ns_sid')
  if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('ns_sid', s) }
  return s
}
// Fire-and-forget funnel event (cart, checkout, payment); never blocks the UI.
export function track(type) {
  fetch(base + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sid(), type }), keepalive: true }).catch(() => {})
}

export async function uploadImage(file) {
  const res = await fetch(base + '/admin/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': file.type || 'application/octet-stream' }, body: file })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Upload failed')
  return data.image
}

// Replace the catalogue with the live one, in place, so every page sees it.
// The last copy is kept in localStorage so a returning visitor sees the store instantly while a fresh copy loads.
const CACHE_KEY = 'ns_products_v1'
export function cachedProducts() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (Array.isArray(c) && c.length) { PRODUCTS.splice(0, PRODUCTS.length, ...c); return true }
  } catch { /* bad cache */ }
  return false
}
// Returns true when the catalogue changed. Signed-in users (admins editing) skip the edge cache.
export async function loadProducts() {
  try {
    const url = base + '/products' + (getToken() ? '?t=' + Date.now() : '')
    const res = await fetch(url) // same request as the <link rel=preload> in index.html, so it is reused
    if (!res.ok) return false
    const text = await res.text(), live = JSON.parse(text)
    if (!Array.isArray(live)) return false
    const changed = text !== localStorage.getItem(CACHE_KEY)
    PRODUCTS.splice(0, PRODUCTS.length, ...live)
    try { localStorage.setItem(CACHE_KEY, text) } catch { /* storage full */ }
    return changed
  } catch { return false /* offline: keep what we have */ }
}
