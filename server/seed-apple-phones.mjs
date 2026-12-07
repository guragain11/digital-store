/*
 * Seeds the Apple iPhone collection (phones only) into the store database.
 *
 *   node server/seed-apple-phones.mjs
 *
 * - Downloads every product photo (main + gallery) into server/uploads (served at /uploads/…)
 * - Inserts products + variants (price = Oliz price; MRP only when Oliz shows a crossed-out price)
 * - Adds gallery rows (product_images), SEO entries, FAQs, a blog post and the iPhone series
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
const CATEGORY = 'apple-phones'
const BRAND = 'Apple'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// local file base = the Oliz slug itself (unique; all iPhone slugs are short enough for the 80-char image column)
const baseOf = (slug) => slug

// "Black/128 GB" -> { colour: 'Black', storage: '128 GB' } (any Oliz option order)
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
  'iphone-16': ['product_image-iphone-16-colours-7616.webp', 'product_image-img_0673-4064.webp', 'product_image-img_0678-4669.webp', 'product_image-img_0679-0700.webp', 'product_image-img_0677-9121.webp'],
  'iphone-15': ['product_image-iphone-15-free-adapter-4190.webp', 'product_image-rosa_iphone_15_black_pdp_image_position-1a_black_color_1_2-2295.webp', 'product_image-rosa_iphone_15_blue_pdp_image_position-1a_blue_color_1_2-5901.webp', 'product_image-rosa_iphone_15_green_pdp_image_position-1a_green_color_1_2-9983.webp', 'product_image-rosa_iphone_15_pink_pdp_image_position-1a_pink_color_1_2-4606.webp'],
  'iphone-14': ['product_image-iphone-14-free-adapter-2769.webp', 'product_image-iphone-14-midnight-1717.webp', 'product_image-iphone-14-starlight-5747.webp', 'product_image-iphone-14-blue-9782.webp'],
  'iphone-17-pro-max-price-in-nepal': ['product_image-iphone-17-pro-max-free-adapter-3961.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-0135.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-camera-4197.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-camera-side-8761.webp', 'product_image-iphone-17-pro-series-deep-blue-price-in-nepal-3624.webp'],
  'apple-iphone-17-pro-price-in-nepal': ['product_image-iphone-17-pro-max-free-adapter-5424.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-2492.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-camera-6239.webp', 'product_image-iphone-17-pro-series-cosmic-orange-price-in-nepal-camera-side-0878.webp', 'product_image-iphone-17-pro-series-deep-blue-price-in-nepal-camera-6332.webp'],
  'iphone-air-price-in-nepal': ['product_image-iphone-air-free-adapter-9902.webp', 'product_image-apple-iphone-17-air-cloud-white-and-price-in-nepal-9590.webp', 'product_image-apple-iphone-17-air-cloud-white-and-price-in-nepal-camera-4442.webp', 'product_image-apple-iphone-17-air-cloud-white-and-price-in-nepal-side-8969.webp', 'product_image-apple-iphone-17-air-light-gold-and-price-in-nepal-3423.webp'],
  'iphone-17-price-in-nepal': ['product_image-iphone-17-free-adapter-9127.webp', 'product_image-apple-iphone-17-black-and-price-in-nepal-7604.webp', 'product_image-apple-iphone-17-black-and-price-in-nepal-camera-2158.webp', 'product_image-apple-iphone-17-black-and-price-in-nepal-side-5635.webp', 'product_image-apple-iphone-17-white-and-price-in-nepal-0653.webp'],
  'iphone-16e-128gb-open-box': ['product_image-product_image-b1_6-1693-9346.webp'],
  'iphone-17e': ['product_image-iphone-17e-collection-9526.webp', 'product_image-iphone-17e-pink-front-8853.webp', 'product_image-iphone-17e-pink-front-side-2647.webp', 'product_image-iphone-17e-pink-close-up-6571.webp', 'product_image-iphone-17e-white-8002.webp'],
  'iphone-18-pro-price-in-nepal': ['product_image-iphone-18-pro-max-2-2969.webp', 'product_image-apple-iphpne-18-pro-4775.webp', 'product_image-apple-iphpne-18-pro-1576.webp', 'product_image-apple-iphpne-18-pro-5358.webp', 'product_image-apple-iphpne-18-pro-0773.webp'],
  'phone-18-pro-max-price-in-nepal': ['product_image-iphone-18-pro-max-2-1630.webp', 'product_image-apple-iphpne-18-pro-max-burgundy-8314.webp', 'product_image-apple-iphpne-18-pro-max-glacier-4803.webp', 'product_image-apple-iphpne-18-pro-max-0214.webp', 'product_image-apple-iphpne-18-pro-max-black-4719.webp'],
  'iphone-duo-price-in-nepal': ['product_image-apple-iphone-duo-3837.webp', 'product_image-apple-iphone-duo-1286.webp', 'product_image-iphone-duo-finish-select-202609-nightsky-9602.webp', 'product_image-iphone-duo-finish-select-202609-nightskyav3-2795.webp', 'product_image-iphone-duo-finish-select-202609-nightskyav4geous-9246.webp'],
}

/* ------------------------------------------------------------------ catalogue */
const PRODUCTS = [
  // ---- base / current lines --------------------------------------------------
  {
    slug: 'iphone-16', sku: 'APH-16',
    name: 'iPhone 16', price: 165099, mrp: null, qty: 0, f: 0, n: 0,
    series: 'iPhone Base Series', sub: 'Smartphone',
    short: '6.1-inch Super Retina XDR iPhone 16 with the A18 chip, 48MP Fusion camera and Camera Control — 128GB in five colours.',
    desc: `The iPhone 16 delivers powerful performance, advanced photography and a sleek design in a compact size. Its 6.1-inch Super Retina XDR display shows crisp detail and vibrant colours with HDR, while Ceramic Shield protection keeps the front glass tough. It is the everyday iPhone for people who want flagship speed without a flagship-sized phone.\\n\\nInside, the A18 chip with a new 6-core GPU makes gaming, editing and on-device AI tasks feel effortless, and the 48MP Fusion camera captures sharp photos with a 2x telephoto option built in. The Camera Control button opens the camera and adjusts settings in one press, and the Action button can be set to anything from a torch to a voice memo.\\n\\nChoose Ultramarine, Pink, Black, White or Teal with 128GB of storage. Buy the iPhone 16 price in Nepal from Digital Store with genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: '6.1-inch Super Retina XDR', Chipset: 'A18 with 6-core GPU', Camera: '48MP Fusion + 12MP Ultra Wide', Storage: '128GB' },
    ov: [['Ultramarine/128 GB', 165099, 0], ['Pink/128 GB', 165099, 1], ['Black/128 GB', 165099, 0], ['White/128 GB', 165099, 1], ['Teal/128 GB', 165099, 1]],
  },
  {
    slug: 'iphone-15', sku: 'APH-15',
    name: 'iPhone 15', price: 145999, mrp: null, qty: 0, f: 0, n: 0,
    series: 'iPhone Base Series', sub: 'Smartphone',
    short: '6.1-inch iPhone 15 with Dynamic Island, A16 Bionic, a 48MP main camera and USB-C — 128GB in Black, Blue and Pink.',
    desc: `The iPhone 15 pairs a stunning colour-infused design with the features that matter: a 6.1-inch Super Retina XDR display with Dynamic Island, a 48MP main camera that adds a 2x telephoto view, and USB-C for a single cable across all your devices.\\n\\nThe A16 Bionic chip keeps apps, games and computational photography fast and efficient, while Ceramic Shield protects the front and the phone is water and dust resistant. Portrait mode with focus and depth control, Smart HDR and up to two days of battery life round out a genuinely complete package.\\n\\nAvailable in Black, Blue and Pink with 128GB of storage, and in stock now. See the iPhone 15 price in Nepal at Digital Store — genuine stock, official warranty and fast nationwide delivery.`,
    specs: { Display: '6.1-inch Super Retina XDR with Dynamic Island', Chipset: 'A16 Bionic', Camera: '48MP main + 12MP Ultra Wide', Storage: '128GB · USB-C' },
    ov: [['Black/128 GB', 145999, 10], ['Blue/128 GB', 145999, 0], ['Pink/128 GB', 145999, 0]],
  },
  {
    slug: 'iphone-14', sku: 'APH-14',
    name: 'iPhone 14', price: 93499, mrp: null, qty: 0, f: 0, n: 0,
    series: 'iPhone Base Series', sub: 'Smartphone',
    short: 'Proven iPhone 14 with A15 Bionic, a dual 12MP camera, Crash Detection and Emergency SOS — 128GB in three colours.',
    desc: `The iPhone 14 offers strong performance, advanced safety features and excellent photography in a sleek, durable design. Its 6.1-inch Super Retina XDR display delivers sharp detail, vibrant colours and HDR for an immersive viewing experience, and the A15 Bionic chip with a 5-core GPU keeps multitasking smooth and energy efficient.\\n\\nThe dual-camera system — a 12MP main sensor with Photonic Engine night shots and a 12MP ultra-wide — covers everything from group photos to landscapes. Safety comes standard with Crash Detection and Emergency SOS, and Ceramic Shield plus water resistance keep the phone protected.\\n\\nChoose Midnight, Starlight or Blue with 128GB of storage. Buy the iPhone 14 price in Nepal from Digital Store — a proven flagship at its best current price, with official warranty and 0% EMI.`,
    specs: { Display: '6.1-inch Super Retina XDR', Chipset: 'A15 Bionic with 5-core GPU', Camera: '12MP main + 12MP Ultra Wide', Safety: 'Crash Detection · Emergency SOS' },
    ov: [['Midnight/128GB', 93499, 0], ['Starlight/128GB', 93499, 0], ['Blue/128GB', 93499, 0]],
  },
  // ---- 17 generation ---------------------------------------------------------
  {
    slug: 'iphone-17-pro-max-price-in-nepal', sku: 'APH-17PM',
    name: 'iPhone 17 Pro Max', price: 235399, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Pro Series', sub: 'Smartphone',
    short: "Apple's biggest flagship — 6.9-inch ProMotion display, A19 Pro with vapor-chamber cooling, 48MP triple Pro camera; 256GB to 2TB.",
    desc: `The Apple iPhone 17 Pro Max is built for creators and power users who want Apple's best display, battery and cameras. Its expansive 6.9-inch Super Retina XDR screen with ProMotion 120Hz makes everything fluid, while the A19 Pro chip with vapor-chamber cooling delivers sustained performance for gaming, video and AI tasks without throttling.\\n\\nA 48MP triple Pro camera system — main, ultra-wide and telephoto — handles everything from everyday snaps to studio-grade video, supported by Photonic Engine night mode and ProRAW. The aluminium unibody frame, Ceramic Shield front and back, and the largest battery ever fitted to an iPhone easily cover a heavy day of shooting, streaming and calls.\\n\\nStorage runs from 256GB to 2TB in Cosmic Orange, Deep Blue and Silver. See the iPhone 17 Pro Max price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: '6.9-inch Super Retina XDR with ProMotion', Chipset: 'A19 Pro with vapor-chamber cooling', Camera: '48MP triple Pro camera system', Storage: '256GB / 512GB / 1TB / 2TB' },
    ov: [['Cosmic Orange/256GB', 235399, 10], ['Cosmic Orange/512GB', 276399, 0], ['Cosmic Orange/1TB', 317599, 0], ['Cosmic Orange/2TB', 399399, 0], ['Deep Blue/256GB', 235399, 0], ['Deep Blue/512GB', 276399, 0], ['Deep Blue/1TB', 317599, 0], ['Deep Blue/2TB', 399399, 0], ['Silver/256GB', 235399, 10], ['Silver/512GB', 276399, 0], ['Silver/1TB', 317599, 0], ['Silver/2TB', 399399, 0]],
  },
  {
    slug: 'apple-iphone-17-pro-price-in-nepal', sku: 'APH-17P',
    name: 'iPhone 17 Pro', price: 214999, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Pro Series', sub: 'Smartphone',
    short: 'Compact Pro — 6.3-inch Super Retina XDR, A19 Pro with vapor chamber and a 48MP triple camera; 256GB and 512GB options.',
    desc: `The Apple iPhone 17 Pro brings Apple's next-generation performance and imaging in a compact, premium build. Its 6.3-inch Super Retina XDR OLED with ProMotion makes scrolling, gaming and video feel fluid, while the A19 Pro — paired with a vapor-chamber thermal design — delivers sustained speed for creative apps, heavy gaming and on-device AI.\\n\\nA new 48MP triple Pro camera system (main, ultra-wide and telephoto) covers every focal length, with Photonic Engine night processing, ProRAW and ProRes video for serious shooters. The aluminium unibody, Ceramic Shield protection and all-day battery complete a phone that works as hard as it looks.\\n\\nChoose Cosmic Orange, Deep Blue or Silver with 256GB or 512GB of storage, and stock is available now. Buy the iPhone 17 Pro price in Nepal from Digital Store with genuine stock, official warranty and 0% EMI.`,
    specs: { Display: '6.3-inch Super Retina XDR with ProMotion', Chipset: 'A19 Pro with vapor-chamber cooling', Camera: '48MP triple Pro camera system', Storage: '256GB / 512GB' },
    ov: [['Cosmic Orange/256GB', 214999, 0], ['Cosmic Orange/512GB', 255899, 0], ['Deep Blue/256GB', 214999, 3], ['Deep Blue/512GB', 255899, 0], ['Silver/256GB', 214999, 1], ['Silver/512GB', 255899, 0]],
  },
  {
    slug: 'iphone-air-price-in-nepal', sku: 'APH-AIR',
    name: 'iPhone Air', price: 190699, mrp: null, qty: 0, f: 0, n: 1,
    series: 'iPhone Air Series', sub: 'Smartphone',
    short: 'The thinnest iPhone ever — Super Retina XDR, A19 chip and a 48MP camera in an impossibly slim body, 256GB Sky Blue.',
    desc: `The iPhone Air delivers the essentials in a thinner, lighter body — perfect for anyone who wants speed, great photos and all-day battery without the bulk. Its vivid Super Retina XDR display, fast A19 chip and 48MP main camera bring sharp detail, smooth performance and beautiful low-light shots.\\n\\nDespite the slim profile it still carries USB-C, 5G, UWB and the latest iOS features, with Ceramic Shield protecting the front and a strong aluminium frame keeping the body rigid. It is the iPhone for people who notice weight in their pocket and care how a phone feels after a full day of use.\\n\\nOffered in Sky Blue with 256GB of storage. See the iPhone Air price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Design: 'Ultra-slim, lightweight aluminium body', Display: 'Super Retina XDR', Chipset: 'A19', Camera: '48MP main · 256GB storage' },
    ov: [['Sky Blue/256GB', 190699, 0]],
  },
  {
    slug: 'iphone-17-price-in-nepal', sku: 'APH-17',
    name: 'iPhone 17', price: 185599, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Base Series', sub: 'Smartphone',
    short: '6.1-inch iPhone 17 with A19 performance, a 48MP camera, Ceramic Shield 2 and ProMotion — 256GB in five colours.',
    desc: `The Apple iPhone 17 delivers fast performance, beautiful photos and all-day battery life in a sleek, durable design. Its 6.1-inch Super Retina XDR display now runs at a smooth ProMotion refresh rate, so scrolling, games and animations all feel fluid, while Ceramic Shield 2 on the front adds seriously improved drop and scratch resistance.\\n\\nThe A19 chip powers a 48MP camera system that captures detailed shots in every light, plus computational features like Photonic Engine night mode and smart portrait controls. A full day of battery, fast charging, USB-C, 5G and iOS features such as Live Translation and clean-up tools make it a well-rounded daily driver.\\n\\nChoose Black, White, Sage, Mist Blue or Lavender with 256GB of storage — stock is available now. Buy the iPhone 17 price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: { Display: '6.1-inch Super Retina XDR with ProMotion', Chipset: 'A19', Durability: 'Ceramic Shield 2 front', Storage: '256GB' },
    ov: [['Black/256GB', 185599, 0], ['White/256GB', 185599, 5], ['Sage/256GB', 185599, 2], ['Mist Blue/256GB', 185599, 2], ['Lavender/256GB', 185599, 4]],
  },
  // ---- e series --------------------------------------------------------------
  {
    slug: 'iphone-16e-128gb-open-box', sku: 'APH-16E-OB',
    name: 'iPhone 16e 128GB (Open Box)', price: 92100, mrp: null, qty: 0, f: 0, n: 0,
    series: 'iPhone e Series', sub: 'Smartphone',
    short: 'Open Box iPhone 16e with 128GB — tested and working, cosmetics may vary, the cheapest way into a modern iPhone.',
    desc: `This is an Open Box Apple iPhone 16e (128GB): a display, return or replacement unit that has been tested and verified to work properly, but which may show cosmetic marks such as scratches or signs of handling. The exact condition varies between units, so call 9861060000 to check the specific unit you would receive.\\n\\nFunctionally it is a complete iPhone 16e — the 6.1-inch Super Retina XDR display, the A18 chip, the 48MP Fusion camera, Ceramic Shield protection and USB-C all perform exactly as they do on a new unit, with 128GB of storage on board.\\n\\nThis unit is currently out of stock; ask to be notified when the next Open Box batch arrives. Compare it with the new iPhone 16e, or see the iPhone 16e Open Box price in Nepal at Digital Store with fast nationwide delivery.`,
    specs: { Condition: 'Open Box — tested and fully working, cosmetics may vary', Display: '6.1-inch Super Retina XDR', Chipset: 'A18 with 48MP Fusion camera', Storage: '128GB' },
    ov: [['128GB', 92100, 0]],
  },
  {
    slug: 'iphone-17e', sku: 'APH-17E',
    name: 'iPhone 17e', price: 132499, mrp: null, qty: 0, f: 0, n: 1,
    series: 'iPhone e Series', sub: 'Smartphone',
    short: "Apple's most affordable 2026 iPhone — A19 chip, 48MP Fusion camera and Ceramic Shield 2, 256GB in Pink, White and Black.",
    desc: `The iPhone 17e is Apple's most affordable 2026 iPhone, designed to deliver core flagship performance without the premium price. It features the latest A19 chip, a 48MP Fusion camera and a durable Ceramic Shield 2 front for enhanced protection. With a 6.1-inch Super Retina XDR display, MagSafe support and long battery life, it balances performance and value.\\n\\nStarting at 256GB, it is built for people who want a modern iPhone that will stay fast and supported for years — daily photography, gaming, streaming and on-device AI features all run without compromise, and iOS updates arrive the same day as the flagship models.\\n\\nChoose Soft Pink, White or Black with 256GB of storage. See the iPhone 17e price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Display: '6.1-inch Super Retina XDR', Chipset: 'A19', Camera: '48MP Fusion camera', Storage: '256GB with Ceramic Shield 2' },
    ov: [['Soft Pink/256GB', 132499, 0], ['White/256GB', 132499, 0], ['Black/256GB', 132499, 0]],
  },
  // ---- 18 generation ----------------------------------------------------------
  {
    slug: 'iphone-18-pro-price-in-nepal', sku: 'APH-18P',
    name: 'iPhone 18 Pro', price: 252500, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Pro Series', sub: 'Smartphone',
    short: 'Next-gen Pro with the A20 Pro chip, an advanced camera system and vapor-chamber cooling — 256GB to 2TB in four colours.',
    desc: `The Apple iPhone 18 Pro combines next-generation performance, an advanced camera system and improved battery life in a refined Pro design. Powered by the A20 Pro chip — a 6-core CPU, 7-core GPU and dual 16-core Neural Engine — it is built for demanding apps, gaming, photography, video production and on-device AI, while a redesigned vapor chamber sustains that performance over long sessions.\\n\\nThe camera system pushes detail further with a versatile lens lineup and computational processing that excels after dark, and the premium aluminium unibody keeps the phone rigid and comfortable despite the pro-grade hardware. A bright ProMotion display, all-day battery, USB-C and 5G complete the package.\\n\\nStorage runs from 256GB to 2TB in Burgundy, Glacier, Silver and Black. Buy the iPhone 18 Pro price in Nepal from Digital Store with genuine stock, official warranty and 0% EMI.`,
    specs: { Chipset: 'A20 Pro — 6-core CPU, 7-core GPU, dual 16-core Neural Engine', Cooling: 'Redesigned vapor chamber', Storage: '256GB / 512GB / 1TB / 2TB', Network: '5G · USB-C' },
    ov: [['Burgundy/256GB', 252500, 9], ['Glacier/256GB', 252500, 10], ['Silver/256GB', 252500, 0], ['Black/256GB', 252500, 10], ['Burgundy/512GB', 293899, 0], ['Glacier/512GB', 293899, 2], ['Silver/512GB', 293899, 0], ['Black/512GB', 293899, 2], ['Burgundy/1TB', 376500, 0], ['Glacier/1TB', 376500, 0], ['Silver/1TB', 376500, 0], ['Black/1TB', 376500, 0], ['Burgundy/2TB', 500500, 0], ['Glacier/2TB', 500500, 0], ['Silver/2TB', 500500, 0], ['Black/2TB', 500500, 0]],
  },
  {
    slug: 'phone-18-pro-max-price-in-nepal', sku: 'APH-18PM',
    name: 'iPhone 18 Pro Max', price: 272900, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Pro Series', sub: 'Smartphone',
    short: "Apple's largest and most powerful Pro iPhone — A20 Pro chip, variable-aperture camera and major battery gains, 256GB to 2TB.",
    desc: `The Apple iPhone 18 Pro Max is Apple's largest and most powerful Pro iPhone, combining the A20 Pro chip, an advanced variable-aperture camera system and major battery-life improvements in a premium aluminium unibody design. The A20 Pro features a 6-core CPU, 7-core GPU and dual 16-core Neural Engine, delivering high performance for demanding apps, gaming, professional content creation and on-device AI.\\n\\nThe variable-aperture main camera adapts to the light around you — wide open for low light, stopped down for sharp daylight landscapes — while the supporting lenses, Photonic Engine processing and ProRes video make it a genuine pocket studio. The biggest battery in the range, a bright ProMotion display and durable Ceramic Shield protection keep it going through long shooting days.\\n\\nStorage runs from 256GB to 2TB in Burgundy, Glacier, Silver and Black, with stock on hand. See the iPhone 18 Pro Max price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: { Chipset: 'A20 Pro — 6-core CPU, 7-core GPU, dual 16-core Neural Engine', Camera: 'Advanced variable-aperture Pro camera system', Battery: 'Largest battery in the iPhone range', Storage: '256GB / 512GB / 1TB / 2TB' },
    ov: [['Burgundy/256GB', 272900, 10], ['Glacier/256GB', 272900, 10], ['Silver/256GB', 272900, 10], ['Black/256GB', 272900, 10], ['Burgundy/512GB', 314500, 10], ['Glacier/512GB', 314500, 10], ['Silver/512GB', 314500, 0], ['Black/512GB', 314500, 0], ['Burgundy/1TB', 397500, 1], ['Glacier/1TB', 397500, 0], ['Silver/1TB', 397500, 0], ['Black/1TB', 397500, 0], ['Burgundy/2TB', 521500, 0], ['Glacier/2TB', 521500, 0], ['Silver/2TB', 521500, 0], ['Black/2TB', 521500, 0]],
  },
  // ---- foldable ---------------------------------------------------------------
  {
    slug: 'iphone-duo-price-in-nepal', sku: 'APH-DUO',
    name: 'iPhone Duo', price: 419500, mrp: null, qty: 0, f: 1, n: 1,
    series: 'iPhone Duo Series', sub: 'Smartphone',
    short: "Apple's first foldable iPhone — 5.4-inch outer display into a 7.6-inch folding inner screen, Grade 5 titanium, 256GB to 2TB.",
    desc: `The Apple iPhone Duo is Apple's first foldable iPhone, combining a compact 5.4-inch outer display with a large 7.6-inch folding inner display. Built with a Grade 5 titanium frame and hinge cover, iPhone Duo is designed to deliver a premium, durable foldable experience with a seamless transition between its two displays.\\n\\nBoth screens feature Super Retina XDR with ProMotion up to 120Hz and Always-On capability, so the outer screen handles notifications, widgets, cameras and calls while the inner display opens into a full tablet-sized canvas for multitasking, reading, gaming and video. The advanced camera system and A-series chip deliver flagship photos and performance in either mode.\\n\\nChoose Star White or Night Sky with storage from 256GB up to 2TB. Buy the iPhone Duo price in Nepal from Digital Store — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: {'Outer display': '5.4-inch Super Retina XDR','Inner display': '7.6-inch folding display with ProMotion 120Hz', Build: 'Grade 5 titanium frame and hinge cover', Storage: '256GB / 512GB / 1TB / 2TB' },
    ov: [['Star White/256GB', 419500, 0], ['Night Sky/256GB', 419500, 0], ['Star White/512GB', 461000, 0], ['Night Sky/512GB', 461000, 0], ['Star White/1TB', 543500, 0], ['Night Sky/1TB', 543500, 0], ['Star White/2TB', 667900, 0], ['Night Sky/2TB', 667900, 0]],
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
      tags: `smartphone, Apple, iPhone, ${p.series}`, stock_status: stock ? 'in_stock' : 'out_of_stock',
      seo: { meta_title: seoTitle(p), meta_description: seoDesc(p), meta_keywords: `${p.name}, Apple iPhone price in Nepal, buy iPhone online, ${p.series}`, og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store' },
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
    db.prepare("UPDATE variants SET sku=? WHERE product_id=? AND (sku IS NULL OR sku='')").run(p.sku, pid)

    db.prepare('DELETE FROM product_images WHERE product_id=?').run(pid)
    p.gallery.forEach((img, i) => db.prepare('INSERT INTO product_images(product_id,image,sort) VALUES(?,?,?)').run(pid, img, i))

    const row = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get('products/' + p.slug)
    if (row) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(p.name, seoTitle(p), seoDesc(p), row.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)")
      .run('products/' + p.slug, p.name, '', seoTitle(p), seoDesc(p), 100)
    console.log(`${existing ? 'updated' : 'added '}  ${p.name.padEnd(36)} ${rs(p.price)}  ${1 + p.gallery.length} photo(s)  qty ${totalQty}`)
  }

  // brand + the iPhone series used above (the admin Series dropdown reads this table)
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
    ['categories/apple-phones', 'Apple iPhones', `Apple iPhone Price in Nepal (2026) — iPhone 18 Pro Max, 17 Pro, Air, 17e & Open Box | ${site}`],
    ['blog/apple-iphone-price-in-nepal', 'Apple iPhone Price in Nepal: Complete Buying Guide', `Apple iPhone Price in Nepal (2026): Buying Guide | ${site}`],
  ]
  const pageDescs = {
    'categories/apple-phones': `Apple iPhone price in Nepal: iPhone 18 Pro Max, 18 Pro, 17 Pro Max, 17, Air, 17e and Open Box deals. Genuine stock, official warranty, EMI and fast delivery.`,
    'blog/apple-iphone-price-in-nepal': `Compare Apple iPhone prices in Nepal — iPhone 18 Pro Max, 17 Pro, iPhone 17, Air, 17e and Open Box. Specs, storage, warranty and EMI explained.`,
  }
  for (const [slug, title, metaTitle] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    const metaDesc = pageDescs[slug]
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, slug.startsWith('blog') ? 104 : 22)
  }

  const faqs = [
    ['Where can I buy genuine Apple iPhones in Nepal?', `${site} stocks 100% genuine Apple iPhones — iPhone 18 Pro Max, 18 Pro, 17 Pro Max, 17 Pro, iPhone 17, Air, 17e and Open Box units — with official warranty, cash on delivery, 0% EMI and fast delivery across Nepal.`],
    ['Which iPhone is best in Nepal in 2026?', 'The iPhone 17 at Rs. 185,599 is the best all-round choice for most people — A19 performance, a ProMotion display, a 48MP camera and 256GB. If you want the best camera and battery, go for the iPhone 17 Pro Max or the new iPhone 18 Pro Max; if you want the lowest price, the iPhone 17e at Rs. 132,499 or the iPhone 14 at Rs. 93,499.'],
    ['What is the iPhone 17 Pro Max price in Nepal?', 'The iPhone 17 Pro Max starts at Rs. 235,399 for 256GB and runs up to Rs. 399,399 for 2TB, in Cosmic Orange, Deep Blue and Silver, at Digital Store.'],
    ['Do you sell Open Box iPhones?', 'Yes. Open Box units (like the iPhone 16e 128GB at Rs. 92,100) are display or return stock we have tested and verified to work — cosmetics may vary, so call 9861060000 for the exact condition of a unit before buying.'],
    ['Is EMI available on iPhones?', 'Yes, 0% EMI up to 12 months is available on selected cards and banks for orders over Rs. 30,000, plus free delivery on orders over Rs. 50,000.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  const blogSlug = 'apple-iphone-price-in-nepal'
  const blog = {
    title: 'Apple iPhone Price in Nepal (2026): The Complete Buying Guide',
    body: `Apple's iPhone line-up in Nepal now spans from the iPhone 14 at under Rs. 95,000 to the iPhone Duo at Rs. 4,19,500, so the first decision is which generation and tier fits your budget — not which phone is simply "the best". This guide explains the current range and what each model should cost.\\n\\nStart with the base models if you want a complete iPhone without paying for pro hardware. The iPhone 17 at Rs. 185,599 is the sweet spot: a 6.1-inch ProMotion display, the A19 chip, a 48MP camera and 256GB of storage in five colours. The iPhone 16 at Rs. 1,65,099 and iPhone 15 at Rs. 1,45,999 remain excellent value with 128GB, and the iPhone 14 at Rs. 93,499 is the cheapest way into a modern, supported iPhone. If you want something thinner, the iPhone Air at Rs. 1,90,699 is the slimmest iPhone ever made, and the iPhone 17e at Rs. 1,32,499 covers the essentials with the same A19 chip.\\n\\nFor pro-grade cameras and battery, look at the 17 and 18 Pro lines. The iPhone 17 Pro starts at Rs. 2,14,999 and the 17 Pro Max at Rs. 2,35,399, both with A19 Pro chips, vapor-chamber cooling and 48MP triple cameras, while the new iPhone 18 Pro at Rs. 2,52,500 and 18 Pro Max at Rs. 2,72,900 bring the A20 Pro chip and a variable-aperture camera with storage up to 2TB. The iPhone Duo at Rs. 4,19,500 is Apple's first foldable, with a 5.4-inch outer screen and a 7.6-inch inner display in Grade 5 titanium.\\n\\nWhichever model you choose, buy from a retailer that ships genuine stock with a Nepal-warranty, transparent pricing and EMI options. Digital Store lists every iPhone with live stock, storage and colour options, plus Open Box units for extra savings — with delivery across Nepal.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 104)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
