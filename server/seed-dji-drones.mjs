/*
 * Seeds the DJI Drones collection into the store database.
 *
 *   node server/seed-dji-drones.mjs
 *
 * - Downloads every product photo (main + gallery) into server/uploads (served at /uploads/…)
 * - Inserts products + variants (price = Oliz price − 2,000, MRP = Oliz price)
 * - Adds gallery rows (product_images), SEO entries, FAQs, a blog post and the DJI drone series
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

const CDN = 'https://cdn2.blanxer.com/uploads/682feff88c633f25b4c7ce32/'
const CATEGORY = 'dji-drones'
const BRAND = 'DJI'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// gallery table lives in server/index.js — create it here too so the seed can run before a restart
db.exec(`CREATE TABLE IF NOT EXISTS product_images(id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, image TEXT, sort INTEGER DEFAULT 0)`)

// local file base: the slug without "-price-in-nepal" keeps every path under the 80-char image column
const baseOf = (slug) => slug.replace(/-price-in-nepal$/, '')

/* ------------------------------------------------------------------ galleries (Oliz photos) */
const GALLERY = {
  'dji-mini-5-pro-fly-more-combo-with-rc-2-remote-price-in-nepal': [
    'product_image-dji-mini-5-pro-fly-more-combo-with-rc-2-remote-6377.webp',
    'product_image-dji-mini-5-pro-cover-photo-7074.webp',
    'product_image-dji-mini-5-pro-running-propeller-1606.webp',
    'product_image-dji-mini-5-pro-rc-2-in-the-box-5907.webp'],
  'dji-mini-5-pro-with-rc-n3-remote-standard-and-fly-more-combo-price-in-nepal': [
    'product_image-dji-mini-5-pro-with-rc-n3-remote-standard-and-fly-more-combo-8729.webp',
    'product_image-dji-mini-5-pro-cover-photo-9828.webp',
    'product_image-dji-mini-5-pro-running-propeller-6857.webp',
    'product_image-dji-mini-5-pro-close-4830.webp',
    'product_image-dji-mini-5-pro-in-the-box-9011.webp'],
  'dji-mavic-4-pro-price-in-nepal': [
    'product_image-dji-mavic-4-pro-front-9582.webp',
    'product_image-dji-mavic-4-pro-side-5104.webp',
    'product_image-dji-mavic-4-pro-standard-combo-5842.webp',
    'product_image-dji-mavic-4-pro-fly-more-combo-rc-2-0497.webp',
    'product_image-dji-mavic-4-pro-rc-pro-2-5065.webp'],
  'dji-air-3s-combo-price-in-nepal': [
    'product_image-dji-air-3s-9373.webp',
    'product_image-dji-aira3s-close-1028.webp',
    'product_image-dji-air-3s-rc-n3-8892.webp',
    'product_image-dji-air-3s-rc-2-3490.webp'],
  'dji-avata-2-price-in-nepal': [
    'product_image-dji-avata-2-side-1580.webp',
    'product_image-dji-avata-2-0525.webp',
    'product_image-dji-avata-2-top-1919.webp',
    'product_image-dji-avata-2-single-battery-4452.webp',
    'product_image-dji-avata-2-triple-battery-8381.webp'],
  'dji-avata-2-fly-smart-combo-price-in-nepal': [
    'product_image-dji-avata-2-0869.webp',
    'product_image-dji-avata-2-side-3127.webp',
    'product_image-dji-avata-2-top-3503.webp',
    'product_image-dji-avata-2-fsc-in-the-box-0772.webp'],
  'dji-flip-price-in-nepal': [
    'product_image-dji-flip-0221.webp',
    'product_image-dji-flip-remote-4900.webp',
    'product_image-dji-flip-in-the-box-7878.webp',
    'product_image-dji-flip-rc-2-in-the-box-2409.webp',
    'product_image-dji-flip-rc-2-fly-more-combo-6544.webp'],
  'dji-mini-4-pro-combo-price-in-nepal': [
    'product_image-dji-mini-4-pro-9528.webp',
    'product_image-dji-mini-4-pro-front-8689.webp',
    'product_image-dji-mini-4-pro-close-2757.webp',
    'product_image-dji-mini-4-pro-combo-5066.webp'],
  'dji-mini-4k-fly-more-combo-price-in-nepal': [
    'product_image-dji-mini-4k-5829.webp',
    'product_image-dji-mini-4k-combo-close-5289.webp',
    'product_image-dji-mini-4k-combo-all-2655.webp'],
  'dji-agras-t25-price-in-nepal': [
    'product_image-dji-agras-t25-or-oliz-store-8619.webp',
    'product_image-dji-agras-t25-price-in-nepal-or-oliz-store-3061.webp'],
  'dji-agras-t50-price-in-nepal': [
    'product_image-dji-agras-t50-or-oliz-store-4182.webp',
    'product_image-dji-agras-t50-price-in-nepal-or-oliz-store-9070.webp',
    'product_image-dji-agras-t50-or-price-in-nepal-or-oliz-store-3551.webp'],
  'dji-mavic-3-price-in-nepal': [
    'product_image-dji-mavic-3-2775.webp',
    'product_image-dji-mavic-3-front-7598.webp',
    'product_image-dji-mavic-3-5159.webp',
    'product_image-shoulder-bag-mavic-3-6010.webp',
    'product_image-shoulder-bag-mavic-3-4070.webp'],
  'dji-mavic-3-fly-more-kit-shoulder-bag': [
    'product_image-shoulder-bag-mavic-3-4070.webp'],
  'dji-avata-fly-more-kit-price-in-nepal': [
    'product_image-dji-avata-fly-more-kit-side-7958.webp',
    'product_image-dji-avata-2-fly-more-kit-both-4277.webp',
    'product_image-dji-avata-2-fly-more-kit-9635.webp'],
  'dji-neo-2-motion-fly-more-combo-price-in-nepal': [
    'product_image-dji_neo_2_motion_fly_more_combo-6844.webp',
    'product_image-dji-neo-2-motion-fmc-in-the-box-3768.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-8011.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-side-2110.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-top-6968.webp'],
  'dji-neo-2-fly-more-combo-price-in-nepal': [
    'product_image-dji-neo-2-fly-more-combo-0608.webp',
    'product_image-dji-neo-2-fly-more-combo-in-the-box-5576.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-6135.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-side-6714.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-top-4158.webp'],
  'dji-neo-2-fly-more-combo-drone-only-price-in-nepal': [
    'product_image-dji-neo-2-fly-more-combo-(drone-only)-0512.webp',
    'product_image-dji-neo-2-fly-more-combo-(drone-only)-in-the-box-3265.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-1293.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-side-7669.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-top-4308.webp'],
  'dji-neo-2-drone-only-price-in-nepal': [
    'product_image-dji_neo_2_motion_fly_more_combo-drone-8700.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-side-3786.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-drone-top-8471.webp',
    'product_image-dji_neo_2_motion_fly_more_combo-bottom-2641.webp',
    'product_image-dji-neo-2-drone-(drone-only)-in-the-box-1444.webp'],
  'dji-avata-360-fly-more-combo-price-in-nepal': [
    'product_image-dji-avata-360-fly-more-combo-_dji-rc-2_-1-0372.webp',
    'product_image-djiavata360-5-7971.webp',
    'product_image-djiavata360-2-3312.webp',
    'product_image-djiavata360-1-7495.webp',
    'product_image-djiavata360-3-2158.webp'],
  'dji-lito-x1-drone-fly-more-combo-plus-with-rc-2-remote': [
    'product_image-djilitox1-fmc-plus-1333.webp',
    'product_image-djilitox1-4-5505.webp',
    'product_image-djilitox1-3-0284.webp',
    'product_image-djilitox1-2-4861.webp',
    'product_image-djilitox1-1_21251c61-1d40-4001-9f3c-6b55bfd76550-9060.webp'],
  'dji-lito-x1-drone-fly-more-combo-with-rc-2-remote': [
    'product_image-djilitox1-fmc-plus-1333.webp',
    'product_image-djilitox1-4-5505.webp',
    'product_image-djilitox1-3-0284.webp',
    'product_image-djilitox1-2-4861.webp',
    'product_image-djilitox1-1_21251c61-1d40-4001-9f3c-6b55bfd76550-9060.webp'],
  'dji-lito-x1-drone-fly-more-combo-with-rc-n3-remote': [
    'product_image-djilitox1_rcn3_batteryx2-0978.webp',
    'product_image-djilitox1-4-6047.webp',
    'product_image-djilitox1-3-0035.webp',
    'product_image-djilitox1-2-4686.webp',
    'product_image-djilitox1-1_21251c61-1d40-4001-9f3c-6b55bfd76550-9296.webp'],
  'dji-lito-x1-with-rc-n3-remote': [
    'product_image-djilitox1-rcn3-8071.webp',
    'product_image-djilitox1-4-6047.webp',
    'product_image-djilitox1-3-0035.webp',
    'product_image-djilitox1-2-4686.webp',
    'product_image-djilitox1-1_21251c61-1d40-4001-9f3c-6b55bfd76550-9296.webp'],
  'dji-lito-1-drone-fly-more-combo-with-rc-n3-remote': [
    'product_image-djilito1_rcn3_batteryx2-3504.webp',
    'product_image-djilito1-1_9160a751-1a30-4853-bbad-8341e8ce6b93-7583.webp',
    'product_image-djilito1-3-2661.webp',
    'product_image-djilito1-5-6584.webp',
    'product_image-djilito1-4-2679.webp'],
  'dji-neo-price-in-nepal': [
    'product_image-dji-neo-1101.webp',
    'product_image-dji-neo-standard-in-the-box-8423.webp',
    'product_image-dji-neo-fly-more-combo-in-the-box-5756.webp'],
  'dji-air-2s-combo-price-in-nepal': [
    'product_image-dji-air-2s-combo-8638.webp',
    'product_image-dji-air-2s-combo-fold-5809.webp',
    'product_image-dji-air-2s-combo-bottom-9896.webp',
    'product_image-dji-air-2s-combo-in-the-box-1264.webp'],
}

/* ------------------------------------------------------------------ catalogue */
// every product's local file base must be unique and short enough for the 80-char image column
const bases = new Set()
for (const s of Object.keys(GALLERY)) {
  const b = baseOf(s)
  if (b.length > 64) throw new Error(`file base too long (${b.length}): ${b}`)
  if (bases.has(b)) throw new Error(`duplicate file base: ${b}`)
  bases.add(b)
}
const PRODUCTS = [
  {
    slug: 'dji-mini-5-pro-fly-more-combo-with-rc-2-remote-price-in-nepal', sku: 'DJI-MINI5P-FMC-R2',
    name: 'DJI Mini 5 Pro Fly More Combo with RC 2 Remote', mrp: 184000, price: 182000, qty: 10, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Mini Series', tags: 'camera drone, 4K, sub-250g, smart controller',
    short: 'Sub-250g 4K camera drone with the screen-built RC 2 remote, omnidirectional sensing and two Fly More battery kits.',
    desc: `The DJI Mini 5 Pro Fly More Combo with RC 2 pairs DJI's most capable sub-250g drone with a controller that has its own bright display, so you fly without clipping a phone to the remote. A large sensor and 3-axis gimbal deliver sharp 4K footage with true vertical shooting for Reels and Shorts, while omnidirectional obstacle sensing and intelligent flight modes keep both the aircraft and the footage safe.

Choose the Fly More Combo for spare batteries, a charging hub and a carry case, or step up to the Fly More Combo Plus for longer-life cells that stretch a session without swapping packs. Either way you get ActiveTrack, QuickShots and Waypoints for cinematic moves that used to need a dedicated pilot.

Weighing under 250 g it is travel-friendly and often registration-free, and the whole kit folds into a small bag. Buy the DJI Mini 5 Pro Fly More Combo with RC 2 price in Nepal from Digital Store with genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: {
      'Takeoff weight': 'Under 250 g',
      'Camera': 'Large-sensor 4K, 3-axis gimbal, true vertical shooting',
      'Obstacle sensing': 'Omnidirectional',
      'Controller': 'DJI RC 2 with built-in display',
      'Combos': 'Fly More Combo and Fly More Combo Plus',
      'Intelligent modes': 'ActiveTrack, QuickShots, Waypoints',
      'Use case': 'Travel, vlogs, professional aerials',
    },
    variants: [
      { name: 'Fly More Combo (RC 2)', sku: 'DJI-MINI5P-FMC-R2', mrp: 184000, price: 182000, qty: 10, isDefault: 1 },
      { name: 'Fly More Combo Plus (RC 2)', sku: 'DJI-MINI5P-FMCP-R2', mrp: 205000, price: 203000, qty: 5 },
    ],
  },
  {
    slug: 'dji-mini-5-pro-with-rc-n3-remote-standard-and-fly-more-combo-price-in-nepal', sku: 'DJI-MINI5P-N3',
    name: 'DJI Mini 5 Pro with RC-N3 Remote (Standard & Fly More Combo)', mrp: 166500, price: 164500, qty: 2, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Mini Series', tags: 'camera drone, 4K, sub-250g, phone controller',
    short: 'Mini 5 Pro with the phone-mount RC-N3 — Standard kit or Fly More Combo, 4K gimbal video and omnidirectional sensing.',
    desc: `The DJI Mini 5 Pro with RC-N3 Remote uses DJI's phone-mount controller, putting the live feed on the screen you already carry while keeping the aircraft under 250 g. A large sensor behind a 3-axis gimbal captures detailed 4K video with true vertical shooting, and omnidirectional obstacle sensing plus ActiveTrack, QuickShots and Waypoints make cinematic results repeatable.

Two kits are available: the Standard bundle is the compact starter package with one battery, while the Fly More Combo adds spare batteries, a charging hub and a case for full shooting days. Long-range transmission keeps the feed stable even when the drone is far out over a valley or a ridge.

Because it folds down small and stays under the 250 g mark, it travels easily and is often registration-free. See the DJI Mini 5 Pro RC-N3 price in Nepal at Digital Store — genuine stock, official warranty, EMI and quick delivery.`,
    specs: {
      'Takeoff weight': 'Under 250 g',
      'Camera': 'Large-sensor 4K, 3-axis gimbal, vertical video',
      'Obstacle sensing': 'Omnidirectional',
      'Controller': 'DJI RC-N3 (phone mount)',
      'Kits': 'Standard and Fly More Combo',
      'Intelligent modes': 'ActiveTrack, QuickShots, Waypoints',
      'Transmission': 'Long-range O4 video link',
    },
    variants: [
      { name: 'Standard', sku: 'DJI-MINI5P-N3-STD', mrp: 134500, price: 132500, qty: 0 },
      { name: 'Fly More Combo', sku: 'DJI-MINI5P-N3-FMC', mrp: 166500, price: 164500, qty: 2, isDefault: 1 },
    ],
  },
  {
    slug: 'dji-mavic-4-pro-price-in-nepal', sku: 'DJI-MAVIC4P',
    name: 'DJI Mavic 4 Pro', mrp: 635000, price: 633000, qty: 15, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Mavic Series', tags: 'camera drone, 6K, Hasselblad, triple camera',
    short: '100MP Hasselblad triple-camera flagship with a 360° Infinity Gimbal, 6K/60 HDR video and omnidirectional sensing.',
    desc: `The DJI Mavic 4 Pro is DJI's flagship aerial platform: a rotating 360° Infinity Gimbal carries a triple-camera system led by a 100MP Hasselblad sensor, producing 6K/60 fps HDR video, 4K telephoto shots and the kind of colour science normally reserved for mirrorless cameras. Omnidirectional obstacle sensing works even in low light, so late-evening flights stay controlled.

Three combos are listed here: the Standard Combo for a complete single-kit setup, the Fly More Combo with the RC 2 controller for longer days in the field, and the Premium Combo with the RC Pro 2 for pilots who want the brightest screen, the fastest link and the most accessories.

Ultra-long transmission, industry-leading flight time and intelligent modes such as ActiveTrack and Waypoints make it a working tool for filmmakers and prosumers. Buy the DJI Mavic 4 Pro price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '100MP Hasselblad main + triple-camera system',
      'Video': '6K/60 fps HDR, 4K telephoto',
      'Gimbal': '360° Infinity Gimbal, rotating design',
      'Sensing': 'Omnidirectional obstacle sensing, including low light',
      'Combos': 'Standard, Fly More (RC 2), Premium (RC Pro 2)',
      'Transmission': 'Ultra-long range video link',
      'Use case': 'Professional aerial film, prosumer photography',
    },
    variants: [
      { name: 'Standard Combo', sku: 'DJI-MAVIC4P-STD', mrp: 341000, price: 339000, qty: 9, isDefault: 1 },
      { name: 'Fly More Combo (RC 2)', sku: 'DJI-MAVIC4P-FMC', mrp: 480000, price: 478000, qty: 5 },
      { name: 'Premium Combo (RC Pro 2)', sku: 'DJI-MAVIC4P-PRM', mrp: 635000, price: 633000, qty: 1 },
    ],
  },
  {
    slug: 'dji-air-3s-combo-price-in-nepal', sku: 'DJI-AIR3S',
    name: 'DJI Air 3S Combo', mrp: 264500, price: 262500, qty: 13, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Air Series', tags: 'camera drone, 4K, dual camera, 46 min flight',
    short: 'Dual-camera mid-size drone with 48MP stills, 4K HDR video, 46-minute flight and omnidirectional sensing — two controllers.',
    desc: `The DJI Air 3S is the mid-size drone that behaves like a flagship without the flagship bulk. Its dual-camera system covers wide-angle and telephoto perspectives in 48MP stills and 4K HDR video, while up to 46 minutes of flight time and O4 transmission let you fly further on a single battery. Omnidirectional obstacle sensing, ActiveTrack, Waypoints and MasterShots handle the difficult parts of every flight.

Pick the controller that suits you: the RC-N3 mounts your phone and keeps the kit light, while the RC 2 has its own display and is quicker to launch. Both combos include multiple batteries, a charging hub and a carrying bag so a shoot day does not end at the first battery.

Compact enough to travel, capable enough for client work, the Air 3S is the balanced choice in DJI's range. Check the DJI Air 3S Combo price in Nepal — genuine stock, official warranty, 0% EMI and fast nationwide delivery.`,
    specs: {
      'Camera': 'Dual camera, 48MP stills, 4K HDR video',
      'Flight time': 'Up to 46 minutes',
      'Transmission': 'O4 long-range video link',
      'Sensing': 'Omnidirectional obstacle sensing',
      'Modes': 'ActiveTrack, Waypoints, MasterShots',
      'Controllers': 'RC-N3 (phone) or RC 2 (built-in screen)',
      'Combo contents': 'Multiple batteries, charging hub, carry bag',
    },
    variants: [
      { name: 'Combo (RC-N3)', sku: 'DJI-AIR3S-N3', mrp: 228500, price: 226500, qty: 5, isDefault: 1 },
      { name: 'Combo (RC 2)', sku: 'DJI-AIR3S-R2', mrp: 264500, price: 262500, qty: 8 },
    ],
  },
  {
    slug: 'dji-avata-2-price-in-nepal', sku: 'DJI-AVATA2',
    name: 'DJI Avata 2', mrp: 173500, price: 171500, qty: 8, featured: 1, isNew: 1,
    subcategory: 'FPV Drone', series: 'Avata Series', tags: 'FPV drone, 4K, prop guards, motion control',
    short: 'Ducted FPV drone with 4K ultra-wide video, full prop guards and motion control — drone only, 1-battery or 3-battery kits.',
    desc: `The DJI Avata 2 is a ducted cinewhoop-style FPV drone that makes immersive flying forgiving. Integrated prop guards let it bump off walls and keep going, a large 1/1.3-inch sensor records ultra-wide 4K with RockSteady and HorizonSteady keeping the horizon locked, and O4 transmission feeds the goggles a crisp, low-latency image.

Three ways to buy: Drone Only for pilots who already own goggles and a controller, the Fly More Combo with one battery for casual sessions, and the three-battery version for full days of flying. Emergency Brake, Return-to-Home and intelligent safety features keep first-time FPV pilots confident indoors or out.

Light, quick and easy to fly, the Avata 2 is the friendliest route into true first-person flight. Buy the DJI Avata 2 price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '1/1.3-inch sensor, 4K ultra-wide video',
      'Stabilization': 'RockSteady + HorizonSteady',
      'Airframe': 'Ducted design with integrated prop guards',
      'Transmission': 'O4 low-latency FPV link',
      'Safety': 'Emergency Brake, Return-to-Home',
      'Options': 'Drone only, 1-battery and 3-battery combos',
      'Use case': 'Indoor FPV, action, immersive content',
    },
    variants: [
      { name: 'Drone Only', sku: 'DJI-AVATA2-BARE', mrp: 80500, price: 78500, qty: 1, isDefault: 1 },
      { name: 'Fly More Combo (1 Battery)', sku: 'DJI-AVATA2-FMC1', mrp: 148000, price: 146000, qty: 5 },
      { name: 'Fly More Combo (3 Batteries)', sku: 'DJI-AVATA2-FMC3', mrp: 173500, price: 171500, qty: 2 },
    ],
  },
  {
    slug: 'dji-avata-2-fly-smart-combo-price-in-nepal', sku: 'DJI-AVATA2-FSC',
    name: 'DJI Avata 2 Fly Smart Combo', mrp: 127000, price: 125000, qty: 10, featured: 1, isNew: 1,
    subcategory: 'FPV Drone', series: 'Avata Series', tags: 'FPV drone, 4K, goggles, motion controller',
    short: 'Avata 2 with FPV Goggles and RC Motion 3 — one-hand tilt-and-fly control, 4K wide video and built-in prop guards.',
    desc: `The DJI Avata 2 Fly Smart Combo is the complete FPV set: the ducted Avata 2, FPV goggles and the RC Motion 3 controller, so you tilt, point and fly with one hand from the first minute. A 1/1.3-inch sensor captures buttery 4K ultra-wide footage at 155° with RockSteady and HorizonSteady, and O4 transmission keeps the goggle feed crisp and low-latency.

Emergency Brake, Return-to-Home and full-coverage prop guards make the combo beginner-friendly — indoors, through gaps or low over a field — while Turtl Mode gets it back upright after a bump. The one-battery kit suits weekend flying; the three-battery option adds a charging hub and more airtime for longer sessions.

Everything you need to start FPV flying is in the box. See the DJI Avata 2 Fly Smart Combo price in Nepal at Digital Store — genuine stock, official warranty, EMI and fast nationwide delivery.`,
    specs: {
      'Camera': '1/1.3-inch sensor, 4K/155° ultra-wide',
      'Stabilization': 'RockSteady + HorizonSteady',
      'Controller': 'RC Motion 3 one-hand motion control',
      'Goggles': 'FPV goggles with O4 low-latency feed',
      'Safety': 'Emergency Brake, Return-to-Home, prop guards',
      'Batteries': '1-battery and 3-battery versions',
      'Modes': 'Turtl Mode, auto-hover, beginner modes',
    },
    variants: [
      { name: '1 Battery', sku: 'DJI-AVATA2-FSC1', mrp: 101500, price: 99500, qty: 10, isDefault: 1 },
      { name: '3 Batteries', sku: 'DJI-AVATA2-FSC3', mrp: 127000, price: 125000, qty: 0 },
    ],
  },
  {
    slug: 'dji-flip-price-in-nepal', sku: 'DJI-FLIP',
    name: 'DJI Flip', mrp: 133000, price: 131000, qty: 7, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Flip Series', tags: 'camera drone, 4K, sub-250g, vlog, prop guards',
    short: 'Palm-sized sub-250g vlog drone with full propeller guards, 48MP 4K HDR video, palm takeoff and O4 transmission.',
    desc: `The DJI Flip is a folding vlog drone that weighs under 249 g and opens like a book before every flight. Full propeller guards and auto-launch make it one of the safest drones DJI makes, so it can take off from your palm, hover steadily and land back in your hand without drama.

A 48MP camera on a 3-axis gimbal records 4K HDR video with smooth slow motion, while O4 transmission holds a stable HD feed at long range. It is aimed at beginners, vloggers and casual creators who want aerial shots without learning a complex controller.

Choose the Standard kit for phone-based flying, the RC 2 version for a built-in screen, or the RC 2 Fly More Combo for spare batteries and a case. Buy the DJI Flip price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Takeoff weight': 'Under 249 g',
      'Design': 'Folding frame with full propeller guards',
      'Camera': '48MP, 3-axis gimbal, 4K HDR video',
      'Launch': 'Palm takeoff, auto-launch, palm landing',
      'Transmission': 'O4 stable HD video link',
      'Controllers': 'Phone mount, RC 2, or RC 2 Fly More Combo',
      'Use case': 'Vlogging, beginners, travel',
    },
    variants: [
      { name: 'Standard', sku: 'DJI-FLIP-STD', mrp: 70500, price: 68500, qty: 0 },
      { name: 'RC 2', sku: 'DJI-FLIP-R2', mrp: 105000, price: 103000, qty: 7, isDefault: 1 },
      { name: 'RC 2 Fly More Combo', sku: 'DJI-FLIP-R2-FMC', mrp: 133000, price: 131000, qty: 0 },
    ],
  },
  {
    slug: 'dji-mini-4-pro-combo-price-in-nepal', sku: 'DJI-MINI4P',
    name: 'DJI Mini 4 Pro Combo', mrp: 206000, price: 204000, qty: 4, featured: 1, isNew: 0,
    subcategory: 'Camera Drone', series: 'Mini Series', tags: 'camera drone, 4K, sub-250g, omnidirectional',
    short: 'Sub-250g 4K drone with omnidirectional sensing, 20km transmission, ActiveTrack 360° and the full Fly More kit.',
    desc: `The DJI Mini 4 Pro is the premium compact drone: 249 g or less, a 1/1.3-inch CMOS sensor shooting 4K/60 HDR and 48MP stills, and omnidirectional obstacle sensing that makes autonomous flight modes safe to use. 20 km of video transmission keeps the feed solid, while ActiveTrack 360°, Waypoints and MasterShots do the camera work for you.

The Combo edition adds the accessories that matter — spare batteries, a charging hub, spare props and a case — so the small drone behaves like a much bigger kit. Vertical shooting is native, which makes it a favourite for Reels, Shorts and TikTok footage shot from the air.

Under 249 g it is often registration-free and always easy to pack. See the DJI Mini 4 Pro Combo price in Nepal at Digital Store with genuine stock, official warranty, 0% EMI and quick delivery.`,
    specs: {
      'Takeoff weight': 'Under 249 g',
      'Camera': '1/1.3-inch CMOS, 4K/60 HDR, 48MP photos',
      'Sensing': 'Omnidirectional obstacle sensing',
      'Transmission': '20 km video link',
      'Modes': 'ActiveTrack 360°, Waypoints, MasterShots',
      'Kit': 'Fly More Combo with batteries, hub and case',
      'Shooting': 'True vertical video for social content',
    },
  },
  {
    slug: 'dji-mini-4k-fly-more-combo-price-in-nepal', sku: 'DJI-MINI4K',
    name: 'DJI Mini 4K Fly More Combo', mrp: 80000, price: 75400, qty: 6, featured: 0, isNew: 0,
    subcategory: 'Camera Drone', series: 'Mini Series', tags: 'camera drone, 4K, sub-250g, beginner',
    short: 'Entry-level sub-250g 4K drone with 3-axis stabilization, 31-minute flights and the Fly More accessory kit.',
    desc: `The DJI Mini 4K Fly More Combo is the simplest way into aerial photography. Under 249 g it is travel-friendly and often exempt from registration, and its 4K camera sits on a 3-axis gimbal so footage comes out steady instead of jittery.

Smart shooting modes handle the common shots — takeoff, hover, follow and return — while up to 31 minutes per battery keeps a session going. The Fly More Combo adds extra batteries, a charging hub, spare propellers and a bag, which is exactly what beginners find themselves buying a month later.

If you want clean 4K clips without learning a complicated aircraft, this is the one. Buy the DJI Mini 4K Fly More Combo price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Takeoff weight': 'Under 249 g',
      'Camera': '4K with 3-axis stabilization',
      'Flight time': 'Up to 31 minutes per battery',
      'Modes': 'Smart auto shooting, quick takeoff',
      'Combo': 'Extra batteries, charging hub, props, bag',
      'Use case': 'Beginners, travel, everyday aerial photos',
    },
  },
  {
    slug: 'dji-agras-t25-price-in-nepal', sku: 'DJI-AGRAS-T25',
    name: 'DJI AGRAS T25', mrp: null, price: 2100000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Agricultural Drone', series: 'AGRAS Series', tags: 'agriculture drone, spraying, spreading, precision farming',
    short: 'Compact foldable agricultural drone: 20kg spraying / 25kg spreading payload with phased-array radar and terrain following.',
    desc: `The DJI AGRAS T25 is a compact, foldable agricultural drone built for solo operation on small and mid-sized farms. It carries up to 20 kg of liquid spray or 25 kg of granular spread, and the lightweight frame folds down so one person can move it between fields in a pickup.

Front and rear phased-array radars, binocular vision and a high-resolution FPV gimbal camera give the aircraft multidirectional obstacle sensing and terrain following, so it keeps a constant height above the crop while spraying. The spraying system applies droplets evenly with adjustable size, and the spreading system distributes seed and fertiliser consistently across the field.

Precision agriculture software plans routes, measures coverage and logs each pass. The T25 is listed here as a pre-order unit — contact Digital Store for the current DJI AGRAS T25 price in Nepal, lead time and delivery across Nepal.`,
    specs: {
      'Spraying payload': 'Up to 20 kg',
      'Spreading payload': 'Up to 25 kg',
      'Design': 'Lightweight, foldable, single-operator',
      'Sensing': 'Front and rear phased-array radar, binocular vision',
      'Camera': 'High-resolution FPV gimbal camera',
      'Flight aid': 'Terrain following, multidirectional obstacle sensing',
      'Application': 'Spraying, seeding and fertiliser spreading',
      'Availability': 'Pre-order — confirm lead time before ordering',
    },
  },
  {
    slug: 'dji-agras-t50-price-in-nepal', sku: 'DJI-AGRAS-T50',
    name: 'DJI AGRAS T50', mrp: null, price: 2500000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Agricultural Drone', series: 'AGRAS Series', tags: 'agriculture drone, spraying, spreading, high capacity',
    short: 'High-capacity farm drone: 40kg spraying / 50kg spreading, 16 L/min dual-atomising system and coaxial twin rotors.',
    desc: `The DJI AGRAS T50 is the heavy-duty agricultural drone in DJI's lineup. A coaxial twin-rotor propulsion system and torque-resistant airframe keep the aircraft stable under load, carrying up to 40 kg for spraying and 50 kg for spreading — enough to cover large fields without constant refilling.

Its Dual Atomizing Spraying System pushes up to 16 L per minute with controlled droplet sizes for even coverage, while the spreading system delivers up to 108 kg per minute of seed or fertiliser. Front and rear phased-array radars plus binocular vision provide obstacle sensing and terrain following across uneven ground.

Built for contractors and large operations, the T50 pairs capacity with precision so every pass is measured and logged. This listing is a pre-order — contact Digital Store for the current DJI AGRAS T50 price in Nepal, availability and delivery.`,
    specs: {
      'Spraying payload': 'Up to 40 kg',
      'Spreading payload': 'Up to 50 kg',
      'Spray flow': 'Up to 16 L/min, dual atomizing system',
      'Spread rate': 'Up to 108 kg/min',
      'Airframe': 'Coaxial twin-rotor, torque-resistant structure',
      'Sensing': 'Phased-array radar front and rear, binocular vision',
      'Application': 'Large-field spraying, seeding and fertilising',
      'Availability': 'Pre-order — confirm lead time before ordering',
    },
  },
  {
    slug: 'dji-mavic-3-price-in-nepal', sku: 'DJI-MAVIC3',
    name: 'DJI Mavic 3', mrp: 390000, price: 388000, qty: 3, featured: 0, isNew: 0,
    subcategory: 'Camera Drone', series: 'Mavic Series', tags: 'camera drone, 5.1K, Hasselblad, 46 min flight',
    short: 'Dual-camera flagship with a 4/3" Hasselblad sensor, 5.1K video, 46-minute flight, omnidirectional sensing and O3+ link.',
    desc: `The DJI Mavic 3 remains one of the most capable camera drones ever made. Its dual-camera system is co-engineered with Hasselblad: a 4/3-inch CMOS wide-angle camera handles stills and 5.1K video while a telephoto lens covers distant subjects, and the natural colour science keeps grading simple.

Up to 46 minutes of flight time, omnidirectional obstacle sensing and DJI's O3+ transmission system make long-range flights practical — the aircraft flies further, stays aware of its surroundings and still returns with usable footage. It folds into a small bag, so it travels as easily as the Mini series while producing footage a step above.

Two options are listed: the standard aircraft, and the Fly More Kit edition that adds batteries and carrying options. Buy the DJI Mavic 3 price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '4/3-inch Hasselblad CMOS + telephoto',
      'Video': 'Up to 5.1K',
      'Flight time': 'Up to 46 minutes',
      'Sensing': 'Omnidirectional obstacle sensing',
      'Transmission': 'DJI O3+, long range, low latency',
      'Design': 'Foldable flagship airframe',
      'Options': 'Standard and Fly More Kit editions',
    },
    variants: [
      { name: 'Standard', sku: 'DJI-MAVIC3-STD', mrp: 285000, price: 283000, qty: 3, isDefault: 1 },
      { name: 'Fly More Kit', sku: 'DJI-MAVIC3-FMK', mrp: 390000, price: 388000, qty: 0 },
    ],
  },
  {
    slug: 'dji-mavic-3-fly-more-kit-shoulder-bag', sku: 'DJI-MAVIC3-FMK-SB',
    name: 'DJI Mavic 3 Fly More Kit (Shoulder Bag)', mrp: 105000, price: 92000, qty: 5, featured: 0, isNew: 0,
    subcategory: 'Drone Accessories', series: 'Mavic Series', tags: 'drone accessories, batteries, charging hub, shoulder bag',
    short: 'Two extra Mavic 3 batteries, two-way charging hub, spare propellers and the DJI shoulder bag in one kit.',
    desc: `The DJI Mavic 3 Fly More Kit (Shoulder Bag) turns a single-battery drone into a full shooting day. Inside are two extra Intelligent Flight Batteries — each good for up to 46 minutes of flight — a two-way charging hub that charges in sequence and can act as a power bank, a set of spare propellers and the DJI shoulder bag that carries everything.

Because the kit is designed around the Mavic 3, the bag fits the aircraft, controller and accessories with room to spare, and the hub keeps batteries rotating so you are never grounded waiting for a charge.

It is the most cost-effective way to extend a Mavic 3 after purchase. Check the DJI Mavic 3 Fly More Kit with shoulder bag price in Nepal — genuine stock, official warranty and fast nationwide delivery from Digital Store.`,
    specs: {
      'Batteries': '2× Intelligent Flight Battery (up to 46 min each)',
      'Charging': 'Two-way charging hub with power-bank function',
      'Carry': 'DJI shoulder bag sized for aircraft and controller',
      'Extras': 'Spare propeller set',
      'Compatibility': 'DJI Mavic 3 series',
      'Use case': 'Full-day shoots, travel, backup power',
    },
  },
  {
    slug: 'dji-avata-fly-more-kit-price-in-nepal', sku: 'DJI-AVATA-FMK',
    name: 'DJI Avata Fly More Kit', mrp: 45000, price: 43000, qty: 1, featured: 0, isNew: 0,
    subcategory: 'Drone Accessories', series: 'Avata Series', tags: 'drone accessories, FPV batteries, charging hub',
    short: 'Two extra Avata batteries plus a charging hub — up to 18 more minutes per pack for longer FPV sessions.',
    desc: `The DJI Avata Fly More Kit keeps an FPV session going. It adds two Intelligent Flight Batteries for the DJI Avata series and a charging hub that charges the packs in turn, so while one battery flies the others are topped up and ready.

Each battery gives up to 18 minutes in the air, and with three in rotation an afternoon of flying stops being a waiting game. The hub is compact enough to live permanently in the FPV bag alongside the goggles.

Designed exclusively for the Avata family, it is a practical upgrade for anyone who bought the base kit. See the DJI Avata Fly More Kit price in Nepal at Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Batteries': '2× Intelligent Flight Battery',
      'Flight time': 'Up to 18 minutes per battery',
      'Charging': 'Battery charging hub included',
      'Compatibility': 'DJI Avata series',
      'Package': 'Batteries and hub only, drone sold separately',
      'Use case': 'Longer FPV sessions, travel, events',
    },
  },
  {
    slug: 'dji-neo-2-motion-fly-more-combo-price-in-nepal', sku: 'DJI-NEO2-MOTION',
    name: 'DJI Neo 2 Motion Fly More Combo', mrp: 105000, price: 103000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'FPV Drone', series: 'Neo Series', tags: 'FPV drone, 4K, palm launch, motion controller, 151g',
    short: '151g palm-launch drone with RC Motion 3 and Goggles N3, 4K video, obstacle sensing and Return-to-Palm.',
    desc: `The DJI Neo 2 Motion Fly More Combo turns everyday moments into first-person flights. The 151 g Neo 2 launches from your palm, and RC Motion 3 plus Goggles N3 let you steer naturally with your hand — tilt, point and the drone follows — while an ultra-stable 4K camera and intelligent tracking keep the subject centred.

Multi-direction obstacle sensing, full-coverage prop guards and Return-to-Palm keep flights safe indoors as well as outside, and QuickShot, SelfieShot and MasterShots modes produce finished-looking clips without editing. Three batteries and a two-way charging hub in the combo extend every session.

If you want the goggles and motion-controller experience in the lightest possible package, this is it. Check the DJI Neo 2 Motion Fly More Combo price in Nepal — genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Weight': '151 g',
      'Camera': '4K video with stabilized gimbal',
      'Control': 'RC Motion 3 + Goggles N3 FPV',
      'Safety': 'Obstacle sensing, prop guards, Return-to-Palm',
      'Modes': 'QuickShots, SelfieShot, MasterShots, tracking',
      'Combo': 'Three batteries and two-way charging hub',
      'Use case': 'Indoor FPV, action, family fun',
    },
  },
  {
    slug: 'dji-neo-2-fly-more-combo-price-in-nepal', sku: 'DJI-NEO2-FMC',
    name: 'DJI Neo 2 Fly More Combo', mrp: 68500, price: 66500, qty: 10, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Neo Series', tags: 'camera drone, 4K, 151g, palm launch, RC-N3',
    short: '151g palm-launch 4K/60 drone with LiDAR-aided omnidirectional sensing, RC-N3 remote and extra batteries.',
    desc: `The DJI Neo 2 Fly More Combo is a 151 g drone that behaves like a much larger one. A 12MP 1/2-inch sensor records 4K/60 — plus 4K/100 slow motion — on a stabilized 2-axis gimbal, and omnidirectional obstacle sensing with forward LiDAR lets it avoid obstacles while tracking you through a scene.

It launches and lands from your palm, follows you with ActiveTrack (including cycling), and SelfieShot, MasterShots and QuickShots handle the camera moves. The Fly More Combo adds the RC-N3 remote for precise stick control, extra batteries and a two-way charging hub for longer sessions.

Full-coverage prop guards make it safe to fly near people and indoors, and Return-to-Palm brings it back to your hand. Buy the DJI Neo 2 Fly More Combo price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Weight': '151 g',
      'Camera': '12MP 1/2-inch sensor, 4K/60, 4K/100 slow motion',
      'Gimbal': '2-axis stabilization',
      'Sensing': 'Omnidirectional vision with forward LiDAR',
      'Control': 'RC-N3 remote, palm launch, Return-to-Palm',
      'Modes': 'ActiveTrack, SelfieShot, MasterShots, QuickShots',
      'Combo': 'Extra batteries and two-way charging hub',
    },
  },
  {
    slug: 'dji-neo-2-fly-more-combo-drone-only-price-in-nepal', sku: 'DJI-NEO2-FMC-DO',
    name: 'DJI Neo 2 Fly More Combo (Drone Only)', mrp: 55000, price: 53000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Neo Series', tags: 'camera drone, 4K, 151g, drone only',
    short: 'The Neo 2 aircraft from the Fly More Combo on its own — 4K/60, obstacle sensing, 151g, no remote included.',
    desc: `The DJI Neo 2 Fly More Combo (Drone Only) is the aircraft from the Fly More package without the remote, for pilots who already own a compatible controller or prefer flying from a phone. It records 4K/60 video and 4K/100 slow motion on a stabilized 2-axis gimbal from a 12MP 1/2-inch sensor.

At 151 g it launches and lands from your palm, flies safely indoors or outside under full-coverage guards, and uses omnidirectional vision with forward LiDAR to avoid obstacles while tracking a subject. ActiveTrack, SelfieShot, MasterShots and QuickShots create finished clips with no extra work.

Buying the drone-only version keeps the cost down when your controller is already in the bag. See the DJI Neo 2 drone-only price in Nepal — genuine stock, official warranty and fast nationwide delivery from Digital Store.`,
    specs: {
      'Weight': '151 g',
      'Camera': '12MP 1/2-inch sensor, 4K/60 and 4K/100 slow motion',
      'Gimbal': '2-axis stabilization',
      'Sensing': 'Omnidirectional vision with forward LiDAR',
      'Included': 'Aircraft only — no remote in this listing',
      'Modes': 'ActiveTrack, SelfieShot, MasterShots, QuickShots',
      'Handling': 'Palm launch and Return-to-Palm',
    },
  },
  {
    slug: 'dji-neo-2-drone-only-price-in-nepal', sku: 'DJI-NEO2-DO',
    name: 'DJI Neo 2 (Drone Only)', mrp: 38000, price: 36000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Neo Series', tags: 'camera drone, 4K, 151g, entry level',
    short: 'Standalone Neo 2 aircraft — 4K/60, palm launch, obstacle sensing and gesture control without a controller bundle.',
    desc: `The DJI Neo 2 on its own is the most affordable way into DJI's newest micro-drone. The 151 g aircraft records smooth 4K/60 footage with a stabilized 2-axis gimbal, launches from your palm and returns to it, and can be flown with a phone or a compatible controller you already own.

Omnidirectional vision with forward LiDAR keeps it clear of obstacles, while full-coverage prop guards let it fly safely indoors or close to people. ActiveTrack, SelfieShot, MasterShots, QuickShots and gesture or voice control cover everything from a walking follow to a hands-free group shot.

Add batteries as you go and build the kit that suits you. Check the DJI Neo 2 drone-only price in Nepal at Digital Store with genuine stock, official warranty, 0% EMI and quick delivery.`,
    specs: {
      'Weight': '151 g',
      'Camera': '4K/60 with 2-axis stabilized gimbal',
      'Sensing': 'Omnidirectional vision with forward LiDAR',
      'Launch': 'Palm launch, Return-to-Palm, gesture control',
      'Included': 'Aircraft only — controller and batteries separate',
      'Modes': 'ActiveTrack, SelfieShot, MasterShots, QuickShots',
      'Use case': 'Entry-level aerials, indoor and family use',
    },
  },
  {
    slug: 'dji-avata-360-fly-more-combo-price-in-nepal', sku: 'DJI-AVATA360',
    name: 'DJI Avata 360 Fly More Combo (DJI RC 2)', mrp: 160000, price: 158000, qty: 0, featured: 0, isNew: 1,
    subcategory: '360 Camera Drone', series: 'Avata Series', tags: '360 drone, 8K, omnidirectional, RC 2',
    short: '8K/60 HDR 360° drone with 1-inch-equivalent sensor, 120MP stills, ActiveTrack 360° and the DJI RC 2 controller.',
    desc: `The DJI Avata 360 Fly More Combo captures the whole scene at once. A 1-inch-equivalent sensor records 8K/60 HDR 360° video and up to 120MP photos, so you fly once and choose the framing afterwards — one flight becomes several finished angles.

ActiveTrack 360° keeps the subject locked as the drone orbits, omnidirectional obstacle sensing protects the airframe, and O4+ transmission delivers a reliable link. The included DJI RC 2 gives precise, screen-built control without a phone, which matters when you are lining up a reframed shot.

Because 360° footage is captured in every direction, post-production becomes reframing rather than reshooting. See the DJI Avata 360 Fly More Combo price in Nepal — genuine stock, official warranty and fast nationwide delivery from Digital Store.`,
    specs: {
      'Sensor': '1-inch equivalent',
      'Video': '8K/60 fps HDR 360°',
      'Photo': 'Up to 120MP',
      'Tracking': 'ActiveTrack 360°',
      'Sensing': 'Omnidirectional obstacle sensing',
      'Transmission': 'O4+ video link',
      'Controller': 'DJI RC 2 with built-in display',
    },
  },
  {
    slug: 'dji-lito-x1-drone-fly-more-combo-plus-with-rc-2-remote', sku: 'DJI-LITOX1-FCMP-R2',
    name: 'DJI Lito X1 Fly More Combo Plus (RC 2)', mrp: 136500, price: 134500, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Lito Series', tags: 'camera drone, 4K, sub-250g, LiDAR, RC 2',
    short: 'Lito X1 Plus kit with RC 2 screen controller, 1/1.3-inch 4K D-Log M camera, LiDAR obstacle sensing and extra batteries.',
    desc: `The DJI Lito X1 Fly More Combo Plus with RC 2 is the largest kit in the Lito X1 range. A 1/1.3-inch sensor records 4K with 10-bit D-Log M for grading latitude, omnidirectional obstacle sensing with LiDAR keeps the aircraft aware of its surroundings, and ActiveTrack handles cinematic follows automatically.

The Plus version extends battery life for longer sessions, while up to 15 km of transmission keeps the feed stable at distance. At under 250 g it travels without ceremony — fold it, bag it and fly on arrival.

The RC 2 controller carries its own bright display, so launching takes seconds and no phone is required. Buy the DJI Lito X1 Fly More Combo Plus price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '1/1.3-inch sensor, 4K, 10-bit D-Log M',
      'Weight': 'Under 250 g',
      'Sensing': 'Omnidirectional obstacle sensing with LiDAR',
      'Tracking': 'ActiveTrack cinematic follows',
      'Transmission': 'Up to 15 km video link',
      'Controller': 'DJI RC 2 with built-in display',
      'Kit': 'Fly More Combo Plus with extra batteries',
    },
  },
  {
    slug: 'dji-lito-x1-drone-fly-more-combo-with-rc-2-remote', sku: 'DJI-LITOX1-FMC-R2',
    name: 'DJI Lito X1 Fly More Combo (RC 2)', mrp: 108500, price: 106500, qty: 0, featured: 1, isNew: 1,
    subcategory: 'Camera Drone', series: 'Lito Series', tags: 'camera drone, 4K, sub-250g, LiDAR, RC 2',
    short: 'Lito X1 with the RC 2 screen controller — 1/1.3-inch 4K camera, 36-minute flight, LiDAR sensing and Fly More kit.',
    desc: `The DJI Lito X1 Fly More Combo with RC 2 is a compact drone for creators who want professional results with a single controller. Its 1/1.3-inch CMOS sensor captures 4K with rich detail and strong low-light performance, while omnidirectional obstacle sensing with forward LiDAR makes confident flight possible in tight spaces.

Up to 36 minutes of flight time and a 15 km video transmission range cover a full session, and ActiveTrack produces smooth cinematic shots without manual stick work. The sub-249 g airframe means no registration hassle in most regions and a drone that disappears into a daypack.

The RC 2 controller's built-in screen removes the phone from the equation for faster launches. See the DJI Lito X1 Fly More Combo with RC 2 price in Nepal — genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Camera': '1/1.3-inch CMOS, 4K with excellent low light',
      'Weight': 'Under 249 g',
      'Flight time': 'Up to 36 minutes',
      'Sensing': 'Omnidirectional with forward LiDAR',
      'Transmission': 'Up to 15 km video link',
      'Controller': 'DJI RC 2 with built-in display',
      'Modes': 'ActiveTrack cinematic tracking',
    },
  },
  {
    slug: 'dji-lito-x1-drone-fly-more-combo-with-rc-n3-remote', sku: 'DJI-LITOX1-FMC-N3',
    name: 'DJI Lito X1 Fly More Combo (RC-N3)', mrp: 101500, price: 99500, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Lito Series', tags: 'camera drone, 4K, sub-250g, LiDAR, RC-N3',
    short: 'Lito X1 Fly More Combo with the phone-mount RC-N3, 4K camera, 36-minute flight, LiDAR sensing and two spare batteries.',
    desc: `The DJI Lito X1 Fly More Combo with RC-N3 gives the same aircraft as the RC 2 version with a phone-mount controller, which keeps both the weight and the price down. A 1/1.3-inch CMOS sensor records detailed 4K video, and omnidirectional obstacle sensing with forward LiDAR lets the drone navigate around obstacles with confidence.

ActiveTrack delivers smooth, cinematic follows while up to 36 minutes of flight and a 15 km transmission range give you room to work. The sub-249 g frame folds small enough to live in a jacket pocket.

This Fly More kit includes two spare batteries so a session does not end early. Buy the DJI Lito X1 Fly More Combo with RC-N3 price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '1/1.3-inch CMOS, 4K video',
      'Weight': 'Under 249 g',
      'Flight time': 'Up to 36 minutes',
      'Sensing': 'Omnidirectional with forward LiDAR',
      'Transmission': 'Up to 15 km video link',
      'Controller': 'DJI RC-N3 phone mount',
      'Kit': 'Fly More Combo with two spare batteries',
    },
  },
  {
    slug: 'dji-lito-x1-with-rc-n3-remote', sku: 'DJI-LITOX1-N3',
    name: 'DJI Lito X1 (RC-N3)', mrp: 70000, price: 68000, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Lito Series', tags: 'camera drone, 4K, sub-250g, entry, RC-N3',
    short: 'Base Lito X1 with the RC-N3 phone controller — 4K camera, LiDAR obstacle sensing, 36-minute flight, sub-249 g.',
    desc: `The DJI Lito X1 with RC-N3 is the entry point to the Lito range: the aircraft and a phone-mount controller, without the extra batteries of the Fly More kits. A 1/1.3-inch sensor records crisp 4K, and omnidirectional obstacle sensing with forward LiDAR helps it avoid hazards on the way.

ActiveTrack follows subjects automatically, up to 36 minutes of flight time per battery covers a proper outing, and 15 km of transmission keeps the live feed steady. Under 249 g, it folds down small and needs no registration in many regions.

Choose this version if you prefer using your own phone screen, or if you plan to add batteries later. Check the DJI Lito X1 with RC-N3 price in Nepal at Digital Store — genuine stock, official warranty and quick nationwide delivery.`,
    specs: {
      'Camera': '1/1.3-inch CMOS, 4K video',
      'Weight': 'Under 249 g',
      'Flight time': 'Up to 36 minutes',
      'Sensing': 'Omnidirectional with forward LiDAR',
      'Transmission': 'Up to 15 km video link',
      'Controller': 'DJI RC-N3 phone mount',
      'Package': 'Aircraft and controller',
    },
  },
  {
    slug: 'dji-lito-1-drone-fly-more-combo-with-rc-n3-remote', sku: 'DJI-LITO1-FMC-N3',
    name: 'DJI Lito 1 Fly More Combo (RC-N3)', mrp: 76500, price: 74500, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Camera Drone', series: 'Lito Series', tags: 'camera drone, 4K, sub-250g, beginner, RC-N3',
    short: 'Beginner-friendly Lito 1 with RC-N3 — 1/2-inch 4K camera, omnidirectional sensing, 36-minute flight and spare batteries.',
    desc: `The DJI Lito 1 Fly More Combo with RC-N3 is built for first-time drone owners who still want a capable camera. Its 1/2-inch CMOS sensor captures sharp 4K video and high-resolution stills, while omnidirectional obstacle sensing and ActiveTrack make the first flights relaxed rather than tense.

Up to 36 minutes per battery and a 15 km transmission range give it real range for a sub-249 g drone, and the foldable frame slips into a bag for travel. The Fly More Combo adds spare batteries and a charging hub so practice sessions run longer.

The RC-N3 controller uses your phone as the display, keeping the setup light and affordable. Buy the DJI Lito 1 Fly More Combo price in Nepal from Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '1/2-inch CMOS, 4K video and high-res photos',
      'Weight': 'Under 249 g',
      'Flight time': 'Up to 36 minutes',
      'Sensing': 'Omnidirectional obstacle sensing',
      'Transmission': 'Up to 15 km video link',
      'Controller': 'DJI RC-N3 phone mount',
      'Kit': 'Fly More Combo with spare batteries',
    },
  },
  {
    slug: 'dji-neo-price-in-nepal', sku: 'DJI-NEO',
    name: 'DJI Neo', mrp: 61500, price: 59500, qty: 0, featured: 0, isNew: 0,
    subcategory: 'FPV Drone', series: 'Neo Series', tags: 'FPV drone, 4K, 135g, motion controller, beginner',
    short: 'Ultra-light beginner FPV drone with full prop guards, motion controller and Goggles Neo — 20 minutes per battery.',
    desc: `The DJI Neo is an ultra-light FPV drone designed to make immersive flying safe from the first flight. Full propeller guards and smart safety features let beginners fly indoors or outside with confidence, and one-tap controls handle takeoff, hovering and return without stick practice.

Paired with the DJI Motion Controller, flying feels natural — tilt, point and press to glide, turn or hover — while the included Goggles Neo put a clear live view in front of your eyes for a true pilot's-seat experience. Up to 20 minutes of flight per battery and stable O4 transmission keep sessions flowing.

Choose the Standard kit to start flying with motion control, or the Fly More Combo for extra batteries and longer adventures. Buy the DJI Neo price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Design': 'Ultra-light FPV with full propeller guards',
      'Camera': '4K video, immersive wide FPV view',
      'Control': 'DJI Motion Controller + Goggles Neo',
      'Flight time': 'Up to 20 minutes per battery',
      'Transmission': 'Stable O4 video link',
      'Safety': 'Auto takeoff, hover and return, prop guards',
      'Kits': 'Standard and Fly More Combo',
    },
    variants: [
      { name: 'Standard', sku: 'DJI-NEO-STD', mrp: 36500, price: 34500, qty: 0, isDefault: 1 },
      { name: 'Fly More Combo', sku: 'DJI-NEO-FMC', mrp: 61500, price: 59500, qty: 0 },
    ],
  },
  {
    slug: 'dji-air-2s-combo-price-in-nepal', sku: 'DJI-AIR2S',
    name: 'DJI Air 2S Combo', mrp: 208000, price: 178000, qty: 0, featured: 0, isNew: 0,
    subcategory: 'Camera Drone', series: 'Air Series', tags: 'camera drone, 5.4K, 1-inch sensor, combo',
    short: '1-inch sensor drone shooting 5.4K video and 20MP stills, 31-minute flight and O3 transmission — full Fly More Combo.',
    desc: `The DJI Air 2S Combo pairs a large 1-inch CMOS sensor with a compact foldable airframe, producing 20MP stills and 5.4K/30 video with the dynamic range a smaller sensor cannot reach. MasterShots, Hyperlapse and subject tracking turn difficult moves into automatic sequences.

Up to 31 minutes of flight time and 12 km O3 transmission cover most shooting situations, while forward, backward and downward obstacle sensing protects the aircraft during autonomous flight. It sits neatly between the lighter Mini drones and the flagship Mavic series.

The Fly More Combo adds extra batteries, a charging hub, spare propellers and a shoulder bag — everything needed for an extended shoot. Check the DJI Air 2S Combo price in Nepal at Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Camera': '1-inch CMOS, 5.4K/30 video, 20MP photos',
      'Flight time': 'Up to 31 minutes',
      'Transmission': 'DJI O3, up to 12 km',
      'Sensing': 'Forward, backward and downward obstacle sensing',
      'Modes': 'MasterShots, Hyperlapse, subject tracking',
      'Combo': 'Batteries, charging hub, spare props, shoulder bag',
      'Design': 'Foldable mid-size airframe',
    },
  },
]

/* ------------------------------------------------------------------ helpers */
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
  const files = GALLERY[p.slug] || []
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
const seoDesc = (p) => `Buy the ${p.name} in Nepal at ${rs(p.price)}. Genuine DJI drones, official warranty, 0% EMI and fast delivery across Nepal. Order online today.`

/* ------------------------------------------------------------------ seed */
console.log('Downloading product photos…')
for (const p of PRODUCTS) {
  p.photos = await ensurePhotos(p)
  p.image = p.photos[0]
  p.gallery = p.photos.slice(1)
}

db.exec('BEGIN')
try {
  let made = 0, updated = 0
  for (const p of PRODUCTS) {
    const variants = p.variants || [{ name: 'Standard', sku: p.sku, mrp: p.mrp, price: p.price, qty: p.qty, isDefault: 1 }]
    // the product row mirrors its cheapest variant (that is what syncProduct() does on boot)
    const cheapest = [...variants].sort((a, b) => a.price - b.price)[0]
    const totalQty = variants.reduce((s, v) => s + v.qty, 0)
    const extra = JSON.stringify({
      subcategory: p.subcategory, series: p.series, short_description: p.short, thumb_alt: `${p.name} price in Nepal`,
      tags: p.tags, stock_status: totalQty > 0 ? 'in_stock' : 'out_of_stock',
      seo: { meta_title: seoTitle(p), meta_description: seoDesc(p), meta_keywords: `${p.name}, DJI drone price in Nepal, buy DJI drone online, ${p.series}`, og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store' },
    })

    const existing = db.prepare('SELECT id FROM products WHERE slug=?').get(p.slug)
    let pid
    if (existing) {
      pid = existing.id
      db.prepare(`UPDATE products SET name=?,brand=?,category=?,price=?,mrp=?,stock=?,qty=?,image=?,description=?,specs=?,featured=?,is_new=?,variants=?,sku=?,lifecycle=?,extra=? WHERE id=?`)
        .run(p.name, BRAND, CATEGORY, cheapest.price, cheapest.mrp, totalQty > 0 ? 1 : 0, totalQty, p.image, p.desc, JSON.stringify(p.specs), p.featured, p.isNew, variants.length > 1 ? 1 : 0, p.sku, 'published', extra, pid)
      updated++
    } else {
      const r = db.prepare(`INSERT INTO products(slug,name,brand,category,price,mrp,stock,qty,image,description,specs,featured,is_new,variants,rating,reviews,sku,lifecycle,extra)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(p.slug, p.name, BRAND, CATEGORY, cheapest.price, cheapest.mrp, totalQty > 0 ? 1 : 0, totalQty, p.image, p.desc, JSON.stringify(p.specs), p.featured, p.isNew, variants.length > 1 ? 1 : 0, 4.5, 0, p.sku, 'published', extra)
      pid = Number(r.lastInsertRowid)
      made++
    }

    // variants: create the ones that are missing, refresh the ones that exist
    for (const v of variants) {
      const cur = db.prepare('SELECT id FROM variants WHERE product_id=? AND name=?').get(pid, v.name)
      if (cur) db.prepare('UPDATE variants SET sku=?,mrp=?,price=?,qty=?,active=1 WHERE id=?').run(v.sku, v.mrp, v.price, v.qty, cur.id)
      else db.prepare('INSERT INTO variants(product_id,name,sku,mrp,price,qty,attrs,active,is_default) VALUES(?,?,?,?,?,?,?,1,?)')
        .run(pid, v.name, v.sku, v.mrp, v.price, v.qty, '{}', v.isDefault ? 1 : 0)
      if (v.isDefault) db.prepare('UPDATE variants SET is_default=1 WHERE product_id=? AND name=?').run(pid, v.name)
    }
    db.prepare('UPDATE variants SET sku=? WHERE product_id=? AND (sku IS NULL OR sku=\'\')').run(p.sku, pid)

    // gallery: thumbnail first (products.image), the rest in product_images
    db.prepare('DELETE FROM product_images WHERE product_id=?').run(pid)
    p.gallery.forEach((img, i) => db.prepare('INSERT INTO product_images(product_id,image,sort) VALUES(?,?,?)').run(pid, img, i))

    // one SEO entry per product page (used by SeoManager for title + meta description)
    const row = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get('products/' + p.slug)
    if (row) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(p.name, seoTitle(p), seoDesc(p), row.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)")
      .run('products/' + p.slug, p.name, '', seoTitle(p), seoDesc(p), 100)
    console.log(`${existing ? 'updated' : 'added '}  ${p.name.padEnd(52)} ${rs(cheapest.price)}  ${p.photos.length} photo(s)`)
  }

  // brand + the DJI drone series used above (the admin Series dropdown reads this table)
  db.prepare('INSERT OR IGNORE INTO brands(name,slug,visible) VALUES(?,?,1)').run(BRAND, slugify(BRAND))
  const brandId = db.prepare('SELECT id FROM brands WHERE name=?').get(BRAND).id
  for (const name of [...new Set(PRODUCTS.map((p) => p.series))]) {
    const slug = slugify(name)
    if (!db.prepare('SELECT id FROM series WHERE brand_id=? AND slug=?').get(brandId, slug)) {
      db.prepare('INSERT INTO series(brand_id,name,slug,visible) VALUES(?,?,?,1)').run(brandId, name, slug)
      console.log(`+ series  ${name}`)
    }
  }

  // collection SEO entries — only the drone-specific paths (home/products/sale keep their existing copy)
  const site = 'Digital Store'
  const pages = [
    ['categories/dji-drones', 'DJI Drones', `DJI Drone Price in Nepal (2026) — Mini 5 Pro, Mavic 4 Pro, Avata 2, Neo 2 & Lito X1 | ${site}`,
      `DJI drone price in Nepal: Mini 5 Pro, Mavic 4 Pro, Air 3S, Avata 2, Neo 2, Lito X1 and AGRAS. Genuine stock, official warranty, EMI and fast delivery.`, 22],
    ['blog/dji-drone-price-in-nepal', 'DJI Drone Price in Nepal: Complete Buying Guide', `DJI Drone Price in Nepal (2026): Buying Guide | ${site}`,
      `Compare DJI drone prices in Nepal — Mini 5 Pro, Mavic 4 Pro, Air 3S, Avata 2, Neo 2 and Lito X1. Specs, combos, warranty and EMI explained before you buy.`, 62],
  ]
  for (const [slug, title, metaTitle, metaDesc, sort] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, sort)
  }

  // FAQs shown on /faq (the page prefers CMS entries over the built-in list)
  const faqs = [
    ['Where can I buy genuine DJI drones in Nepal?', `${site} stocks 100% genuine DJI drones — Mini 5 Pro, Mavic 4 Pro, Air 3S, Avata 2, Neo 2 and Lito X1 — with official warranty, cash on delivery, 0% EMI and fast delivery across Nepal.`],
    ['Which DJI drone is best for beginners in Nepal?', 'The DJI Neo 2 and DJI Flip are the best first drones: both weigh under 250 g, both have propeller guards and palm or one-tap takeoff, and both shoot stabilised 4K. Step up to the Mini 4K or Mini 4 Pro when you want longer flights and omnidirectional sensing.'],
    ['What is the DJI Mini 5 Pro price in Nepal?', 'The DJI Mini 5 Pro with RC-N3 starts at Rs. 132,500 (Standard) and Rs. 164,500 (Fly More Combo), while the RC 2 Fly More Combo is Rs. 182,000 and the Combo Plus Rs. 203,000 at Digital Store.'],
    ['Do you deliver DJI drones outside Kathmandu?', 'Yes. We deliver across Nepal: 1–2 days in Kathmandu Valley and 3–7 days elsewhere. Orders over Rs. 50,000 ship free.'],
    ['Is EMI available on DJI drones?', 'Yes, 0% EMI up to 12 months is available on selected cards and banks for orders over Rs. 30,000.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  // one long-form SEO article linked from the category page
  const blogSlug = 'dji-drone-price-in-nepal'
  const blog = {
    title: 'DJI Drone Price in Nepal (2026): The Complete Buying Guide',
    body: `DJI makes a drone for almost every budget in Nepal — a 151 g palm-launcher, a sub-250 g travel camera drone, a dual-camera mid-size workhorse, a 100MP Hasselblad flagship and a family of agricultural aircraft. This guide explains what each line does and what it should really cost before you buy.

Start with the Mini line if you want one drone that travels. The DJI Mini 5 Pro fits under 249 g, shoots 4K on a 3-axis gimbal with true vertical video and adds omnidirectional sensing; you can pair it with the RC 2 screen controller or the phone-mount RC-N3. The Mini 4 Pro remains excellent value with 20 km transmission, and the Mini 4K is the cheapest honest way into 4K aerial photography.

Creators who want more camera should look at the Air 3S and Mavic 4 Pro. The Air 3S carries a dual-camera system, 46 minutes of flight and O4 transmission in a foldable body, while the Mavic 4 Pro brings a 100MP Hasselblad sensor, a 360° Infinity Gimbal and 6K/60 HDR video across three combos. The older Mavic 3 and Air 2S still deliver flagship-class footage at lower prices.

For immersive flying, the Avata 2 pairs ducted prop guards with goggles and the RC Motion 3 controller, and the Avata 360 records 8K 360° footage you reframe after the flight. The Neo 2 is the lightest route in — 151 g, palm launch, 4K/60 and obstacle sensing — while the Lito X1 and Lito 1 add LiDAR-aided sensing and 36-minute flights under 249 g. Farmers should ask about the AGRAS T25 and T50, which are listed as pre-order units.

Whatever you choose, confirm the warranty covers Nepal, check exactly which controller and batteries are in the box, and buy from a retailer that ships genuine stock. Digital Store lists every DJI drone with transparent pricing, EMI options and delivery across Nepal.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 102)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
