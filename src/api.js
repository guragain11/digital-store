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

// Replace the built-in demo catalogue with the live one, in place, so every page sees it.
// If the API is unreachable the catalogue stays empty.
export async function loadProducts() {
  try {
    const live = await api('/products')
    if (Array.isArray(live)) PRODUCTS.splice(0, PRODUCTS.length, ...live)
  } catch { /* offline: keep demo data */ }
}
