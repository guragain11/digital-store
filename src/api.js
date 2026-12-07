import { BANNERS, PRODUCTS } from './data.js'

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

// Data the first screen needs (products and the home banners) is filled in place into shared arrays,
// so every page sees it. The last copy is kept in localStorage so a returning visitor sees the store
// instantly while a fresh copy loads.
const BOOT = [
  { path: '/products', key: 'ns_products_v1', into: PRODUCTS },
  { path: '/records/banners', key: 'ns_banners_v1', into: BANNERS },
]
// true when a saved copy of the catalogue was found and loaded
export function cachedProducts() {
  let ok = false
  for (const b of BOOT) {
    try {
      const c = JSON.parse(localStorage.getItem(b.key) || 'null')
      if (Array.isArray(c)) { b.into.splice(0, b.into.length, ...c); if (b.into === PRODUCTS && c.length) ok = true }
    } catch { /* bad cache */ }
  }
  return ok
}
async function loadOne({ path, key, into }) {
  try {
    const url = base + path + (getToken() ? '?t=' + Date.now() : '') // signed-in users (admins editing) skip the edge cache
    const res = await fetch(url) // same request as the <link rel=preload> in index.html, so it is reused
    if (!res.ok) return false
    const text = await res.text(), live = JSON.parse(text)
    if (!Array.isArray(live)) return false
    const changed = text !== localStorage.getItem(key)
    into.splice(0, into.length, ...live)
    try { localStorage.setItem(key, text) } catch { /* storage full */ }
    return changed
  } catch { return false /* offline: keep what we have */ }
}
// Returns true when anything changed.
export async function loadProducts() {
  const r = await Promise.all(BOOT.map(loadOne))
  return r.some(Boolean)
}
