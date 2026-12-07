// Make smaller copies of every product image and put them in Supabase Storage:
//   uploads/w500/<name>   for product cards and thumbnails
//   uploads/w1000/<name>  for the product page and banners
// The original stays at uploads/<name>. Safe to run again: copies already in the bucket are skipped.
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server/.env).
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { supabaseEnv } from './db.js'
import { SIZES, resizeImage } from './images.js'

const dir = path.dirname(fileURLToPath(import.meta.url))
if (fs.existsSync(path.join(dir, '.env'))) process.loadEnvFile(path.join(dir, '.env'))
supabaseEnv()
const URL_ = (process.env.SUPABASE_URL || '').replace(/\/+$/, ''), KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!URL_ || !KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env first.'); process.exit(1) }
const H = { authorization: 'Bearer ' + KEY, apikey: KEY }

const have = new Set()
for (const w of SIZES) {
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${URL_}/storage/v1/object/list/uploads`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prefix: `w${w}/`, limit: 1000, offset }) })
    const page = await r.json(); if (!Array.isArray(page)) { console.error('Could not list the bucket:', page); process.exit(1) }
    page.forEach((o) => have.add(`w${w}/${o.name}`)); if (page.length < 1000) break
  }
}
const files = fs.readdirSync(path.join(dir, 'uploads')).filter((n) => /\.(webp|jpe?g|png)$/i.test(n))
const todo = files.filter((n) => SIZES.some((w) => !have.has(`w${w}/${n}`)))
console.log(`${files.length} images, ${files.length - todo.length} already have small copies, resizing ${todo.length}`)
let done = 0, failed = 0, before = 0, after = 0
const worker = async () => {
  for (let n; (n = todo.shift()); ) {
    try {
      const src = fs.readFileSync(path.join(dir, 'uploads', n))
      for (const w of SIZES) {
        if (have.has(`w${w}/${n}`)) continue
        const out = await resizeImage(src, w)
        if (w === 500) { before += src.length; after += out.length }
        const r = await fetch(`${URL_}/storage/v1/object/uploads/w${w}/${n}`, { method: 'POST', headers: { ...H, 'content-type': 'image/webp', 'cache-control': '31536000', 'x-upsert': 'true' }, body: out })
        if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 100))
      }
      done++
    } catch (e) { failed++; console.error('  failed', n, e.message) }
    if ((done + failed) % 100 === 0) console.log(`  ${done + failed} …`)
  }
}
await Promise.all(Array.from({ length: 6 }, worker))
console.log(`Resized ${done}${failed ? `, ${failed} failed (run again to retry)` : ''}.`)
if (before) console.log(`Card images: ${(before / 1e6).toFixed(1)} MB of originals -> ${(after / 1e6).toFixed(1)} MB at 500px`)
process.exit(failed ? 1 : 0)
