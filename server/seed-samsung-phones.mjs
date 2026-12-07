/*
 * Seeds the Samsung Phones collection (phones only — no tabs, watches, buds) into the store database.
 *
 *   node server/seed-samsung-phones.mjs
 *
 * - Downloads every product photo (main + gallery) into server/uploads (served at /uploads/…)
 * - Inserts products + variants (price = Oliz price; MRP only when Oliz shows a crossed-out price)
 * - Adds gallery rows (product_images), SEO entries, FAQs, a blog post and the Galaxy series
 *
 * Safe to re-run: existing products are updated in place, images are kept.
 */
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(path.join(__dirname, 'store.db'))
const UPLOADS = path.join(__dirname, 'uploads')
fs.mkdirSync(UPLOADS, { recursive: true })

// gallery table lives in server/index.js — create it here too so the seed can run before a restart
db.exec(`CREATE TABLE IF NOT EXISTS product_images(id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, image TEXT, sort INTEGER DEFAULT 0)`)

const CDN = 'https://cdn2.blanxer.com/uploads/682feff88c633f25b4c7ce32/'
const CATEGORY = 'samsung-phones'
const BRAND = 'Samsung'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// local file base = the Oliz slug itself (unique; all phone slugs are short enough for the 80-char image column)
const baseOf = (slug) => slug

// "Black/6GB/128GB" -> { colour: 'Black', storage: '6GB/128GB' } (any Oliz option order)
function splitOpt(name) {
  const parts = String(name).split('/')
  const isStor = (p) => /^\d+\s*(GB|TB)$/i.test(p)
  let last = -1
  for (let i = parts.length - 1; i >= 0; i--) if (isStor(parts[i])) { last = i; break }
  if (last < 0) return { colour: name.trim(), storage: '' }
  let start = last
  const prev = parts[start - 1]
  if (prev !== undefined && (/^\d{1,2}$/.test(prev) || isStor(prev))) start--
  const storage = parts.slice(start).join('/')
  const colour = [...parts.slice(0, start), ...parts.slice(last + 1)].join(' ').replace(/\s+/g, ' ').trim()
  return { colour, storage }
}
const optLabel = (name) => {
  const { colour, storage } = splitOpt(name)
  if (colour && storage) return `${colour} · ${storage}`
  return colour || storage
}

async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; DigitalStoreBot/1.0)' } })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return Buffer.from(await res.arrayBuffer())
}
function sniff(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8) return 'jpg'
  if (buf.length > 8 && buf.subarray(0, 4).toString('binary') === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp'
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50) return 'png'
  return null
}
// download one photo into uploads/<name>.<ext>, returns the stored path (or null if it could not be fetched)
async function download(file, name) {
  for (const ext of ['webp', 'jpg', 'png']) {
    const p = path.join(UPLOADS, `${name}.${ext}`)
    if (fs.existsSync(p)) return `/uploads/${name}.${ext}`
  }
  const urls = [CDN + encodeURIComponent(file), `https://wsrv.nl/?w=1400&url=${encodeURIComponent(CDN + encodeURIComponent(file))}`]
  for (const url of urls) {
    try {
      const buf = await fetchBuffer(url), ext = sniff(buf)
      if (!ext || buf.length < 2000) continue
      fs.writeFileSync(path.join(UPLOADS, `${name}.${ext}`), buf)
      return `/uploads/${name}.${ext}`
    } catch (e) { console.warn(`  retry ${name} (${e.message})`) }
  }
  return null
}
// every photo of a product: index 0 is the thumbnail, 1..n are the gallery
async function ensurePhotos(p) {
  const base = baseOf(p.slug)
  const files = p.photos || []
  const paths = []
  for (let i = 0; i < files.length; i++) {
    const local = i === 0 ? base : `${base}-${i}`
    const out = await download(files[i], local)
    if (!out) { console.warn(`  ! no photo #${i + 1} for ${p.slug}`); continue }
    paths.push(out)
  }
  if (!paths.length) throw new Error(`Could not download any image for ${p.slug}`)
  if (paths[0].length > 80) throw new Error(`image path too long for column: ${paths[0]}`)
  return paths
}

const seoTitle = (p) => `${p.name} Price in Nepal | Digital Store`
const seoDesc = (p) => `Buy the ${p.name} in Nepal at ${rs(p.price)}. Genuine stock, official warranty, 0% EMI and fast nationwide delivery from Digital Store.`

/* ------------------------------------------------------------------ galleries (Oliz photos) */
const GALLERY = {
  'samsung-a05-price-in-nepal': ['product_image-samsung-a055f-all-1817.webp', 'product_image-samsung-a055f-black-1946.webp', 'product_image-samsung-a055f-light-green-8168.webp', 'product_image-samsung-a055f-silver-4648.webp'],
  'samsung-galaxy-m14-price-in-nepal': ['product_image-samsung-galaxy-m14-colours-8521.webp', 'product_image-samsung-galaxy-m14-4g-sapphire-blue-3860.webp', 'product_image-samsung-galaxy-m14-4g-arctic-blue-1895.webp'],
  'samsung-galaxy-m15-price-in-nepal': ['product_image-samsung-galaxy-m15-colours-5242.webp', 'product_image-samsung-galaxy-m15-dark-blue-0887.webp', 'product_image-samsung-galaxy-m15-grey-6235.webp', 'product_image-samsung-galaxy-m15-light-blue-1151.webp'],
  'samsung-galaxy-a15-price-in-nepal': ['product_image-samsung-galaxy-a15-colours-1020.webp', 'product_image-samsung-galaxy-a15-5g-blue-black-7290.webp', 'product_image-samsung-galaxy-a15-blue-2606.webp', 'product_image-samsung-galaxy-a15-5g-light-blue-7926.webp'],
  'samsung-galaxy-a25-price-in-nepal': ['product_image-samsung-galaxy-a25-colours-1287.webp', 'product_image-samsung-galaxy-a25-5g-blue-black-6557.webp', 'product_image-samsung-galaxy-a25-5g-blue-1887.webp', 'product_image-samsung-galaxy-a25-5g-yellow-6043.webp'],
  'samsung-galaxy-a35-5g-price-in-nepal': ['product_image-samsung-galaxy-a35-colours-5365.webp', 'product_image-samsung-galaxy-a35-5g-awesome-navy-3356.webp', 'product_image-samsung-galaxy-a35-5g-awesome-lilac-9850.webp', 'product_image-samsung-galaxy-a55-5g-awesome-iceblue-4506.webp'],
  'samsung-galaxy-a55-5g-price-in-nepal': ['product_image-samsung-galaxy-a55-colours-8776.webp', 'product_image-samsung-galaxy-a55-5g-awesome-navy-5457.webp', 'product_image-samsung-galaxy-a55-awesome-iceblue-4514.webp', 'product_image-samsung-galaxy-a55-5g-awesome-lilac-9343.webp'],
  'samsung-galaxy-s23-fe-price-in-nepal': ['product_image-samsung-galaxy-s23-fe-colours-7638.webp', 'product_image-samsung-galaxy-s23-fe-graphite-5810.webp', 'product_image-samsung-galaxy-s23-fe-mint-9912.webp'],
  'samsung-galaxy-s24-fe-price-in-nepal': ['product_image-samsung-galaxy-s24-fe-colours-2955.webp', 'product_image-samsung-galaxy-s24-fe-graphite-2789.webp', 'product_image-samsung-galaxy-s24-fe-blue-5385.webp'],
  'samsung-galaxy-s24-price-in-nepal': ['product_image-samsung-galaxy-s24-colours-6585.webp', 'product_image-samsung-galaxy-s24-cobalt-violet-6891.webp', 'product_image-samsung-galaxy-s24-amber-yellow-1-7232.webp'],
  'samsung-galaxy-s24': ['product_image-samsung-galaxy-s24-plus-colours-1157.webp', 'product_image-samsung-galaxy-s24-cobalt-violet-9751.webp', 'product_image-samsung-galaxy-s24-amber-yellow-1-1682.webp'],
  'samsung-galaxy-s24-ultra-price-in-nepal': ['product_image-samsung-galaxy-s24-ultra-colours-3834.webp', 'product_image-galaxy-s24-ultra-black-2336.webp', 'product_image-samsung-galaxy-s24-ultra-violet-3418.webp', 'product_image-samsung-galaxy-s24-ultra-grey-9840.webp'],
  'samsung-galaxy-a26-mint-price-in-nepal': ['product_image-samsung-galaxy-a26-colours-7197.webp', 'product_image-samsung-galaxy-a26-5g-black-7222.webp', 'product_image-samsung-galaxy-a26-5g-white-2670.webp', 'product_image-samsung_galaxy_a26_5g_awesome_mint-9269.webp'],
  'samsung-galaxy-a36-5g': ['product_image-samsung-galaxy-a36-colours-6440.webp', 'product_image-samsung-galaxy-a36-black-4695.webp', 'product_image-galaxy-a36-5g-white-3884.webp', 'product_image-galaxy-a36-5g-lime-9573.webp'],
  'samsung-galaxy-a56-5g-price-in-nepal': ['product_image-samsung-galaxy-a56-colours-2245.webp', 'product_image-galaxy-a56-5g-graphite-7668.webp', 'product_image-galaxy-a56-5g-lightgrey-1954.webp', 'product_image-galaxy-a56-olive-green-6515.webp'],
  'samsung-galaxy-z-flip6-price-in-nepal': ['product_image-samsung-galaxy-flip6-colours-4412.webp', 'product_image-samsung-galaxy-z-flip6-silver-shadow-6481.webp', 'product_image-samsung-galaxy-z-flip6-blue-0329.webp'],
  'samsung-galaxy-z-fold6-price-in-nepal': ['product_image-samsung-galaxy-z-fold6-grey-3742.webp', 'product_image-samsung-galaxy-z-fold-6-navy-9407.webp'],
  'samsung-galaxy-s25-price-in-nepal': ['product_image-samsung-galaxy-s25-colours-0255.webp', 'product_image-samsung-galaxy-s25-silver-shadow-0626.webp', 'product_image-samsung-galaxy-s25-icyblue-3319.webp'],
  'samsung-galaxy-s25': ['product_image-samsung-galaxy-s25-plus-colours-5089.webp', 'product_image-samsung-galaxy-s25-plus-navy-2298.webp', 'product_image-samsung-galaxy-s25-silver-shadow-6826.webp'],
  'samsung-galaxy-s25-ultra-price-in-nepal': ['product_image-samsung-galaxy-s25-ultra-colours-4224.webp', 'product_image-samsung-galaxy-s25-ultra-black1-6178.webp', 'product_image-samsung-galaxy-s25-ultra-white-silver-8255.webp', 'product_image-samsung-galaxy-s25-ultra-titanium-silverbue-0675.webp'],
  'samsung-galaxy-a17-5g-price-in-nepal': ['product_image-samsung-galaxy-a17-5g-colours-and-price-in-nepal-2695.webp', 'product_image-samsung-galaxy-a17-5g-black-7418.webp', 'product_image-samsung-galaxy-a17-5g-grey-2023.webp', 'product_image-samsung-galaxy-a17-5g-blue-5559.webp'],
  'samsung-galaxy-m17-price-in-nepal': ['product_image-samsung-galaxy-m17-price-in-nepal-5161.webp', 'product_image-samsung-galaxy-m17-price-in-nepal-1940.webp'],
  'samsung-galaxy-s26-ultra': ['product_image-samsung-s26-ultra-(1)-0825.webp', 'product_image-samsung-s26-ultra-black-6651.webp', 'product_image-samsung-s26-ultra-cobalt-violet-0814.webp'],
  'samsung-galaxy-s25-fe-price-in-nepal-1pt': ['product_image-samsung-galaxy-s25-fe-or-black-0436.webp', 'product_image-samsung-galaxy-s25-fe-or-icy-blue-0212.webp', 'product_image-samsung-galaxy-s25-fe-or-oliz-0061.webp', 'product_image-samsung-galaxy-s25-fe-or-icy-blue-or-oliz-1694.webp', 'product_image-samsung-galaxy-s25-fe-or-oliz-store-1538.webp'],
  'samsung-galaxy-z-fold8-price-in-nepal': ['product_image-samsung-galaxy-z-fold8-3982.webp', 'product_image-samsung-galaxy-z-fold8-or-lavender-2387.webp', 'product_image-samsung-galaxy-z-fold8-or-cream-7877.webp', 'product_image-samsung-galaxy-z-fold8-0725.webp', 'product_image-samsung-galaxy-z-fold8-or-graphite-6909.webp'],
  'samsung-galaxy-z-flip8-price-in-nepal': ['product_image-samsung-galaxy-z-flip8-7577.webp', 'product_image-samsung-galaxy-z-flip8-or-cream-4625.webp', 'product_image-samsung-galaxy-z-flip8-or-graphite-9525.webp', 'product_image-samsung-galaxy-z-flip8-or-nepal-or-oliz-store-5289.webp', 'product_image-samsung-galaxy-z-flip8-price-in-nepal-or-oliz-store-4610.webp'],
  'samsung-galaxy-z-fold8-ultra-price-in-nepal': ['product_image-samsung-galaxy-z-fold8-ultra-or-violet-shadow-1165.webp', 'product_image-samsung-galaxy-z-fold8-ultra-or-graphite-7252.webp', 'product_image-samsung-galaxy-z-fold8-ultra-or-cream-0027.webp', 'product_image-samsung-galaxy-z-fold8-ultra-or-violet-shadow-or-oliz-store-5929.webp', 'product_image-samsung-galaxy-z-fold8-ultra-or-price-nepal-0394.webp'],
  'samsung-galaxy-z-fold7-price-in-nepal': ['product_image-samsung-galaxy-z-fold7-9871.webp', 'product_image-samsung-galaxy-z-fold7-or-silver-shadow-4826.webp', 'product_image-samsung-galaxy-z-fold7-or-price-in-nepal-9738.webp', 'product_image-samsung-galaxy-z-fold7-or-oliz-store-4234.webp', 'product_image-samsung-galaxy-z-fold7-or-silver-shadow-or-oliz-store-9568.webp'],
  'samsung-galaxy-s26-price-in-nepal': ['product_image-samsung-galaxy-s26-price-in-nepal-8782.webp', 'product_image-samsung-galaxy-s26-2670.webp', 'product_image-samsung-galaxy-s26-price-in-nepal-or-cobalt-violet-7476.webp', 'product_image-samsung-galaxy-s26-cobalt-violet-2212.webp', 'product_image-samsung-galaxy-s26-cobalt-violet-or-oliz-store-8370.webp'],
  'samsung-galaxy-z-fold6-12256gb-open-box': ['product_image-product_image-samsung-galaxy-z-fold6-grey-3742-0479.webp', 'product_image-product_image-samsung-galaxy-z-fold-6-navy-9407-0805.webp'],
  'samsung-galaxy-z-flip6-12256gb-open-box': ['product_image-product_image-samsung-galaxy-z-flip6-blue-0329-6048.webp', 'product_image-product_image-samsung-galaxy-z-flip6-silver-shadow-6481-0002.webp'],
  'samsung-galaxy-s25-ultra-12256gb-open-box': ['product_image-product_image-samsung-galaxy-s25-ultra-titanium-silverbue-0675-3311.webp'],
  'samsung-galaxy-s24-ultra-12256gb-open-box': ['product_image-product_image-galaxy-s24-ultra-black-2336-9232.webp'],
  'samsung-galaxy-z-fold5-5g-12256gb-open-box': ['product_image-64832bdb4ad9718-fold5black-0936.webp'],
  'samsung-galaxy-a56-5g-8128gb-open-box': ['product_image-product_image-galaxy-a56-5g-graphite-7668-6577.webp', 'product_image-product_image-galaxy-a56-5g-lightgrey-1954-1959.webp', 'product_image-product_image-galaxy-a56-olive-green-6515-1168.webp'],
  'samsung-galaxy-a55-5g-8gb128gb-open-box': ['product_image-product_image-samsung-galaxy-a55-awesome-iceblue-4514-2634.webp', 'product_image-product_image-samsung-galaxy-a55-5g-awesome-lilac-9343-7050.webp', 'product_image-product_image-samsung-galaxy-a55-5g-awesome-navy-5457-1386.webp'],
  'samsung-galaxy-a36-5g-8gb128gb-open-box': ['product_image-product_image-galaxy-a36-5g-lime-9573-3268.webp', 'product_image-product_image-galaxy-a36-5g-white-3884-7531.webp', 'product_image-product_image-samsung-galaxy-a36-black-4695-1991.webp'],
  'samsung-galaxy-m16-5g-6gb128gb-open-box': ['product_image-samsung_galaxy_m16_d67f2503e8-8527.webp', 'product_image-samsung-galaxy-m16-5g-blush-pink-6271.webp', 'product_image-samsung-galaxy-m16-5g-mint-green-0885.webp'],
  'samsung-galaxy-m15-5g-6gb128gb-open-box': ['product_image-product_image-samsung-galaxy-m15-dark-blue-0887-3872.webp'],
  'samsung-galaxy-a26-5g-8gb128gb-open-box': ['product_image-product_image-samsung-galaxy-a26-5g-black-7222-3527.webp'],
}

/* ------------------------------------------------------------------ catalogue */
const PRODUCTS = [
  // ---- part 1: current Galaxy A / M / S lines --------------------------------
  {
    slug: 'samsung-a05-price-in-nepal', sku: 'SAM-A05',
    name: 'Samsung Galaxy A05', price: 17999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: '6.7-inch HD+ phone with a 50MP camera, 5,000mAh battery and 6GB/128GB — the everyday entry point to the Galaxy A range.',
    desc: `The Samsung Galaxy A05 is built for smooth everyday use: a large 6.7-inch display for streaming and browsing, an octa-core chipset that keeps social apps and light gaming responsive, and a 5,000mAh battery that comfortably lasts a full day of calls, camera and video.\n\nA 50MP main camera captures detailed daylight shots, while the clean One UI interface brings useful extras such as Knox security, Smart Switch and a headphone jack. With 6GB of RAM and 128GB of storage — expandable by microSD — you never run short of space for photos and apps.\n\nBuy the Samsung Galaxy A05 price in Nepal from Digital Store with genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: '6.7-inch HD+ Infinity-O', Camera: '50MP main + 2MP depth', Battery: '5,000mAh with 25W fast charging', Memory: '6GB RAM · 128GB storage (microSD expandable)' },
    ov: [['Black/6GB/128GB', 17999, 0], ['Light Green/6GB/128GB', 17999, 0], ['Silver/6GB/128GB', 17999, 0]],
  },
  {
    slug: 'samsung-galaxy-m14-price-in-nepal', sku: 'SAM-M14',
    name: 'Samsung Galaxy M14 LTE', price: 20999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy M Series', sub: 'Smartphone',
    short: '6.6-inch 90Hz FHD+ display, triple camera and a 6,000mAh battery with 6GB/128GB — the battery champion of the M series.',
    desc: `The Samsung Galaxy M14 is made for people who do not want to think about charging. Its 6,000mAh battery pairs with a power-efficient chip and a 6.6-inch Full HD+ 90Hz display, so video, calls and gaming keep going well into a second day.\n\nA 50MP triple-camera setup covers wide, ultra-wide and macro shots, and Samsung Knox protects your data out of the box. With 6GB of RAM and 128GB of storage plus microSD expansion, apps and media stay fast and plentiful.\n\nCheck the Samsung Galaxy M14 LTE price in Nepal at Digital Store — genuine stock, official warranty and quick delivery across Nepal.`,
    specs: { Display: '6.6-inch FHD+ 90Hz', Camera: '50MP triple camera', Battery: '6,000mAh with 25W fast charging', Memory: '6GB RAM · 128GB storage (microSD expandable)' },
    ov: [['Dark Blue/6GB/128GB', 20999, 0], ['Blue/6GB/128GB', 20999, 0]],
  },
  {
    slug: 'samsung-galaxy-m15-price-in-nepal', sku: 'SAM-M15',
    name: 'Samsung Galaxy M15 5G', price: 25999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy M Series', sub: 'Smartphone',
    short: 'Super AMOLED 90Hz screen, 5G, triple camera and a huge 6,000mAh battery in the affordable Galaxy M15.',
    desc: `The Samsung Galaxy M15 5G combines the two things M-series buyers care about most: a bright Super AMOLED display with a smooth 90Hz refresh rate, and a 6,000mAh battery that shrugs off heavy usage.\n\nUnder the hood a 5G-ready octa-core chip drives the triple-camera system — a 50MP main sensor with ultra-wide and macro companions — while Samsung's One UI adds gaming modes, Knox security and five years of security updates.\n\nIt is one of the most affordable ways into 5G with an AMOLED screen. See the Samsung Galaxy M15 5G price in Nepal — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: '6.5-inch Super AMOLED 90Hz', Camera: '50MP triple camera', Battery: '6,000mAh with 25W fast charging', Network: '5G · Dual SIM' },
    ov: [['Dark Blue', 25999, 0], ['Grey', 25999, 0]],
  },
  {
    slug: 'samsung-galaxy-a15-price-in-nepal', sku: 'SAM-A15',
    name: 'Samsung Galaxy A15 5G', price: 27999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Super AMOLED 90Hz display, 5G, 50MP camera and 5,000mAh battery — three memory options from 6/128 to 8/256.',
    desc: `The Samsung Galaxy A15 5G brings a Super AMOLED 90Hz display, 5G connectivity and a 5,000mAh battery into the budget segment, making it one of the best value Galaxy phones you can buy in Nepal.\n\nIts 50MP main camera captures sharp photos in daylight, while the octa-core 5G chipset keeps apps, maps and social media fluid. Choose from 6GB/128GB, 8GB/128GB or 8GB/256GB, and expand further with a microSD card.\n\nThree colours — Blue Black, Blue and Light Blue — and Samsung's long software support round it off. Buy the Samsung Galaxy A15 5G price in Nepal from Digital Store with genuine stock and official warranty.`,
    specs: { Display: '6.5-inch Super AMOLED 90Hz', Camera: '50MP main camera', Battery: '5,000mAh with 25W fast charging', Memory: '6/128GB · 8/128GB · 8/256GB' },
    ov: [['Blue Black/6GB/128GB', 27999, 0], ['Blue Black/8GB/128GB', 29999, 0], ['Blue Black/8GB/256GB', 33999, 0], ['Blue/6GB/128GB', 27999, 0], ['Blue/8GB/128GB', 29999, 0], ['Blue/8GB/256GB', 33999, 0], ['Light Blue/6GB/128GB', 27999, 0], ['Light Blue/8GB/128GB', 29999, 0], ['Light Blue/8GB/256GB', 33999, 0]],
  },
  {
    slug: 'samsung-galaxy-a25-price-in-nepal', sku: 'SAM-A25',
    name: 'Samsung Galaxy A25 5G', price: 42999, mrp: null, qty: 10, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: '120Hz Super AMOLED, 50MP OIS camera, 5G and a 5,000mAh battery with 8GB/256GB — in stock now.',
    desc: `The Samsung Galaxy A25 5G is the sweet spot of the A series: a 6.5-inch Super AMOLED display running at 120Hz for silky scrolling, a 50MP main camera with optical image stabilisation for steadier night shots, and 5G speeds on a capable octa-core chip.\n\nA 5,000mAh battery with 25W fast charging covers a full heavy day, while 8GB of RAM with 256GB of storage keeps multitasking smooth. Game Booster, Samsung Knox and Android updates for years are included as standard.\n\nAvailable in Blue Black, Blue and Yellow with 8GB/256GB. See the Samsung Galaxy A25 5G price in Nepal at Digital Store — genuine stock, official warranty and fast delivery.`,
    specs: { Display: '6.5-inch Super AMOLED 120Hz', Camera: '50MP with OIS + 5MP macro + 2MP depth', Battery: '5,000mAh with 25W fast charging', Memory: '8GB RAM · 256GB storage' },
    ov: [['Blue Black/8GB/256GB', 42999, 5], ['Blue/8GB/256GB', 42999, 0], ['Yellow/8GB/256GB', 42999, 5]],
  },
  {
    slug: 'samsung-galaxy-a35-5g-price-in-nepal', sku: 'SAM-A35',
    name: 'Samsung Galaxy A35 5G', price: 51999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: '6.6-inch 120Hz AMOLED, 50MP OIS camera, IP67 water resistance and 8GB/256GB in three Awesome colours.',
    desc: `The Samsung Galaxy A35 5G blends premium features with a mid-range price: a 6.6-inch Super AMOLED 120Hz display, a 50MP main camera with OIS for sharper low-light shots, and IP67 dust and water resistance — rare at this level.\n\nIts Exynos chip with 8GB of RAM handles gaming and multitasking, while the 5,000mAh battery with 25W charging keeps it going. Stereo speakers, expandable storage and Samsung's long update schedule complete the package.\n\nChoose Awesome Navy, Awesome Ice Blue or Awesome Lilac. Buy the Samsung Galaxy A35 5G price in Nepal from Digital Store with genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.6-inch Super AMOLED 120Hz', Camera: '50MP with OIS + 8MP ultra-wide + 5MP macro', Durability: 'IP67 dust and water resistance', Memory: '8GB RAM · 256GB storage' },
    ov: [['Awesome Navy/8GB/256GB', 51999, 0], ['Awesome Ice Blue/8GB/256GB', 51999, 0], ['Awesome Lilac/8GB/256GB', 51999, 0]],
  },
  {
    slug: 'samsung-galaxy-a55-5g-price-in-nepal', sku: 'SAM-A55',
    name: 'Samsung Galaxy A55 5G', price: 62999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Metal-frame A-series flagship with 6.6-inch 120Hz AMOLED, 50MP OIS camera and up to 12GB/256GB.',
    desc: `The Samsung Galaxy A55 5G is the most premium phone in the A range, built around a metal frame with a glass back and a 6.6-inch Super AMOLED 120Hz display that looks and feels flagship-grade.\n\nA 50MP main camera with optical image stabilisation, an 8MP ultra-wide and a 5MP macro cover every shooting situation, while the Exynos chip, up to 12GB of RAM and 256GB of storage keep everything quick. Stereo speakers and IP67 protection are on board.\n\nPick 8GB/256GB or 12GB/256GB in Awesome Navy, Ice Blue or Lilac. Check the Samsung Galaxy A55 5G price in Nepal at Digital Store — genuine stock and official warranty.`,
    specs: { Display: '6.6-inch Super AMOLED 120Hz', Camera: '50MP with OIS + 8MP ultra-wide + 5MP macro', Build: 'Metal frame, glass back, IP67', Memory: '8/256GB · 12GB/256GB' },
    ov: [['Awesome Navy/8GB/256GB', 62999, 0], ['Awesome Navy/12GB/256GB', 62999, 0], ['Awesome Ice Blue/8GB/256GB', 62999, 0], ['Awesome Ice Blue/12GB/256GB', 67999, 0], ['Awesome Lilac/8GB/256GB', 67999, 0], ['Awesome Lilac/12GB/256GB', 67999, 0]],
  },
  {
    slug: 'samsung-galaxy-s23-fe-price-in-nepal', sku: 'SAM-S23FE',
    name: 'Samsung Galaxy S23 FE', price: 85999, mrp: null, qty: 4, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Flagship Galaxy S experience for less — 120Hz AMOLED, 50MP OIS camera, wireless charging, 8GB/256GB.',
    desc: `The Samsung Galaxy S23 FE gives you the flagship Galaxy experience at a friendlier price. It carries a 6.4-inch Dynamic AMOLED 2X display with a 120Hz refresh rate, a 50MP main camera with OIS, and the fast performance that defines the S series.\n\nWireless charging, reverse wireless charging, IP68 protection and stereo speakers are all included, and the compact body sits comfortably in one hand. With 8GB of RAM and 256GB of storage there is room for everything.\n\nAvailable in Graphite and Mint with stock in Nepal. See the Samsung Galaxy S23 FE price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.4-inch Dynamic AMOLED 2X 120Hz', Camera: '50MP with OIS + 12MP ultra-wide + 8MP telephoto', Features: 'Wireless charging, IP68, stereo speakers', Memory: '8GB RAM · 256GB storage' },
    ov: [['Graphite/8GB/256GB', 85999, 1], ['Mint/8GB/256GB', 85999, 3]],
  },
  {
    slug: 'samsung-galaxy-s24-fe-price-in-nepal', sku: 'SAM-S24FE',
    name: 'Samsung Galaxy S24 FE', price: 94999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: '6.7-inch 120Hz flagship screen, 50MP triple camera, Galaxy AI and a 4,700mAh battery with 8GB/256GB.',
    desc: `The Samsung Galaxy S24 FE brings the flagship S-series formula to a wider audience: a 6.7-inch Dynamic AMOLED 2X display at 120Hz, a 50MP triple camera with OIS and 3x optical zoom, and Galaxy AI features such as Circle to Search, Live Translate and Chat Assist.\n\nIts Exynos chip, 8GB of RAM and 256GB of storage deliver strong performance, while a 4,700mAh battery with 25W fast charging — plus wireless charging and IP68 protection — keep it reliable all day.\n\nChoose Graphite or Blue. Buy the Samsung Galaxy S24 FE price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: { Display: '6.7-inch Dynamic AMOLED 2X 120Hz', Camera: '50MP with OIS + 12MP ultra-wide + 8MP 3x telephoto', Battery: '4,700mAh with 25W fast charging', Memory: '8GB RAM · 256GB storage' },
    ov: [['Graphite/8GB/256GB', 94999, 0], ['Blue/8GB/256GB', 94999, 0]],
  },
  {
    slug: 'samsung-galaxy-s24-price-in-nepal', sku: 'SAM-S24',
    name: 'Samsung Galaxy S24', price: 119000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Compact 6.2-inch flagship with Snapdragon 8 Gen 3, 50MP triple camera and Galaxy AI, 8GB/256GB.',
    desc: `The Samsung Galaxy S24 is the compact flagship: a 6.2-inch Dynamic AMOLED 2X display at 120Hz, the Snapdragon 8 Gen 3 for Galaxy under the hood, and a 50MP triple-camera system that handles everything from night shots to 8K video.\n\nGalaxy AI runs across the experience — Live Translate on calls, Note Assist, Generative Edit for photos — while a 4,000mAh battery with 25W charging, IP68 protection and Gorilla Glass Victus 2 keep it tough.\n\nAvailable in Cobalt Violet and Amber Yellow with 8GB/256GB. Check the Samsung Galaxy S24 price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.2-inch Dynamic AMOLED 2X 120Hz', Chipset: 'Snapdragon 8 Gen 3 for Galaxy', Camera: '50MP triple camera with OIS', Memory: '8GB RAM · 256GB storage' },
    ov: [['Cobalt Violet/8GB/256GB', 119000, 0], ['Amber Yellow/8GB/256GB', 119000, 0]],
  },
  {
    slug: 'samsung-galaxy-s24', sku: 'SAM-S24P',
    name: 'Samsung Galaxy S24+', price: 142999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'The bigger S24 — 6.7-inch 120Hz AMOLED, Snapdragon 8 Gen 3, 50MP camera and a 4,900mAh battery, 12GB/256GB.',
    desc: `The Samsung Galaxy S24+ takes the standard S24 formula and scales it up: a 6.7-inch Dynamic AMOLED 2X 120Hz display, a larger 4,900mAh battery and 12GB of RAM, all powered by the Snapdragon 8 Gen 3 for Galaxy.\n\nIts 50MP triple camera with OIS, 3x optical zoom and 8K video is paired with the full Galaxy AI toolkit — Circle to Search, Live Translate and Generate Edit — plus IP68 protection, wireless charging and stereo speakers.\n\nSold here in Cobalt Violet and Amber Yellow with 12GB/256GB. See the Samsung Galaxy S24+ price in Nepal at Digital Store — genuine stock, official warranty and fast delivery.`,
    specs: { Display: '6.7-inch Dynamic AMOLED 2X 120Hz', Chipset: 'Snapdragon 8 Gen 3 for Galaxy', Battery: '4,900mAh with 45W fast charging', Memory: '12GB RAM · 256GB storage' },
    ov: [['Cobalt Violet/12GB/256GB', 142999, 0], ['Amber Yellow/12GB/256GB', 142999, 0]],
  },
  {
    slug: 'samsung-galaxy-s24-ultra-price-in-nepal', sku: 'SAM-S24U',
    name: 'Samsung Galaxy S24 Ultra', price: 159999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Titanium flagship with built-in S Pen, 200MP camera, 5x periscope zoom, Snapdragon 8 Gen 3 — 12/256 and 12/512.',
    desc: `The Samsung Galaxy S24 Ultra is the most complete Samsung phone ever made: a titanium frame, a flat 6.8-inch QHD+ 120Hz display, and the built-in S Pen that turns the device into a notebook, sketchpad and signature pad.\n\nIts camera system leads the industry — a 200MP main sensor, a 50MP 5x periscope telephoto, a 10MP 3x telephoto and a 12MP ultra-wide — while the Snapdragon 8 Gen 3, 12GB of RAM and Galaxy AI features such as Chat Assist and Note Assist make it a genuine work machine.\n\nChoose 12GB/256GB in Titanium Black, Violet or Grey, or step up to 12GB/512GB. Buy the Samsung Galaxy S24 Ultra price in Nepal from Digital Store with genuine stock and official warranty.`,
    specs: { Display: '6.8-inch QHD+ Dynamic AMOLED 2X 120Hz', Camera: '200MP main + 50MP 5x periscope + 10MP 3x + 12MP ultra-wide', Chipset: 'Snapdragon 8 Gen 3 for Galaxy', Memory: '12GB RAM · 256GB / 512GB storage' },
    ov: [['Titanium Black/12GB/256GB', 159999, 0], ['Titanium Black/12GB/512GB', 199999, 0], ['Titanium Violet/12GB/256GB', 159999, 0], ['Titanium Grey/12GB/256GB', 159999, 0], ['Titanium Grey/12GB/512GB', 199999, 0]],
  },
  {
    slug: 'samsung-galaxy-a26-mint-price-in-nepal', sku: 'SAM-A26',
    name: 'Samsung Galaxy A26 5G', price: 45999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'New A26 5G with 6.6-inch 120Hz display, 50MP camera, IP67 protection and 8GB/256GB in Black, White and Mint.',
    desc: `The Samsung Galaxy A26 5G is the newest member of the Galaxy A family, offering a 6.6-inch display with a smooth 120Hz refresh rate, a 50MP main camera and 5G connectivity at a mid-range price.\n\nIt brings IP67 dust and water resistance, a large battery with fast charging and a clean One UI software experience with years of updates ahead. With 8GB of RAM and 256GB of storage there is plenty of room for apps, photos and games.\n\nAvailable in Black, White and Mint. See the Samsung Galaxy A26 5G price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and quick delivery.`,
    specs: { Display: '6.6-inch FHD+ 120Hz', Camera: '50MP main camera with OIS', Durability: 'IP67 dust and water resistance', Memory: '8GB RAM · 256GB storage' },
    ov: [['Black/8GB/256GB', 45999, 0], ['White/8GB/256GB', 45999, 0], ['Mint/8GB/256GB', 45999, 0]],
  },
  {
    slug: 'samsung-galaxy-a36-5g', sku: 'SAM-A36',
    name: 'Samsung Galaxy A36 5G', price: 53999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: '6.6-inch 120Hz AMOLED, 50MP OIS camera, IP67 and 5G — 8/128GB and 8/256GB in Black, White and Lime.',
    desc: `The Samsung Galaxy A36 5G is the all-rounder of the new A series: a 6.6-inch Super AMOLED display at 120Hz, a 50MP main camera with optical image stabilisation and a modern, durable design with IP67 protection.\n\nA capable 5G chipset with 8GB of RAM keeps games and multitasking smooth, while the big battery with fast charging covers long days. One UI brings Galaxy AI extras, Samsung Knox security and years of Android updates.\n\nTwo storage options — 8/128GB and 8/256GB — in Awesome Black, White and Lime. Buy the Samsung Galaxy A36 5G price in Nepal from Digital Store with genuine stock and official warranty.`,
    specs: { Display: '6.6-inch Super AMOLED 120Hz', Camera: '50MP with OIS + 8MP ultra-wide + 5MP macro', Network: '5G · IP67', Memory: '8/128GB · 8/256GB' },
    ov: [['Awesome Black/8GB/128GB', 53999, 0], ['Awesome Black/8GB/256GB', 59999, 0], ['Awesome White/8GB/128GB', 53999, 0], ['Awesome White/8GB/256GB', 59999, 0], ['Awesome Lime/8GB/256GB', 59999, 0]],
  },
  {
    slug: 'samsung-galaxy-a56-5g-price-in-nepal', sku: 'SAM-A56',
    name: 'Samsung Galaxy A56 5G', price: 71999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Top A-series phone — 6.6-inch 120Hz AMOLED, 50MP OIS, IP67, metal frame; 8/256GB and 12/256GB options.',
    desc: `The Samsung Galaxy A56 5G is Samsung's best mid-range phone: a metal-framed design with a glass back, a 6.6-inch Super AMOLED 120Hz display, and a 50MP main camera with OIS that captures clean shots after dark.\n\nIts upgraded chip, up to 12GB of RAM and 256GB of storage make it genuinely fast, while IP67 protection, stereo speakers, 45W-class fast charging and Samsung's long update promise keep it future-proof.\n\nPick 8GB/256GB or 12GB/256GB in Awesome Graphite, Lightgrey or Olive. See the Samsung Galaxy A56 5G price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.6-inch Super AMOLED 120Hz', Camera: '50MP with OIS + 12MP ultra-wide + 5MP macro', Build: 'Metal frame, glass back, IP67', Memory: '8/256GB · 12GB/256GB' },
    ov: [['Awesome Graphite/8GB/256GB', 71999, 0], ['Awesome Graphite/12GB/256GB', 77999, 0], ['Awesome Lightgrey/8GB/256GB', 71999, 0], ['Awesome Lightgrey/12GB/256GB', 77999, 0], ['Awesome Olive/8GB/256GB', 71999, 0], ['Awesome Olive/12GB/256GB', 77999, 0]],
  },
  {
    slug: 'samsung-galaxy-z-flip6-price-in-nepal', sku: 'SAM-ZF6',
    name: 'Samsung Galaxy Z Flip6', price: 139999, mrp: 154999, qty: 0, f: 1, n: 0,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Pocketable foldable with a 6.7-inch main screen, 3.4-inch FlexWindow, 50MP camera and Snapdragon 8 Gen 3.',
    desc: `The Samsung Galaxy Z Flip6 folds down to half its size yet opens into a full 6.7-inch Dynamic AMOLED 120Hz smartphone, so it disappears into a pocket and still works like a flagship.\n\nThe 3.4-inch FlexWindow on the outside handles notifications, widgets, selfies and calls without unfolding. Inside, the Snapdragon 8 Gen 3 for Galaxy, 12GB of RAM and a 50MP camera with Galaxy AI editing tools deliver true flagship performance.\n\nAvailable in Silver Shadow and Blue with 12GB/256GB, with an official MRP of Rs. 154,999. Buy the Samsung Galaxy Z Flip6 price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: { 'Main display': '6.7-inch Dynamic AMOLED 2X 120Hz', 'Cover display': '3.4-inch FlexWindow', Camera: '50MP main + 12MP ultra-wide', Memory: '12GB RAM · 256GB storage' },
    ov: [['Silver Shadow/12GB/256GB', 139999, 0], ['Blue/12GB/256GB', 139999, 0]],
  },
  {
    slug: 'samsung-galaxy-z-fold6-price-in-nepal', sku: 'SAM-ZD6',
    name: 'Samsung Galaxy Z Fold6', price: 214999, mrp: null, qty: 0, f: 1, n: 0,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Book-style foldable with a 7.6-inch inner display, 6.3-inch cover screen, Snapdragon 8 Gen 3 — 12/256 and 12/512.',
    desc: `The Samsung Galaxy Z Fold6 is a phone that unfolds into a tablet. The 7.6-inch main display gives you room for split-screen apps, documents and games, while the 6.3-inch cover screen handles everything quick — messages, maps and calls.\n\nIt is the lightest and thinnest Fold yet, with a stronger hinge, IP48 protection, a 50MP triple-camera system and the Snapdragon 8 Gen 3 for Galaxy driving Samsung DeX-style multitasking and the full Galaxy AI suite.\n\nChoose Silver Shadow or Navy in 12GB/256GB or 12GB/512GB. See the Samsung Galaxy Z Fold6 price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { 'Main display': '7.6-inch Dynamic AMOLED 2X 120Hz', 'Cover display': '6.3-inch Dynamic AMOLED 120Hz', Chipset: 'Snapdragon 8 Gen 3 for Galaxy', Memory: '12GB RAM · 256GB / 512GB' },
    ov: [['Silver Shadow/12GB/256GB', 214999, 0], ['Silver Shadow/12GB/512GB', 229999, 0], ['Navy/12GB/256GB', 214999, 0], ['Navy/12GB/512GB', 229999, 0]],
  },
  {
    slug: 'samsung-galaxy-s25-price-in-nepal', sku: 'SAM-S25',
    name: 'Samsung Galaxy S25', price: 104999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Compact 6.2-inch AI flagship with Snapdragon 8 Elite, 50MP triple camera and 12GB RAM — 128GB and 256GB.',
    desc: `The Samsung Galaxy S25 is the compact flagship done right: a 6.2-inch Dynamic AMOLED 2X 120Hz display, the Snapdragon 8 Elite for Galaxy, and 12GB of RAM that makes multitasking feel effortless.\n\nIts 50MP triple camera with OIS, 3x telephoto and 12MP ultra-wide is driven by Galaxy AI — Now Brief, Photo Assist, Generative Edit and Cross-app Action — which turns the phone into a genuine personal assistant.\n\nChoose Silver Shadow or Icy Blue in 12/128GB or 12/256GB. Buy the Samsung Galaxy S25 price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: { Display: '6.2-inch Dynamic AMOLED 2X 120Hz', Chipset: 'Snapdragon 8 Elite for Galaxy', Camera: '50MP triple camera with OIS', Memory: '12GB RAM · 128GB / 256GB' },
    ov: [['Silver Shadow/12GB/128GB', 104999, 0], ['Silver Shadow/12GB/256GB', 114999, 0], ['Icy Blue/12GB/128GB', 104999, 0], ['Icy Blue/12GB/256GB', 114999, 0]],
  },
  {
    slug: 'samsung-galaxy-s25', sku: 'SAM-S25P',
    name: 'Samsung Galaxy S25+', price: 141999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: '6.7-inch S25+ with a bigger battery, Snapdragon 8 Elite, 50MP triple camera and 12GB/256GB.',
    desc: `The Samsung Galaxy S25+ is the larger version of the S25: a 6.7-inch Dynamic AMOLED 2X 120Hz display, a bigger battery, and the same Snapdragon 8 Elite for Galaxy chip with 12GB of RAM.\n\nThe 50MP triple camera with OIS and 3x telephoto works alongside Galaxy AI features such as Now Brief, Photo Assist and Live Translate, while the slim metal frame keeps the phone comfortable despite the bigger screen.\n\nOffered in Navy and Silver Shadow with 12GB/256GB. Check the Samsung Galaxy S25+ price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.7-inch Dynamic AMOLED 2X 120Hz', Chipset: 'Snapdragon 8 Elite for Galaxy', Battery: 'Larger cell with fast and wireless charging', Memory: '12GB RAM · 256GB storage' },
    ov: [['Navy/12GB/256GB', 141999, 0], ['Silver Shadow/12GB/256GB', 141999, 0]],
  },
  {
    slug: 'samsung-galaxy-s25-ultra-price-in-nepal', sku: 'SAM-S25U',
    name: 'Samsung Galaxy S25 Ultra', price: 184999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Titanium S Pen flagship — 6.9-inch QHD+ 120Hz, 200MP camera with 5x periscope, Snapdragon 8 Elite, 12/256 & 12/512.',
    desc: `The Samsung Galaxy S25 Ultra is Samsung's most advanced phone: a titanium frame around a 6.9-inch QHD+ Dynamic AMOLED 2X display, the Snapdragon 8 Elite for Galaxy, and the built-in S Pen for notes, sketches and signatures.\n\nIts quad camera is headlined by a 200MP main sensor and a 50MP 5x periscope telephoto, both stabilised, with a 10MP 3x telephoto and a 12MP ultra-wide alongside. Galaxy AI features — Now Brief, Audio Eraser, Generative Edit and Cross-app Action — work across photos, calls and messages.\n\nChoose Titanium Black, White Silver or Silver Blue in 12GB/256GB or 12GB/512GB. Buy the Samsung Galaxy S25 Ultra price in Nepal from Digital Store with genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.9-inch QHD+ Dynamic AMOLED 2X 120Hz', Camera: '200MP main + 50MP 5x periscope + 10MP 3x + 12MP ultra-wide', Chipset: 'Snapdragon 8 Elite for Galaxy', Memory: '12GB RAM · 256GB / 512GB with S Pen' },
    ov: [['Titanium Black/12GB/256GB', 184999, 0], ['Titanium Black/12GB/512GB', 199999, 0], ['Titanium White Silver/12GB/256GB', 184999, 0], ['Titanium White Silver/12GB/512GB', 199999, 0], ['Titanium Silver Blue/12GB/256GB', 184999, 0], ['Titanium Silver Blue/12GB/512GB', 199999, 0]],
  },
  {
    slug: 'samsung-galaxy-a17-5g-price-in-nepal', sku: 'SAM-A17',
    name: 'Samsung Galaxy A17 5G', price: 44999, mrp: null, qty: 3, f: 0, n: 1,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: '6.7-inch Super AMOLED 90Hz, 50MP OIS camera and 5,000mAh battery with 5G — from 6/128GB to 8/256GB.',
    desc: `The Samsung Galaxy A17 5G gives you a big, smooth 6.7-inch Super AMOLED FHD+ 90Hz display, reliable octa-core performance and a 5,000mAh battery in a clean, modern design. It is the everyday A-series phone built for streaming, study and social media.\n\nA 50MP main camera with optical image stabilisation produces sharper photos and steadier night video, supported by a 5MP ultra-wide and a 2MP macro lens. 5G connectivity keeps downloads and cloud backups fast, and Samsung Knox protects your data.\n\nStorage starts at 6GB/128GB and goes up to 8GB/256GB, across Black, Gray and Blue. See the Samsung Galaxy A17 5G price in Nepal at Digital Store — genuine stock, official warranty and fast delivery.`,
    specs: { Display: '6.7-inch Super AMOLED FHD+ 90Hz', Camera: '50MP with OIS + 5MP ultra-wide + 2MP macro', Battery: '5,000mAh', Memory: '6/128GB · 8/128GB · 8/256GB' },
    ov: [['Black/6GB/128GB', 44999, 0], ['Black/8GB/128GB', 48999, 0], ['Black/8GB/256GB', 56999, 0], ['Gray/6GB/128GB', 44999, 0], ['Gray/8GB/128GB', 48999, 0], ['Gray/8GB/256GB', 56999, 1], ['Blue/6GB/128GB', 44999, 0], ['Blue/8GB/256GB', 56999, 2]],
  },
  {
    slug: 'samsung-galaxy-m17-price-in-nepal', sku: 'SAM-M17',
    name: 'Samsung Galaxy M17', price: 43999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy M Series', sub: 'Smartphone',
    short: 'M-series phone built for endurance — large display, smooth everyday performance and a long-lasting battery, 6/128GB.',
    desc: `The Samsung Galaxy M17 follows the M-series formula: a large display for video and multitasking, dependable performance for daily apps, and a battery sized for people who spend all day on their phone.\n\nIt is aimed at students, streamers and anyone who wants a phone that simply keeps going — online classes, social media, gaming and video calls without hunting for a charger. Samsung One UI adds a clean interface, Knox security and timely software updates.\n\nOffered in Black and Silver with 6GB of RAM and 128GB of storage. Buy the Samsung Galaxy M17 price in Nepal from Digital Store with genuine stock, official warranty, 0% EMI and nationwide delivery.`,
    specs: { Display: 'Large display for streaming and multitasking', Battery: 'Long-lasting battery for heavy daily use', Camera: 'Multi-lens rear camera', Memory: '6GB RAM · 128GB storage' },
    ov: [['6GB/128GB/Black', 43999, 0], ['6GB/128GB/Silver', 43999, 0]],
  },
  {
    slug: 'samsung-galaxy-s26-ultra', sku: 'SAM-S26U',
    name: 'Samsung Galaxy S26 Ultra', price: 224999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'New 2026 S Pen flagship — refined design, top-tier camera system, large immersive display and Galaxy AI, up to 16GB/1TB.',
    desc: `The Samsung Galaxy S26 Ultra is Samsung's premium flagship for 2026, built for users who want top-tier performance, advanced camera capability and the latest AI features in one device.\n\nIt pairs a large immersive display with the built-in S Pen, a powerful new chipset and intelligent software enhancements that improve photography, gaming, productivity and everyday use. The refined design keeps the phone slimmer while the camera system pushes detail further in low light.\n\nStorage options run from 12/256GB to 16GB/1TB in Black and Cobalt Violet. Check the Samsung Galaxy S26 Ultra price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { Display: 'Large immersive Dynamic AMOLED 2X 120Hz', Pen: 'Built-in S Pen', Camera: 'Advanced multi-lens camera with Galaxy AI', Memory: '12/256GB · 12/512GB · 16GB/1TB' },
    ov: [['Black/12/256GB', 224999, 0], ['Black/12/512GB', 259999, 0], ['Black/16/1TB', 293999, 0], ['Cobalt Violet/12/256GB', 224999, 0], ['Cobalt Violet/12/512GB', 259999, 0], ['Cobalt Violet/16/1TB', 293999, 0]],
  },
  {
    slug: 'samsung-galaxy-s25-fe-price-in-nepal-1pt', sku: 'SAM-S25FE',
    name: 'Samsung Galaxy S25 FE', price: 107999, mrp: null, qty: 0, f: 0, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Fan-edition S25 — flagship performance, intelligent AI features and a vivid display in Jet Black and Icy Blue.',
    desc: `The Samsung Galaxy S25 FE combines premium performance, intelligent AI features and a sleek design at a friendlier price than the standard S25. It is the fan-edition formula: the parts of a flagship that matter most, kept intact.\n\nA high-performance processor delivers smooth multitasking and efficient power management, while the vibrant display shows rich colours and fluid scrolling for entertainment and content creation. The camera system supports both everyday snaps and more deliberate photography, backed by Galaxy AI editing tools.\n\nAvailable in Jet Black and Icy Blue. See the Samsung Galaxy S25 FE price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: 'Vibrant Dynamic AMOLED 2X with 120Hz', Performance: 'Flagship-grade processor with Galaxy AI', Camera: 'Multi-lens camera with OIS', Network: '5G · Dual SIM' },
    ov: [['Jet Black', 107999, 0], ['Icyblue', 107999, 0]],
  },
  {
    slug: 'samsung-galaxy-z-fold8-price-in-nepal', sku: 'SAM-ZD8',
    name: 'Samsung Galaxy Z Fold8', price: 274999, mrp: null, qty: 3, f: 1, n: 1,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Lightweight foldable: 5.5-inch cover display into a 7.6-inch 120Hz main screen, Snapdragon 8 Elite Gen 5, dual 50MP.',
    desc: `The Samsung Galaxy Z Fold8 redefines the foldable experience with an all-new lightweight design that transforms from a compact 5.5-inch cover display into a spacious 7.6-inch Dynamic AMOLED 2X main screen, both running at a smooth 120Hz.\n\nPowered by the Snapdragon 8 Elite Gen 5 for Galaxy, it handles multitasking, gaming, streaming and advanced Galaxy AI experiences with ease. The versatile dual 50MP rear camera system captures detailed photos and expansive ultra-wide shots, while the 4,800mAh battery is designed to last the day.\n\nStock in Graphite, Lavender and Cream with 12GB/256GB. Buy the Samsung Galaxy Z Fold8 price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: { 'Cover display': '5.5-inch with 120Hz', 'Main display': '7.6-inch Dynamic AMOLED 2X 120Hz', Chipset: 'Snapdragon 8 Elite Gen 5 for Galaxy', Camera: 'Dual 50MP rear system · 4,800mAh battery' },
    ov: [['Graphite/12/256GB', 274999, 1], ['Lavender/12/256GB', 274999, 1], ['Cream/12/256GB', 274999, 1]],
  },
  {
    slug: 'samsung-galaxy-z-flip8-price-in-nepal', sku: 'SAM-ZF8',
    name: 'Samsung Galaxy Z Flip8', price: 194999, mrp: null, qty: 3, f: 1, n: 1,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Pocketable flip with a 6.9-inch 120Hz main display and a bigger 4.1-inch FlexWindow, 12GB/256GB.',
    desc: `The Samsung Galaxy Z Flip8 brings flagship performance and refined foldable design into a compact, pocket-friendly form. Its stunning 6.9-inch Dynamic AMOLED 2X main display runs a smooth 120Hz adaptive refresh rate, paired with an upgraded 4.1-inch Super AMOLED FlexWindow for apps, notifications and quick essentials without unfolding the phone.\n\nPowered by a high-performance chipset it handles gaming, photography and on-device Galaxy AI, while the improved hinge keeps the body slim and strong. FlexMode lets the phone stand on its own for hands-free photos and video calls.\n\nChoose Pink, Cream or Graphite with 12GB/256GB. Check the Samsung Galaxy Z Flip8 price in Nepal at Digital Store — genuine stock, official warranty and 0% EMI.`,
    specs: { 'Main display': '6.9-inch Dynamic AMOLED 2X 120Hz', FlexWindow: '4.1-inch Super AMOLED', Design: 'Slim foldable with upgraded hinge', Memory: '12GB RAM · 256GB storage' },
    ov: [['Pink/12/256GB', 194999, 1], ['Cream/12/256GB', 194999, 1], ['Graphite/12/256GB', 194999, 1]],
  },
  {
    slug: 'samsung-galaxy-z-fold8-ultra-price-in-nepal', sku: 'SAM-ZD8U',
    name: 'Samsung Galaxy Z Fold8 Ultra', price: 299999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Top-tier foldable — tablet productivity in a portable body, up to 1TB storage, Galaxy AI, 12/256 & 12/512.',
    desc: `The Samsung Galaxy Z Fold8 Ultra brings the productivity of a tablet and the portability of a smartphone together in a refined foldable design. Its spacious foldable display opens into an expansive canvas for multitasking, entertainment and everyday productivity.\n\nPowerful performance, versatile cameras and advanced Galaxy AI capabilities keep everything fast and useful — split-screen apps, desktop-style windows and on-device assistants all run smoothly on the large inner screen.\n\nStorage runs from 12GB/256GB to 12GB/512GB in Violet Shadow, Graphite and Cream. See the Samsung Galaxy Z Fold8 Ultra price in Nepal at Digital Store — genuine stock, official warranty and fast nationwide delivery.`,
    specs: { 'Main display': 'Large foldable Dynamic AMOLED 2X 120Hz', Performance: 'Flagship chipset with Galaxy AI', Camera: 'Versatile multi-lens camera system', Memory: '12GB RAM · 256GB / 512GB storage' },
    ov: [['Violet Shadow/12/256GB', 299999, 0], ['Violet Shadow/12/512GB', 339999, 0], ['Graphite/12/256GB', 299999, 0], ['Graphite/12/512GB', 339999, 0], ['Cream/12/256GB', 299999, 0], ['Cream/12/512GB', 339999, 0]],
  },
  {
    slug: 'samsung-galaxy-z-fold7-price-in-nepal', sku: 'SAM-ZD7',
    name: 'Samsung Galaxy Z Fold7', price: 279999, mrp: null, qty: 1, f: 1, n: 1,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Ultra-slim foldable with an 8.0-inch inner display, 6.5-inch 120Hz cover screen and Snapdragon 8 Elite, 12/256GB.',
    desc: `The Samsung Galaxy Z Fold7 redefines the foldable smartphone with an ultra-slim, lightweight design and a spacious 8.0-inch QXGA+ Dynamic AMOLED 2X main display that unfolds into an immersive canvas for multitasking, entertainment and productivity.\n\nPowered by the Snapdragon 8 Elite for Galaxy it delivers fast, responsive performance, while the 6.5-inch 120Hz cover display covers everything you do with the phone closed. The camera system, battery and hinge have all been refined over previous generations.\n\nAvailable in Silver Shadow with 12GB/256GB. Buy the Samsung Galaxy Z Fold7 price in Nepal from Digital Store with genuine stock, official warranty and 0% EMI.`,
    specs: { 'Main display': '8.0-inch QXGA+ Dynamic AMOLED 2X', 'Cover display': '6.5-inch with 120Hz', Chipset: 'Snapdragon 8 Elite for Galaxy', Memory: '12GB RAM · 256GB storage' },
    ov: [['Silver Shadow/12/256GB', 279999, 1]],
  },
  {
    slug: 'samsung-galaxy-s26-price-in-nepal', sku: 'SAM-S26',
    name: 'Samsung Galaxy S26', price: 139999, mrp: null, qty: 2, f: 1, n: 1,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: '6.3-inch 2026 flagship with 120Hz AMOLED, 50MP + 12MP + 10MP cameras and intelligent Galaxy AI, 12/256GB.',
    desc: `The Samsung Galaxy S26 combines a sleek, refined design with powerful performance and intelligent Galaxy AI features for a smarter everyday experience. Its 6.3-inch FHD+ Dynamic AMOLED 2X display with an adaptive 120Hz refresh rate delivers smooth scrolling, vibrant colours and immersive viewing.\n\nThe advanced camera system uses a 50MP wide camera, a 12MP ultra-wide and a 10MP telephoto to cover everything from group shots to distant detail, with Galaxy AI assisting across photos, calls and messaging. The phone is refined in size, staying comfortable in one hand.\n\nOffered in Cobalt Violet with 12GB/256GB. See the Samsung Galaxy S26 price in Nepal at Digital Store — genuine stock, official warranty and fast nationwide delivery.`,
    specs: { Display: '6.3-inch FHD+ Dynamic AMOLED 2X 120Hz', Camera: '50MP wide + 12MP ultra-wide + 10MP telephoto', Intelligence: 'Galaxy AI across camera, calls and productivity', Memory: '12GB RAM · 256GB storage' },
    ov: [['Cobalt Violet/12/256GB', 139999, 2]],
  },
  // ---- part 2: Open Box units (tested & working, cosmetics vary) ------------
  {
    slug: 'samsung-galaxy-z-fold6-12256gb-open-box', sku: 'SAM-ZD6-OB',
    name: 'Samsung Galaxy Z Fold6 12/256GB (Open Box)', price: 150000, mrp: null, qty: 2, f: 0, n: 0,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Open Box Galaxy Z Fold6 with 12GB/256GB — tested and working, condition may vary, big saving over a new unit.',
    desc: `This is an Open Box Samsung Galaxy Z Fold6 (12GB/256GB): a display or return unit that has been tested and verified to work properly, but which may show minor to visible cosmetic marks such as scratches or signs of handling. The exact cosmetic condition varies between units.\n\nEverything inside is standard — the 7.6-inch inner display, the 6.3-inch cover screen, the Snapdragon 8 Gen 3 chipset, the triple camera and the foldable hinge all perform exactly as they do on a new unit. Storage is 256GB with 12GB of RAM.\n\nStock is limited to a couple of units in Silver Shadow and Navy. Call 9861060000 to confirm the condition of the specific unit, or buy the Samsung Galaxy Z Fold6 Open Box price in Nepal from Digital Store with fast nationwide delivery.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '12GB RAM · 256GB storage', Display: '7.6-inch main · 6.3-inch cover', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Silver Shadow', 150000, 1], ['Navy', 150000, 1]],
  },
  {
    slug: 'samsung-galaxy-z-flip6-12256gb-open-box', sku: 'SAM-ZF6-OB',
    name: 'Samsung Galaxy Z Flip6 12/256GB (Open Box)', price: 112000, mrp: null, qty: 2, f: 0, n: 0,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Open Box Galaxy Z Flip6 12/256GB — fully tested and working, cosmetics may vary, save over new stock.',
    desc: `This Open Box Samsung Galaxy Z Flip6 (12GB/256GB) is a returned or display unit that has been tested and verified to work properly. It may show minor to visible cosmetic marks such as scratches or handling marks, and the exact condition varies from unit to unit.\n\nFunctionally it is a full Z Flip6: the 6.7-inch main display, the 3.4-inch FlexWindow, the 50MP camera, the Snapdragon 8 Gen 3 chipset and 12GB of RAM with 256GB of storage all behave as new.\n\nUnits are available in Blue and Silver Shadow, and quantities are limited. Call 9861060000 to check the condition of the exact unit you would receive, or order the Samsung Galaxy Z Flip6 Open Box price in Nepal from Digital Store with fast delivery.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '12GB RAM · 256GB storage', Display: '6.7-inch main · 3.4-inch FlexWindow', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Blue', 112000, 1], ['Silver Shadow', 112000, 1]],
  },
  {
    slug: 'samsung-galaxy-s25-ultra-12256gb-open-box', sku: 'SAM-S25U-OB',
    name: 'Samsung Galaxy S25 Ultra 12/256GB (Open Box)', price: 155000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Open Box S25 Ultra 12/256GB — tested and working, condition may vary, currently out of stock.',
    desc: `This is an Open Box Samsung Galaxy S25 Ultra (12GB/256GB): a display, return or replacement unit that has been tested and verified to work properly while possibly showing minor to visible cosmetic marks. The exact cosmetic condition varies between units — call 9861060000 for details.\n\nYou still get the full flagship package: the 6.9-inch QHD+ 120Hz display, the built-in S Pen, the 200MP quad camera system, the Snapdragon 8 Elite chipset and 12GB of RAM with 256GB of storage.\n\nThis unit is currently out of stock — leave your details with us and we will notify you when the next Open Box batch arrives. Check the Samsung Galaxy S25 Ultra Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '12GB RAM · 256GB storage', Display: '6.9-inch QHD+ 120Hz with S Pen', Warranty: 'Ask in store for the applicable warranty' },
    qty: 0,
  },
  {
    slug: 'samsung-galaxy-s24-ultra-12256gb-open-box', sku: 'SAM-S24U-OB',
    name: 'Samsung Galaxy S24 Ultra 12/256GB (Open Box)', price: 135000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy S Series', sub: 'Smartphone',
    short: 'Open Box S24 Ultra 12/256GB with S Pen — tested and working, condition varies, out of stock now.',
    desc: `This Open Box Samsung Galaxy S24 Ultra (12GB/256GB) has been tested and verified to work properly, but it may carry cosmetic marks from display or return handling. Every unit is checked before sale and the exact condition can differ — call 9861060000 to ask about a specific unit.\n\nIt remains a flagship: titanium body, 6.8-inch QHD+ display, 200MP camera with 5x periscope zoom, the built-in S Pen and the Snapdragon 8 Gen 3 chipset with 12GB of RAM and 256GB of storage.\n\nCurrently out of stock. Ask to be notified when a new Open Box batch lands, or compare it with new S24 Ultra stock. See the Samsung Galaxy S24 Ultra Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '12GB RAM · 256GB storage', Display: '6.8-inch QHD+ with S Pen', Warranty: 'Ask in store for the applicable warranty' },
    qty: 0,
  },
  {
    slug: 'samsung-galaxy-z-fold5-5g-12256gb-open-box', sku: 'SAM-ZD5-OB',
    name: 'Samsung Galaxy Z Fold5 5G 12/256GB (Open Box)', price: 135000, mrp: null, qty: 3, f: 0, n: 0,
    series: 'Galaxy Z Series', sub: 'Smartphone',
    short: 'Open Box Z Fold5 5G — 12GB/256GB, tested and working, cosmetics vary; three units in stock.',
    desc: `The Open Box Samsung Galaxy Z Fold5 5G (12GB/256GB) is a display or return unit tested and verified to work properly, with cosmetic condition that may range from near-mint to visibly marked. Units are inspected before sale and you can call 9861060000 for the exact condition.\n\nInside it is a complete foldable flagship: the large inner Dynamic AMOLED display, the cover screen, the Snapdragon 8 Gen 2 chipset, a capable triple camera and 12GB of RAM with 256GB of storage — the same hardware experience as a new Fold5.\n\nThree units are available right now. Buy the Samsung Galaxy Z Fold5 5G Open Box price in Nepal from Digital Store with genuine stock and fast nationwide delivery.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '12GB RAM · 256GB storage', Design: 'Book-style foldable with 5G', Warranty: 'Ask in store for the applicable warranty' },
    qty: 3,
  },
  {
    slug: 'samsung-galaxy-a56-5g-8128gb-open-box', sku: 'SAM-A56-OB',
    name: 'Samsung Galaxy A56 5G 8/128GB (Open Box)', price: 59000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Open Box A56 5G with 8GB/128GB — fully tested, condition may vary, out of stock at the moment.',
    desc: `This Open Box Samsung Galaxy A56 5G (8GB/128GB) is a returned or display unit that has been tested and verified to work properly. Cosmetic marks such as light scratches may be present and vary between units — call 9861060000 to confirm the condition of the exact phone.\n\nYou get the full A56 experience: the 6.6-inch 120Hz AMOLED display, the 50MP OIS camera, the metal frame with IP67 protection and 8GB of RAM with 128GB of storage.\n\nStock is currently out in Graphite, Lightgrey and Olive. Ask to be notified when new Open Box A56 units arrive, or compare with new A56 stock. See the Samsung Galaxy A56 5G Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '8GB RAM · 128GB storage', Display: '6.6-inch AMOLED 120Hz with IP67', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Graphite', 59000, 0], ['Lightgray', 59000, 0], ['Olive', 59000, 0]],
  },
  {
    slug: 'samsung-galaxy-a55-5g-8gb128gb-open-box', sku: 'SAM-A55-OB',
    name: 'Samsung Galaxy A55 5G 8GB/128GB (Open Box)', price: 52000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Open Box A55 5G 8GB/128GB — tested and working, cosmetics vary; ask us about the next batch.',
    desc: `This Open Box Samsung Galaxy A55 5G (8GB/128GB) has been tested and verified to work properly while possibly showing cosmetic marks from display or return handling. Condition varies unit to unit, so call 9861060000 before buying if you want the exact grade.\n\nThe hardware is unchanged from new stock: a metal-framed body, the 6.6-inch Super AMOLED 120Hz display, the 50MP OIS camera, stereo speakers and IP67 protection, with 8GB of RAM and 128GB of storage.\n\nUnits come in Ice Blue, Lilac and Navy and are currently out of stock. Ask to be notified when the next batch arrives, or browse the new A55 listing. See the Samsung Galaxy A55 5G Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '8GB RAM · 128GB storage', Display: '6.6-inch AMOLED 120Hz with IP67', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Ice Blue', 52000, 0], ['Lilac', 52000, 0], ['Navy', 52000, 0]],
  },
  {
    slug: 'samsung-galaxy-a36-5g-8gb128gb-open-box', sku: 'SAM-A36-OB',
    name: 'Samsung Galaxy A36 5G 8GB/128GB (Open Box)', price: 45000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Open Box A36 5G 8GB/128GB — tested and working, condition may vary, currently out of stock.',
    desc: `The Open Box Samsung Galaxy A36 5G (8GB/128GB) is a display or return unit that has been tested and verified to work properly. Cosmetic marks may be present and differ between units — call 9861060000 to ask about the specific phone you would receive.\n\nFunctionally it is a normal A36: the 6.6-inch 120Hz AMOLED display, the 50MP OIS camera, 5G connectivity and IP67 protection, with 8GB of RAM and 128GB of storage on board.\n\nAvailable previously in Lime, White and Black, and now out of stock. Ask to be notified when more Open Box A36 units land, or compare with new A36 stock. See the Samsung Galaxy A36 5G Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '8GB RAM · 128GB storage', Display: '6.6-inch AMOLED 120Hz with IP67', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Lime', 45000, 0], ['White', 45000, 0], ['Black', 45000, 0]],
  },
  {
    slug: 'samsung-galaxy-m16-5g-6gb128gb-open-box', sku: 'SAM-M16-OB',
    name: 'Samsung Galaxy M16 5G 6GB/128GB (Open Box)', price: 22000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy M Series', sub: 'Smartphone',
    short: 'Open Box M16 5G with 6GB/128GB — tested and working, cosmetics vary, out of stock right now.',
    desc: `This Open Box Samsung Galaxy M16 5G (6GB/128GB) has been tested and verified to work properly, though the unit may show cosmetic marks from handling or display use. The exact condition varies — call 9861060000 for details before ordering.\n\nIt is a practical M-series phone: a large display, a long-lasting battery, 5G connectivity and Samsung One UI with Knox security, plus 6GB of RAM and 128GB of storage for everyday apps and media.\n\nColour options are Light Pink, Light Green and Black. Units are currently out of stock; ask to be notified when a new Open Box batch arrives. See the Samsung Galaxy M16 5G Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '6GB RAM · 128GB storage', Network: '5G · Dual SIM', Warranty: 'Ask in store for the applicable warranty' },
    ov: [['Light Pink', 22000, 0], ['Light Green', 22000, 0], ['Black', 22000, 0]],
  },
  {
    slug: 'samsung-galaxy-m15-5g-6gb128gb-open-box', sku: 'SAM-M15-OB',
    name: 'Samsung Galaxy M15 5G 6GB/128GB (Open Box)', price: 20000, mrp: null, qty: 0, f: 0, n: 0,
    series: 'Galaxy M Series', sub: 'Smartphone',
    short: 'Open Box M15 5G with 6GB/128GB and a 6,000mAh battery — tested and working, currently out of stock.',
    desc: `This Open Box Samsung Galaxy M15 5G (6GB/128GB) is a returned or display unit that has been tested and verified to work properly, with cosmetic condition that may vary from unit to unit. Call 9861060000 to confirm the grade of the exact phone.\n\nIt retains the M-series strengths: a Super AMOLED 90Hz display, a 6,000mAh battery for multi-day endurance, 5G connectivity and a triple-camera setup, backed by One UI and Samsung's security updates.\n\nThis configuration is currently out of stock. Ask to be notified when new Open Box M15 units arrive, or look at the new M15 5G listing. See the Samsung Galaxy M15 5G Open Box price in Nepal at Digital Store.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '6GB RAM · 128GB storage', Battery: '6,000mAh with fast charging', Warranty: 'Ask in store for the applicable warranty' },
    qty: 0,
  },
  {
    slug: 'samsung-galaxy-a26-5g-8gb128gb-open-box', sku: 'SAM-A26-OB',
    name: 'Samsung Galaxy A26 5G 8GB/128GB (Open Box)', price: 37000, mrp: null, qty: 10, f: 0, n: 0,
    series: 'Galaxy A Series', sub: 'Smartphone',
    short: 'Open Box A26 5G 8GB/128GB — tested and working, condition may vary; ten units in stock at the best price.',
    desc: `This Open Box Samsung Galaxy A26 5G (8GB/128GB) is a display or return unit that has been tested and verified to work properly. Cosmetic marks may be present and differ between units, so call 9861060000 if you want to know the exact condition before buying.\n\nEverything else is standard A26: a 6.6-inch 120Hz display, a 50MP camera, 5G connectivity, IP67 protection and One UI with years of updates ahead, with 8GB of RAM and 128GB of storage.\n\nTen units are available, making this one of the best-value Samsung 5G phones in Nepal right now. Buy the Samsung Galaxy A26 5G Open Box price in Nepal from Digital Store with genuine stock and fast nationwide delivery.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Configuration: '8GB RAM · 128GB storage', Display: '6.6-inch 120Hz with IP67', Warranty: 'Ask in store for the applicable warranty' },
    qty: 10,
  },
]

/* ------------------------------------------------------------------ uniqueness check */
const bases = new Set()
for (const p of PRODUCTS) {
  const b = baseOf(p.slug)
  if (b.length > 64) throw new Error(`file base too long (${b.length}): ${b}`)
  if (bases.has(b)) throw new Error(`duplicate file base: ${b}`)
  bases.add(b)
  if (!GALLERY[p.slug]) throw new Error(`missing gallery for ${p.slug}`)
}

/* ------------------------------------------------------------------ helpers */
const pickDefault = (variants, target) => {
  if (!variants.length) return null
  const instock = variants.filter((v) => v.qty > 0)
  const pool = instock.length ? instock : variants
  return pool.find((v) => v.price === target) || [...pool].sort((a, b) => a.price - b.price)[0]
}

/* ------------------------------------------------------------------ seed */
console.log('Downloading product photos…')
for (const p of PRODUCTS) {
  const paths = await ensurePhotos({ slug: p.slug, photos: GALLERY[p.slug] })
  p.image = paths[0]
  p.gallery = paths.slice(1)
  p.files = GALLERY[p.slug]
}

db.exec('BEGIN')
try {
  let made = 0, updated = 0
  for (const p of PRODUCTS) {
    const variants = (p.ov || []).map(([opt, price, qty], i) => ({
      name: optLabel(opt), sku: `${p.sku}-${i + 1}`, mrp: p.mrp, price,
      qty: Math.min(Number(qty) || 0, 10), isDefault: 0,
    }))
    const totalQty = Math.min(variants.length ? variants.reduce((s, v) => s + v.qty, 0) : (p.qty || 0), 10)
    const def = pickDefault(variants, p.price)
    if (def) def.isDefault = 1
    const stock = totalQty > 0 ? 1 : 0

    const extra = JSON.stringify({
      subcategory: p.sub, series: p.series, short_description: p.short, thumb_alt: `${p.name} price in Nepal`,
      tags: `smartphone, Samsung, 5G, ${p.series}`, stock_status: stock ? 'in_stock' : 'out_of_stock',
      seo: { meta_title: seoTitle(p), meta_description: seoDesc(p), meta_keywords: `${p.name}, Samsung phone price in Nepal, buy Samsung phone online, ${p.series}`, og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store' },
    })

    const existing = db.prepare('SELECT id FROM products WHERE slug=?').get(p.slug)
    let pid
    if (existing) {
      pid = existing.id
      db.prepare(`UPDATE products SET name=?,brand=?,category=?,price=?,mrp=?,stock=?,qty=?,image=?,description=?,specs=?,featured=?,is_new=?,variants=?,sku=?,lifecycle=?,extra=? WHERE id=?`)
        .run(p.name, BRAND, CATEGORY, p.price, p.mrp, stock, totalQty, p.image, p.desc, JSON.stringify(p.specs), p.f, p.n, variants.length > 1 ? 1 : 0, p.sku, 'published', extra, pid)
      updated++
    } else {
      const r = db.prepare(`INSERT INTO products(slug,name,brand,category,price,mrp,stock,qty,image,description,specs,featured,is_new,variants,rating,reviews,sku,lifecycle,extra)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(p.slug, p.name, BRAND, CATEGORY, p.price, p.mrp, stock, totalQty, p.image, p.desc, JSON.stringify(p.specs), p.f, p.n, variants.length > 1 ? 1 : 0, 4.5, 0, p.sku, 'published', extra)
      pid = Number(r.lastInsertRowid)
      made++
    }

    for (const v of variants) {
      const cur = db.prepare('SELECT id FROM variants WHERE product_id=? AND name=?').get(pid, v.name)
      if (cur) db.prepare('UPDATE variants SET sku=?,mrp=?,price=?,qty=?,active=1 WHERE id=?').run(v.sku, v.mrp, v.price, v.qty, cur.id)
      else db.prepare('INSERT INTO variants(product_id,name,sku,mrp,price,qty,attrs,active,is_default) VALUES(?,?,?,?,?,?,?,1,?)')
        .run(pid, v.name, v.sku, v.mrp, v.price, v.qty, '{}', v.isDefault ? 1 : 0)
      if (v.isDefault) db.prepare('UPDATE variants SET is_default=1 WHERE product_id=? AND name=?').run(pid, v.name)
    }
    db.prepare('UPDATE variants SET sku=? WHERE product_id=? AND (sku IS NULL OR sku=\'\')').run(p.sku, pid)

    db.prepare('DELETE FROM product_images WHERE product_id=?').run(pid)
    p.gallery.forEach((img, i) => db.prepare('INSERT INTO product_images(product_id,image,sort) VALUES(?,?,?)').run(pid, img, i))

    const row = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get('products/' + p.slug)
    if (row) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(p.name, seoTitle(p), seoDesc(p), row.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)")
      .run('products/' + p.slug, p.name, '', seoTitle(p), seoDesc(p), 100)
    console.log(`${existing ? 'updated' : 'added '}  ${p.name.padEnd(48)} ${rs(p.price)}  ${1 + p.gallery.length} photo(s)  qty ${totalQty}`)
  }

  // brand + the Galaxy series used above (the admin Series dropdown reads this table)
  db.prepare('INSERT OR IGNORE INTO brands(name,slug,visible) VALUES(?,?,1)').run(BRAND, slugify(BRAND))
  const brandId = db.prepare('SELECT id FROM brands WHERE name=?').get(BRAND).id
  for (const name of [...new Set(PRODUCTS.map((p) => p.series))]) {
    const slug = slugify(name)
    if (!db.prepare('SELECT id FROM series WHERE brand_id=? AND slug=?').get(brandId, slug)) {
      db.prepare('INSERT INTO series(brand_id,name,slug,visible) VALUES(?,?,?,1)').run(brandId, name, slug)
      console.log(`+ series  ${name}`)
    }
  }

  const site = 'Digital Store'
  const pages = [
    ['categories/samsung-phones', 'Samsung Phones', `Samsung Mobile Phone Price in Nepal (2026) — Galaxy S26, Z Fold8, A56, M15 & Open Box | ${site}`,
      `Samsung phone price in Nepal: Galaxy S26 Ultra, Z Fold8, Z Flip8, S25 Ultra, A56, A36, A17 5G and Open Box deals. Genuine stock, official warranty, EMI and fast delivery.`, 21],
    ['blog/samsung-phone-price-in-nepal', 'Samsung Phone Price in Nepal: Complete Buying Guide', `Samsung Phone Price in Nepal (2026): Buying Guide | ${site}`,
      `Compare Samsung phone prices in Nepal — Galaxy S26, S25, Z Fold8, Z Flip8, A56, A36, A17 and M series. Specs, storage options, warranty and EMI explained.`, 63],
  ]
  for (const [slug, title, metaTitle, metaDesc, sort] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, sort)
  }

  const faqs = [
    ['Where can I buy genuine Samsung phones in Nepal?', `${site} stocks 100% genuine Samsung phones — Galaxy S26 Ultra, Z Fold8, Z Flip8, S25 Ultra, A56, A36, A17 5G and the M series — with official warranty, cash on delivery, 0% EMI and fast delivery across Nepal.`],
    ['Which Samsung phone is best in Nepal under Rs. 50,000?', 'The Galaxy A17 5G and A36 5G are the best-value picks: both give you a big 120Hz AMOLED display, a 50MP camera with OIS, 5G and a 5,000mAh battery. The Galaxy A26 5G Open Box at Rs. 37,000 is even cheaper if you do not mind a display unit.'],
    ['What is the Samsung Galaxy S25 Ultra price in Nepal?', 'The Galaxy S25 Ultra is Rs. 184,999 for 12GB/256GB and Rs. 199,999 for 12GB/512GB at Digital Store, in Titanium Black, White Silver and Silver Blue.'],
    ['Do you sell Open Box Samsung phones?', 'Yes. Open Box units are display or return stock that we have tested and verified to work — cosmetics may vary, so call 9861060000 for the exact condition of a unit before buying.'],
    ['Is EMI available on Samsung phones?', 'Yes, 0% EMI up to 12 months is available on selected cards and banks for orders over Rs. 30,000, plus free delivery on orders over Rs. 50,000.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  const blogSlug = 'samsung-phone-price-in-nepal'
  const blog = {
    title: 'Samsung Phone Price in Nepal (2026): The Complete Buying Guide',
    body: `Samsung's range in Nepal now runs from a Rs. 17,999 entry phone to a Rs. 2,99,999 foldable, so the trick is knowing which line fits your budget before you compare specs. This guide explains the Galaxy S, Z, A and M families and what they should really cost.\n\nStart with the A series if you want the most phone for the money. The Galaxy A17 5G gives you a 6.7-inch 90Hz AMOLED, a 50MP camera with OIS and a 5,000mAh battery from Rs. 44,999, while the A36 5G and A56 5G add 120Hz displays, IP67 water resistance and longer software support. The M series — M15, M16, M17 — prioritises battery life with its 6,000mAh-class cells, which suits heavy callers, students and travellers.\n\nFor flagship performance look at the Galaxy S26 and S25 lines. The S26 starts at Rs. 1,39,999 with a 6.3-inch 120Hz display and a triple camera, the S25 Ultra at Rs. 1,84,999 adds a 200MP camera, S Pen and Snapdragon 8 Elite, and the S26 Ultra at Rs. 2,24,999 tops the range with up to 16GB RAM and 1TB of storage. If you want the foldable form factor, the Z Flip8 at Rs. 1,94,999 folds into a pocket and the Z Fold8 at Rs. 2,74,999 opens into a 7.6-inch tablet, with the Z Fold8 Ultra at Rs. 2,99,999 for the largest screen.\n\nWe also carry Open Box units — tested, fully working phones with cosmetics that may vary — which cut a further 20–30% off the new price. Whatever you choose, confirm the warranty covers Nepal, check the exact storage and colour before ordering, and buy from a retailer that ships genuine stock. Digital Store lists every Samsung phone with transparent pricing, EMI options and delivery across Nepal.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 103)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
