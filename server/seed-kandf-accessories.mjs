/*
 * Seeds the K&F Concept accessories collection (all 58 Oliz items, ~10% off) into the store database.
 *
 *   node server/seed-kandf-accessories.mjs
 *
 * - Downloads every product photo (main + gallery) into server/uploads (served at /uploads/…)
 * - Inserts products + variants: MRP = Oliz price, price = 10% off (rounded to Rs. 10)
 * - Adds gallery rows (product_images), SEO entries, FAQs, a blog post and the K&F series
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
const CATEGORY = 'kandf-accessories'
const BRAND = 'K&F Concept'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// price rule: MRP = Oliz price, sale price = 10% off rounded down/up to the nearest Rs. 10
const off10 = (oliz) => Math.round((oliz * 0.9) / 10) * 10

// K&F slugs are long; the image column holds 80 chars ("/uploads/" + base + "-4.webp"), so
// truncate at 54 chars and append a short hash to stay unique and within 64 chars.
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36) }
const baseOf = (slug) => (slug.length <= 64 ? slug : slug.slice(0, 54) + '-' + hash(slug))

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
  if (paths[0].length > 80) throw new Error(`image path too long for column (${paths[0].length}): ${paths[0]}`)
  return paths
}

// one paragraph of copy per series — combined with the real product text below
const BLURB = {
  'Lens Filters': 'Every filter is cut from multi-coated optical glass and seated in a precision aluminium frame, so it holds colour accuracy while shrugging off water, dust, fingerprints and scratches. Fitting is magnetic or snap-on, so you can swap filters in seconds and keep shooting without recalibrating the shot.',
  'Mounts & Grips': 'Built from aluminium alloy and anti-slip silicone, this mount holds your camera steady on handlebars, dashboards, desks and chest rigs while keeping every button and port reachable. Setup is tool-free, so you can reposition between takes and keep the footage rolling.',
  'Cages & Frames': 'The CNC-machined frame adds cold shoes, 1/4-inch threads and action-camera connectors without real bulk, turning a compact camera into a complete rig. Precise cut-outs keep buttons, ports and the card slot open while the cage absorbs everyday knocks.',
  'Cases & Storage': 'A moulded hard shell with a soft lining keeps the camera, filters, cables and cards organised and protected from dust, scratches and minor impacts. It is compact enough for a daypack yet divided so every accessory has its own slot — nothing gets left behind.',
  'Batteries & Charging': 'High-capacity cells with built-in protection circuits deliver reliable runtime from -20°C to 55°C, and the charger tops up every slot at once with clear LED status. Full decoding means charging, data transfer and the camera display keep working while docked.',
  'Tripods & Sticks': 'The extendable shaft reaches 65 cm and locks firmly, converting between a handheld grip and a stable desktop stand in seconds. A standard 1/4-inch screw plus the included action-camera adapter fits phones, action cameras and compact cameras alike.',
  'Straps & Carry': 'An adjustable quick-release strap keeps your camera secured to the wrist or shoulder through long shooting days, with a slim pocket for small essentials. Wear-resistant webbing stays comfortable on travel, hikes and everyday content shoots.',
  'Protection': 'Precision-cut material follows the exact contours of your camera, shielding screen and lens from scratches, dust and minor impacts without hurting touch sensitivity or image clarity. Fitting is bubble-free and leaves no residue, so protection never costs you picture quality.',
  'Lights': 'Three colour temperatures (3000K, 4500K, 6000K) and two brightness levels let you match the ambient light for vlogs, calls and product shots, with CRI 95+ keeping skin tones natural. The built-in rechargeable cell runs up to three hours and tops up quickly over USB-C.',
}

const seoTitle = (p) => `${p.name} Price in Nepal | Digital Store`
const seoDesc = (p) => `${p.name} price in Nepal — ${rs(p.price)} with 10% off (${rs(p.mrp)}). Fits ${p.fit}. Genuine stock, warranty, 0% EMI and fast delivery.`.slice(0, 200)

/* ------------------------------------------------------------------ catalogue (58 items) */
const PRODUCTS = [
  {
    slug: 'dji-osmo-pocket-4-tempered-glass-screen-protector-set', sku: 'KF-001',
    name: 'K&F Concept DJI Osmo Pocket 4 Screen Protector', oliz: 600, qty: 6,
    ser: 'Protection', fit: 'DJI Osmo Pocket 4',
    photos: ['product_image-temper-glass-1820.webp', 'product_image-dji-osmo-pocket-4-tempered-glass-screen-protector-set-9512.webp', 'product_image-dji-osmo-pocket-4-tempered-glass-screen-protector-set-5953.webp'],
    d: `The DJI Osmo Pocket 4 Tempered Glass Screen Protector Set safeguards the touchscreen of your Pocket 4 from scratches, fingerprints, dust and minor impacts. High-hardness tempered glass with high transparency keeps screen clarity and touch sensitivity fully intact, while the ultra-thin profile means the protector never interferes with the display or the camera's controls.`,
  },
  {
    slug: 'dji-osmo-pocket-4-magsafe-magnetic-expansion-box', sku: 'KF-002',
    name: 'K&F Concept DJI Osmo Pocket 4 MagSafe Magnetic Expansion Box', oliz: 5500, qty: 10,
    ser: 'Cages & Frames', fit: 'DJI Osmo Pocket 4', f: 1,
    photos: ['product_image-magnetic-expansion-4936.webp', 'product_image-7087d08b-e143-4f65-8469-e85b6e904f7c-6443.webp', 'product_image-dji-1-8769.webp', 'product_image-dji-2-2334.webp', 'product_image-dji-osmo-pocket-4-magsafe-magnetic-expansion-box-2633.webp'],
    d: `The DJI Osmo Pocket 4 MagSafe Magnetic Expansion Box expands the functionality of the Pocket 4 with a strong MagSafe-compatible magnetic attachment system, so accessories click on quickly and stay secure. It carries a cold shoe mount, an action-camera connector, a standard 1/4-inch threaded mount and a lanyard point — everything a vlogger needs for mounting microphones, lights, tripods and more.`,
  },
  {
    slug: 'kandf-concept-charging-adapter-base-for-dji-osmo-pocket-43', sku: 'KF-003',
    name: 'K&F Concept Charging Adapter Base for DJI Osmo Pocket 4/3', oliz: 3000, qty: 10,
    ser: 'Batteries & Charging', fit: 'DJI Osmo Pocket 4 & Pocket 3',
    photos: ['product_image-charging-dock-copy-9053.webp', 'product_image-charging-dock-5433.webp', 'product_image-kf200018-4-0297.webp', 'product_image-kf200018-7-5175.webp', 'product_image-kf200018-6-9129.webp'],
    d: `The K&F Concept Charging Adapter Base for DJI Osmo Pocket 4/3 is a multifunctional charging dock and mounting adapter built from durable aluminium alloy, giving you a stable desktop charge and a mounting platform in one. It carries a built-in USB Type-C charging port, an Arca-Swiss compatible quick-release base, a 1/4-inch thread and folding action-camera fingers for instant integration with tripods, cages and selfie sticks.`,
  },
  {
    slug: 'kandf-concept-storage-case-for-dji-osmo-pocket-3-4', sku: 'KF-004',
    name: 'K&F Concept Storage Case for DJI Osmo Pocket 3/4', oliz: 3200, qty: 10,
    ser: 'Cases & Storage', fit: 'DJI Osmo Pocket 3 & Pocket 4',
    photos: ['product_image-storage-bag-7597.webp', 'product_image-dd4af0ee-c4bf-4847-a7db-579ff21773ad-2378.webp', 'product_image-kandf-concept-storage-case-for-dji-osmo-pocket-3-2522.webp', 'product_image-3cd5d01e-59e4-4e8d-b250-fec7aff95a00-1474.webp', 'product_image-kandf-concept-storage-case-for-dji-osmo-pocket-3-2-8940.webp'],
    d: `The K&F Concept Storage Case for DJI Osmo Pocket 3/4 is a compact, durable carrying case that stores the camera and its accessories safely. A custom-molded interior with dedicated compartments lets you arrange the camera, batteries, cables, adapters, tripods and more for quick access, while the protective exterior guards against dust, scratches and minor impacts — ideal for travel, outdoor shoots and everyday carry.`,
  },
  {
    slug: 'kandf-concept-smart-series-ms-62-selfie-stick', sku: 'KF-005',
    name: 'K&F Concept Smart Series MS-62 Selfie Stick', oliz: 3100, qty: 7,
    ser: 'Tripods & Sticks', fit: 'Phones, action cameras & compact cameras', f: 1,
    photos: ['product_image-selfie-stick-1444.webp', 'product_image-smart-series-ms-62-selfie-stick-:-desktop-stand-(medium)-6696.webp', 'product_image-a6f7d6b8-0ec4-40f6-99e8-721aeba311b5-(1)-4651.webp', 'product_image-smart-series-ms-62-selfie-stick-:-desktop-stand-(medium)-1-0171.webp', 'product_image-smart-series-ms-62-selfie-stick-:-desktop-stand-(medium)-2-3623.webp'],
    d: `The Smart Series MS-62 Selfie Stick / Desktop Stand (Medium) is a versatile 2-in-1 support accessory for smartphones, action cameras and compact cameras, built for both handheld shooting and stable tabletop use. It extends to a maximum height of 65 cm for vlogging, photography, video calls and content creation, with a standard 1/4-inch screw mount and included action-camera adapter for wide compatibility.`,
  },
  {
    slug: 'silicone-non-slip-desktop-mount-for-dji-osmo-pocket-3', sku: 'KF-006',
    name: 'K&F Concept Silicone Non-Slip Desktop Mount for DJI Osmo Pocket 3', oliz: 1000, qty: 1,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-suction-stand-9757.webp', 'product_image-silicone-non-slip-desktop-mount-for-dji-osmo-pocket-3-0799.webp', 'product_image-97ed3049-df00-46ab-bf39-8affaf65b0e3-8558.webp', 'product_image-a824542b-7f6e-4953-8855-62d06a08c61d-9693.webp', 'product_image-ed43f3a5-abd6-4015-bf29-beb8c9498dcb-4438.webp'],
    d: `The Silicone Non-Slip Desktop Mount for DJI Osmo Pocket 3 is a compact tabletop accessory that holds the camera firmly while you record, stream or charge. Soft-touch silicone gives a firm anti-slip grip and protects the device from scratches and movement vibrations, and its light, portable build suits desk setups, vlogging stations and stationary shooting where framing must stay steady.`,
  },
  {
    slug: 'kandf-concept-long-expandion-cold-shoe-for-dji-osmo-pocket-3', sku: 'KF-007',
    name: 'K&F Concept Long Expansion Cold Shoe for DJI Osmo Pocket 3', oliz: 1800, qty: 1,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-long-stand-cold-shoe-7032.webp', 'product_image-9d23e5b3-9570-440e-917e-b385143fa70d-1965.webp', 'product_image-kandf-concept-sports-camera-pocket-3-accessory-kit-1-1953.webp', 'product_image-kandf-concept-sports-camera-pocket-3-accessory-kit-2-5346.webp', 'product_image-kandf-concept-sports-camera-pocket-3-accessory-kit-3-8247.webp'],
    d: `The K&F Concept Long Expansion Cold Shoe turns your Pocket 3 into a flexible mounting hub for microphones, LED lights, tripods and other filming gear. The kit combines a long expansion stand, a cold shoe mount, a cross screw and a 1/4-inch threaded base, giving vloggers multiple setup configurations for handheld, desktop or tripod shooting.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-3-quick-release-base-2-pack', sku: 'KF-008',
    name: 'K&F Concept DJI Osmo Pocket 3 Quick Release Base (2-Pack)', oliz: 5250, qty: 10,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-quick-release-2161.webp', 'product_image-dji-osmo-pocket-3-quick-release-base-(2-pack)-2-0132.webp', 'product_image-dji-osmo-pocket-3-quick-release-base-(2-pack)-3-6522.webp', 'product_image-dji-osmo-pocket-3-quick-release-base-(2-pack)-4-0411.webp', 'product_image-dji-osmo-pocket-3-quick-release-base-(2-pack)-5-3372.webp'],
    d: `The DJI Osmo Pocket 3 Quick Release Base (2-Pack) gives you fast, secure attachment options built from durable aluminium alloy with a strong magnetic connection, so you can switch between mounting setups without tools. The kit includes GoPro-compatible J-shaped quick release clips and flathead mounting plates — ideal for vloggers and action shooters who need speed and flexibility across angles.`,
  },
  {
    slug: 'kandf-concept-pocket-3-magnetic-suction-cup-mount', sku: 'KF-009',
    name: 'K&F Concept Pocket 3 Magnetic Suction Cup Mount', oliz: 3200, qty: 10,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-magnetic-suction-cup-7758.webp', 'product_image-kandf-concept-kf31143-sports-camera-pocket-3-magnetic-suction-cup-mount-6807.webp', 'product_image-df881d3e-1630-476d-8dc0-daf431ce61ba-2906.webp', 'product_image-kandf-concept-kf31143-sports-camera-pocket-3-magnetic-suction-cup-mount-2-2981.webp', 'product_image-kandf-concept-kf31143-sports-camera-pocket-3-magnetic-suction-cup-mount-3-7451.webp'],
    d: `The K&F Concept KF31.143 Magnetic Suction Cup Mount combines a strong magnetic base with a suction cup system and an adjustable handle for secure, flexible placement of the Pocket 3. It sticks firmly to car dashboards, glass, tiles and metal surfaces for stable multi-angle positioning during driving, travel and action shooting, with quick installation and removal every time.`,
  },
  {
    slug: 'kandf-concept-pocket-3-suction-cup-mount', sku: 'KF-010',
    name: 'K&F Concept Pocket 3 Suction Cup Mount', oliz: 1900, qty: 10,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-suction-cup-8339.webp', 'product_image-kandf-concept-pocket-3-suction-cup-mount-1-2281.webp', 'product_image-kandf-concept-pocket-3-suction-cup-mount-3-9162.webp', 'product_image-61a1lrh1vml_ac_sl1500_-3915.webp'],
    d: `The K&F Concept Pocket 3 Suction Cup Mount is a compact, stable mounting solution for the Pocket 3 and other lightweight cameras, with a strong suction system rated to hold up to 500 g. A 1/4-inch connection interface and durable plastic frame offer flexible angle adjustment for car filming, smooth-surface mounting and stationary creative setups.`,
  },
  {
    slug: 'dji-osmo-pocket-3-cell-phone-holder', sku: 'KF-011',
    name: 'K&F Concept DJI Osmo Pocket 3 Cell Phone Holder', oliz: 2500, qty: 0,
    ser: 'Mounts & Grips', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-431f59e2-9111-490f-b943-0ffc47a2d1ad-9927.webp', 'product_image-697377dd-2d2f-4926-913d-44f433695733-6117.webp', 'product_image-5f955d2e-1dc5-4ab7-9346-dae7c2e8d3c3-4652.webp', 'product_image-f062e1ac-3c87-40a6-93c2-c610dc84703d-0993.webp', 'product_image-89a59ee0-710a-490c-929e-d8375a63f2ef-3532.webp'],
    d: `The DJI Osmo Pocket 3 Cell Phone Holder integrates a smartphone with your Pocket 3 setup, so you can monitor, frame or run a dual-device shooting workflow. A standard 1/4-inch threaded hole keeps it compatible with tripods, extension poles and rigs, while the lightweight adjustable design suits vloggers, livestreamers and mobile creators who need a stable dual-screen configuration.`,
  },
  {
    slug: 'kandf-concept-gimbal-cover-camera-lens-protector-cap-for-dji-osmo-pocket-3', sku: 'KF-012',
    name: 'K&F Concept Gimbal Cover Camera Lens Protector Cap for DJI Osmo Pocket 3', oliz: 1800, qty: 10,
    ser: 'Protection', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-gimbal-cover-6853.webp', 'product_image-kandf-concept-gimbal-cover-camera-lens-protector-cap-for-dji-osmo-pocket-3-1-5711.webp', 'product_image-31cf3a6a-202c-46ec-8361-a0fd0e07dd91-7807.webp', 'product_image-7413b5e0-067a-47e1-a6a9-8d2a53bb0078-3146.webp', 'product_image-kandf-concept-gimbal-cover-camera-lens-protector-cap-for-dji-osmo-pocket-3-5887.webp'],
    d: `The K&F Concept Gimbal Cover Camera Lens Protector Cap safeguards the gimbal camera and lens of the Pocket 3 from dust, scratches and minor impacts during storage and transport. It fits securely over the gimbal head so the delicate stabilization system stays protected when the device is not in use — lightweight and durable for travel, daily carrying and storage inside bags.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-3-aluminum-magnetic-expansion-frame', sku: 'KF-013',
    name: 'K&F Concept DJI Osmo Pocket 3 Aluminum Magnetic Expansion Frame', oliz: 6600, qty: 1,
    ser: 'Cages & Frames', fit: 'DJI Osmo Pocket 3', f: 1,
    photos: ['product_image-expansion-frame-8037.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-aluminum-magnetic-expansion-frame-1-5405.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-aluminum-magnetic-expansion-frame-2-8855.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-aluminum-magnetic-expansion-frame-3-1906.webp', 'product_image-79e32956-698e-4a2c-9a70-0e77adbd2e61-6166.webp'],
    d: `The K&F Concept DJI Osmo Pocket 3 Aluminum Magnetic Expansion Frame is a premium multifunctional mounting cage that widens the Pocket 3's accessory compatibility. Built from durable aluminium alloy with a strong magnetic mounting system, it integrates cold shoe mounts, an action-camera connector, a 1/4-inch thread, a MagSafe-compatible bracket and a lanyard point for microphones, LED lights and tripods.`,
  },
  {
    slug: 'kandf-pocket-3-aluminum-alloy-multi-function-expansion-frame', sku: 'KF-014',
    name: 'K&F Concept Pocket 3 Aluminum Alloy Multi-function Expansion Frame', oliz: 4650, qty: 1,
    ser: 'Cages & Frames', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-expansion-frame-copy-2608.webp', 'product_image-0c7821d1-e549-4168-bc88-b124a80348f2-0982.webp', 'product_image-kandf-pocket-3-aluminum-alloy-multi-function-expansion-frame-1-5022.webp', 'product_image-kandf-pocket-3-aluminum-alloy-multi-function-expansion-frame-2-7646.webp', 'product_image-kandf-pocket-3-aluminum-alloy-multi-function-expansion-frame-3-0275.webp'],
    d: `The K&F Concept Pocket 3 Aluminum Alloy Multi-function Expansion Frame is a professional-grade mounting cage that protects the camera while expanding its accessory options. High-strength aluminium alloy and a multi-interface design support microphones, LED lights, tripods and action mounts for a stable, flexible rig system — handheld or mounted, for vloggers, filmmakers and content creators.`,
  },
  {
    slug: 'kandf-65cm-gray-neck-mount-kit', sku: 'KF-015',
    name: 'K&F Concept 65cm Gray Neck Mount Kit', oliz: 4050, qty: 10,
    ser: 'Mounts & Grips', fit: 'Action cameras & phones', f: 1,
    photos: ['product_image-neck-cord-0447.webp', 'product_image-e96f7e13-7df3-4732-a9ea-c7ca11a1b22f-9342.webp', 'product_image-0d2832bd-7958-4b32-a40a-ad9d93e2112d-6680.webp', 'product_image-23b14764-aa0b-4746-a2ae-ea15564c4006-2973.webp', 'product_image-750c43d1-6d7f-4085-84d1-b11f2802e073-0979.webp'],
    d: `The 65cm Gray Neck Mount Kit is a hands-free mobile and action camera mounting system designed for stable first-person POV recording. Built for vloggers, travellers and content creators, it keeps the camera or phone comfortably positioned for immersive footage, and the kit includes a chest strap, magnetic phone holder, anti-loss rope and cleaning kit for a complete mobile-filming package.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-action-6-waterproof-case-kit', sku: 'KF-016',
    name: 'K&F Concept DJI Osmo Action 6 Waterproof Case Kit', oliz: 3450, qty: 10,
    ser: 'Protection', fit: 'DJI Osmo Action 6',
    photos: ['product_image-kandf-concept-dji-osmo-action-6-waterproof-case-kit-0466.webp', 'product_image-kandf-concept-dji-osmo-action-6-waterproof-case-kit-1-4618.webp', 'product_image-kandf-concept-dji-osmo-action-6-waterproof-case-kit-2-8207.webp'],
    d: `The K&F Concept DJI Osmo Action 6 Waterproof Case Kit is a protective housing for underwater and extreme outdoor shooting, reliable up to 60 metres while keeping image quality clear through a high-transparency glass lens. It covers diving, surfing, snorkelling and heavy weather, and includes GoPro-compatible docking hardware, action-camera screws and anti-fog sheets for stable, fog-free performance.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-action-6-lightweight-rabbit-cage', sku: 'KF-017',
    name: 'K&F Concept Lightweight Rabbit Cage for DJI Osmo Action 6', oliz: 6200, qty: 9,
    ser: 'Cages & Frames', fit: 'DJI Osmo Action 6',
    photos: ['product_image-rabbit-cage-4096.webp', 'product_image-kandf-concept-dji-osmo-action-6-lightweight-rabbit-cage-5341.webp', 'product_image-kandf-concept-dji-osmo-action-6-lightweight-rabbit-cage-1-9720.webp', 'product_image-kandf-concept-dji-osmo-action-6-lightweight-rabbit-cage-3-2753.webp', 'product_image-f57c1d9b-164c-487f-aafe-4b54f9cbd1ca-2082.webp'],
    d: `The K&F Concept DJI Osmo Action 6 Lightweight Rabbit Cage is a full aluminium-alloy enclosure that protects the camera while expanding its mounting options. A single-opening design allows easy access to controls, multiple mount points cover every angle, and the included hand strap adds safety during handheld shooting — ideal for vloggers, filmmakers and action-sports users.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-360-rabbit-cage', sku: 'KF-018',
    name: 'K&F Concept DJI Osmo 360 Rabbit Cage', oliz: 7800, qty: 9,
    ser: 'Cages & Frames', fit: 'DJI Osmo 360',
    photos: ['product_image-rabbit-cage-dji-360-5057.webp', 'product_image-kandf-concept-dji-osmo-360-rabbit-cage-1-6582.webp', 'product_image-kandf-concept-dji-osmo-360-rabbit-cage-2-9941.webp', 'product_image-kandf-concept-dji-osmo-360-rabbit-cage-3-4222.webp'],
    d: `The K&F Concept DJI Osmo 360 Rabbit Cage is a full protective aluminium-alloy enclosure that improves durability and mounting flexibility for the Osmo 360. Its rigid impact-resistant structure safeguards the camera body while leaving essential controls and mounting points accessible, and the lockable design keeps installation secure for professional, travel and action shooting — a silicone lens sleeve is included.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-360-lens-silicone-protective-case', sku: 'KF-019',
    name: 'K&F Concept DJI Osmo 360 Lens Silicone Protective Case', oliz: 900, qty: 10,
    ser: 'Protection', fit: 'DJI Osmo 360',
    photos: ['product_image-silicon-protective-case-with-temper-4050.webp', 'product_image-kandf-concept-dji-osmo-360-lens-silicone-protective-case-1-1470.webp', 'product_image-kandf-concept-dji-osmo-360-lens-silicone-protective-case-2-4566.webp', 'product_image-kandf-concept-dji-osmo-360-lens-silicone-protective-case-3-7543.webp'],
    d: `The K&F Concept DJI Osmo 360 Lens Silicone Protective Case is a soft accessory that shields the camera lens from scratches, dust and minor impacts during storage and travel. Flexible silicone gives a snug fit around the lens area while staying lightweight, and the kit also includes tempered-glass screen protectors plus cleaning accessories for complete lens and display protection.`,
  },
  {
    slug: 'kandf-concept-sports-camera-wearable-accessories-big-set', sku: 'KF-020',
    name: 'K&F Concept Sports Camera Wearable Accessories Big Set', oliz: 4200, qty: 10,
    ser: 'Mounts & Grips', fit: 'Action cameras',
    photos: ['product_image-full-straps-7115.webp', 'product_image-kandf-concept-sports-camera-wearable-accessories-big-set-1-7493.webp', 'product_image-kandf-concept-sports-camera-wearable-accessories-big-set-2-9867.webp', 'product_image-kandf-concept-sports-camera-wearable-accessories-big-set-3-2962.webp', 'product_image-5c5e78de-12d4-49df-b1e8-0879beb5eba8-8344.webp'],
    d: `The K&F Concept Sports Camera Wearable Accessories Big Set is a comprehensive action-camera mounting kit for hands-free, immersive POV recording. Ideal for cycling, hiking, running, travel, motorsports and outdoor adventures, it bundles multiple wearable mounts so you can capture footage from different perspectives, with adjustable straps and durable construction for a secure, comfortable fit in dynamic conditions.`,
  },
  {
    slug: 'kandf-concept-sports-camera-wearable-accessory-set', sku: 'KF-021',
    name: 'K&F Concept Sports Camera Wearable Accessory Set', oliz: 2400, qty: 5,
    ser: 'Mounts & Grips', fit: 'Action cameras & phones',
    photos: ['product_image-head-and-chest-strap-3102.webp', 'product_image-kandf-concept-sports-camera-wearable-accessory-set-4972.webp', 'product_image-kandf-concept-sports-camera-wearable-accessory-set-1-9796.webp', 'product_image-kandf-concept-sports-camera-wearable-accessory-set-2-3224.webp', 'product_image-kandf-concept-sports-camera-wearable-accessory-set-3-6260.webp'],
    d: `The K&F Concept Sports Camera Wearable Accessory Set is a compact wearable mounting kit combining head-mounted and chest-mounted shooting options with adapters for vertical recording and smartphone use. It suits cycling, hiking, travel, workouts, POV filming and social-media content, with adjustable straps and a standard action-camera mounting system for a secure, simple, portable fit.`,
  },
  {
    slug: 'kandf-concept-windshield-mount-clamp', sku: 'KF-022',
    name: 'K&F Concept Windshield Mount Clamp', oliz: 2850, qty: 5,
    ser: 'Mounts & Grips', fit: 'GoPro HERO & DJI Osmo Action cameras',
    photos: ['product_image-windshield-clamp-4750.webp', 'product_image-9c6593a5-8195-4013-a905-1e56a27d4869-8987.webp', 'product_image-kandf-concept-windshield-mount-clamp-2-4220.webp', 'product_image-kandf-concept-windshield-mount-clamp-3-2000.webp', 'product_image-kandf-concept-windshield-mount-clamp-4-4564.webp'],
    d: `The K&F Concept Windshield Mount Clamp is a heavy-duty motorcycle and action-camera mount that attaches cameras to windshields, handlebars, crash bars and tubular structures. Compatible with GoPro HERO 13/12/11/10/9, DJI Osmo Action 5/4/3 and Insta360 X5, its adjustable clamp and durable construction keep footage smooth even in demanding outdoor riding conditions.`,
  },
  {
    slug: 'kandf-nano-adhesive-vacuum-suction-cup-magnetic-phone-mount', sku: 'KF-023',
    name: 'K&F Concept Nano-Adhesive Vacuum Suction Cup Magnetic Phone Mount', oliz: 3850, qty: 10,
    ser: 'Mounts & Grips', fit: 'Smartphones (Black / Silver)', f: 1,
    opts: ['Black', 'Silver'],
    photos: ['product_image-car-phone-stand-8298.webp', 'product_image-kf150008-1-1200x1200-6853.webp', 'product_image-kf150007-6-3922.webp', 'product_image-kf150007-2-2529.webp', 'product_image-kandf-nano-adhesive-vacuum-suction-cup-magnetic-phone-mount-1-1096.webp'],
    d: `The Nano-Adhesive Vacuum Suction Cup Magnetic Phone Mount is a premium multi-surface solution for stable, hands-free smartphone use in cars, homes, offices and content setups. A nano-adhesive base combined with a vacuum suction system and strong magnetic hold grips dashboards, glass, tiles and smooth surfaces, while a tri-axis adjustable metal arm gives flexible viewing angles and residue-free removal in a full-metal black or silver finish.`,
  },
  {
    slug: 'kandf-concept-effect-lens-and-nd-filter-kit-for-dji-osmo-pocket-4-3', sku: 'KF-024',
    name: 'K&F Concept 6-in-1 Filter Kit for DJI Osmo Pocket 3 & 4 (ND8, ND32, ND128, Wide Angle, Macro & 1.2× Anamorphic Lens)', oliz: 21900, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4 & Pocket 3', f: 1,
    photos: ['product_image-lens-filter-21900-2076.webp', 'product_image-kandf-concept-effect-lens-and-nd-filter-kit-for-dji-osmo-pocket-4:3-1-4409.webp', 'product_image-kandf-concept-effect-lens-and-nd-filter-kit-for-dji-osmo-pocket-4:3-2-7964.webp', 'product_image-kandf-concept-effect-lens-and-nd-filter-kit-for-dji-osmo-pocket-4:3-3-1026.webp', 'product_image-sku2294-5-9100.webp'],
    d: `The K&F Concept Effect Lens & ND Filter Kit for DJI Osmo Pocket 4/3 is a professional optical set that expands the creative range of the Pocket 4 and Pocket 3. It bundles ND8, ND32 and ND128 filters with wide-angle, macro and 1.2× anamorphic lenses for cinematic visuals, better exposure control and enhanced detail in different lighting — with magnetic attachment and multi-coated optical glass throughout.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-4-protective-case-with-4-filter-slots-price-in-nepal', sku: 'KF-025',
    name: 'K&F Concept DJI OSMO Pocket 4 Protective Case with 4 filter slots', oliz: 2250, qty: 2,
    ser: 'Cases & Storage', fit: 'DJI Osmo Pocket 4 & Pocket 3',
    photos: ['product_image-kandf-concept-dji-osmo-pocket-4-protective-case-with-4-filter-slots-1570.webp', 'product_image-kandf-concept-dji-osmo-pocket-4-protective-case-or-4-filter-slots-6720.webp', 'product_image-kandf-concept-dji-osmo-pocket-4-protective-case-with-4-filter-slots-(instruction-for-use)-2597.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-protective-case-with-4-filter-slots-9169.webp', 'product_image-kandf-concept-dji-osmo-pocket-4-protective-case-8494.webp'],
    d: `Keep your gear protected and organized with a compact hard-shell case designed specifically for DJI Osmo Pocket 4 and Pocket 3, offering a precise fit for the camera and gimbal while keeping charging, the TF card slot and lanyard attachment accessible. It stores up to four accessories — two magnetic ND/CPL filters and two wide-angle or expansion lenses — in durable PC with a soft interior lining.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-action-6-cage-tempered-glass-screen-protector', sku: 'KF-026',
    name: 'K&F Concept DJI OSMO ACTION 6 Cage Tempered Glass Screen Protector', oliz: 8100, qty: 10,
    ser: 'Protection', fit: 'DJI Osmo Action 6',
    photos: ['product_image-cage-and-temper-glass-9518.webp', 'product_image-kf120026s1-4-7023.webp', 'product_image-kf120026s1-5-1742.webp', 'product_image-kf120026s1-8-5839.webp', 'product_image-kf120026s1-6-1033.webp'],
    d: `Protect your action camera with 9H-hardness tempered glass cut for a precise fit on the DJI Osmo Action 6 cage, guarding the screen against scratches, scuffs, bumps and sharp objects like keys. 99.99% HD clarity and ultra-low reflectivity preserve the original display quality, while the laser-cut design maintains smooth, responsive touch sensitivity — and the cage adds everyday body protection.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-34-cpl-black-diffusion14-nd2-32', sku: 'KF-027',
    name: 'K&F Concept DJI OSMO Pocket 3/4 (CPL + Black Diffusion1/4 + ND2-32)', oliz: 8100, qty: 2,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 3 & 4',
    photos: ['product_image-lens-filter-0221.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-cpl-and-nd-filter-orblack-diffusion-filter-5304.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-cpl-and-nd-filter-or-magnetic-attachment-7509.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-cpl-and-nd-filter-0645.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-cpl-and-nd-filteror-cpl-filter-9189.webp'],
    d: `This all-in-one filter kit gives DJI Osmo Pocket 3 and Pocket 4 creators greater control in different shooting conditions: a CPL filter reduces reflections and enhances colour and contrast, a variable ND2-32 provides 1–5 stops of adjustable light reduction for balanced exposure and smoother motion, and a Black Diffusion 1/4 softens skin texture and lowers contrast for a cinematic, dreamy look.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-34-with-enlarging-lens', sku: 'KF-028',
    name: 'K&F Concept DJI OSMO Pocket 3/4 With Enlarging lens', oliz: 6850, qty: 1,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 3 & 4',
    photos: ['product_image-lens-filter-6850-7973.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-with-enlarging-lens-(magnetic-attachment)-8146.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-with-enlarging-lens-(wide-lens)-9308.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-with-enlarging-lens-(hd-large-wide-angle)-5005.webp', 'product_image-kandf-concept-dji-osmo-pocket-3:4-6038.webp'],
    d: `Expand your creative perspective with an enlarging lens for DJI Osmo Pocket 3/4 that delivers ultra-wide shots at an expanded 112° field of view. Premium imported AGC optical glass preserves true-to-life colour and sharpness, 28 layers of multi-coating resist water, dust, fingerprints, grease and scratches, and magnetic attachment makes installation and removal effortless.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-34-black-diffusion14-nd2-32', sku: 'KF-029',
    name: 'K&F Concept DJI OSMO Pocket 3/4 (Black Diffusion1/4+ND2-32)', oliz: 4800, qty: 1,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 3 & 4',
    photos: ['product_image-lens-filter-4800-0714.webp', 'product_image-kf012616-7-3895.webp', 'product_image-kf012616-2-5099.webp', 'product_image-kf012616-3-9690.webp', 'product_image-kf012616-4-4862.webp'],
    d: `The K&F Concept Black Diffusion 1/4 + ND2-32 filter combines adjustable light control with cinematic image enhancement in a compact magnetic design for the Osmo Pocket 3/4. Variable ND2-32 light reduction of 1–5 stops helps maintain balanced exposure and natural motion, while the Black Diffusion 1/4 effect softens harsh highlights, reduces contrast and adds a subtle glow for a film-inspired aesthetic.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-34-pocket-filter-black-soft-14-nd16-nd64-nd256', sku: 'KF-030',
    name: 'K&F Concept DJI Osmo Pocket 3/4 Pocket Filter (Black Soft 1/4 + ND16 + ND64 + ND256)', oliz: 7950, qty: 5,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 3 & 4',
    photos: ['product_image-lens-filter-7950-2690.webp', 'product_image-7bf5b664-ef53-4548-839c-d17431396704-2036.webp'],
    d: `Capture smoother, more cinematic footage with this 4-piece pocket filter set for DJI Osmo Pocket 3 and Pocket 4: a Black Soft 1/4 diffusion filter alongside ND16, ND64 and ND256 filters for controlling light in bright environments while creating a softer, professional look. Premium imported AGC optical glass with 28-layer multi-coatings preserves true-to-life colour and resists water, dust and fingerprints.`,
  },
  {
    slug: 'kandf-concept-sports-camera-helmet-chin-mount-with-14-turn-adapter-price-in-nepal', sku: 'KF-031',
    name: 'K&F Concept Sports Camera Helmet Chin Mount With 1/4 Turn Adapter', oliz: 3979, qty: 10,
    ser: 'Mounts & Grips', fit: 'Full-face motorcycle & bike helmets',
    photos: ['product_image-helmet-strap-8665.webp', 'product_image-kandf-concept-sports-camera-helmet-chin-mount-or-1:4-turn-adapter-8238.webp', 'product_image-kandf-concept-sports-camera-helmet-chin-mount-with-1:4-turn-adapter-(high-quality-silicone-material)-3686.webp', 'product_image-kandf-concept-sports-camera-helmet-chin-mount-with-1:4-turn-adapter-(wide-compatibility)-0053.webp', 'product_image-kandf-concept-sports-camera-helmet-chin-mount-with-1:4-turn-adapter-or-installation-steps-6754.webp'],
    d: `Capture stable first-person riding footage with a chin mount built for full-face motorcycle, dirt bike, mountain bike, motocross and snowmobile helmets. An upgraded extended strap with a secure quick-release buckle keeps the fit firm, while the premium ABS Y-shaped base conforms to the chin area to reduce movement and prevent scratches — shock-resistant, anti-slip and locked with dual buckles for steady footage during high-action rides.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-3-black-lanyard-price-in-nepal', sku: 'KF-032',
    name: 'K&F Concept DJI Osmo Pocket 3 Black Lanyard', oliz: 2000, qty: 1,
    ser: 'Straps & Carry', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-strap-7386.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-black-lanyardor-packing-list-2650.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-black-lanyard-or-free-and-easy-shooting-2978.webp', 'product_image-kandf-concept-dji-osmo-pocket-3-black-lanyard-or-various-ways-to-use-1162.webp'],
    d: `Keep your DJI Osmo Pocket 3 secure and ready for every adventure with this adjustable black shoulder strap, built from durable webbing that withstands outdoor use. An integrated expansion pocket stores small essentials and the portable thread design makes it easy to carry, attach and access the camera on the go — ideal for travel, outdoor activities and everyday content creation.`,
  },
  {
    slug: 'kandf-concept-multifunctional-expansion-box-for-dji-osmo-pocket-4-pocket-3', sku: 'KF-033',
    name: 'K&F Concept Multifunctional Expansion Box for DJI Osmo Pocket 4 / Pocket 3', oliz: 4000, qty: 10,
    ser: 'Cages & Frames', fit: 'DJI Osmo Pocket 4 & Pocket 3',
    photos: ['product_image-kandf-concept-multifunctional-expansion-box-1080.webp', 'product_image-kf200023-4-3894.webp', 'product_image-kf200023-5-9388.webp', 'product_image-kf200023-6-3003.webp', 'product_image-kf200023-7-7052.webp'],
    d: `Expand the capabilities of your DJI Osmo Pocket 4 or Pocket 3 with a lightweight mount milled from premium CNC aluminium alloy, offering a cold shoe, 1/4-inch thread, action-camera mount, Arca-Swiss compatibility and a wrist-strap hole. Its precision-fit design keeps every button, port and the TF card slot fully accessible while you attach microphones, LED lights, tripods and handles for professional content creation.`,
  },
  {
    slug: 'kandf-concept-charging-adapter-base-for-dji-osmo-pocket-3', sku: 'KF-034',
    name: 'K&F Concept Charging Adapter Base for DJI Osmo Pocket 3', oliz: 5000, qty: 10,
    ser: 'Batteries & Charging', fit: 'DJI Osmo Pocket 3',
    photos: ['product_image-sku2283-1-5-3528.webp', 'product_image-sku2283-1-3-1741.webp', 'product_image-sku2283-2-7048.webp', 'product_image-sku2283-1-3612.webp', 'product_image-sku2283-1-2-0983.webp'],
    d: `The K&F Concept Charging Adapter Base is a compact charging dock and quick-release mount designed specifically for the DJI Osmo Pocket 3, changing the charging direction so you can charge and record at the same time without removing the camera from your setup. Built from durable aluminium alloy with an Arca-Swiss compatible base, a 1/4-inch thread and foldable action-camera fingers for tripods, selfie sticks, chest mounts and bike mounts.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-pocket-34-camera-4-piece-filter-set-cpl-black-diffusion-14-variable-nd2-32-wide-angle-lens', sku: 'KF-035',
    name: 'K&F Concept DJI Osmo Pocket 3/4 Camera 4-Piece Filter Set (CPL + Black Diffusion 1/4 + Variable ND2-32 + Wide Angle Lens)', oliz: 11000, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 3 & 4',
    photos: ['product_image-kandf-dji-osmo-pocket-34-camera-4-piece-filter-set-2869.webp', 'product_image-sku2293-2-8114.webp', 'product_image-sku2293-3-2203.webp', 'product_image-sku2293-4-5249.webp', 'product_image-sku2293-5-4859.webp'],
    d: `Enhance your DJI Osmo Pocket 3 or Pocket 4 footage with a versatile 4-piece kit: a CPL filter, a Variable ND2-32 filter, a Black Diffusion 1/4 filter and a 112° Wide Angle Lens for control over reflections, exposure, cinematic effects and field of view. Magnetic quick installation, premium HD optical glass and 28-layer nano coatings deliver outstanding image quality while resisting water, oil, dust and scratches.`,
  },
  {
    slug: 'kandf-concept-wide-angle-expansion-lens-for-dji-osmo-action-6', sku: 'KF-036',
    name: 'K&F Concept Wide Angle Expansion Lens for DJI Osmo Action 6', oliz: 10000, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Action 6',
    photos: ['product_image-dji-action-6-filter-8412.webp', 'product_image-kf120060-2-2662.webp', 'product_image-kf120060-5-1-6486.webp', 'product_image-kf120060-6-0728.webp', 'product_image-kf120060-7-5696.webp'],
    d: `Capture more of every adventure with a wide-angle expansion lens for DJI Osmo Action 6 that pushes the field of view up to 185° — ideal for action sports, travel, landscapes and immersive vlogging. High-definition optical glass with 28-layer nano coatings keeps images sharp and distortion-corrected while cutting glare, and the lightweight aluminium frame carries waterproof, oil-resistant and scratch-resistant coatings for demanding conditions.`,
  },
  {
    slug: 'kandf-concept-ndpl-filter-kit-for-dji-osmo-action-6-nd8andpl-nd16andpl-nd32andpl-nd64andpl', sku: 'KF-037',
    name: 'K&F Concept ND/PL Filter Kit for DJI Osmo Action 6 (ND8&PL + ND16&PL + ND32&PL + ND64&PL)', oliz: 10000, qty: 9,
    ser: 'Lens Filters', fit: 'DJI Osmo Action 6',
    photos: ['product_image-dji-action-6-nd-filter-6636.webp', 'product_image-3-1925.webp', 'product_image-2-4274.webp', 'product_image-4-8033.webp', 'product_image-5-1817.webp'],
    d: `Take full control of your outdoor footage with this 4-piece snap-on filter set for DJI Osmo Action 6, combining Neutral Density and polarising filters to reduce glare, control exposure and enhance colour saturation for professional-looking photos and videos. Premium HD optical glass with dual-sided anti-reflective nano coatings keeps images crystal-clear while resisting water, oil, dust and scratches, and the lightweight design installs in seconds.`,
  },
  {
    slug: 'kandf-concept-cpl-nd-filter-kit-for-dji-osmo-action-6-cpl-nd8-nd16-nd32', sku: 'KF-038',
    name: 'K&F Concept CPL + ND Filter Kit for DJI Osmo Action 6 (CPL + ND8 + ND16 + ND32)', oliz: 9000, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Action 6',
    photos: ['product_image-dji-action-6-nd-filter-1-4473.webp', 'product_image-1-1609.webp', 'product_image-2-5877.webp', 'product_image-3-9145.webp', 'product_image-4-4768.webp'],
    d: `Capture stunning outdoor footage with a versatile 4-piece filter set for DJI Osmo Action 6: a CPL filter reduces reflections and enhances colours, while ND8, ND16 and ND32 filters precisely control light exposure across different conditions. Premium HD optical glass with dual-sided anti-reflective nano coatings delivers exceptional clarity and resists water, oil, fingerprints and scratches, and the lightweight snap-on design fits securely.`,
  },
  {
    slug: 'kandf-concept-nd-filter-kit-for-dji-osmo-action-6-nd8-nd16-nd32-nd64', sku: 'KF-039',
    name: 'K&F Concept ND Filter Kit for DJI Osmo Action 6 (ND8 + ND16 + ND32 + ND64)', oliz: 8100, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Action 6',
    photos: ['product_image-dji-action-6-nd-filter-2-9037.webp', 'product_image-1-3686.webp', 'product_image-4-3836.webp', 'product_image-2-2707.webp', 'product_image-3-7062.webp'],
    d: `Achieve smooth, cinematic footage in bright outdoor conditions with this professional 4-piece filter set for DJI Osmo Action 6. ND8, ND16, ND32 and ND64 filters reduce light intake so you can maintain the ideal shutter speed for natural motion blur, while premium HD optical glass with dual-sided anti-reflective nano coatings keeps images clear and resistant to water, oil, dust and scratches.`,
  },
  {
    slug: 'kandf-concept-lens-filter-kit-for-insta360-ace-pro-2-pl-nd8-nd16-nd32-nd64-nd128', sku: 'KF-040',
    name: 'K&F Concept Lens Filter Kit for Insta360 Ace Pro 2 (PL + ND8 + ND16 + ND32 + ND64 + ND128)', oliz: 15100, qty: 10,
    ser: 'Lens Filters', fit: 'Insta360 Ace Pro 2',
    photos: ['product_image-insita360-ace-pro-nd-filter-4808.webp', 'product_image-sku-6-1163.webp', 'product_image-sku-3-aeoaee-2228.webp', 'product_image-sku-3-9948.webp', 'product_image-sku-5-7737.webp'],
    d: `Capture professional-quality footage in any lighting with this premium six-piece filter set for Insta360 Ace Pro 2, combining a PL filter with ND8, ND16, ND32, ND64 and ND128 for complete control over reflections, exposure and shutter speed. Premium HD optical glass with 28-layer double-sided nano coatings delivers exceptional clarity while resisting water, oil, scratches and glare, and the precision screw-on design fits securely without vignetting.`,
  },
  {
    slug: 'kandf-concept-sports-camera-magnetic-chest-mount-accessory-kit', sku: 'KF-041',
    name: 'K&F Concept Sports Camera Magnetic Chest Mount Accessory Kit', oliz: 3200, qty: 8,
    ser: 'Mounts & Grips', fit: 'Action cameras & phones', f: 1,
    photos: ['product_image-adjustable-cord-magnetic-neck-6274.webp', 'product_image-adjustable-cord-magnetic-neck-2155.webp', 'product_image-kf31116-4-4349.webp', 'product_image-kf31116-6-7932.webp', 'product_image-kf31116-1-2-5096.webp'],
    d: `Capture immersive first-person footage effortlessly with a magnetic chest mount kit designed for action cameras and smartphones. A powerful magnetic chest mount, adjustable neck cord and 180° rotating adapter allow flexible shooting angles, and the lightweight design installs quickly beneath clothing for discreet POV recording while the strong magnetic attachment keeps your device secure — compatible with GoPro, DJI and Insta360 cameras and phones 65–95mm wide.`,
  },
  {
    slug: 'kandf-concept-mini-magnetic-fill-light-for-dji-osmo-pocket-3-with-magnetic-mount', sku: 'KF-042',
    name: 'K&F Concept Mini Magnetic Fill Light for DJI Osmo Pocket 3 with Magnetic Mount', oliz: 3100, qty: 10,
    ser: 'Lights', fit: 'DJI Osmo Pocket 3', f: 1,
    photos: ['product_image-pocket-3-light-1019.webp', 'product_image-kf200001-1-5331.webp', 'product_image-kf200001-7-2827.webp', 'product_image-kf200001-8-7770.webp', 'product_image-kf200001-2-6163.webp'],
    d: `Enhance your videos with a mini magnetic fill light designed specifically for the DJI Osmo Pocket 3, attaching in one second without blocking the screen or camera controls. Three adjustable colour temperatures (3000K, 4500K, 6000K), two brightness levels and CRI 95+ deliver natural, accurate lighting for vlogging, livestreaming, portraits and low-light shooting, with a built-in 300mAh battery providing up to 3 hours of runtime.`,
  },
  {
    slug: 'kandf-concept-5000mah-battery-handle-and-power-bank-for-dji-osmo-pocket-34', sku: 'KF-043',
    name: 'K&F Concept 5000mAh Battery Handle & Power Bank for DJI Osmo Pocket 3/4', oliz: 7600, qty: 2,
    ser: 'Batteries & Charging', fit: 'DJI Osmo Pocket 3 & 4', f: 1,
    photos: ['product_image-dji-osmo-pocket-34-controller-with-5000m-ah-battery-kandf-concept-8442.webp', 'product_image-kf280139-1-2-3553.webp', 'product_image-kf280139-2-7617.webp', 'product_image-kf280139-3-1629.webp', 'product_image-kf280139-4-5909.webp'],
    d: `The K&F Concept 5000mAh Battery Handle extends the shooting time of your DJI Osmo Pocket 3 and Pocket 4 while improving comfort and grip. The high-capacity rechargeable cell delivers up to 1.2 full charges for the Pocket 3 and supports charging while recording for uninterrupted travel, live-streaming and long shooting sessions, and its full-decoding design keeps charging, data transfer, external microphones and real-time battery display working.`,
  },
  {
    slug: 'kandf-concept-gopro-hero-1211109-battery-2-pack-with-3-slot-led-charger-1730mah', sku: 'KF-044',
    name: 'K&F Concept GoPro Hero 12/11/10/9 Battery 2-Pack with 3-Slot LED Charger (1730mAh)', oliz: 7750, qty: 9,
    ser: 'Batteries & Charging', fit: 'GoPro HERO 12/11/10/9',
    photos: ['product_image-kandf-concept-gopro-hero-1211109-battery-2-pack-with-3-slot-led-charger-(1730mah)-7222.webp', 'product_image-kf280032-1-4-2426.webp', 'product_image-kf280032-1-2-7081.webp', 'product_image-kf280032-1-3-1336.webp', 'product_image-kf280032-1-5750.webp'],
    d: `Keep your GoPro powered for every adventure with a battery kit featuring two high-capacity 1730mAh Enduro batteries and a 3-slot LED charger for GoPro Hero 12, 11, 10 and 9 Black. The compact USB-C charger refills up to three batteries simultaneously with independent LED indicators per slot, and multiple safety protections guard against overcharging, overheating and short circuits in everyday and low-temperature use.`,
  },
  {
    slug: 'kandf-concept-dji-osmo-action-5-pro-4-3-triple-battery-charger-kit-with-3-2100mah-batteries', sku: 'KF-045',
    name: 'K&F Concept DJI Osmo Action 5 Pro/4/3 & 360 Triple Battery Charger Kit with 3× 2100mAh Batteries', oliz: 12700, qty: 10,
    ser: 'Batteries & Charging', fit: 'DJI Osmo Action & 360 cameras',
    photos: ['product_image-kandf-concept-dji-osmo-action-5-pro43-triple-battery-charger-kit-with-3a-2100mah-batteries-6807.webp', 'product_image-kf280086-3-8993.webp', 'product_image-kf280086-1-1-1470.webp', 'product_image-kf280086-4-5394.webp', 'product_image-kf280086-6-5506.webp'],
    d: `Stay powered throughout every adventure with a triple battery charger kit for DJI Osmo action cameras: three high-capacity 2100mAh lithium-ion batteries and a 3-slot charger that refills all of them at once for minimal downtime. Compatible with DJI Osmo 360, Osmo Action 6, Action 5 Pro, Action 4 and Action 3, it performs reliably from -10°C to 60°C — ideal for skiing, hiking, underwater filming and travel, with USB-C and Micro-USB options.`,
  },
  {
    slug: 'kandf-concept-universal-action-camera-battery-charger-case-kit-for-dji-osmo-action-5-pro-4-3-and-osmo-360-with-32100mah-batteries', sku: 'KF-046',
    name: 'K&F Concept Universal Action Camera Battery Charger Case Kit for DJI Osmo Action 6/ 5 Pro, 4, 3 & Osmo 360 with 3×2100mAh Batteries', oliz: 14450, qty: 10,
    ser: 'Batteries & Charging', fit: 'DJI Osmo Action 6/5 Pro/4/3 & Osmo 360',
    photos: ['product_image-kandf-concept-dji-osmo-action-5-pro43-triple-battery-charger-kit-with-3a-2100mah-batteries-8839.webp', 'product_image-kf280127-1-2-4882.webp', 'product_image-kf280127-4-8265.webp', 'product_image-kf280127-7-9319.webp', 'product_image-kf280127-3-3809.webp'],
    d: `Keep your action camera powered and organised with a universal battery charger case kit for DJI Osmo 360, Action 6, Action 5 Pro, Action 4 and Action 3. Three 2100mAh rechargeable batteries and a compact 3-slot charging case charge all batteries simultaneously, while the integrated storage case adds two microSD card slots so batteries and memory cards travel together — with USB-C fast charging and individual LED indicators.`,
  },
  {
    slug: 'kandf-concept-2700mah-rechargeable-battery-for-insta360-x5-with-protective-storage-case', sku: 'KF-047',
    name: 'K&F Concept Insta360 X5 2700mAh Rechargeable Battery with Protective Storage Case (Single Pack)', oliz: 5350, qty: 10,
    ser: 'Batteries & Charging', fit: 'Insta360 X5',
    photos: ['product_image-insta360-x-battery-single-pack-2700ma-3891.webp', 'product_image-kf280128-8-8026.webp', 'product_image-kf280128-7-3693.webp', 'product_image-kf280128-6-7574.webp', 'product_image-kf280128-3-8147.webp'],
    d: `Keep your Insta360 X5 ready for every adventure with a high-capacity 2700mAh rechargeable battery designed exclusively for the X5, extending recording time for immersive 360° video, action sports, travel and outdoor filming. It ships with a compact protective storage case featuring two built-in microSD card slots, and performs dependably across -20°C to 55°C with built-in protection circuits.`,
  },
  {
    slug: 'kandf-concept-insta360-x5-dual-battery-kit-2700mah-with-smart-charging-case', sku: 'KF-048',
    name: 'K&F Concept Insta360 X5 2700mAh Dual Battery Kit with Smart Charging Case', oliz: 17700, qty: 10,
    ser: 'Batteries & Charging', fit: 'Insta360 X5',
    photos: ['product_image-insta360-xs-dual-battery-2700mah-6341.webp', 'product_image-kf280128s1-1-3-0797.webp', 'product_image-kf280128s1-1-2-0362.webp', 'product_image-kf280128s1-4-5640.webp', 'product_image-kf280128s1-5-9351.webp'],
    d: `Keep your Insta360 X5 powered for longer with this complete charging solution: two 2700mAh lithium-ion batteries, a smart dual-slot charging case with LCD display, two protective battery storage cases and a USB-C cable. Designed exclusively for the X5, it supports simultaneous charging with 20W PD fast charging and real-time battery information, plus intelligent protection circuits across -20°C to 55°C and built-in TF/SD card storage.`,
  },
  {
    slug: 'kandf-concept-cpl-filter-for-dji-osmo-pocket-4p-price-in-nepal', sku: 'KF-049',
    name: 'K&F Concept CPL Filter for DJI Osmo Pocket 4P', oliz: 4099, qty: 8,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-cpl-filter-for-dji-osmo-pocket-4p-3183.webp'],
    d: `Reduce unwanted reflections and glare while enhancing colour, contrast and image clarity with a circular polarising filter designed for the DJI Osmo Pocket 4P. It minimises reflections from non-metallic surfaces such as water, glass and wet environments, bringing out deeper skies, richer colours and finer detail in landscapes and outdoor scenes, with quality optical glass and multi-layer coating resisting dust, water, oil and scratches.`,
  },
  {
    slug: 'kandf-concept-wide-angle-lens-filter-for-pocket-4p-price-in-nepal', sku: 'KF-050',
    name: 'K&F CONCEPT Wide-Angle Lens Filter For Pocket 4P', oliz: 5799, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-wide-angle-lens-filter-for-pocket-4p-5160.webp'],
    d: `Expand the field of view of your DJI Osmo Pocket 4P up to 112° to capture more of the scene in every frame — ideal for travel vlogs, group shots, landscapes, street photography and immersive action footage. High-quality AGC optical glass with multi-layer coating keeps images clear and true-to-life while resisting water, dust, oil and scratches, and the magnetic design allows quick, secure attachment and removal.`,
  },
  {
    slug: 'kandf-concept-3-pack-filter-kit-for-pocket-4p-black-diffusion-14-lightpollution-cut-wide-angle-lens', sku: 'KF-051',
    name: 'K&F CONCEPT 3-Pack Filter Kit For Pocket 4P Black Diffusion 1/4 + LightPollution cut + Wide-Angle Lens', oliz: 11699, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-3-pack-filter-kit-for-pocket-4p-black-diffusion-14-lightpollution-cut-wide-angle-lens-5937.webp'],
    d: `This 3-pack kit for the DJI Osmo Pocket 4P bundles three versatile accessories: a 1/4 Black Diffusion filter that softens harsh highlights and reduces contrast for a smooth, dreamy cinematic effect, a Light Pollution Reduction filter that minimises the yellow and green casts of city lights for cleaner night footage, and a wide-angle lens that expands the field of view for travel and landscape work.`,
  },
  {
    slug: 'kandf-concept-7-pack-nd-filter-kit-for-pocket-4p-nd8nd16nd32nd64nd128nd256nd1000', sku: 'KF-052',
    name: 'K&F CONCEPT 7-Pack ND Filter Kit For Pocket 4P ND8+ND16+ND32+ND64+ND128+ND256+ND1000', oliz: 8499, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-7-pack-nd-filter-kit-for-pocket-4p-nd8nd16nd32nd64nd128nd256nd1000-6197.webp'],
    d: `A versatile set of neutral density filters for the DJI Osmo Pocket 4P that gives creators control over exposure and shutter speed in bright light: ND8, ND16, ND32, ND64, ND128, ND256 and ND1000 cover everything from overcast days and outdoor scenes to intense sunlight and long-exposure shots, reducing light without shifting colour so footage stays natural across every stop.`,
  },
  {
    slug: 'kandf-concept-4-pack-filter-kit-for-pocket-4p-cpl-nd2-32-black-diffusion-14-wide-angle-lens', sku: 'KF-053',
    name: 'K&F CONCEPT 4-Pack Filter Kit For Pocket 4P CPL + ND2-32 + Black Diffusion 1/4  + Wide-Angle Lens', oliz: 14399, qty: 10,
    ser: 'Lens Filters', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-4-pack-filter-kit-for-pocket-4p-cpl-nd2-32-black-diffusion-14-wide-angle-lens-9133.webp'],
    d: `A versatile accessory set for the DJI Osmo Pocket 4P that expands your creative shooting options with a wide-angle lens, CPL, ND2-32 and Black Diffusion 1/4 filter. The CPL reduces unwanted reflections while enhancing saturation and contrast, the variable ND offers 1–5 stops of light reduction for bright conditions, and the Black Diffusion adds a soft cinematic look by reducing contrast and softening highlights.`,
  },
  {
    slug: 'kandf-concept-protective-case-for-dji-osmo-pocket-4p-price-in-nepal', sku: 'KF-054',
    name: 'K&F CONCEPT Protective Case For DJI Osmo Pocket 4P', oliz: 4099, qty: 0,
    ser: 'Cases & Storage', fit: 'DJI Osmo Pocket 4P', n: 1,
    photos: ['product_image-kandf-concept-protective-case-for-dji-osmo-pocket-4p-3747.webp'],
    d: `Reliable protection that keeps your compact camera setup organised and travel-ready, custom-molded to fit the Pocket 4P body and gimbal so the camera cannot shift, scratch or take everyday impacts while charging and data ports stay accessible. A durable polycarbonate hard shell resists pressure and bumps, and a soft cushioned interior absorbs minor shocks, with dedicated slots for a wide-angle lens and filters.`,
  },
  {
    slug: 'kandf-concept-3pack-wide-angle-filter-kit-for-insta360-luna-ultra-black-diffusion-14-light-pollution-cut-wide-angle-lens', sku: 'KF-055',
    name: 'K&F CONCEPT 3Pack Wide-Angle Filter Kit For Insta360 Luna Ultra Black Diffusion 1/4 + Light Pollution Cut + Wide-Angle Lens', oliz: 11299, qty: 10,
    ser: 'Lens Filters', fit: 'Insta360 Luna Ultra', n: 1,
    photos: ['product_image-kandf-concept-3pack-wide-angle-filter-kit-for-insta360-luna-ultra-black-diffusion-14-light-pollution-cut-wide-angle-lens-4359.webp'],
    d: `A versatile filter set for the Insta360 Luna Ultra that improves image quality and creative flexibility across shooting conditions: a Black Diffusion 1/4 filter for a softer cinematic look with controlled highlights and subtle glow, a Light Pollution filter that reduces colour casts and glare from artificial lighting for cleaner urban and night footage, and a wide-angle lens that expands the field of view for more immersive frames.`,
  },
  {
    slug: 'kandf-concept-magnetic-wide-angle-filter-for-insta360-luna-ultra-price-in-nepal', sku: 'KF-056',
    name: 'K&F Concept Magnetic Wide-Angle Filter for Insta360 Luna Ultra', oliz: 5968, qty: 10,
    ser: 'Lens Filters', fit: 'Insta360 Luna Ultra', n: 1,
    photos: ['product_image-kandf-concept-magnetic-wide-angle-filter-for-insta360-luna-ultra-9184.webp'],
    d: `Expand your Insta360 Luna Ultra's field of view so you capture more of the scene in every frame. Designed specifically for the Luna Ultra, its convenient magnetic attachment system gives quick, secure installation without complicated mounting — ideal for landscapes, travel, vlogging, action shots and any scenario where a broader perspective helps, all while keeping your setup compact.`,
  },
  {
    slug: 'kandf-concept-4-pack-nd-filter-kit-for-insta360-luna-ultra-nd4-nd8-nd16-nd32', sku: 'KF-057',
    name: 'K&F CONCEPT 4-Pack ND Filter Kit For Insta360 Luna Ultra ND4 + ND8 + ND16 + ND32', oliz: 15599, qty: 10,
    ser: 'Lens Filters', fit: 'Insta360 Luna Ultra', n: 1,
    photos: ['product_image-kandf-concept-4-pack-nd-filter-kit-for-insta360-luna-ultra-nd4-nd8-nd16-nd32-9937.webp'],
    d: `Give your Insta360 Luna Ultra greater control over exposure and motion blur in bright outdoor conditions with this 4-piece ND kit. ND4, ND8, ND16 and ND32 provide progressively stronger light reduction from 2 to 5 stops, adapting easily from overcast environments to intense sunlight, while precision-fit lightweight frames preserve the camera's compact design and premium optical glass with multi-layer nano coating reduces reflections and glare.`,
  },
  {
    slug: 'kandf-concept-protective-case-for-insta360-luna-ultra-black-price-in-nepal', sku: 'KF-058',
    name: 'K&F CONCEPT Protective Case For Insta360 Luna Ultra Black', oliz: 3899, qty: 9,
    ser: 'Cases & Storage', fit: 'Insta360 Luna Ultra', n: 1,
    photos: ['product_image-kandf-concept-protective-case-for-insta360-luna-ultra-black-3705.webp'],
    d: `Reliable protection for your Insta360 Luna Ultra that keeps the setup compact and travel-ready. Durable, camera-friendly construction shields the gimbal and lens assembly from scratches, dust, accidental bumps and everyday wear during storage or transport, while the precision-fit design holds the camera securely in place with convenient access when you are ready to shoot — light enough to carry everywhere.`,
  },
]

/* ------------------------------------------------------------------ uniqueness check */
const bases = new Set()
for (const p of PRODUCTS) {
  const b = baseOf(p.slug)
  if (b.length > 64) throw new Error(`file base too long (${b.length}): ${b}`)
  if (bases.has(b)) throw new Error(`duplicate file base: ${b}`)
  bases.add(b)
  if (!p.photos || !p.photos.length) throw new Error(`missing gallery for ${p.slug}`)
  if (!BLURB[p.ser]) throw new Error(`missing blurb for series "${p.ser}" (${p.slug})`)
}

/* ------------------------------------------------------------------ seed */
console.log('Downloading product photos…')
for (const p of PRODUCTS) {
  const paths = await ensurePhotos({ slug: p.slug, photos: p.photos })
  p.image = paths[0]
  p.gallery = paths.slice(1)
  p.price = off10(p.oliz)
  p.mrp = p.oliz
  const first = p.d.split(/(?<=[.!?])\s/)[0] || p.d
  p.short = first.slice(0, 180)
  p.desc = `${p.d}\n\n${BLURB[p.ser]}\n\nBuy the ${p.name} price in Nepal from Digital Store — 10% off the listed price, genuine K&F Concept stock with warranty support, 0% EMI and fast nationwide delivery.`
  if (p.desc.length > 2000) throw new Error(`description too long (${p.desc.length}): ${p.slug}`)
}

db.exec('BEGIN')
try {
  let made = 0, updated = 0
  PRODUCTS.forEach((p, idx) => {
    const sku = p.sku
    const stock = p.qty > 0 ? 1 : 0
    const optNames = p.opts && p.opts.length ? p.opts : ['Standard']
    const per = optNames.length > 1 ? Math.min(Math.ceil(p.qty / optNames.length), 10) : Math.min(p.qty, 10)
    const variants = optNames.map((name, i) => ({
      name, sku: `${sku}-${i + 1}`, mrp: p.mrp, price: p.price, qty: p.opts ? per : per, isDefault: i === 0 ? 1 : 0,
    }))
    const totalQty = Math.min(variants.reduce((s, v) => s + v.qty, 0), 10)

    const specs = { Brand: BRAND, Fits: p.fit, Series: p.ser, Warranty: 'Genuine K&F Concept warranty in Nepal' }
    const extra = JSON.stringify({
      subcategory: 'Camera Accessory', series: p.ser, short_description: p.short, thumb_alt: `${p.name} price in Nepal`,
      tags: `camera accessory, K&F Concept, ${p.ser}, ${p.fit}`, stock_status: stock ? 'in_stock' : 'out_of_stock',
      seo: {
        meta_title: seoTitle(p), meta_description: seoDesc(p),
        meta_keywords: `${p.name}, K&F Concept Nepal, ${p.ser}, camera accessory price in Nepal`,
        og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store',
      },
    })

    const existing = db.prepare('SELECT id FROM products WHERE slug=?').get(p.slug)
    let pid
    if (existing) {
      pid = existing.id
      db.prepare(`UPDATE products SET name=?,brand=?,category=?,price=?,mrp=?,stock=?,qty=?,image=?,description=?,specs=?,featured=?,is_new=?,variants=?,sku=?,lifecycle=?,extra=? WHERE id=?`)
        .run(p.name, BRAND, CATEGORY, p.price, p.mrp, stock, totalQty, p.image, p.desc, JSON.stringify(specs), p.f || 0, p.n || 0, variants.length > 1 ? 1 : 0, sku, 'published', extra, pid)
      updated++
    } else {
      const r = db.prepare(`INSERT INTO products(slug,name,brand,category,price,mrp,stock,qty,image,description,specs,featured,is_new,variants,rating,reviews,sku,lifecycle,extra)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(p.slug, p.name, BRAND, CATEGORY, p.price, p.mrp, stock, totalQty, p.image, p.desc, JSON.stringify(specs), p.f || 0, p.n || 0, variants.length > 1 ? 1 : 0, 4.5, 0, sku, 'published', extra)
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
    db.prepare("UPDATE variants SET sku=? WHERE product_id=? AND (sku IS NULL OR sku='')").run(sku, pid)

    db.prepare('DELETE FROM product_images WHERE product_id=?').run(pid)
    p.gallery.forEach((img, i) => db.prepare('INSERT INTO product_images(product_id,image,sort) VALUES(?,?,?)').run(pid, img, i))

    const row = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get('products/' + p.slug)
    if (row) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(p.name, seoTitle(p), seoDesc(p), row.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)")
      .run('products/' + p.slug, p.name, '', seoTitle(p), seoDesc(p), 100)
    if (idx % 10 === 9) console.log(`  … ${idx + 1}/${PRODUCTS.length} done`)
  })

  // brand + the K&F series used above (the admin Series dropdown reads this table)
  db.prepare('INSERT OR IGNORE INTO brands(name,slug,visible) VALUES(?,?,1)').run(BRAND, slugify(BRAND))
  const brandId = db.prepare('SELECT id FROM brands WHERE name=?').get(BRAND).id
  for (const name of [...new Set(PRODUCTS.map((p) => p.ser))]) {
    const slug = slugify(name)
    if (!db.prepare('SELECT id FROM series WHERE brand_id=? AND slug=?').get(brandId, slug)) {
      db.prepare('INSERT INTO series(brand_id,name,slug,visible) VALUES(?,?,?,1)').run(brandId, name, slug)
      console.log(`+ series  ${name}`)
    }
  }

  const site = 'Digital Store'
  const pages = [
    ['categories/kandf-accessories', 'K&F Concept Accessories',
      `K&F Concept Accessories Price in Nepal (2026) — Filters, Mounts, Cages & Battery Kits | ${site}`,
      `K&F Concept accessories price in Nepal: ND/CPL filter kits, mounts, rabbit cages, charging bases and battery kits for DJI Osmo and Insta360 cameras — 10% off, warranty and fast delivery.`, 23],
    ['blog/kandf-concept-accessories-price-in-nepal', 'K&F Concept Accessories Price in Nepal: Buying Guide',
      `K&F Concept Accessories Price in Nepal (2026): Buying Guide | ${site}`,
      `Compare K&F Concept accessory prices in Nepal — filter kits, mounts, cages, cases and battery chargers for DJI Osmo Pocket, Action, 360 and Insta360 cameras. Specs, compatibility and warranty explained.`, 105],
  ]
  for (const [slug, title, metaTitle, metaDesc, sort] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, sort)
  }

  const faqs = [
    ['Where can I buy K&F Concept accessories in Nepal?', `${site} carries the full K&F Concept range for DJI Osmo Pocket 3/4, Osmo Action 6, Osmo 360 and Insta360 cameras — filter kits, mounts, rabbit cages, storage cases and battery chargers — with 10% off, warranty support and delivery across Nepal.`],
    ['Are K&F Concept filters compatible with my camera?', 'Each listing states exactly what it fits: Pocket 3/4, Pocket 4P, Osmo Action 6/5 Pro/4/3, Osmo 360, Insta360 Ace Pro 2, X5 and Luna Ultra all have dedicated kits. Filters use multi-coated optical glass in magnetic or snap-on mounts that never block the screen or controls.'],
    ['What is the difference between ND, CPL and diffusion filters?', 'ND (neutral density) filters cut light so you can slow the shutter for smooth motion; CPL filters remove reflections and deepen skies and colours; diffusion filters like Black Diffusion 1/4 soften highlights for a cinematic, dreamy look. Kits mix them so you can match the filter to the scene.'],
    ['Do K&F Concept battery kits work with original camera batteries?', 'Yes — K&F batteries and chargers are made for the exact models listed (GoPro HERO 12–9, DJI Osmo Action/360, Insta360 X5) with protection circuits, LED status and full decoding, so charging, data and on-screen battery info keep working while docked.'],
    ['Is EMI available on K&F Concept accessories?', 'Yes, 0% EMI up to 12 months on selected cards and banks for orders over Rs. 30,000, plus free delivery on orders over Rs. 50,000 and cash on delivery across Nepal.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  const blogSlug = 'kandf-concept-accessories-price-in-nepal'
  const blog = {
    title: 'K&F Concept Accessories Price in Nepal (2026): The Complete Buying Guide',
    body: `K&F Concept has quietly become the best-value accessory brand for creators in Nepal: proper optical glass, CNC-machined aluminium and full compatibility with DJI Osmo and Insta360 cameras, at roughly a tenth of the price you would pay for camera-brand equivalents. This guide explains what the range covers and which piece actually fits your setup.\n\nStart with filters if you shoot video. ND filters control light so you can keep the shutter at 1/60 for natural motion, CPL filters remove reflections from water and glass, and diffusion filters soften highlights for a filmic look. For the DJI Osmo Pocket 3 and Pocket 4 there are 3-pack and 4-piece sets from Rs. 4,800 up to the 6-in-1 kit at Rs. 21,900 (ND8, ND32, ND128, wide-angle, macro and 1.2× anamorphic), while Pocket 4P owners can pick single filters from Rs. 4,099 or the 7-pack ND kit for Rs. 8,499. Osmo Action 6 shooters get CPL+ND and ND/PL kits around Rs. 8,100–10,000, and Insta360 Ace Pro 2 and Luna Ultra each have their own dedicated sets.\n\nMounting and power are the other two big categories. Rabbit cages and aluminium expansion frames (Rs. 4,650–7,800) turn a Pocket 3 or Osmo 360 into a full rig with cold shoes and 1/4-inch threads, suction-cup and helmet mounts handle cars and riding, and the neck and chest kits cover POV filming. On the battery side you get triple charger kits with three 2100mAh cells for Rs. 12,700, a 5000mAh battery handle for the Pocket 3/4 at Rs. 7,600, GoPro HERO battery bundles at Rs. 7,750 and dual X5 kits with smart charging cases at Rs. 17,700. Storage cases and tempered-glass protectors from Rs. 900 keep everything safe.\n\nEvery K&F Concept accessory at Digital Store is genuine stock with 10% off the listed price, warranty support, 0% EMI and fast nationwide delivery. Check the "Fits" line on each product page before ordering — buying the filter or mount that matches your exact model is the only thing that matters.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 105)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
