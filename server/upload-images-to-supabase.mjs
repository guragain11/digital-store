// Copy every image in server/uploads to Supabase Storage (public bucket "uploads"),
// so the site keeps showing product photos when it runs on Vercel.
// Needs in server/.env:  SUPABASE_URL=https://<project-ref>.supabase.co
//                        SUPABASE_SERVICE_ROLE_KEY=<secret key from Project Settings > API Keys>
// Safe to run again: files already in the bucket are skipped.
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { supabaseEnv } from './db.js'

const dir = path.dirname(fileURLToPath(import.meta.url))
if (fs.existsSync(path.join(dir, '.env'))) process.loadEnvFile(path.join(dir, '.env'))
supabaseEnv()
const URL_ = (process.env.SUPABASE_URL || '').replace(/\/+$/, ''), KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!URL_ || !KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env first.'); process.exit(1) }
const BUCKET = 'uploads', H = { authorization: 'Bearer ' + KEY, apikey: KEY }
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

// public bucket, images only, 5 MB each (same rules as the upload API)
const mk = await fetch(`${URL_}/storage/v1/bucket`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' },
  body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: Object.values(MIME) }) })
if (!mk.ok) {
  const t = await mk.text()
  if (!/already exists|Duplicate/i.test(t)) { console.error('Could not create the bucket:', mk.status, t); process.exit(1) }
}

// names already uploaded
const have = new Set()
for (let offset = 0; ; offset += 1000) {
  const r = await fetch(`${URL_}/storage/v1/object/list/${BUCKET}`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000, offset }) })
  const page = await r.json(); if (!Array.isArray(page)) { console.error('Could not list the bucket:', page); process.exit(1) }
  page.forEach((o) => have.add(o.name)); if (page.length < 1000) break
}

const files = fs.readdirSync(path.join(dir, 'uploads')).filter((n) => MIME[n.split('.').pop().toLowerCase()])
const todo = files.filter((n) => !have.has(n))
console.log(`${files.length} images, ${files.length - todo.length} already in Supabase, uploading ${todo.length}`)
let done = 0, failed = 0
const worker = async () => {
  for (let n; (n = todo.shift()); ) {
    const r = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${n}`, { method: 'POST',
      headers: { ...H, 'content-type': MIME[n.split('.').pop().toLowerCase()], 'cache-control': '604800' }, body: fs.readFileSync(path.join(dir, 'uploads', n)) })
    if (r.ok) done++; else { failed++; console.error('  failed', n, r.status, (await r.text()).slice(0, 120)) }
    if ((done + failed) % 50 === 0) console.log(`  ${done + failed} …`)
  }
}
await Promise.all(Array.from({ length: 6 }, worker))
console.log(`Uploaded ${done}${failed ? `, ${failed} failed (run again to retry)` : ''}.`)
process.exit(failed ? 1 : 0)
