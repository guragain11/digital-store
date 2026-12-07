import express from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { openDb, supabaseEnv } from './db.js'
import { SIZES, resizeImage } from './images.js'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
try { process.loadEnvFile(path.join(__dirname, '.env')) } catch { /* no server/.env file */ }
supabaseEnv() // accept the Supabase-Vercel integration's variable names
const PORT = process.env.PORT || 4000
const ON_VERCEL = !!process.env.VERCEL // serverless: read-only disk, no long-running process
if (ON_VERCEL && !process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in the Vercel project environment variables')
if (ON_VERCEL && !process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (Supabase) in the Vercel project environment variables')
let SECRET = process.env.JWT_SECRET
if (!SECRET) {
  // dev only: keep a generated secret in a git-ignored file so logins survive restarts
  const f = path.join(__dirname, '.jwt_secret')
  SECRET = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : crypto.randomBytes(32).toString('hex')
  if (!fs.existsSync(f)) fs.writeFileSync(f, SECRET, { mode: 0o600 })
}

// DATABASE_URL (Supabase / PostgreSQL) if set, otherwise the local SQLite file
const db = await openDb({ url: process.env.DATABASE_URL, file: path.join(__dirname, 'store.db') })
console.log(db.kind === 'pg' ? 'Database: Supabase (PostgreSQL)' : 'Database: SQLite (server/store.db)')
await db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, name TEXT, brand TEXT, category TEXT,
  price INTEGER, mrp INTEGER, stock INTEGER DEFAULT 1, image TEXT, description TEXT, specs TEXT, featured INTEGER DEFAULT 0,
  is_new INTEGER DEFAULT 0, variants INTEGER DEFAULT 0, rating REAL DEFAULT 4.5, reviews INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT, role TEXT DEFAULT 'customer', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, user_id INTEGER, name TEXT, phone TEXT, email TEXT, city TEXT, address TEXT,
  payment TEXT, status TEXT DEFAULT 'pending', subtotal INTEGER, shipping INTEGER, total INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id TEXT REFERENCES orders(id), product_id INTEGER, name TEXT, price INTEGER, qty INTEGER);
`)

// migration: stock quantities (existing in-stock demo products start at 15 units)
if (!(await db.columns('products')).includes('qty')) {
  await db.exec('ALTER TABLE products ADD COLUMN qty INTEGER DEFAULT 0')
  await db.exec('UPDATE products SET qty = CASE WHEN stock=1 THEN 15 ELSE 0 END')
}

// migration: province on orders, SKU + lifecycle on products, funnel events
const cols = (t) => db.columns(t)
if (!(await cols('orders')).includes('province')) await db.exec("ALTER TABLE orders ADD COLUMN province TEXT DEFAULT ''")
if (!(await cols('orders')).includes('sid')) await db.exec("ALTER TABLE orders ADD COLUMN sid TEXT DEFAULT ''")
if (!(await cols('products')).includes('sku')) {
  await db.exec("ALTER TABLE products ADD COLUMN sku TEXT DEFAULT ''")
  await db.exec("ALTER TABLE products ADD COLUMN lifecycle TEXT DEFAULT 'published'")
  await db.exec("UPDATE products SET sku = 'NS-' || printf('%04d', id)")
}
await db.exec("UPDATE products SET sku = 'NS-' || printf('%04d', id) WHERE sku IS NULL OR sku = ''")
await db.exec('CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, sid TEXT, type TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)')
// gallery: extra product photos beyond the thumbnail (products.image), shown as thumbnails on the product page
await db.exec('CREATE TABLE IF NOT EXISTS product_images(id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, image TEXT, sort INTEGER DEFAULT 0)')
const PROVINCES = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim']

// ---- seed ----
// The catalogue starts empty; products are added from the admin panel.
if (!(await db.prepare("SELECT 1 FROM users WHERE role='admin'").get())) {
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url')
  await db.prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)').run('Admin', process.env.ADMIN_EMAIL || 'admin@nanostore.local', bcrypt.hashSync(pw, 10), 'admin')
  console.log(`Created admin ${process.env.ADMIN_EMAIL || 'admin@nanostore.local'} / ${pw}  (shown once — change it)`)
}

// Products with their options and gallery. Loads everything for a list in 3 queries (not 2 per product).
async function loadProducts(rows) {
  if (!rows.length) return []
  const ids = rows.map((r) => r.id), marks = ids.map(() => '?').join(',')
  const [vars, imgs, deals] = await Promise.all([
    db.prepare(`SELECT id,product_id,name,price,mrp,qty,attrs,image,is_default FROM variants WHERE product_id IN (${marks}) AND active=1 ORDER BY is_default DESC, price, id`).all(...ids),
    db.prepare(`SELECT id,product_id,image FROM product_images WHERE product_id IN (${marks}) ORDER BY sort,id`).all(...ids),
    recs('deals'),
  ])
  const group = (list) => list.reduce((m, x) => ((m[x.product_id] ||= []).push(x), m), {})
  const vBy = group(vars), iBy = group(imgs)
  return rows.map((r) => {
    const pct = dealPctFrom(deals, r), dp = (x) => (pct ? Math.round((x * (100 - pct)) / 100) : x)
    return {
      id: r.id, sku: r.sku, lifecycle: r.lifecycle, slug: r.slug, name: r.name, brand: r.brand, category: r.category, price: dp(r.price), mrp: pct ? (r.mrp || r.price) : r.mrp, deal: pct || 0, stock: r.qty > 0, qty: r.qty,
      image: r.image, description: r.description, specs: JSON.parse(r.specs || '{}'), featured: !!r.featured, isNew: !!r.is_new,
      variants: !!r.variants, rating: r.rating, reviews: r.reviews,
      options: (vBy[r.id] || []).map(({ product_id, ...v }) => ({ ...v, price: dp(v.price), mrp: pct ? (v.mrp || v.price) : v.mrp, attrs: JSON.parse(v.attrs || '{}'), stock: v.qty > 0 })),
      gallery: (iBy[r.id] || []).map(({ id, image }) => ({ id, image })),
      axes: (JSON.parse(r.extra || '{}').axes) || [],
    }
  })
}
const toProduct = async (r) => (await loadProducts([r]))[0]

// ---- app ----
const app = express()
if (ON_VERCEL) app.set('trust proxy', 1) // real client IP for rate limits
app.use(express.json({ limit: '100kb' }))
// Public catalogue/content reads are the same for every visitor, so Vercel's edge (CDN) may keep them:
// served instantly from the edge, refreshed in the background at most every 30s. Browsers still revalidate,
// and anything with a login token or ?all=1 (admin) is never edge-cached.
const EDGE_CACHED = /^\/api\/(products(\/[\w-]+)?|records\/(banners|nav|categories|emi)|content\/\w+|pages\/[\w-]+|social|status)$/
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.headers.authorization && !req.query.all && EDGE_CACHED.test(req.path)) {
    res.set('Vercel-CDN-Cache-Control', 'max-age=30, stale-while-revalidate=86400')
  }
  next()
})
const wrap = (fn) => async (req, res) => { try { await fn(req, res) } catch (e) { console.error(e); if (!res.headersSent) res.status(500).json({ error: 'Server error' }) } }
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, SECRET, { expiresIn: '7d' })
const pubUser = async (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, perms: (await permsOf(u)), role_id: u.role_id || null })
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function auth(required = true) {
  return (req, res, next) => {
    const h = req.headers.authorization || ''
    try {
      if (h.startsWith('Bearer ')) req.user = jwt.verify(h.slice(7), SECRET)
    } catch { /* invalid token */ }
    if (required && !req.user) return res.status(401).json({ error: 'Login required' })
    next()
  }
}
// Team permissions. An admin with no role_id has full access; otherwise their role record lists the areas they may use.
const PERM_KEYS = ['catalog', 'orders', 'content', 'marketing', 'customers', 'settings']
const RECORD_PERM = { categories: 'catalog', tags: 'catalog', emi_banks: 'orders', nav: 'content', banners: 'marketing', placements: 'marketing', campaigns: 'marketing', deals: 'marketing', promotions: 'marketing', newsletter: 'marketing', roles: 'settings' }
const AREA_PERM = { products: 'catalog', brands: 'catalog', series: 'catalog', variants: 'catalog', inventory: 'catalog', orders: 'orders', sessions: 'orders', districts: 'orders',
  content: 'content', pages: 'content', customers: ['customers', 'settings'], messages: 'customers', users: 'customers', settings: 'settings', env: 'settings', maintenance: 'settings',
  backups: 'settings', activity: 'settings', team: 'settings', upload: ['catalog', 'content', 'marketing'], stats: '*any' }
async function permsOf(u) {
  if (!u || u.role !== 'admin' || u.status === 'banned') return []
  if (!u.role_id) return ['*']
  const r = (await db.prepare("SELECT data FROM records WHERE id=? AND kind='roles'").get(u.role_id))
  return r ? (JSON.parse(r.data).permissions || []).filter((x) => PERM_KEYS.includes(x)) : []
}
const can = (perms, need) => perms.includes('*') || need === '*any' || (Array.isArray(need) ? need.some((n) => perms.includes(n)) : perms.includes(need))
function needFor(req) {
  const seg = req.originalUrl.split('?')[0].replace(/^\/api\/admin\/?/, '').split('/')
  if (seg[0] === 'records') return RECORD_PERM[seg[1]] || 'settings'
  return AREA_PERM[seg[0]] || 'settings'
}
const admin = [auth(), async (req, res, next) => {
  const u = (await db.prepare('SELECT role,status,role_id FROM users WHERE id=?').get(req.user.id))
  if (!u || u.role !== 'admin' || u.status === 'banned') return res.status(403).json({ error: 'Admins only' })
  const perms = (await permsOf(u)), need = needFor(req)
  if (!can(perms, need)) return res.status(403).json({ error: `Your role doesn't include access to ${Array.isArray(need) ? need.join(' or ') : need}. Ask a full admin to change your role.` })
  req.perms = perms
  next()
}]
// audit every successful-or-not admin write
app.use('/api/admin', (req, res, next) => {
  if (req.method === 'GET') return next()
  res.on('finish', async () => {
    try {
      const u = req.user, mod = (req.path.split('/')[1] || 'admin')
      await db.prepare('INSERT INTO activity(user_id,user_name,method,path,module,status) VALUES(?,?,?,?,?,?)').run(u?.id ?? null, u?.name ?? '', req.method, req.path.slice(0, 120), mod, res.statusCode)
    } catch { /* logging must never break a request */ }
  })
  next()
})


// simple in-memory rate limit for auth endpoints
const hits = new Map()
const limit = (req, res, next) => {
  const k = req.ip, now = Date.now(), a = (hits.get(k) || []).filter((t) => now - t < 60000)
  a.push(now); hits.set(k, a)
  a.length > 15 ? res.status(429).json({ error: 'Too many attempts, try again in a minute' }) : next()
}

app.get('/api/health', (_, res) => res.json({ ok: true }))

app.get('/api/products', wrap(async (req, res) => {
  const all = req.query.all === '1'
  if (all) {
    auth(false)(req, res, () => {})
    if (req.user?.role !== 'admin') return res.status(req.user ? 403 : 401).json({ error: req.user ? 'Admins only' : 'Login required' })
    return res.json(await loadProducts(await db.prepare('SELECT * FROM products ORDER BY id').all()))
  }
  res.json(await loadProducts(await db.prepare("SELECT * FROM products WHERE lifecycle='published' ORDER BY id").all()))
}))

// funnel tracking (anonymous session id, whitelisted event types)
app.post('/api/track', wrap(async (req, res) => {
  const sid = str(req.body.sid, 40), type = req.body.type
  if (sid && ['cart', 'checkout', 'payment'].includes(type)) (await db.prepare('INSERT INTO events(sid,type) VALUES(?,?)').run(sid, type))
  res.json({ ok: true })
}))
app.get('/api/products/:slug', wrap(async (req, res) => {
  const r = (await db.prepare("SELECT * FROM products WHERE slug=? AND lifecycle='published'").get(req.params.slug))
  r ? res.json((await toProduct(r))) : res.status(404).json({ error: 'Not found' })
}))

app.post('/api/auth/register', limit, wrap(async (req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), pw = req.body.password
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || typeof pw !== 'string' || pw.length < 6) return res.status(400).json({ error: 'Name, valid email and 6+ character password required' })
  if ((await db.prepare('SELECT 1 FROM users WHERE email=?').get(email))) return res.status(409).json({ error: 'Email already registered' })
  const r = (await db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name, email, bcrypt.hashSync(pw, 10)))
  const u = (await db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid))
  res.status(201).json({ token: sign(u), user: (await pubUser(u)) })
}))
app.post('/api/auth/login', limit, wrap(async (req, res) => {
  const u = (await db.prepare('SELECT * FROM users WHERE email=?').get(str(req.body.email, 120).toLowerCase()))
  if (!u || typeof req.body.password !== 'string' || !bcrypt.compareSync(req.body.password, u.password)) return res.status(401).json({ error: 'Wrong email or password' })
  if (u.status === 'banned') return res.status(403).json({ error: 'This account has been suspended. Please contact support.' })
  res.json({ token: sign(u), user: (await pubUser(u)) })
}))
app.get('/api/auth/me', auth(), wrap(async (req, res) => {
  const u = (await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id))
  u ? res.json((await pubUser(u))) : res.status(401).json({ error: 'Login required' })
}))

// Orders: prices and totals always come from the database, never the client.
app.post('/api/orders', auth(false), wrap(async (req, res) => {
  if ((await getSetting('maintenance', { on: false })).on) return res.status(503).json({ error: 'The shop is in maintenance. Please try again shortly.' })
  await createOrder({ ...req.body, __by: undefined }, req.user?.id ?? null, res)
}))
async function createOrder(b, userId, res) {
  const items = Array.isArray(b.items) ? b.items.slice(0, 50) : []
  const name = str(b.name, 80), phone = str(b.phone, 20), city = str(b.city, 60), address = str(b.address, 200)
  const province = PROVINCES.includes(b.province) ? b.province : '', sid = str(b.sid, 40)
  const pay = ['cod', 'esewa', 'khalti', 'bank'].includes(b.pay) ? b.pay : 'cod'
  if (!items.length || !name || !phone || !city || !address) return res.status(400).json({ error: 'Name, phone, city, address and items are required' })
  const lines = []
  for (const it of items) {
    const qty = Math.floor(Number(it.qty)), p = (await db.prepare('SELECT * FROM products WHERE id=?').get(Number(it.id)))
    if (!p || !(qty >= 1 && qty <= 20)) return res.status(400).json({ error: 'Invalid item' })
    const vs = (await db.prepare('SELECT * FROM variants WHERE product_id=? AND active=1').all(p.id))
    const v = it.vid ? vs.find((x) => x.id === Number(it.vid)) : vs.length === 1 ? vs[0] : null
    if (!v) return res.status(400).json({ error: vs.length > 1 ? `Choose an option for ${p.name}` : `${p.name} is unavailable` })
    const label = vs.length > 1 ? `${p.name} — ${v.name}` : p.name
    if (v.qty < qty) return res.status(409).json({ error: v.qty > 0 ? `Only ${v.qty} of ${label} left in stock` : `${label} is out of stock` })
    const pct = (await dealPct(p))
    lines.push({ p, v, qty, label, price: pct ? Math.round((v.price * (100 - pct)) / 100) : v.price })
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0)
  const promo = (await promoFor(b.coupon, subtotal))
  if (promo.error) return res.status(400).json({ error: promo.error })
  const discount = promo.discount || 0
  const shipping = subtotal - discount >= 50000 ? 0 : 200
  const id = 'NS' + crypto.randomInt(1000000, 9999999)
  try {
    await db.tx(async () => {
    await db.prepare('INSERT INTO orders(id,user_id,name,phone,email,city,address,province,sid,payment,subtotal,shipping,total,discount,coupon) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, userId, name, phone, str(b.email, 120), city, address, province, sid, pay, subtotal, shipping, subtotal - discount + shipping, discount, promo.code || '')
    const li = db.prepare('INSERT INTO order_items(order_id,product_id,name,price,qty,variant_id) VALUES(?,?,?,?,?,?)')
    for (const l of lines) {
      await li.run(id, l.p.id, l.label, l.price, l.qty, l.v.id)
      try { (await moveStock(l.v.id, 'remove', l.qty, 'sale', { ref: id, userId: b.__by || null, note: b.__by ? 'Order placed by admin' : '' })) } catch { throw new Error('STOCK:' + l.label) }
    }
    if (promo.id) await bumpPromo(promo.id)
    })
  } catch (e) {
    if (String(e.message).startsWith('STOCK:')) return res.status(409).json({ error: `${e.message.slice(6)} just sold out or has too little stock` })
    throw e
  }
  res.status(201).json({ id, subtotal, discount, coupon: promo.code || '', shipping, total: subtotal - discount + shipping, status: 'pending' })
}
const withItems = async (orders) => {
  if (!orders.length) return []
  const items = await db.prepare(`SELECT order_id,product_id,name,price,qty FROM order_items WHERE order_id IN (${orders.map(() => '?').join(',')})`).all(...orders.map((o) => o.id))
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id).map(({ order_id, ...i }) => i) }))
}
app.get('/api/orders/mine', auth(), wrap(async (req, res) =>
  res.json(await (db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC').all(req.user.id)).then(withItems))))

// Admin
app.get('/api/admin/orders', ...admin, wrap(async (_, res) => res.json(await withItems(await db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all()))))
app.patch('/api/admin/orders/:id', ...admin, wrap(async (req, res) => {
  if (!['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].includes(req.body.status)) return res.status(400).json({ error: 'Bad status' })
  const o = (await db.prepare('SELECT status FROM orders WHERE id=?').get(req.params.id))
  if (!o) return res.status(404).json({ error: 'Not found' })
  const next = req.body.status
  const items = await db.prepare('SELECT product_id, qty, variant_id FROM order_items WHERE order_id=?').all(req.params.id)
  for (const i of items) if (!i.variant_id) i.variant_id = (await db.prepare('SELECT id FROM variants WHERE product_id=? ORDER BY is_default DESC, id').get(i.product_id))?.id
  try {
    await db.tx(async () => {
    if (o.status !== 'cancelled' && next === 'cancelled') {
      for (const i of items) if (i.variant_id) try { (await moveStock(i.variant_id, 'add', i.qty, 'cancelled', { ref: req.params.id, userId: req.user.id })) } catch (e) { if (e.message !== 'NOVARIANT') throw e }
    } else if (o.status === 'cancelled' && next !== 'cancelled') {
      for (const i of items) if (i.variant_id) try { (await moveStock(i.variant_id, 'remove', i.qty, 'reinstated', { ref: req.params.id, userId: req.user.id })) } catch (e) { if (e.message === 'STOCK') throw e }
    }
    await db.prepare('UPDATE orders SET status=? WHERE id=?').run(next, req.params.id)
    })
  } catch (e) {
    if (e.message === 'STOCK') return res.status(409).json({ error: 'Not enough stock to reinstate this cancelled order' })
    throw e
  }
  res.json({ ok: true })
}))
const pFields = (b) => ({
  name: str(b.name), brand: str(b.brand, 60), category: str(b.category, 40), price: Math.max(0, Math.floor(+b.price) || 0),
  mrp: b.mrp ? Math.floor(+b.mrp) : null, qty: Math.min(100000, Math.max(0, Math.floor(+b.qty) || 0)), image: str(b.image, 80),
  description: str(b.description, 2000), sku: str(b.sku, 40), featured: b.featured ? 1 : 0,
  lifecycle: ['published', 'unlisted', 'draft'].includes(b.lifecycle) ? b.lifecycle : 'published',
})
app.post('/api/admin/products', ...admin, wrap(async (req, res) => {
  const f = pFields(req.body)
  if (!f.name || !f.price) return res.status(400).json({ error: 'Name and price required' })
  const slug = f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomInt(100, 999)
  const r = (await db.prepare('INSERT INTO products(slug,name,brand,category,price,mrp,stock,qty,image,description,specs,sku,lifecycle,featured) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(slug, f.name, f.brand, f.category, f.price, f.mrp, f.qty > 0 ? 1 : 0, f.qty, f.image, f.description, '{}', f.sku, f.lifecycle, f.featured))
  const nv = (await db.prepare('INSERT INTO variants(product_id,name,sku,mrp,price,qty,is_default) VALUES(?,?,?,?,?,0,1)').run(r.lastInsertRowid, 'Standard', f.sku, f.mrp, f.price))
  await moveStock(Number(nv.lastInsertRowid), 'set', f.qty, 'opening', { userId: req.user.id, note: 'Product created' })
  await syncProduct(Number(r.lastInsertRowid))
  res.status(201).json((await toProduct((await db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid)))))
}))
app.put('/api/admin/products/:id', ...admin, wrap(async (req, res) => {
  const f = pFields(req.body)
  const r = (await db.prepare('UPDATE products SET name=?,brand=?,category=?,price=?,mrp=?,stock=?,qty=?,image=?,description=?,sku=?,lifecycle=?,featured=? WHERE id=?')
    .run(f.name, f.brand, f.category, f.price, f.mrp, f.qty > 0 ? 1 : 0, f.qty, f.image, f.description, f.sku, f.lifecycle, f.featured, Number(req.params.id)))
  if (r.changes) {
    const vs = (await db.prepare('SELECT id FROM variants WHERE product_id=?').all(Number(req.params.id)))
    if (vs.length === 1) { (await db.prepare('UPDATE variants SET price=?, mrp=?, sku=? WHERE id=?').run(f.price, f.mrp, f.sku, vs[0].id)); if (((await db.prepare('SELECT qty FROM variants WHERE id=?').get(vs[0].id)).qty) !== f.qty) (await moveStock(vs[0].id, 'set', f.qty, 'correction', { userId: req.user.id, note: 'Edited on product form' })) }
    await syncProduct(Number(req.params.id))
  }
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
app.delete('/api/admin/products/:id', ...admin, wrap(async (req, res) => {
  const r = (await db.prepare('DELETE FROM products WHERE id=?').run(Number(req.params.id)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))


// Dashboard analytics (cancelled orders excluded from revenue)
app.get('/api/admin/stats', ...admin, wrap(async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30
  const win = (from, to) => `created_at >= datetime('now','-${from} days') AND created_at < datetime('now','-${to} days')`
  const agg = async (from, to) => (await db.prepare(`SELECT COUNT(*) orders, COALESCE(SUM(total),0) revenue FROM orders WHERE status!='cancelled' AND ${win(from, to)}`).get())
  const [cur, prev] = await Promise.all([agg(days, 0), agg(days * 2, days)])
  const byDay = async (sql) => Object.fromEntries((await db.prepare(sql).all()).map((r) => [r.d, r]))
  const [o, u, c] = await Promise.all([byDay(`SELECT date(created_at) d, COUNT(*) orders, SUM(total) revenue FROM orders WHERE status!='cancelled' AND ${win(days, 0)} GROUP BY d`),
    byDay(`SELECT date(o.created_at) d, SUM(i.qty) units FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status!='cancelled' AND o.${win(days, 0)} GROUP BY d`),
    byDay(`SELECT date(created_at) d, COUNT(*) customers FROM users WHERE role='customer' AND ${win(days, 0)} GROUP BY d`)])
  const series = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)
    series.push({ date: d, revenue: o[d]?.revenue || 0, orders: o[d]?.orders || 0, units: u[d]?.units || 0, customers: c[d]?.customers || 0 })
  }
  const top = (await db.prepare(`SELECT i.product_id id, i.name, SUM(i.qty) qty, SUM(i.qty*i.price) revenue FROM order_items i JOIN orders o ON o.id=i.order_id
    WHERE o.status!='cancelled' AND o.${win(days, 0)} GROUP BY i.product_id, i.name ORDER BY revenue DESC LIMIT 5`).all())
  const status = Object.fromEntries((await db.prepare('SELECT status, COUNT(*) c FROM orders GROUP BY status').all()).map((r) => [r.status, r.c]))
  const provinces = Object.fromEntries(PROVINCES.map((p) => [p, 0]))
  for (const r of (await db.prepare(`SELECT province, COUNT(*) n FROM orders WHERE status!='cancelled' AND province!='' AND ${win(days, 0)} GROUP BY province`).all())) provinces[r.province] = r.n
  const ev = async (type) => (await db.prepare(`SELECT COUNT(DISTINCT sid) n FROM events WHERE type=? AND ${win(days, 0)}`).get(type)).n
  const [carts, checkouts, payments] = await Promise.all([ev('cart'), ev('checkout'), ev('payment')])
  const funnel = [['Carts created', carts], ['Checkouts started', checkouts], ['Payment started', payments], ['Payment succeeded', cur.orders], ['Orders completed', cur.orders]]
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
  const steps = [['Cart → checkout', pct(checkouts, carts)], ['Checkout → payment', pct(payments, checkouts)], ['Payment → success', pct(cur.orders, payments)], ['Success → order', cur.orders ? 100 : 0]]
  res.json({ days, current: cur, previous: prev, aov: cur.orders ? Math.round(cur.revenue / cur.orders) : 0,
    prevAov: prev.orders ? Math.round(prev.revenue / prev.orders) : 0, conversion: pct(cur.orders, carts), series, top, status, provinces, funnel, steps })
}))
app.get('/api/admin/customers', ...admin, wrap(async (_, res) => res.json((await db.prepare(`SELECT u.id, u.name, u.email, u.role, u.status, u.phone, u.role_id, u.created_at, COUNT(o.id) orders, COALESCE(SUM(CASE WHEN o.status!='cancelled' THEN o.total END),0) spent
  FROM users u LEFT JOIN orders o ON o.user_id=u.id GROUP BY u.id ORDER BY u.created_at DESC`).all()))))
app.patch('/api/admin/products/:id/stock', ...admin, wrap(async (req, res) => {
  const qty = Math.min(100000, Math.max(0, Math.floor(Number(req.body.qty)) || 0))
  const vs = (await db.prepare('SELECT id FROM variants WHERE product_id=?').all(Number(req.params.id)))
  if (vs.length > 1) return res.status(409).json({ error: 'This product has several variants. Edit stock on each variant.' })
  if (vs.length === 1) (await moveStock(vs[0].id, 'set', qty, req.body.reason || 'correction', { userId: req.user.id, note: str(req.body.note, 300) }))
  const r = (await db.prepare('UPDATE products SET qty=?, stock=? WHERE id=?').run(qty, qty > 0 ? 1 : 0, Number(req.params.id)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))

// Image upload: raw body, type decided by magic bytes (never trust the client's content-type), 5MB cap.
// Stored in Supabase Storage (bucket "uploads") when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set,
// otherwise in server/uploads. Either way the image path saved in the database is /uploads/<name>.
const UPLOADS = path.join(__dirname, 'uploads')
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, ''), SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const SB_BUCKET = 'uploads', useStorage = !!(SB_URL && SB_KEY)
if (ON_VERCEL && !useStorage) console.warn('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set: image uploads will fail on Vercel')
try { fs.mkdirSync(UPLOADS, { recursive: true }) } catch { /* read-only disk (Vercel) */ }
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const sniff = (b) => {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp'
  return null
}
app.post('/api/admin/upload', ...admin, express.raw({ type: () => true, limit: '5mb' }), wrap(async (req, res) => {
  const ext = Buffer.isBuffer(req.body) ? sniff(req.body) : null
  if (!ext) return res.status(400).json({ error: 'Upload a JPG, PNG or WebP image (max 5 MB)' })
  const name = crypto.randomBytes(12).toString('hex') + '.' + ext
  // original + smaller copies (uploads/w500/<name>, uploads/w1000/<name>) that the shop pages use
  const files = [[name, req.body, MIME[ext]]]
  try { for (const w of SIZES) files.push([`w${w}/${name}`, await resizeImage(req.body, w), 'image/webp']) }
  catch (e) { console.error('Resize failed', e.message); return res.status(400).json({ error: 'Could not read that image. Try another file.' }) }
  for (const [key, body, type] of files) {
    if (useStorage) {
      const r = await fetch(`${SB_URL}/storage/v1/object/${SB_BUCKET}/${key}`, { method: 'POST', headers: { authorization: 'Bearer ' + SB_KEY, apikey: SB_KEY, 'content-type': type, 'cache-control': '31536000' }, body })
      if (!r.ok) { console.error('Storage upload failed', r.status, await r.text().catch(() => '')); return res.status(502).json({ error: 'Could not store the image. Try again.' }) }
    } else { fs.mkdirSync(path.dirname(path.join(UPLOADS, key)), { recursive: true }); fs.writeFileSync(path.join(UPLOADS, key), body) }
  }
  res.status(201).json({ image: '/uploads/' + name })
}))
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d', index: false, setHeaders: (r) => r.setHeader('X-Content-Type-Options', 'nosniff') }))
// not on this disk: send the browser to the public copy in Supabase Storage
// (uploads/<name> or a smaller copy uploads/w500/<name>). On Vercel the image is fetched here (same region as
// Supabase) and passed through, so Vercel's edge can keep it: every later request is served from the edge.
// Image names never change content (a new upload gets a new name), so they can be cached for a long time.
app.get(/^\/uploads\/((?:w\d+\/)?[\w.-]+)$/, wrap(async (req, res) => {
  if (!SB_URL) return res.status(404).end()
  const src = `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${req.params[0]}`
  if (!ON_VERCEL) return res.set('Cache-Control', 'public, max-age=604800').redirect(301, src)
  const r = await fetch(src)
  if (!r.ok) return res.status(r.status === 400 || r.status === 404 ? 404 : 502).set('Cache-Control', 'no-store').end()
  res.set({ 'Content-Type': r.headers.get('content-type') || 'image/webp', 'Cache-Control': 'public, max-age=2592000, immutable',
    'Vercel-CDN-Cache-Control': 'max-age=31536000', 'X-Content-Type-Options': 'nosniff' })
  res.end(Buffer.from(await r.arrayBuffer()))
}))
app.use((err, req, res, next) => (err.type === 'entity.too.large' ? res.status(413).json({ error: 'Image too large (max 5 MB)' }) : next(err)))

/* ---------- content (pages, seo, blog, faqs) ---------- */
await db.exec(`CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY, kind TEXT, slug TEXT, title TEXT, body TEXT DEFAULT '', meta_title TEXT DEFAULT '', meta_desc TEXT DEFAULT '', published INTEGER DEFAULT 1, sort INTEGER DEFAULT 0, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
const KINDS = ['pages', 'seo', 'blog', 'faqs']
const kind = (req, res, next) => (KINDS.includes(req.params.kind) ? next() : res.status(404).json({ error: 'Unknown content type' }))
const cfields = (b) => [str(b.slug, 80).toLowerCase().replace(/[^a-z0-9/_-]+/g, '-'), str(b.title, 160), str(b.body, 20000), str(b.meta_title, 120), str(b.meta_desc, 300), b.published === false || b.published === 0 ? 0 : 1, Math.floor(Number(b.sort)) || 0]
app.get('/api/content/:kind', kind, wrap(async (req, res) => res.json((await db.prepare('SELECT id,slug,title,body,meta_title,meta_desc FROM content WHERE kind=? AND published=1 ORDER BY sort,id').all(req.params.kind)))))
app.get('/api/admin/content/:kind', ...admin, kind, wrap(async (req, res) => res.json((await db.prepare('SELECT * FROM content WHERE kind=? ORDER BY sort,id').all(req.params.kind)))))
app.post('/api/admin/content/:kind', ...admin, kind, wrap(async (req, res) => {
  const f = cfields(req.body)
  if (!f[1]) return res.status(400).json({ error: 'Title is required' })
  const r = (await db.prepare('INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES(?,?,?,?,?,?,?,?)').run(req.params.kind, ...f))
  res.status(201).json({ id: Number(r.lastInsertRowid) })
}))
app.put('/api/admin/content/:kind/:id', ...admin, kind, wrap(async (req, res) => {
  const f = cfields(req.body)
  if (!f[1]) return res.status(400).json({ error: 'Title is required' })
  const r = (await db.prepare("UPDATE content SET slug=?,title=?,body=?,meta_title=?,meta_desc=?,published=?,sort=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind=?").run(...f, Number(req.params.id), req.params.kind))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
app.delete('/api/admin/content/:kind/:id', ...admin, kind, wrap(async (req, res) => { (await db.prepare('DELETE FROM content WHERE id=? AND kind=?').run(Number(req.params.id), req.params.kind)); res.json({ ok: true }) }))

/* ---------- variants ---------- */
await db.exec(`CREATE TABLE IF NOT EXISTS variants(id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, name TEXT, sku TEXT DEFAULT '', mrp INTEGER, price INTEGER, qty INTEGER DEFAULT 0, image TEXT DEFAULT '', attrs TEXT DEFAULT '{}', active INTEGER DEFAULT 1, is_default INTEGER DEFAULT 0)`)
if (!(await cols('order_items')).includes('variant_id')) await db.exec('ALTER TABLE order_items ADD COLUMN variant_id INTEGER')
async function syncProduct(pid) {
  const vs = (await db.prepare('SELECT * FROM variants WHERE product_id=? AND active=1 ORDER BY price,id').all(pid))
  const total = (await db.prepare('SELECT COUNT(*) c FROM variants WHERE product_id=?').get(pid)).c
  if (!vs.length) return void (await db.prepare('UPDATE products SET qty=0, stock=0, variants=? WHERE id=?').run(total > 1 ? 1 : 0, pid))
  const qty = vs.reduce((a, v) => a + v.qty, 0)
  await db.prepare('UPDATE products SET price=?, mrp=?, qty=?, stock=?, variants=? WHERE id=?').run(vs[0].price, vs[0].mrp, qty, qty > 0 ? 1 : 0, vs.length > 1 ? 1 : 0, pid)
}
// ---- inventory: per-variant stock settings + a ledger of every stock change ----
if (!(await cols('variants')).includes('low_at')) await db.exec('ALTER TABLE variants ADD COLUMN low_at INTEGER DEFAULT 5')
if (!(await cols('variants')).includes('cost')) await db.exec('ALTER TABLE variants ADD COLUMN cost INTEGER')
if (!(await cols('variants')).includes('location')) await db.exec("ALTER TABLE variants ADD COLUMN location TEXT DEFAULT ''")
await db.exec(`CREATE TABLE IF NOT EXISTS stock_moves(id INTEGER PRIMARY KEY, variant_id INTEGER, product_id INTEGER, change INTEGER, qty_after INTEGER, reason TEXT, note TEXT DEFAULT '', ref TEXT DEFAULT '', user_id INTEGER, user_name TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS stock_moves_v ON stock_moves(variant_id, id)`)
const MOVE_REASONS = ['opening', 'received', 'sale', 'cancelled', 'reinstated', 'returned', 'damaged', 'lost', 'correction', 'stocktake', 'transfer']
const userName = async (id) => (id ? (await db.prepare('SELECT name FROM users WHERE id=?').get(id))?.name || '' : '')
// Change a variant's stock and record why. mode: 'add' | 'remove' | 'set'. Returns { before, after, change } or throws 'STOCK'.
async function moveStock(variantId, mode, amount, reason, { note = '', ref = '', userId = null, allowNegative = false } = {}) {
  const v = (await db.prepare('SELECT id, product_id, qty FROM variants WHERE id=?').get(variantId))
  if (!v) throw new Error('NOVARIANT')
  amount = Math.max(0, Math.floor(Number(amount)) || 0)
  const after = mode === 'set' ? amount : mode === 'remove' ? v.qty - amount : v.qty + amount
  if (after < 0 && !allowNegative) throw new Error('STOCK')
  const final = Math.min(1000000, Math.max(0, after)), change = final - v.qty
  if (change !== 0 || mode === 'set') {
    await db.prepare('UPDATE variants SET qty=? WHERE id=?').run(final, v.id)
    await db.prepare('INSERT INTO stock_moves(variant_id,product_id,change,qty_after,reason,note,ref,user_id,user_name) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(v.id, v.product_id, change, final, MOVE_REASONS.includes(reason) ? reason : 'correction', String(note || '').slice(0, 300), String(ref || '').slice(0, 60), userId, (await userName(userId)))
    await syncProduct(v.product_id)
  }
  return { before: v.qty, after: final, change }
}
for (const p of (await db.prepare('SELECT id,sku,price,mrp,qty FROM products WHERE id NOT IN (SELECT DISTINCT product_id FROM variants)').all()))
  await db.prepare("INSERT INTO variants(product_id,name,sku,mrp,price,qty,is_default) VALUES(?,?,?,?,?,?,1)").run(p.id, 'Standard', p.sku, p.mrp, p.price, p.qty)
await db.exec("UPDATE variants SET sku=(SELECT sku FROM products p WHERE p.id=variants.product_id) WHERE (sku IS NULL OR sku='') AND is_default=1")
// one-time consistency pass for the local file (on Supabase the migrated data is already in sync)
if (db.kind === 'sqlite') for (const { id } of (await db.prepare('SELECT id FROM products').all())) await syncProduct(id)

const vBody = (b) => ({ name: str(b.name, 80), sku: str(b.sku, 60), mrp: b.mrp ? Math.max(0, Math.floor(+b.mrp)) : null, price: Math.max(0, Math.floor(+b.price) || 0),
  qty: Math.min(100000, Math.max(0, Math.floor(+b.qty) || 0)), image: str(b.image, 80), attrs: JSON.stringify(Object.fromEntries(Object.entries(b.attrs || {}).slice(0, 10).map(([k, v]) => [str(k, 40), str(String(v), 60)]))), active: b.active === false || b.active === 0 ? 0 : 1 })
const pid = (req) => Number(req.params.id)
app.get('/api/admin/products/:id/variants', ...admin, wrap(async (req, res) => res.json((await db.prepare('SELECT * FROM variants WHERE product_id=? ORDER BY is_default DESC, id').all(pid(req))).map((v) => ({ ...v, attrs: JSON.parse(v.attrs || '{}') })))))
app.post('/api/admin/products/:id/variants', ...admin, wrap(async (req, res) => {
  const v = vBody(req.body)
  if (!v.name || !v.price) return res.status(400).json({ error: 'Name and selling price are required' })
  if (!(await db.prepare('SELECT 1 FROM products WHERE id=?').get(pid(req)))) return res.status(404).json({ error: 'Not found' })
  const axes = JSON.parse((await db.prepare('SELECT extra FROM products WHERE id=?').get(pid(req))).extra || '{}').axes || []
  const attrs = JSON.parse(v.attrs); for (const a of axes) if (!(a.name in attrs)) attrs[a.name] = ''
  const r = (await db.prepare('INSERT INTO variants(product_id,name,sku,mrp,price,qty,image,attrs,active) VALUES(?,?,?,?,?,0,?,?,?)').run(pid(req), v.name, v.sku, v.mrp, v.price, v.image, JSON.stringify(attrs), v.active))
  if (v.qty) (await moveStock(Number(r.lastInsertRowid), 'set', v.qty, 'opening', { userId: req.user.id, note: 'Variant created' }))
  await syncProduct(pid(req)); res.status(201).json({ id: Number(r.lastInsertRowid) })
}))
app.put('/api/admin/variants/:id', ...admin, wrap(async (req, res) => {
  const v = vBody(req.body), cur = (await db.prepare('SELECT * FROM variants WHERE id=?').get(pid(req)))
  if (!cur) return res.status(404).json({ error: 'Not found' })
  if (!v.name || !v.price) return res.status(400).json({ error: 'Name and selling price are required' })
  if (!v.active && (await db.prepare('SELECT COUNT(*) c FROM variants WHERE product_id=? AND active=1 AND id!=?').get(cur.product_id, cur.id)).c === 0) return res.status(409).json({ error: 'A product needs at least one active variant' })
  await db.prepare('UPDATE variants SET name=?,sku=?,mrp=?,price=?,image=?,attrs=?,active=? WHERE id=?').run(v.name, v.sku, v.mrp, v.price, v.image, v.attrs, v.active, cur.id)
  if (v.qty !== cur.qty) (await moveStock(cur.id, 'set', v.qty, 'correction', { userId: req.user.id, note: 'Edited on variant' }))
  await syncProduct(cur.product_id); res.json({ ok: true })
}))
app.delete('/api/admin/variants/:id', ...admin, wrap(async (req, res) => {
  const cur = (await db.prepare('SELECT * FROM variants WHERE id=?').get(pid(req)))
  if (!cur) return res.status(404).json({ error: 'Not found' })
  if ((await db.prepare('SELECT COUNT(*) c FROM variants WHERE product_id=?').get(cur.product_id)).c <= 1) return res.status(409).json({ error: "A product's last variant can't be deleted" })
  await db.prepare('DELETE FROM variants WHERE id=?').run(cur.id)
  if (cur.is_default) (await db.prepare('UPDATE variants SET is_default=1 WHERE id=(SELECT id FROM variants WHERE product_id=? ORDER BY id LIMIT 1)').run(cur.product_id))
  await syncProduct(cur.product_id); res.json({ ok: true })
}))
// option axes: every variant carries exactly one value per axis
// gallery: extra photos for the product page (the thumbnail lives in products.image)
app.post('/api/admin/products/:id/gallery', ...admin, wrap(async (req, res) => {
  const image = str(req.body.image, 300)
  if (!image) return res.status(400).json({ error: 'Upload an image first' })
  if (!(await db.prepare('SELECT 1 FROM products WHERE id=?').get(pid(req)))) return res.status(404).json({ error: 'Not found' })
  const n = (await db.prepare('SELECT COUNT(*) c FROM product_images WHERE product_id=?').get(pid(req))).c
  if (n >= 19) return res.status(409).json({ error: 'A product can hold up to 20 photos' })
  const r = (await db.prepare('INSERT INTO product_images(product_id,image,sort) VALUES(?,?,?)').run(pid(req), image, n))
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) })
}))
app.delete('/api/admin/products/:id/gallery/:gid', ...admin, wrap(async (req, res) => {
  const r = (await db.prepare('DELETE FROM product_images WHERE id=? AND product_id=?').run(Number(req.params.gid), pid(req)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
app.post('/api/admin/products/:id/axes', ...admin, wrap(async (req, res) => {
  const name = str(req.body.name, 40), first = str(req.body.first, 60)
  if (!name || !first) return res.status(400).json({ error: 'Name and first value are required' })
  const r = (await db.prepare('SELECT extra FROM products WHERE id=?').get(pid(req)))
  if (!r) return res.status(404).json({ error: 'Not found' })
  const ex = JSON.parse(r.extra || '{}'); ex.axes = ex.axes || []
  if (ex.axes.some((a) => a.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: 'That option already exists' })
  if (ex.axes.length >= 3) return res.status(400).json({ error: 'Up to 3 options per product' })
  ex.axes.push({ name, kind: 'text' })
  await db.prepare('UPDATE products SET extra=? WHERE id=?').run(JSON.stringify(ex), pid(req))
  for (const v of (await db.prepare('SELECT id,attrs FROM variants WHERE product_id=?').all(pid(req)))) { const a = JSON.parse(v.attrs || '{}'); a[name] = first; (await db.prepare('UPDATE variants SET attrs=? WHERE id=?').run(JSON.stringify(a), v.id)) }
  res.status(201).json({ ok: true })
}))
app.delete('/api/admin/products/:id/axes/:name', ...admin, wrap(async (req, res) => {
  const r = (await db.prepare('SELECT extra FROM products WHERE id=?').get(pid(req)))
  if (!r) return res.status(404).json({ error: 'Not found' })
  const ex = JSON.parse(r.extra || '{}'); ex.axes = (ex.axes || []).filter((a) => a.name !== req.params.name)
  await db.prepare('UPDATE products SET extra=? WHERE id=?').run(JSON.stringify(ex), pid(req))
  for (const v of (await db.prepare('SELECT id,attrs FROM variants WHERE product_id=?').all(pid(req)))) { const a = JSON.parse(v.attrs || '{}'); delete a[req.params.name]; (await db.prepare('UPDATE variants SET attrs=? WHERE id=?').run(JSON.stringify(a), v.id)) }
  res.json({ ok: true })
}))

/* ---------- brands, series, product details ---------- */
await db.exec(`CREATE TABLE IF NOT EXISTS brands(id INTEGER PRIMARY KEY, name TEXT UNIQUE, slug TEXT UNIQUE, visible INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS series(id INTEGER PRIMARY KEY, brand_id INTEGER REFERENCES brands(id) ON DELETE CASCADE, name TEXT, slug TEXT, visible INTEGER DEFAULT 1, UNIQUE(brand_id, slug))`)
if (!(await cols('products')).includes('extra')) await db.exec("ALTER TABLE products ADD COLUMN extra TEXT DEFAULT '{}'")
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const addBrand = db.prepare('INSERT OR IGNORE INTO brands(name,slug) VALUES(?,?)')
for (const { brand } of (await db.prepare("SELECT DISTINCT brand FROM products WHERE brand!=''").all())) (await addBrand.run(brand, slugify(brand)))

app.get('/api/admin/brands', ...admin, wrap(async (_, res) => res.json((await db.prepare(`SELECT b.*, (SELECT COUNT(*) FROM series s WHERE s.brand_id=b.id) series_count,
  (SELECT COUNT(*) FROM products p WHERE p.brand=b.name) products FROM brands b ORDER BY b.id`).all()))))
const brandBody = (b) => { const name = str(b.name, 60); return [name, slugify(str(b.slug, 60) || name), b.visible === false || b.visible === 0 ? 0 : 1] }
app.post('/api/admin/brands', ...admin, wrap(async (req, res) => {
  const [name, slug, vis] = brandBody(req.body)
  if (!name) return res.status(400).json({ error: 'Name is required' })
  try { res.status(201).json({ id: Number((await db.prepare('INSERT INTO brands(name,slug,visible) VALUES(?,?,?)').run(name, slug, vis)).lastInsertRowid) }) }
  catch { res.status(409).json({ error: 'A brand with that name or slug already exists' }) }
}))
app.put('/api/admin/brands/:id', ...admin, wrap(async (req, res) => {
  const [name, slug, vis] = brandBody(req.body)
  if (!name) return res.status(400).json({ error: 'Name is required' })
  const id = Number(req.params.id), old = (await db.prepare('SELECT name FROM brands WHERE id=?').get(id))
  if (!old) return res.status(404).json({ error: 'Not found' })
  try {
    await db.prepare('UPDATE brands SET name=?,slug=?,visible=? WHERE id=?').run(name, slug, vis, id)
    if (old.name !== name) (await db.prepare('UPDATE products SET brand=? WHERE brand=?').run(name, old.name))
    res.json({ ok: true })
  } catch { res.status(409).json({ error: 'A brand with that name or slug already exists' }) }
}))
app.delete('/api/admin/brands/:id', ...admin, wrap(async (req, res) => {
  const b = (await db.prepare('SELECT name FROM brands WHERE id=?').get(Number(req.params.id)))
  if (!b) return res.status(404).json({ error: 'Not found' })
  if ((await db.prepare('SELECT COUNT(*) c FROM products WHERE brand=?').get(b.name)).c) return res.status(409).json({ error: 'Move or delete this brand\'s products first' })
  await db.prepare('DELETE FROM brands WHERE id=?').run(Number(req.params.id)); res.json({ ok: true })
}))
app.get('/api/admin/brands/:id/series', ...admin, wrap(async (req, res) => res.json((await db.prepare('SELECT * FROM series WHERE brand_id=? ORDER BY id DESC').all(Number(req.params.id))))))
app.post('/api/admin/brands/:id/series', ...admin, wrap(async (req, res) => {
  const [name, slug, vis] = brandBody(req.body)
  if (!name) return res.status(400).json({ error: 'Name is required' })
  try { res.status(201).json({ id: Number((await db.prepare('INSERT INTO series(brand_id,name,slug,visible) VALUES(?,?,?,?)').run(Number(req.params.id), name, slug, vis)).lastInsertRowid) }) }
  catch { res.status(409).json({ error: 'A series with that slug already exists for this brand' }) }
}))
app.put('/api/admin/series/:id', ...admin, wrap(async (req, res) => {
  const [name, slug, vis] = brandBody(req.body)
  try { const r = (await db.prepare('UPDATE series SET name=?,slug=?,visible=? WHERE id=?').run(name, slug, vis, Number(req.params.id))); r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' }) }
  catch { res.status(409).json({ error: 'A series with that slug already exists for this brand' }) }
}))
app.delete('/api/admin/series/:id', ...admin, wrap(async (req, res) => { (await db.prepare('DELETE FROM series WHERE id=?').run(Number(req.params.id))); res.json({ ok: true }) }))

// full product record for the detail page: base fields + extras (subcategory, series, SEO, flags, stock status…)
const EXTRA_KEYS = ['subcategory', 'series', 'short_description', 'trending', 'best_seller', 'thumb_alt', 'stock_status', 'tags', 'dims', 'seo']
app.get('/api/admin/products/:id', ...admin, wrap(async (req, res) => {
  const r = (await db.prepare('SELECT * FROM products WHERE id=?').get(Number(req.params.id)))
  if (!r) return res.status(404).json({ error: 'Not found' })
  res.json({ ...(await toProduct(r)), extra: JSON.parse(r.extra || '{}'), created_at: r.created_at })
}))
app.patch('/api/admin/products/:id/extra', ...admin, wrap(async (req, res) => {
  const id = Number(req.params.id), r = (await db.prepare('SELECT extra FROM products WHERE id=?').get(id))
  if (!r) return res.status(404).json({ error: 'Not found' })
  const cur = JSON.parse(r.extra || '{}'), b = req.body || {}
  for (const k of EXTRA_KEYS) if (k in b) cur[k] = typeof b[k] === 'object' && b[k] !== null ? JSON.parse(JSON.stringify(b[k]).slice(0, 6000)) : typeof b[k] === 'string' ? b[k].slice(0, 2000) : !!b[k]
  if (b.specs && typeof b.specs === 'object' && !Array.isArray(b.specs)) {
    const sp = {}; for (const [k, v] of Object.entries(b.specs).slice(0, 40)) if (str(k, 60)) sp[str(k, 60)] = str(String(v), 200)
    await db.prepare('UPDATE products SET specs=? WHERE id=?').run(JSON.stringify(sp), id)
  }
  if ('featured' in b) (await db.prepare('UPDATE products SET featured=? WHERE id=?').run(b.featured ? 1 : 0, id))
  if ('is_new' in b) (await db.prepare('UPDATE products SET is_new=? WHERE id=?').run(b.is_new ? 1 : 0, id))
  if (['published', 'unlisted', 'draft'].includes(b.lifecycle)) (await db.prepare('UPDATE products SET lifecycle=? WHERE id=?').run(b.lifecycle, id))
  if (typeof b.image === 'string') (await db.prepare('UPDATE products SET image=? WHERE id=?').run(str(b.image, 80), id))
  const out = JSON.stringify(cur)
  if (out.length > 12000) return res.status(400).json({ error: 'Too much data' })
  await db.prepare('UPDATE products SET extra=? WHERE id=?').run(out, id)
  if (typeof b.slug === 'string' && slugify(b.slug)) {
    try { (await db.prepare('UPDATE products SET slug=? WHERE id=?').run(slugify(b.slug), id)) } catch { return res.status(409).json({ error: 'That slug is already used' }) }
  }
  res.json({ ok: true })
}))

/* ---------- operations: activity log, settings, shipping, backups, inventory, sessions ---------- */
await db.exec(`CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, user_id INTEGER, user_name TEXT, method TEXT, path TEXT, module TEXT, status INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS districts(id INTEGER PRIMARY KEY, name TEXT UNIQUE, slug TEXT, province TEXT, fee INTEGER, active INTEGER DEFAULT 1)`)
const getSetting = async (k, d = null) => { const r = (await db.prepare('SELECT value FROM settings WHERE key=?').get(k)); return r ? JSON.parse(r.value) : d }
const setSetting = async (k, v) => (await db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, JSON.stringify(v)))

const DISTRICTS = {
  Koshi: ['Bhojpur', 'Dhankuta', 'Ilam', 'Jhapa', 'Khotang', 'Morang', 'Okhaldhunga', 'Panchthar', 'Sankhuwasabha', 'Solukhumbu', 'Sunsari', 'Taplejung', 'Terhathum', 'Udayapur'],
  Madhesh: ['Bara', 'Dhanusha', 'Mahottari', 'Parsa', 'Rautahat', 'Saptari', 'Sarlahi', 'Siraha'],
  Bagmati: ['Bhaktapur', 'Chitwan', 'Dhading', 'Dolakha', 'Kathmandu', 'Kavrepalanchok', 'Lalitpur', 'Makwanpur', 'Nuwakot', 'Ramechhap', 'Rasuwa', 'Sindhuli', 'Sindhupalchok'],
  Gandaki: ['Baglung', 'Gorkha', 'Kaski', 'Lamjung', 'Manang', 'Mustang', 'Myagdi', 'Nawalpur', 'Parbat', 'Syangja', 'Tanahun'],
  Lumbini: ['Arghakhanchi', 'Banke', 'Bardiya', 'Dang', 'Gulmi', 'Kapilvastu', 'Palpa', 'Parasi', 'Pyuthan', 'Rolpa', 'Rukum East', 'Rupandehi'],
  Karnali: ['Dailekh', 'Dolpa', 'Humla', 'Jajarkot', 'Jumla', 'Kalikot', 'Mugu', 'Rukum West', 'Salyan', 'Surkhet'],
  Sudurpashchim: ['Achham', 'Baitadi', 'Bajhang', 'Bajura', 'Dadeldhura', 'Darchula', 'Doti', 'Kailali', 'Kanchanpur'],
}
if (!(await db.prepare('SELECT COUNT(*) c FROM districts').get()).c) {
  const ins = db.prepare('INSERT INTO districts(name,slug,province,fee) VALUES(?,?,?,?)')
  for (const [prov, list] of Object.entries(DISTRICTS)) for (const d of list) (await ins.run(d, slugify(d), prov, ['Karnali', 'Sudurpashchim'].includes(prov) ? 250 : 150))
}

app.get('/api/admin/activity', ...admin, wrap(async (req, res) => {
  const mod = str(req.query.module, 30)
  const rows = (await db.prepare(`SELECT * FROM activity ${mod ? 'WHERE module=?' : ''} ORDER BY id DESC LIMIT 200`).all(...(mod ? [mod] : [])))
  const total = (await db.prepare('SELECT COUNT(*) c, COUNT(DISTINCT user_id) u, SUM(status<400) ok, SUM(status>=400) bad FROM activity').get())
  const top = (await db.prepare('SELECT method||\' \'||module a, COUNT(*) n FROM activity GROUP BY a ORDER BY n DESC LIMIT 5').all())
  res.json({ rows, total, top })
}))

app.get('/api/admin/maintenance', ...admin, wrap(async (_, res) => res.json((await getSetting('maintenance', { on: false })))))
app.put('/api/admin/maintenance', ...admin, wrap(async (req, res) => {
  const v = { on: !!req.body.on, at: new Date().toISOString(), by: req.user.name }
  await setSetting('maintenance', v); res.json(v)
}))
app.get('/api/status', wrap(async (_, res) => res.json({ maintenance: !!(await getSetting('maintenance', { on: false })).on })))

app.get('/api/admin/districts', ...admin, wrap(async (_, res) => res.json((await db.prepare('SELECT * FROM districts ORDER BY name').all()))))
app.put('/api/admin/districts/:id', ...admin, wrap(async (req, res) => {
  const fee = Math.min(100000, Math.max(0, Math.floor(+req.body.fee) || 0))
  const r = (await db.prepare('UPDATE districts SET fee=?, active=? WHERE id=?').run(fee, req.body.active === false || req.body.active === 0 ? 0 : 1, pid(req)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
app.post('/api/admin/districts/bulk', ...admin, wrap(async (req, res) => {
  const fee = Math.min(100000, Math.max(0, Math.floor(+req.body.fee) || 0)), prov = str(req.body.province, 30)
  const r = prov ? (await db.prepare('UPDATE districts SET fee=? WHERE province=?').run(fee, prov)) : (await db.prepare('UPDATE districts SET fee=?').run(fee))
  res.json({ updated: r.changes })
}))

// SQLite snapshot backups (database only)
const BACKUPS = path.join(__dirname, 'backups')
try { fs.mkdirSync(BACKUPS, { recursive: true }) } catch { /* read-only disk (Vercel) */ }
const backupName = (n) => /^backup-[0-9TZ-]+\.db$/.test(n) ? n : null
app.get('/api/admin/backups', ...admin, wrap(async (_, res) => res.json((fs.existsSync(BACKUPS) ? fs.readdirSync(BACKUPS) : []).filter(backupName).sort().reverse().map((n) => ({ name: n, size: fs.statSync(path.join(BACKUPS, n)).size, created: fs.statSync(path.join(BACKUPS, n)).mtime })))))
app.post('/api/admin/backups', ...admin, wrap(async (req, res) => {
  if (db.kind === 'pg') return res.status(400).json({ error: 'The store now runs on Supabase. Backups are taken automatically there (Supabase dashboard › Database › Backups).' })
  const name = 'backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.db'
  await db.exec(`VACUUM INTO '${path.join(BACKUPS, name).replace(/'/g, "''")}'`)
  res.status(201).json({ name })
}))
app.get('/api/admin/backups/:name', ...admin, wrap(async (req, res) => { const n = backupName(req.params.name); if (!n || !fs.existsSync(path.join(BACKUPS, n))) return res.status(404).json({ error: 'Not found' }); res.download(path.join(BACKUPS, n)) }))
app.delete('/api/admin/backups/:name', ...admin, wrap(async (req, res) => { const n = backupName(req.params.name); if (!n) return res.status(400).json({ error: 'Bad name' }); fs.rmSync(path.join(BACKUPS, n), { force: true }); res.json({ ok: true }) }))

app.get('/api/admin/inventory', ...admin, wrap(async (_, res) => res.json((await db.prepare(`SELECT v.id, v.product_id, v.name variant, v.sku, v.qty, v.active, v.price, v.mrp, v.cost, v.low_at, v.location, v.image vimage,
    p.name product, p.lifecycle, p.category, p.brand, p.image,
    (SELECT COUNT(*) FROM variants x WHERE x.product_id=v.product_id) nvariants,
    COALESCE((SELECT SUM(i.qty) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.variant_id=v.id AND o.status!='cancelled' AND o.created_at >= datetime('now','-30 days')),0) sold30,
    (SELECT MAX(created_at) FROM stock_moves m WHERE m.variant_id=v.id) last_move
  FROM variants v JOIN products p ON p.id=v.product_id ORDER BY p.name, v.id`).all()))))
const invErr = (res, e) => (e.message === 'STOCK' ? res.status(409).json({ error: "That would take stock below zero. Use “Set to” if you've counted the real amount." }) : e.message === 'NOVARIANT' ? res.status(404).json({ error: 'That item no longer exists' }) : (() => { throw e })())
app.post('/api/admin/inventory/adjust', ...admin, wrap(async (req, res) => {
  const b = req.body || {}, mode = ['add', 'remove', 'set'].includes(b.mode) ? b.mode : null
  if (!mode) return res.status(400).json({ error: 'Choose add, remove or set' })
  if (!MOVE_REASONS.includes(b.reason) || b.reason === 'sale' || b.reason === 'opening') return res.status(400).json({ error: 'Choose a reason for this change' })
  const qty = Math.floor(Number(b.qty))
  if (!(qty >= 0 && qty <= 1000000) || (mode !== 'set' && qty === 0)) return res.status(400).json({ error: 'Enter a quantity' })
  try { res.json(await db.tx(() => moveStock(Number(b.variant_id), mode, qty, b.reason, { note: str(b.note, 300), ref: str(b.ref, 60), userId: req.user.id }))) } catch (e) { invErr(res, e) }
}))
// several lines at once: receiving a delivery, a stocktake, or a CSV import (matched by variant id or SKU)
app.post('/api/admin/inventory/bulk', ...admin, wrap(async (req, res) => {
  const b = req.body || {}, mode = ['add', 'remove', 'set'].includes(b.mode) ? b.mode : 'add', reason = MOVE_REASONS.includes(b.reason) && !['sale', 'opening'].includes(b.reason) ? b.reason : (mode === 'set' ? 'stocktake' : 'received')
  const items = Array.isArray(b.items) ? b.items.slice(0, 2000) : []
  if (!items.length) return res.status(400).json({ error: 'Nothing to update' })
  const bySku = db.prepare('SELECT id FROM variants WHERE sku=? AND sku!=\'\'')
  const results = [], failed = []
  const ROLLBACK = new Error('ROLLBACK')
  try {
    await db.tx(async () => {
      for (const [i, it] of items.entries()) {
        const vid = it.variant_id ? Number(it.variant_id) : it.sku ? (await bySku.get(str(String(it.sku), 60)))?.id : null
        const qty = Math.floor(Number(it.qty))
        if (!vid) { failed.push({ row: i + 1, sku: it.sku || '', error: 'No item with that SKU' }); continue }
        if (!(qty >= 0 && qty <= 1000000)) { failed.push({ row: i + 1, sku: it.sku || '', error: 'Quantity must be a whole number, 0 or more' }); continue }
        const extra = {}
        if (it.cost !== undefined && it.cost !== '') extra.cost = Math.max(0, Math.floor(Number(it.cost)) || 0)
        if (it.low_at !== undefined && it.low_at !== '') extra.low_at = Math.max(0, Math.floor(Number(it.low_at)) || 0)
        if (it.location !== undefined) extra.location = str(String(it.location), 60)
        for (const [k, v] of Object.entries(extra)) await db.prepare(`UPDATE variants SET ${k}=? WHERE id=?`).run(v, vid)
        try { results.push({ row: i + 1, variant_id: vid, ...(await moveStock(vid, mode, qty, reason, { note: str(b.note, 300), ref: str(b.ref, 60), userId: req.user.id })) }) } catch (e) { failed.push({ row: i + 1, sku: it.sku || '', error: e.message === 'STOCK' ? 'Would go below zero' : 'Item not found' }) }
      }
      if (failed.length && b.atomic !== false) throw ROLLBACK
    })
  } catch (e) {
    if (e !== ROLLBACK) throw e
    return res.status(400).json({ error: `${failed.length} line${failed.length > 1 ? 's' : ''} couldn't be applied, so nothing was changed.`, failed })
  }
  res.json({ updated: results.length, failed, results })
}))
app.patch('/api/admin/inventory/:id', ...admin, wrap(async (req, res) => {
  const v = (await db.prepare('SELECT * FROM variants WHERE id=?').get(Number(req.params.id)))
  if (!v) return res.status(404).json({ error: 'Not found' })
  const b = req.body || {}
  const low = b.low_at === undefined ? v.low_at : Math.min(100000, Math.max(0, Math.floor(Number(b.low_at)) || 0))
  const cost = b.cost === undefined ? v.cost : b.cost === '' || b.cost === null ? null : Math.max(0, Math.floor(Number(b.cost)) || 0)
  const loc = b.location === undefined ? v.location : str(b.location, 60)
  const sku = b.sku === undefined ? v.sku : str(b.sku, 60)
  if (sku && (await db.prepare('SELECT 1 FROM variants WHERE sku=? AND id!=?').get(sku, v.id))) return res.status(409).json({ error: 'Another item already uses that SKU' })
  await db.prepare('UPDATE variants SET low_at=?, cost=?, location=?, sku=? WHERE id=?').run(low, cost, loc, sku, v.id)
  res.json((await db.prepare('SELECT id, low_at, cost, location, sku FROM variants WHERE id=?').get(v.id)))
}))
app.get('/api/admin/inventory/moves', ...admin, wrap(async (req, res) => {
  const where = [], args = []
  if (req.query.variant_id) { where.push('m.variant_id=?'); args.push(Number(req.query.variant_id)) }
  if (req.query.product_id) { where.push('m.product_id=?'); args.push(Number(req.query.product_id)) }
  if (MOVE_REASONS.includes(req.query.reason)) { where.push('m.reason=?'); args.push(req.query.reason) }
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '')) { where.push('date(m.created_at)>=?'); args.push(req.query.from) }
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '')) { where.push('date(m.created_at)<=?'); args.push(req.query.to) }
  const limit = Math.min(2000, Math.max(1, Number(req.query.limit) || 500))
  res.json((await db.prepare(`SELECT m.*, COALESCE(p.name, '(deleted product)') product, COALESCE(v.name, '') variant, COALESCE(v.sku, '') sku FROM stock_moves m
    LEFT JOIN variants v ON v.id=m.variant_id LEFT JOIN products p ON p.id=m.product_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY m.id DESC LIMIT ${limit}`).all(...args)))
}))

// checkout sessions & carts, reconstructed from funnel events and orders
app.get('/api/admin/sessions', ...admin, wrap(async (_, res) => res.json((await db.prepare(`SELECT e.sid, MIN(e.created_at) created, MAX(e.created_at) last,
  SUM(e.type='cart') carts, SUM(e.type='checkout') checkouts, SUM(e.type='payment') payments,
  (SELECT id FROM orders o WHERE o.sid=e.sid LIMIT 1) order_id, (SELECT total FROM orders o WHERE o.sid=e.sid LIMIT 1) total, (SELECT name FROM orders o WHERE o.sid=e.sid LIMIT 1) customer
  FROM events e WHERE e.sid!='' GROUP BY e.sid ORDER BY last DESC LIMIT 300`).all()))))

// small allow-listed settings blobs edited from the admin
const SETTING_KEYS = ['site_seo', 'social']
app.get('/api/admin/settings/:key', ...admin, wrap(async (req, res) => SETTING_KEYS.includes(req.params.key) ? res.json((await getSetting(req.params.key, {}))) : res.status(404).json({ error: 'Unknown setting' })))
app.put('/api/admin/settings/:key', ...admin, wrap(async (req, res) => {
  if (!SETTING_KEYS.includes(req.params.key)) return res.status(404).json({ error: 'Unknown setting' })
  const v = Object.fromEntries(Object.entries(req.body || {}).slice(0, 20).map(([k, x]) => [str(k, 40), str(String(x ?? ''), 500)]))
  await setSetting(req.params.key, v); res.json(v)
}))
// which environment keys are configured (never their values)
app.get('/api/admin/env', ...admin, wrap(async (_, res) => res.json(['JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'PORT'].map((k) => ({ key: k, set: !!process.env[k] })))))

app.post('/api/auth/password', auth(), wrap(async (req, res) => {
  const u = (await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)), next = req.body.next
  if (!u || typeof req.body.current !== 'string' || !bcrypt.compareSync(req.body.current, u.password)) return res.status(400).json({ error: 'Current password is wrong' })
  if (typeof next !== 'string' || next.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' })
  await db.prepare('UPDATE users SET password=? WHERE id=?').run(bcrypt.hashSync(next, 10), u.id)
  res.json({ ok: true })
}))


// ---- Pages CMS: per-page meta + toggleable sections (stored in settings as page:<name>) ----
// ---- Contact messages (storefront Contact form → Admin › Support › Feedback) ----
await db.exec(`CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT DEFAULT '', body TEXT, status TEXT DEFAULT 'new', ip TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
const msgHits = new Map()
app.post('/api/messages', wrap(async (req, res) => {
  const b = req.body || {}
  if (b.website) return res.status(201).json({ ok: true }) // honeypot: bots fill hidden fields
  const name = String(b.name || '').trim().slice(0, 100), email = String(b.email || '').trim().slice(0, 160)
  const phone = String(b.phone || '').trim().slice(0, 30), body = String(b.message || '').trim().slice(0, 4000)
  if (!name || !body) return res.status(400).json({ error: 'Please fill in your name and message' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address' })
  const k = req.ip, now = Date.now(), a = (msgHits.get(k) || []).filter((t) => now - t < 10 * 60000)
  if (a.length >= 5) return res.status(429).json({ error: 'Too many messages. Please try again in a few minutes.' })
  a.push(now); msgHits.set(k, a)
  await db.prepare('INSERT INTO messages(name,email,phone,body,ip) VALUES(?,?,?,?,?)').run(name, email, phone, body, k || '')
  res.status(201).json({ ok: true })
}))
app.get('/api/admin/messages', ...admin, wrap(async (req, res) => {
  res.json((await db.prepare('SELECT id,name,email,phone,body,status,created_at FROM messages ORDER BY id DESC LIMIT 500').all()))
}))
app.put('/api/admin/messages/:id', ...admin, wrap(async (req, res) => {
  const st = req.body?.status
  if (!['new', 'reviewed'].includes(st)) return res.status(400).json({ error: 'Invalid status' })
  const r = (await db.prepare('UPDATE messages SET status=? WHERE id=?').run(st, Number(req.params.id)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
app.delete('/api/admin/messages/:id', ...admin, wrap(async (req, res) => {
  const r = (await db.prepare('DELETE FROM messages WHERE id=?').run(Number(req.params.id)))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))

const CMS_PAGES = ['home', 'about', 'faq', 'contact', 'blogs', 'privacy', 'terms', 'returns', 'header', 'footer']
const SECTION_KEY = /^[a-z][a-z0-9_]{1,30}$/
const pageCache = new Map()
const cleanData = (d) => Object.fromEntries(Object.entries(d && typeof d === 'object' ? d : {}).slice(0, 30)
  .filter(([k]) => SECTION_KEY.test(k)).map(([k, v]) => [k, str(String(v ?? ''), 20000)]))
const pageOk = (req, res) => (CMS_PAGES.includes(req.params.page) ? true : (res.status(404).json({ error: 'Unknown page' }), false))
const getPage = async (p) => (await getSetting('page:' + p, { meta: { title: '', seo_id: null }, sections: {} }))
app.get('/api/pages/:page', wrap(async (req, res) => {
  if (!pageOk(req, res)) return
  if (!pageCache.has(req.params.page)) {
    const pg = (await getPage(req.params.page))
    pageCache.set(req.params.page, { title: pg.meta.title, sections: Object.fromEntries(Object.entries(pg.sections).filter(([, v]) => v.enabled).map(([k, v]) => [k, v.data])) })
  }
  res.set('Cache-Control', 'no-cache').json(pageCache.get(req.params.page))
}))
app.get('/api/social', wrap(async (_, res) => res.json(await getSetting('social', {}))))
app.get('/api/admin/pages/:page', ...admin, wrap(async (req, res) => { if (pageOk(req, res)) res.json((await getPage(req.params.page))) }))
app.put('/api/admin/pages/:page/meta', ...admin, wrap(async (req, res) => {
  if (!pageOk(req, res)) return
  const pg = (await getPage(req.params.page))
  const sid = req.body?.seo_id == null || req.body.seo_id === '' ? null : Number(req.body.seo_id)
  if (sid !== null && !(await db.prepare("SELECT 1 FROM content WHERE id=? AND kind='seo'").get(sid))) return res.status(400).json({ error: 'That SEO entry no longer exists' })
  pg.meta = { title: str(req.body?.title, 160), seo_id: sid }
  await setSetting('page:' + req.params.page, pg); pageCache.delete(req.params.page); res.json(pg)
}))
app.put('/api/admin/pages/:page/sections/:key', ...admin, wrap(async (req, res) => {
  if (!pageOk(req, res)) return
  if (!SECTION_KEY.test(req.params.key)) return res.status(400).json({ error: 'Bad section key' })
  const pg = (await getPage(req.params.page)), prev = pg.sections[req.params.key] || {}
  pg.sections[req.params.key] = { enabled: req.body?.enabled === undefined ? (prev.enabled ?? true) : !!req.body.enabled, data: req.body?.data ? cleanData(req.body.data) : (prev.data || {}) }
  await setSetting('page:' + req.params.page, pg); pageCache.delete(req.params.page); res.json(pg)
}))
app.delete('/api/admin/pages/:page/sections/:key', ...admin, wrap(async (req, res) => {
  if (!pageOk(req, res)) return
  const pg = (await getPage(req.params.page)); delete pg.sections[req.params.key]
  await setSetting('page:' + req.params.page, pg); pageCache.delete(req.params.page); res.json(pg)
}))
app.post('/api/admin/pages/purge', ...admin, (_, res) => { const n = pageCache.size; pageCache.clear(); res.json({ purged: n }) })
// ---- generic admin records (categories, tags, banners, deals, promotions, …) ----
await db.exec(`CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY, kind TEXT, data TEXT DEFAULT '{}', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
if (!(await cols('users')).includes('status')) await db.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'")
if (!(await cols('users')).includes('role_id')) await db.exec('ALTER TABLE users ADD COLUMN role_id INTEGER')
if (!(await cols('users')).includes('phone')) await db.exec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''")
if (!(await cols('orders')).includes('discount')) await db.exec('ALTER TABLE orders ADD COLUMN discount INTEGER DEFAULT 0')
if (!(await cols('orders')).includes('coupon')) await db.exec("ALTER TABLE orders ADD COLUMN coupon TEXT DEFAULT ''")
const RSPEC = {
  categories: { req: ['name'], f: { name: 's', slug: 'slug', children: 's', sort: 'n', visible: 'b' } },
  tags: { req: ['name'], f: { name: 's', slug: 'slug', color: 's', description: 't' } },
  banners: { req: ['title', 'image'], f: { title: 's', kicker: 's', cta: 's', link: 's', image: 's', placement: 's', sub: 's', price: 'n', mrp: 'n', theme: 's', start: 'd', end: 'd', sort: 'n', active: 'b' } },
  placements: { req: ['name', 'key'], f: { name: 's', key: 'key', layout: 's', page: 's', max: 'n', dims: 's', active: 'b' } },
  campaigns: { req: ['name'], f: { name: 's', placement: 's', start: 'd', end: 'd', budget: 'n', notes: 't', active: 'b' } },
  deals: { req: ['name', 'percent'], f: { name: 's', percent: 'n', target: 's', value: 's', start: 'd', end: 'd', active: 'b' } },
  promotions: { req: ['code', 'value'], f: { code: 'code', type: 's', value: 'n', min: 'n', max_uses: 'n', start: 'd', end: 'd', active: 'b', auto: 'b' } },
  emi_banks: { req: ['name'], f: { name: 's', rate: 'n', tenures: 's', min: 'n', active: 'b' } },
  nav: { req: ['label', 'url'], f: { label: 's', url: 's', sort: 'n', active: 'b' } },
  newsletter: { req: ['subject'], f: { subject: 's', body: 't', audience: 's', status: 's' } },
  roles: { req: ['name'], f: { name: 's', description: 't', permissions: 'a' } },
}
const rclean = (kind, b, prev = {}) => {
  const spec = RSPEC[kind], out = { ...prev }
  for (const [k, t] of Object.entries(spec.f)) {
    if (!b || !(k in b)) continue
    const v = b[k]
    out[k] = t === 's' ? str(v, 300) : t === 't' ? str(v, 20000)
      : t === 'n' ? (v === '' || v == null ? null : Math.round(Number(v) * 100) / 100 || 0)
        : t === 'b' ? !!v : t === 'd' ? (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')
          : t === 'key' ? str(v, 60).toLowerCase().replace(/[^a-z0-9_-]+/g, '_') : t === 'slug' ? slugify(str(v, 80)) : t === 'code' ? str(v, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
            : Array.isArray(v) ? v.slice(0, 50).map((x) => str(x, 60)).filter(Boolean) : []
  }
  if (spec.f.slug === 'slug' && !out.slug && out.name) out.slug = slugify(out.name)
  return out
}
const rowOut = (r) => ({ id: r.id, ...JSON.parse(r.data || '{}'), created_at: r.created_at, updated_at: r.updated_at })
const recs = async (kind) => (await db.prepare('SELECT * FROM records WHERE kind=? ORDER BY id').all(kind)).map(rowOut)
const rkind = (req, res, next) => (RSPEC[req.params.kind] ? next() : res.status(404).json({ error: 'Unknown record type' }))
const today = () => new Date().toISOString().slice(0, 10)
const live = (x) => x.active !== false && (!x.start || x.start <= today()) && (!x.end || x.end >= today())
if (!(await recs('placements')).length) for (const [name, key, layout, max] of [['Homepage Hero Slider', 'home_hero', 'Full Slider', 4], ['Homepage Category Tiles', 'home_categories', 'Inline Card', 6], ['Homepage Deal Strip', 'home_deals', 'Inline Card', 1]])
  await db.prepare("INSERT INTO records(kind,data) VALUES('placements',?)").run(JSON.stringify({ name, key, layout, page: '/', max, dims: '', active: true }))
async function dealPct(p) { return dealPctFrom(await recs('deals'), p) }
function dealPctFrom(deals, p) {
  let best = 0
  for (const d of deals) {
    if (!live(d) || !(d.percent > 0 && d.percent < 100)) continue
    const v = (d.value || '').toLowerCase()
    const hit = d.target === 'all' || (d.target === 'brand' && (p.brand || '').toLowerCase() === v) || (d.target === 'category' && (p.category || '').toLowerCase() === v)
      || (d.target === 'product' && (String(p.id) === v || (p.slug || '').toLowerCase() === v))
    if (hit) best = Math.max(best, d.percent)
  }
  return best
}
const promoLabel = (x) => (x.type === 'fixed' ? `Rs. ${Number(x.value).toLocaleString('en-IN')} off` : `${x.value}% off`)
async function promoFor(code, subtotal) {
  code = str(code, 40).toUpperCase()
  const amt = (x) => Math.min(subtotal, Math.round(x.type === 'fixed' ? x.value : (subtotal * Math.min(100, x.value)) / 100))
  const all = (await recs('promotions'))
  if (code) {
    const x = all.find((y) => y.code === code && !y.auto)
    if (!x || !live(x)) return { error: 'That coupon code is not valid' }
    if (x.max_uses && (x.used || 0) >= x.max_uses) return { error: 'That coupon has been fully used' }
    if (subtotal < (x.min || 0)) return { error: `This coupon needs an order of at least Rs. ${Number(x.min).toLocaleString('en-IN')}` }
    return { id: x.id, code: x.code, discount: amt(x), label: promoLabel(x) }
  }
  const autos = all.filter((y) => y.auto && live(y) && (!y.max_uses || (y.used || 0) < y.max_uses) && subtotal >= (y.min || 0)).sort((a, b) => amt(b) - amt(a))
  return autos[0] ? { id: autos[0].id, code: autos[0].code, discount: amt(autos[0]), auto: true, label: promoLabel(autos[0]) } : {}
}
async function bumpPromo(id) {
  const r = (await db.prepare('SELECT * FROM records WHERE id=?').get(id)); if (!r) return
  const d = JSON.parse(r.data); d.used = (d.used || 0) + 1
  await db.prepare('UPDATE records SET data=? WHERE id=?').run(JSON.stringify(d), id)
}
const validRole = async (v) => { if (v === null || v === undefined || v === '') return null; const r = (await db.prepare("SELECT id FROM records WHERE id=? AND kind='roles'").get(Number(v))); return r ? r.id : false }
const missing = (k, d) => RSPEC[k].req.filter((f) => d[f] === undefined || d[f] === '' || d[f] === null)
app.get('/api/admin/records/:kind', ...admin, rkind, wrap(async (req, res) => res.json((await recs(req.params.kind)))))
app.post('/api/admin/records/:kind', ...admin, rkind, wrap(async (req, res) => {
  const k = req.params.kind, d = rclean(k, req.body)
  if (k === 'roles') d.permissions = (d.permissions || []).filter((x) => PERM_KEYS.includes(x))
  const miss = missing(k, d)
  if (miss.length) return res.status(400).json({ error: `Please fill in: ${miss.join(', ')}` })
  if (k === 'promotions' && (await recs(k)).some((x) => x.code === d.code)) return res.status(409).json({ error: 'That code already exists' })
  if (k === 'promotions') d.used = 0
  if (['categories', 'tags'].includes(k) && (await recs(k)).some((x) => x.slug === d.slug)) return res.status(409).json({ error: 'An item with that slug already exists' })
  if (k === 'placements' && (await recs(k)).some((x) => x.key === d.key)) return res.status(409).json({ error: 'A placement with that key already exists' })
  const r = (await db.prepare('INSERT INTO records(kind,data) VALUES(?,?)').run(k, JSON.stringify(d)))
  res.status(201).json(rowOut((await db.prepare('SELECT * FROM records WHERE id=?').get(r.lastInsertRowid))))
}))
app.put('/api/admin/records/:kind/:id', ...admin, rkind, wrap(async (req, res) => {
  const k = req.params.kind, r = (await db.prepare('SELECT * FROM records WHERE id=? AND kind=?').get(Number(req.params.id), k))
  if (!r) return res.status(404).json({ error: 'Not found' })
  const d = rclean(k, req.body, JSON.parse(r.data))
  if (k === 'roles') d.permissions = (d.permissions || []).filter((x) => PERM_KEYS.includes(x))
  const miss = missing(k, d)
  if (miss.length) return res.status(400).json({ error: `Please fill in: ${miss.join(', ')}` })
  if (k === 'promotions' && (await recs(k)).some((x) => x.code === d.code && x.id !== r.id)) return res.status(409).json({ error: 'That code already exists' })
  if (['categories', 'tags'].includes(k) && (await recs(k)).some((x) => x.slug === d.slug && x.id !== r.id)) return res.status(409).json({ error: 'An item with that slug already exists' })
  await db.prepare('UPDATE records SET data=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(JSON.stringify(d), r.id)
  res.json(rowOut((await db.prepare('SELECT * FROM records WHERE id=?').get(r.id))))
}))
app.delete('/api/admin/records/:kind/:id', ...admin, rkind, wrap(async (req, res) => {
  if (req.params.kind === 'roles') { const n = (await db.prepare('SELECT COUNT(*) n FROM users WHERE role_id=?').get(Number(req.params.id))).n; if (n) return res.status(409).json({ error: `${n} team member${n > 1 ? 's use' : ' uses'} this role. Move them to another role first.` }) }
  const r = (await db.prepare('DELETE FROM records WHERE id=? AND kind=?').run(Number(req.params.id), req.params.kind))
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Not found' })
}))
// public, read-only views the storefront needs
app.get('/api/records/banners', wrap(async (_, res) => {
  const off = new Set((await recs('placements')).filter((p) => p.active === false).map((p) => p.key))
  res.set('Cache-Control', 'no-cache').json((await recs('banners')).filter((b) => live(b) && !off.has(b.placement || 'home_hero')).sort((a, b) => (a.sort || 0) - (b.sort || 0))
    .map(({ title, kicker, cta, link, image, placement, sub, price, mrp, theme }) => ({ title, kicker, cta, link, image, sub, price, mrp, theme, placement: placement || 'home_hero' })))
}))
app.get('/api/records/nav', wrap(async (_, res) => res.json((await recs('nav')).filter((n) => n.active !== false).sort((a, b) => (a.sort || 0) - (b.sort || 0)).map(({ label, url }) => ({ label, url })))))
app.get('/api/records/categories', wrap(async (_, res) => res.json((await recs('categories')).map(({ name, slug, children, sort, visible }) => ({ name, slug, children, sort, visible })))))
app.get('/api/records/emi', wrap(async (_, res) => res.json((await recs('emi_banks')).filter((b) => b.active !== false).map(({ name, rate, tenures, min }) => ({ name, rate, tenures, min })))))
app.post('/api/promo/check', limit, wrap(async (req, res) => {
  const subtotal = Math.max(0, Math.floor(Number(req.body?.subtotal)) || 0), p = (await promoFor(req.body?.code, subtotal))
  p.error ? res.status(400).json({ error: p.error }) : res.json({ code: p.code || '', discount: p.discount || 0, label: p.label || '', auto: !!p.auto })
}))
// users & team
const userOut = async (id) => (await db.prepare('SELECT id,name,email,role,status,phone,role_id,created_at FROM users WHERE id=?').get(id))
app.post('/api/admin/users', ...admin, wrap(async (req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), pw = req.body.password, role = req.body.role === 'admin' ? 'admin' : 'customer'
  if (role === 'admin' && !can(req.perms, 'settings')) return res.status(403).json({ error: 'Only people with Settings access can create admins' })
  const roleId = role === 'admin' ? (await validRole(req.body.role_id)) : null
  if (roleId === false) return res.status(400).json({ error: 'That role no longer exists' })
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || typeof pw !== 'string' || pw.length < 8) return res.status(400).json({ error: 'Name, a valid email and a password of 8+ characters are required' })
  if ((await db.prepare('SELECT 1 FROM users WHERE email=?').get(email))) return res.status(409).json({ error: 'That email is already registered' })
  const r = (await db.prepare('INSERT INTO users(name,email,password,role,phone,role_id) VALUES(?,?,?,?,?,?)').run(name, email, bcrypt.hashSync(pw, 10), role, str(req.body.phone, 20), roleId))
  res.status(201).json((await userOut(r.lastInsertRowid)))
}))
app.post('/api/admin/team', ...admin, wrap(async (req, res) => {
  const u = (await db.prepare('SELECT * FROM users WHERE email=?').get(str(req.body.email, 120).toLowerCase()))
  if (!u) return res.status(404).json({ error: 'No account uses that email. Create it with “New User” on the Users page first.' })
  const roleId = (await validRole(req.body.role_id))
  if (roleId === false) return res.status(400).json({ error: 'That role no longer exists' })
  await db.prepare("UPDATE users SET role='admin', role_id=? WHERE id=?").run(roleId, u.id); res.json((await userOut(u.id)))
}))
app.patch('/api/admin/users/:id', ...admin, wrap(async (req, res) => {
  const id = Number(req.params.id), u = (await db.prepare('SELECT * FROM users WHERE id=?').get(id))
  if (!u) return res.status(404).json({ error: 'Not found' })
  if (id === req.user.id && (req.body.role === 'customer' || req.body.status === 'banned')) return res.status(400).json({ error: "You can't remove your own admin access or suspend yourself" })
  const role = ['admin', 'customer'].includes(req.body.role) ? req.body.role : u.role, status = ['active', 'banned'].includes(req.body.status) ? req.body.status : u.status
  let roleId = 'role_id' in req.body ? (await validRole(req.body.role_id)) : u.role_id
  if (roleId === false) return res.status(400).json({ error: 'That role no longer exists' })
  if (role !== 'admin') roleId = null
  const touchesAdmin = u.role === 'admin' || role === 'admin'
  if (touchesAdmin && !can(req.perms, 'settings')) return res.status(403).json({ error: 'Only people with Settings access can change team members' })
  if (id === req.user.id && roleId !== u.role_id) return res.status(400).json({ error: "You can't change your own role" })
  const isFull = (x) => x.role === 'admin' && x.status !== 'banned' && !x.role_id
  if (isFull(u) && !isFull({ role, status, role_id: roleId }) && (await db.prepare("SELECT COUNT(*) n FROM users WHERE role='admin' AND status!='banned' AND role_id IS NULL").get()).n <= 1) return res.status(400).json({ error: 'There must be at least one active full admin' })
  await db.prepare('UPDATE users SET role=?, status=?, role_id=?, name=?, phone=? WHERE id=?').run(role, status, roleId, str(req.body.name, 80) || u.name, req.body.phone !== undefined ? str(req.body.phone, 20) : u.phone, id)
  res.json((await userOut(id)))
}))
// manual order placed by an admin (phone or walk-in customer)
app.post('/api/admin/orders', ...admin, wrap(async (req, res) => (await createOrder({ ...req.body, __by: req.user.id }, null, res))))

app.use('/api', (_, res) => res.status(404).json({ error: 'Not found' }))
if (!ON_VERCEL) app.listen(PORT, '127.0.0.1', () => console.log(`API on http://127.0.0.1:${PORT}`))
export default app // Vercel serverless entry (api/index.js)
