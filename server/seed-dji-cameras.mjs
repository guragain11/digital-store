/*
 * Seeds the DJI Cameras collection into the store database.
 *
 *   node server/seed-dji-cameras.mjs
 *
 * - Downloads the product photos into server/uploads (served at /uploads/…)
 * - Inserts products + variants (price = Oliz price − 2,000, MRP = Oliz price)
 * - Adds the "DJI Cameras" category, SEO entries, FAQs and a blog post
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
const CATEGORY = 'dji-cameras'
const BRAND = 'DJI'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/* ------------------------------------------------------------------ catalogue */
const PRODUCTS = [
  {
    slug: 'dji-osmo-pocket-4p-vlog-combo', sku: 'DJI-PP4P-VLOG', file: 'product_image-dji-osmo-pocket-4p-handheld-gimbal-camera-(vlog-combo)-5186.webp',
    name: 'DJI Osmo Pocket 4P (Vlog Combo)', mrp: 124000, price: 122000, qty: 8, featured: 1, isNew: 1,
    subcategory: 'Pocket Camera', series: 'Osmo Pocket 4P', tags: 'vlogging, gimbal camera, 4K',
    short: 'Dual-sensor pocket gimbal camera with 4K/240fps video, D-Log 2, DJI Mic Mini 2, fill light, tripod and case.',
    desc: `The DJI Osmo Pocket 4P (Vlog Combo) is DJI's most complete pocket gimbal camera: a 1-inch CMOS wide sensor and a 1/1.28-inch medium telephoto sensor work together to deliver cinematic 4K video at up to 240fps, 17 stops of dynamic range and 12x zoom, all graded in D-Log 2 for maximum flexibility in post.

The 3-axis mechanical gimbal, ActiveTrack subject tracking and Live Photo keep every frame steady and perfectly composed without a rig. The Vlog Combo turns it into a full production kit with the Osmo FrameTap, DJI Mic Mini 2 wireless microphone, fill light, tripod and carrying case included in the box.

Buy the DJI Osmo Pocket 4P Vlog Combo price in Nepal from Digital Store for 100% genuine DJI stock, official warranty, easy EMI and fast delivery across Nepal.`,
    specs: {
      'Sensor': 'Dual camera: 1-inch CMOS wide + 1/1.28-inch telephoto',
      'Video': 'Up to 4K/240fps, 17-stop dynamic range, D-Log 2',
      'Zoom': '12x zoom',
      'Stabilization': '3-axis mechanical gimbal',
      'Shooting modes': 'ActiveTrack, Live Photo, timelapse, slow motion',
      'In the box': 'Osmo FrameTap, DJI Mic Mini 2, fill light, tripod, carrying case',
      'Use case': 'Vlogging, travel, filmmaking, live streaming',
    },
  },
  {
    slug: 'dji-osmo-pocket-4p-standard-combo', sku: 'DJI-PP4P-STD', file: 'product_image-dji-osmo-pocket-4-pro-or-price-in-nepal-2742.webp',
    name: 'DJI Osmo Pocket 4P (Standard Combo)', mrp: 112000, price: 110000, qty: 8, featured: 0, isNew: 1,
    subcategory: 'Pocket Camera', series: 'Osmo Pocket 4P', tags: 'vlogging, gimbal camera, pocket',
    short: 'The Pocket 4P dual-camera gimbal system in its essential standard package — 4K/240fps, D-Log 2, 12x zoom.',
    desc: `The DJI Osmo Pocket 4P (Standard Combo) gives you the same dual-camera imaging system as the Vlog Combo — a 1-inch wide sensor paired with a 1/1.28-inch telephoto sensor, 4K video up to 240fps, 17 stops of dynamic range and 12x zoom — in the essential package for creators who already own their own audio and support gear.

A 3-axis mechanical gimbal, intelligent subject tracking and a compact touchscreen body make it an easy everyday carry for vlogging, travel and client work, while D-Log 2 colour gives editors plenty of room to grade.

Check the DJI Osmo Pocket 4P Standard Combo price in Nepal and order online with cash on delivery, 0% EMI and quick nationwide shipping from Digital Store.`,
    specs: {
      'Sensor': 'Dual camera: 1-inch CMOS wide + 1/1.28-inch telephoto',
      'Video': 'Up to 4K/240fps, 17-stop dynamic range, D-Log 2',
      'Zoom': '12x zoom',
      'Stabilization': '3-axis mechanical gimbal',
      'Shooting modes': 'ActiveTrack, Live Photo, timelapse, slow motion',
      'Package': 'Standard Combo',
      'Use case': 'Vlogging, travel, social media content',
    },
  },
  {
    slug: 'dji-osmo-pocket-4-creator-combo', sku: 'DJI-PP4-CREATOR', file: 'product_image-osmopocket4creatorcombo-1-1911.webp',
    name: 'DJI Osmo Pocket 4 (Creator Combo)', mrp: 112000, price: 97000, qty: 8, featured: 1, isNew: 1,
    subcategory: 'Pocket Camera', series: 'Osmo Pocket 4', tags: 'creator kit, 4K, vlogging',
    short: '1-inch CMOS pocket camera with 4K/240fps, 10-bit D-Log, 14-stop dynamic range and ActiveTrack 7.0, plus creator accessories.',
    desc: `The DJI Osmo Pocket 4 (Creator Combo) is a 1-inch CMOS handheld gimbal camera that records 4K video up to 240fps with 10-bit D-Log colour and 14 stops of dynamic range. The 3-axis stabilizer removes shake from walking and running shots, while ActiveTrack 7.0 and intelligent focusing keep subjects locked in frame without any rig.

Built-in storage and fast transfers keep the workflow moving, so a day of shooting goes from capture to edit with no extra hardware. The Creator Combo adds the audio, power and mounting accessories creators ask for, so you can start filming straight out of the box.

Get the DJI Osmo Pocket 4 Creator Combo price in Nepal with genuine stock, official warranty, EMI options and fast delivery across Nepal.`,
    specs: {
      'Sensor': '1-inch CMOS',
      'Video': 'Up to 4K/240fps, 10-bit D-Log, 14-stop dynamic range',
      'Stabilization': '3-axis mechanical gimbal',
      'Autofocus & tracking': 'ActiveTrack 7.0, intelligent focusing',
      'Storage': 'Built-in storage with fast transfer',
      'Package': 'Creator Combo',
      'Use case': 'Content creation, vlogging, travel',
    },
  },
  {
    slug: 'dji-osmo-pocket-4-standard-combo', sku: 'DJI-PP4-STD', file: 'product_image-osmopocket4-5-7563.webp',
    name: 'DJI Osmo Pocket 4 (Standard Combo)', mrp: 96000, price: 78000, qty: 10, featured: 0, isNew: 1,
    subcategory: 'Pocket Camera', series: 'Osmo Pocket 4', tags: '4K, gimbal, entry vlogging',
    short: 'Pocket-sized 4K/240fps camera with 1-inch sensor, 10-bit D-Log, 3-axis gimbal and ActiveTrack — the everyday creator setup.',
    desc: `The DJI Osmo Pocket 4 (Standard Combo) packs a 1-inch sensor, 4K video up to 240fps and 10-bit D-Log colour into a stabilized camera that sits in your palm. Its 3-axis gimbal cancels shake from walking shots, while ActiveTrack and intelligent focus keep subjects sharp without a stabilizer, cage or tripod.

The Standard Combo is the simplest way to start producing high-quality horizontal or vertical video for YouTube, TikTok and client work — pick it up, switch it on and shoot.

See the DJI Osmo Pocket 4 Standard Combo price in Nepal at Digital Store: genuine DJI products, official warranty, cash on delivery and EMI available with fast nationwide shipping.`,
    specs: {
      'Sensor': '1-inch CMOS',
      'Video': 'Up to 4K/240fps, 10-bit D-Log, 14-stop dynamic range',
      'Stabilization': '3-axis mechanical gimbal',
      'Autofocus & tracking': 'ActiveTrack, intelligent focusing',
      'Storage': 'Built-in storage with fast transfer',
      'Package': 'Standard Combo',
      'Use case': 'Everyday vlogging, reels, travel',
    },
  },
  {
    slug: 'dji-osmo-360-ii-adventure-combo', sku: 'DJI-O360II-ADV', file: 'product_image-dji-osmo-360-ii-adventure-combo-1006.webp',
    name: 'DJI Osmo 360 II (Adventure Combo)', mrp: 115000, price: 113000, qty: 6, featured: 1, isNew: 1,
    subcategory: '360 Camera', series: 'Osmo 360 II', tags: '360, 8K, adventure',
    short: '8K/60fps HDR 360 camera with dual 1/1.1-inch sensors, 14.5 stops of dynamic range, 105GB storage and adventure accessories.',
    desc: `The DJI Osmo 360 II (Adventure Combo) is an 8K 360 camera built around dual 1/1.1-inch square CMOS sensors, f/1.9 optics and up to 14.5 stops of dynamic range. It records panoramic 8K video at up to 60fps with HDR, captures 120MP 360 photos and 16K timelapses, and uses AI SuperNight 2.0 to keep night footage clean and detailed.

105GB of usable built-in storage, around 100 minutes of continuous 8K/30 recording, replaceable scratch-resistant lenses, 10m water resistance and Spotlight Follow reframing make it ready for long days outside. The Adventure Combo adds the mounts, power and extras you need for full-day shoots.

Buy the DJI Osmo 360 II Adventure Combo price in Nepal with genuine stock, official warranty, EMI and fast delivery across Nepal.`,
    specs: {
      'Sensor': 'Dual 1/1.1-inch square CMOS, f/1.9',
      '360 video': '8K (7680x3840) up to 60fps, HDR',
      'Photo': '120MP panoramic HDR, RAW',
      'Dynamic range': 'Up to 14.5 stops',
      'Storage': '105GB built in (usable) + microSD',
      'Battery': 'Up to 100 minutes at 8K/30',
      'Water resistance': '10m without a case (50m with Waterproof Case)',
      'Package': 'Adventure Combo',
    },
  },
  {
    slug: 'dji-osmo-360-ii-standard-combo', sku: 'DJI-O360II-STD', file: 'product_image-dji-osmo-360-ii-price-in-nepal-5315.webp',
    name: 'DJI Osmo 360 II (Standard Combo)', mrp: 91500, price: 89500, qty: 8, featured: 0, isNew: 1,
    subcategory: '360 Camera', series: 'Osmo 360 II', tags: '360, 8K, travel',
    short: 'Native 8K/60fps 360 camera with 120MP photos, 105GB storage, AI SuperNight 2.0 and 10m water resistance.',
    desc: `Meet the DJI Osmo 360 II, a next-generation 360 camera that captures every moment in native 8K/60fps HDR panoramic video and 120MP 360 photos. Dual 1/1.1-inch square sensors, 14.5 stops of dynamic range and AI SuperNight 2.0 deliver detailed, vibrant footage from bright daylight to challenging low light, while 16K timelapses and Vortex shots add cinematic variety.

With 105GB of built-in storage, ultra-hard replaceable lenses, 10m water resistance, NFC connectivity, Spotlight Follow and DJI's fast editing ecosystem, it is designed for creators, adventurers and storytellers who want to capture the world from every angle.

Order the DJI Osmo 360 II Standard Combo price in Nepal — genuine DJI stock, official warranty, easy EMI and quick nationwide delivery.`,
    specs: {
      'Sensor': 'Dual 1/1.1-inch square CMOS, f/1.9',
      '360 video': '8K (7680x3840) up to 60fps, HDR',
      'Photo': '120MP panoramic HDR, RAW, 16K timelapse',
      'Dynamic range': 'Up to 14.5 stops',
      'Storage': '105GB built in (usable) + microSD up to 1TB',
      'Battery': 'Up to 100 minutes at 8K/30',
      'Water resistance': '10m without a case',
      'Package': 'Standard Combo',
    },
  },
  {
    slug: 'dji-osmo-action-6-adventure-combo', sku: 'DJI-OA6-ADV', file: 'product_image-dji-osmo-action-6-2111.webp',
    name: 'DJI Osmo Action 6 Adventure Combo', mrp: 88800, price: 81500, qty: 8, featured: 1, isNew: 1,
    subcategory: 'Action Camera', series: 'Osmo Action 6', tags: 'action camera, POV, 4K',
    short: 'Stabilized 4K action camera with dual screens, horizon leveling and a triple-battery adventure kit with extension rod.',
    desc: `The DJI Osmo Action 6 Adventure Combo pairs the flagship Osmo Action 6 with a power kit built for long days outside. Shoot crisp, high-frame-rate 4K video with rock-solid electronic stabilization and horizon leveling, frame yourself on the front and rear screens, and rely on wind-noise reduction for clean audio while you ski, ride, surf or run.

The Adventure Combo adds three Extreme Battery Plus packs, the Multifunctional Battery Case 3, a 1.5m extension rod, a quick-release adapter mount and a curved adhesive base — so you can charge and swap on the move and capture angles a handheld never reaches.

Check the DJI Osmo Action 6 Adventure Combo price in Nepal and order with official warranty, EMI and fast delivery across Nepal.`,
    specs: {
      'Video': '4K high-frame-rate, HDR-ready',
      'Stabilization': 'Electronic stabilization with horizon leveling',
      'Displays': 'Front and rear screens',
      'Audio': 'Wind-noise reduction for clear sound at speed',
      'Mounting': 'Dual-direction quick-release + curved adhesive base',
      'Battery': '3x Extreme Battery Plus + Multifunctional Battery Case 3',
      'Extras': '1.5m extension rod',
      'Package': 'Adventure Combo',
    },
  },
  {
    slug: 'dji-osmo-action-6-standard-combo', sku: 'DJI-OA6-STD', file: 'product_image-dji-osmo-action-6-front-view-6954.webp',
    name: 'DJI Osmo Action 6 Standard Combo', mrp: 71900, price: 68500, qty: 10, featured: 0, isNew: 1,
    subcategory: 'Action Camera', series: 'Osmo Action 6', tags: 'action camera, waterproof, 4K',
    short: 'Rugged 4K action camera with dual screens, advanced stabilization and quick-release mounting — the essential package.',
    desc: `The DJI Osmo Action 6 Standard Combo packs flagship action-camera performance into a rugged, pocketable body. Capture crisp, high-frame-rate 4K video with electronic stabilization and horizon leveling that keeps footage steady through skiing, riding, surfing and running, while front and rear screens make vlogging and framing effortless.

The Standard Combo gives you everything needed to start filming immediately: one Extreme Battery Plus for strong cold-weather performance, a dual-direction quick-release adapter mount for fast gear swaps and a curved adhesive base for helmets. Tough, waterproof and ready to go anywhere.

See the DJI Osmo Action 6 Standard Combo price in Nepal — genuine DJI stock with official warranty and quick delivery.`,
    specs: {
      'Video': '4K high-frame-rate',
      'Stabilization': 'Electronic stabilization + horizon leveling',
      'Displays': 'Front and rear screens',
      'Audio': 'Wind-noise reduction',
      'Mounting': 'Dual-direction quick-release + curved adhesive base',
      'Battery': '1x Extreme Battery Plus',
      'Durability': 'Waterproof, rugged body',
      'Package': 'Standard Combo',
    },
  },
  {
    slug: 'dji-osmo-nano-standard-combo-128gb', sku: 'DJI-ONANO-STD', file: 'product_image-dji-osmo-nano-standard-combo-action-camera-(128gb)-8649.webp',
    name: 'DJI Osmo Nano Standard Combo Action Camera (128GB)', mrp: 59500, price: 55000, qty: 10, featured: 1, isNew: 1,
    subcategory: 'Action Camera', series: 'Osmo Nano', tags: 'wearable, magnetic, 128GB',
    short: '52g wearable 4K camera with 1/1.3-inch sensor, 4K/120fps, 143° FOV, Vision Dock and 128GB built-in storage.',
    desc: `The DJI Osmo Nano is a 52g wearable action camera with a 1/1.3-inch sensor, 4K video up to 120fps, 10-bit D-Log M colour and a 143-degree ultra-wide field of view. Magnetically clip it to a cap, strap or collar for hands-free shooting, and use gesture or head-movement controls to start recording without touching the camera.

Waterproof to 10m, it also connects two wireless microphones directly for clear audio on the move. The included Multifunctional Vision Dock adds a live view screen, remote control, fast file transfer and extended runtime, while the 128GB model holds plenty of 4K footage before you need to offload.

Buy the DJI Osmo Nano Standard Combo (128GB) price in Nepal with warranty, EMI and nationwide delivery.`,
    specs: {
      'Sensor': '1/1.3-inch CMOS',
      'Video': 'Up to 4K/120fps, 10-bit D-Log M',
      'Field of view': '143-degree ultra-wide',
      'Weight': '52g wearable body, magnetic mount',
      'Water resistance': '10m',
      'Storage': '128GB built in',
      'Controls': 'Gesture and head-movement control, dual wireless mic support',
      'In the box': 'Multifunctional Vision Dock (screen, remote, transfer, extra runtime)',
      'Package': 'Standard Combo',
    },
  },
  {
    slug: 'dji-osmo-360-adventure-combo', sku: 'DJI-O360-ADV', file: 'product_image-dji-360-3332.webp',
    name: 'DJI Osmo 360 Action Camera Adventure Combo', mrp: 95500, price: 85500, qty: 6, featured: 0, isNew: 0,
    subcategory: '360 Camera', series: 'Osmo 360', tags: '360, 8K, travel',
    short: 'Native 8K 360 camera with dual 1-inch square sensors, 120MP photos, 4K/120 single-lens mode and adventure accessories.',
    desc: `The DJI Osmo 360 is built for creators who want to capture every moment from every angle. Dual 1-inch square CMOS sensors with large 2.4-micron pixels record native 8K 360 video with 13.5 stops of dynamic range and an f/1.9 lens, while 120MP spherical photos and a 4K/120fps single-lens mode give you a normal action-camera angle from the same body.

Compact, waterproof and easy to reframe in DJI's editing app, it is equally at home on travel, vlogging and outdoor shoots. The Adventure Combo adds the mounts, batteries and accessories needed for full-day sessions.

See the DJI Osmo 360 Adventure Combo price in Nepal with genuine stock, official warranty and fast delivery across Nepal.`,
    specs: {
      'Sensor': 'Dual 1-inch square CMOS, f/1.9, 2.4-micron pixels',
      '360 video': 'Native 8K panoramic video',
      'Slow motion': '4K/120fps single-lens mode, 170-degree FOV',
      'Photo': '120MP spherical stills',
      'Dynamic range': 'Up to 13.5 stops',
      'Colour': '10-bit D-Log M',
      'Stabilization': 'HorizonSteady 360',
      'Package': 'Adventure Combo',
    },
  },
  {
    slug: 'dji-osmo-action-5-pro', sku: 'DJI-OA5PRO', file: 'product_image-action-5-pro-front-2165.webp',
    name: 'DJI Osmo Action 5 Pro', mrp: 52500, price: 50500, qty: 10, featured: 1, isNew: 0,
    subcategory: 'Action Camera', series: 'Osmo Action 5 Pro', tags: 'action camera, 4-hour battery, 4K',
    short: '1/1.3-inch sensor action camera with 40MP stills, 4K/120fps HDR, dual OLED screens and up to 4 hours of runtime.',
    desc: `The DJI Osmo Action 5 Pro is a pro-level action camera built for every adventure. Its next-gen 1/1.3-inch sensor delivers 40MP stills, 13.5 stops of dynamic range and 4K/120fps HDR video in 10-bit D-Log M, with 1080p/960fps slow motion for dramatic detail. HorizonSteady locks the horizon through any crash, and dual high-bright OLED touchscreens make framing effortless from any angle.

Endurance is the headline: up to 4 hours of continuous recording from the 1950mAh Extreme Battery Plus, 64GB built-in storage, waterproofing to 20m without a housing and direct DJI Mic connection with no receiver needed.

Choose the Standard Combo or Adventure Combo — see the DJI Osmo Action 5 Pro price in Nepal and order online with warranty, EMI and fast delivery.`,
    variants: [
      { name: 'Standard Combo', sku: 'DJI-OA5PRO-STD', mrp: 52500, price: 50500, qty: 6, isDefault: 1 },
      { name: 'Adventure Combo', sku: 'DJI-OA5PRO-ADV', mrp: 70800, price: 68800, qty: 4 },
    ],
    specs: {
      'Sensor': '1/1.3-inch CMOS, 40MP stills, 13.5-stop dynamic range',
      'Video': '4K/120fps HDR, 10-bit D-Log M, 1080p/960fps slow motion',
      'Stabilization': 'HorizonSteady 360-degree horizon lock',
      'Displays': 'Dual high-brightness OLED touchscreens',
      'Battery': 'Up to 4 hours continuous (1950mAh Extreme Battery Plus)',
      'Storage': '64GB built in (47GB usable) + microSD',
      'Durability': 'Waterproof to 20m without a housing',
      'Audio': 'DJI Mic 2 / Mic Mini direct input, no receiver required',
      'Connection': 'Wi-Fi 6, USB 3.0, live streaming and subject tracking',
      'Variants': 'Standard Combo and Adventure Combo',
    },
  },
  {
    slug: 'dji-osmo-pocket-3', sku: 'DJI-OP3', file: 'product_image-osmo-pocket-3-standard-8270.webp',
    name: 'DJI Osmo Pocket 3', mrp: 86000, price: 64500, qty: 10, featured: 1, isNew: 0,
    subcategory: 'Pocket Camera', series: 'Osmo Pocket 3', tags: '1-inch sensor, 4K, vlogging',
    short: '1-inch CMOS pocket camera with 4K/120fps video, 2-inch rotatable OLED screen, 3-axis gimbal and ActiveTrack 6.0.',
    desc: `The DJI Osmo Pocket 3 is a pocket-sized 3-axis gimbal camera with a large 1-inch CMOS sensor, capturing 4K/120fps video and 20MP photos with excellent low-light performance and 10-bit D-Log M / HLG colour. Its 2-inch rotatable OLED touchscreen flips between horizontal and vertical shooting in a second, and ActiveTrack 6.0 keeps subjects centred as you move.

Battery life reaches up to 166 minutes, so a full day of vlogging, travel and event coverage fits in one pocket alongside the Standard Pack essentials.

Pick the Standard Pack for everyday shooting or the Combo Pack for expanded accessories — check the DJI Osmo Pocket 3 price in Nepal with genuine stock and official warranty.`,
    variants: [
      { name: 'Standard Pack', sku: 'DJI-OP3-STD', mrp: 86000, price: 64500, qty: 6, isDefault: 1 },
      { name: 'Combo Pack', sku: 'DJI-OP3-COMBO', mrp: 81000, price: 79000, qty: 4 },
    ],
    specs: {
      'Sensor': '1-inch CMOS, 20MP photos',
      'Video': '4K/120fps, 10-bit D-Log M, HLG',
      'Stabilization': '3-axis mechanical gimbal',
      'Display': '2-inch rotatable OLED touchscreen',
      'Battery': 'Up to 166 minutes',
      'Audio': 'Built-in stereo mic; DJI Mic 2 transmitter in Creator Combo',
      'Modes': 'ActiveTrack 6.0, panorama, timelapse, slow motion',
      'In the box': 'Protective cover, handle with 1/4-inch thread, wrist strap, USB-C cable',
      'Variants': 'Standard Pack and Combo Pack',
    },
  },
  {
    slug: 'dji-osmo-action-4-adventure-combo', sku: 'DJI-OA4-ADV', file: 'product_image-action-4-front-7010.webp',
    name: 'DJI Osmo Action 4 Adventure Combo', mrp: 59500, price: 53000, qty: 8, featured: 0, isNew: 0,
    subcategory: 'Action Camera', series: 'Osmo Action 4', tags: 'action camera, diving, 4K',
    short: '1/1.3-inch sensor action camera with 4K/120fps, 10-bit D-Log M, HorizonSteady and 18m waterproofing, plus adventure kit.',
    desc: `The DJI Osmo Action 4 Adventure Combo is a powerful action camera for adventures that demand image quality and durability. Its large 1/1.3-inch sensor excels in low light, recording 4K video up to 120fps with 10-bit D-Log M colour for flexible professional editing, while 360-degree HorizonSteady stabilization keeps footage silky smooth through the roughest terrain.

Waterproof to 18 metres without a case and reliable in extreme conditions, it is ready for diving, trekking, cycling and winter sports. The Adventure Combo adds the extra mounts and batteries for longer trips.

Check the DJI Osmo Action 4 Adventure Combo price in Nepal with warranty, EMI and quick nationwide delivery.`,
    specs: {
      'Sensor': '1/1.3-inch CMOS',
      'Video': 'Up to 4K/120fps, 10-bit D-Log M',
      'Field of view': '155-degree ultra-wide',
      'Stabilization': 'RockSteady 3.0, HorizonBalancing, HorizonSteady',
      'Water resistance': '18m without a case',
      'Cold resistance': 'Reliable down to -20 degrees C',
      'Mounting': 'Magnetic quick-release',
      'Package': 'Adventure Combo',
    },
  },
  {
    slug: 'dji-osmo-action-4-standard-combo', sku: 'DJI-OA4-STD', file: 'product_image-dji-osmo-action-4-standard-combo-0154.webp',
    name: 'DJI Osmo Action 4 Standard Combo', mrp: 40500, price: 38500, qty: 10, featured: 0, isNew: 0,
    subcategory: 'Action Camera', series: 'Osmo Action 4', tags: 'action camera, budget 4K',
    short: 'Affordable 4K/120fps action camera with 1/1.3-inch sensor, dual screens, magnetic quick-release and 18m waterproofing.',
    desc: `The DJI Osmo Action 4 Standard Combo captures every adventure in detail. Its 1/1.3-inch sensor delivers strong low-light performance, vivid 10-bit D-Log M colour and ultra-smooth 4K/120fps video, while a 155-degree ultra-wide field of view keeps everything in frame.

RockSteady 3.0, HorizonBalancing and HorizonSteady keep footage stable during intense action, and the camera stays waterproof to 18 metres without a case and functional down to -20 degrees C. Dual touchscreens and magnetic quick-release mounting make setup fast for vlogging, travel, sports and outdoor trips.

See the DJI Osmo Action 4 Standard Combo price in Nepal — cash on delivery, EMI and fast delivery across Nepal.`,
    specs: {
      'Sensor': '1/1.3-inch CMOS',
      'Video': 'Up to 4K/120fps, 10-bit D-Log M',
      'Field of view': '155-degree ultra-wide',
      'Stabilization': 'RockSteady 3.0, HorizonBalancing, HorizonSteady',
      'Water resistance': '18m without a case',
      'Cold resistance': 'Reliable down to -20 degrees C',
      'Displays': 'Dual touchscreens',
      'Mounting': 'Magnetic quick-release',
      'Package': 'Standard Combo',
    },
  },
  {
    slug: 'dji-ronin-4d-8k-combo', sku: 'DJI-R4D-8K', file: 'product_image-dji-ronin-4d-8k-combo-price-in-nepal-4154.webp',
    name: 'DJI Ronin 4D-8K Combo', mrp: 1849999, price: 1847999, qty: 2, featured: 1, isNew: 0,
    subcategory: 'Cinema Camera', series: 'Ronin 4D', tags: 'cinema, 8K, professional',
    short: 'Full-frame 8K cinema system with 4-axis stabilization, LiDAR focusing, ProRes RAW and the DL PZ 17-28mm T3.0 lens.',
    desc: `The DJI Ronin 4D-8K Combo is a professional all-in-one cinema system for filmmakers who need exceptional image quality, precise stabilization and advanced focusing in a single streamlined unit. The full-frame Zenmuse X9-8K gimbal camera records up to 8K and 4K/120fps with 14.7 stops of dynamic range and Apple ProRes RAW, while integrated 4-axis stabilization combines a 3-axis gimbal with a Z-axis that removes the vertical bounce of walking shots.

A LiDAR Range Finder delivers fast, accurate focus, and the system adds a 5.5-inch high-bright monitor, 9-stop physical ND filters, interchangeable lens support and DJI's wireless transmission.

The 8K Combo includes the DJI DL PZ 17-28mm T3.0 ASPH lens, 1TB PROSSD, PROSSD mount, RAW license key and high-speed USB-C cable — see the DJI Ronin 4D-8K Combo price in Nepal for studios, agencies and rental houses.`,
    specs: {
      'Camera': 'Full-frame Zenmuse X9-8K gimbal camera',
      'Video': 'Up to 8K, 4K/120fps slow motion, Apple ProRes RAW',
      'Dynamic range': '14.7 stops',
      'Stabilization': '4-axis (3-axis gimbal + Z-axis)',
      'Focusing': 'LiDAR Range Finder',
      'Monitor': '5.5-inch high-bright monitor',
      'Filters': 'Built-in 9-stop physical ND',
      'In the box': 'DJI DL PZ 17-28mm T3.0 ASPH lens, 1TB PROSSD, PROSSD mount, RAW license key, USB-C cable',
      'Use case': 'Commercial, narrative and documentary production',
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
// Download the product photo once; the stored path is short enough for the image column.
async function ensureImage(p) {
  const base = path.join(UPLOADS, p.slug)
  for (const ext of ['webp', 'jpg', 'png']) if (fs.existsSync(`${base}.${ext}`)) return `/uploads/${p.slug}.${ext}`
  const urls = [CDN + encodeURIComponent(p.file), `https://wsrv.nl/?w=1200&url=${encodeURIComponent(CDN + p.file)}`]
  for (const url of urls) {
    try {
      const buf = await fetchBuffer(url), ext = sniff(buf)
      if (!ext || buf.length < 2000) continue
      fs.writeFileSync(`${base}.${ext}`, buf)
      return `/uploads/${p.slug}.${ext}`
    } catch (e) { console.warn(`  image retry (${e.message})`) }
  }
  throw new Error(`Could not download an image for ${p.slug}`)
}

const seoTitle = (p) => `${p.name} Price in Nepal | Digital Store`
const seoDesc = (p) =>
  `Buy the ${p.name} in Nepal at ${rs(p.price)}. Genuine DJI products, official warranty, 0% EMI and fast delivery across Nepal. Order online today.`

/* ------------------------------------------------------------------ seed */
// 1. fetch every photo first so the database transaction stays short
console.log('Downloading product images…')
for (const p of PRODUCTS) p.image = await ensureImage(p)

db.exec('BEGIN')
try {
  let made = 0, updated = 0
  for (const p of PRODUCTS) {
    const image = p.image
    const variants = p.variants || [{ name: 'Standard', sku: p.sku, mrp: p.mrp, price: p.price, qty: p.qty, isDefault: 1 }]
    // the product row mirrors its cheapest variant (that is what syncProduct() does on boot)
    const cheapest = [...variants].sort((a, b) => a.price - b.price)[0]
    const totalQty = variants.reduce((s, v) => s + v.qty, 0)
    const extra = JSON.stringify({
      subcategory: p.subcategory, series: p.series, short_description: p.short, thumb_alt: `${p.name} price in Nepal`,
      tags: p.tags, stock_status: 'in_stock',
      seo: { meta_title: seoTitle(p), meta_description: seoDesc(p), meta_keywords: `${p.name}, ${p.name} price in Nepal, DJI Nepal, buy DJI online`, og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store' },
    })

    const existing = db.prepare('SELECT id FROM products WHERE slug=?').get(p.slug)
    let pid
    if (existing) {
      pid = existing.id
      db.prepare(`UPDATE products SET name=?,brand=?,category=?,price=?,mrp=?,stock=?,qty=?,image=?,description=?,specs=?,featured=?,is_new=?,variants=?,sku=?,lifecycle=?,extra=? WHERE id=?`)
        .run(p.name, BRAND, CATEGORY, cheapest.price, cheapest.mrp, totalQty > 0 ? 1 : 0, totalQty, image, p.desc, JSON.stringify(p.specs), p.featured, p.isNew, variants.length > 1 ? 1 : 0, p.sku, 'published', extra, pid)
      updated++
    } else {
      const r = db.prepare(`INSERT INTO products(slug,name,brand,category,price,mrp,stock,qty,image,description,specs,featured,is_new,variants,rating,reviews,sku,lifecycle,extra)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(p.slug, p.name, BRAND, CATEGORY, cheapest.price, cheapest.mrp, totalQty > 0 ? 1 : 0, totalQty, image, p.desc, JSON.stringify(p.specs), p.featured, p.isNew, variants.length > 1 ? 1 : 0, 4.5, 0, p.sku, 'published', extra)
      pid = Number(r.lastInsertRowid)
      made++
    }

    // variants: create the ones that are missing, refresh the ones that exist
    for (const v of variants) {
      const cur = db.prepare('SELECT id FROM variants WHERE product_id=? AND name=?').get(pid, v.name)
      if (cur) {
        db.prepare('UPDATE variants SET sku=?,mrp=?,price=?,qty=?,active=1 WHERE id=?').run(v.sku, v.mrp, v.price, v.qty, cur.id)
      } else {
        db.prepare('INSERT INTO variants(product_id,name,sku,mrp,price,qty,attrs,active,is_default) VALUES(?,?,?,?,?,?,?,1,?)')
          .run(pid, v.name, v.sku, v.mrp, v.price, v.qty, '{}', v.isDefault ? 1 : 0)
      }
    }
    db.prepare('UPDATE variants SET sku=? WHERE product_id=? AND (sku IS NULL OR sku=\'\')').run(p.sku, pid)

    // one SEO entry per product page (used by SeoManager for title + meta description)
    const row = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get('products/' + p.slug)
    if (row) db.prepare("UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?").run(p.name, seoTitle(p), seoDesc(p), row.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)")
      .run('products/' + p.slug, p.name, '', seoTitle(p), seoDesc(p), 100)
    console.log(`${existing ? 'updated' : 'added '}  ${p.name.padEnd(52)} ${rs(cheapest.price)}  ${image}`)
  }

  // brand (the API does this on boot too, but keep it consistent right away)
  db.prepare('INSERT OR IGNORE INTO brands(name,slug,visible) VALUES(?,?,1)').run(BRAND, slugify(BRAND))

  // collection SEO entries (path, title, meta title, meta description, sort)
  const site = 'Digital Store'
  const pages = [
    ['', 'Home', `${site} — Phones, Laptops, Audio & DJI Cameras in Nepal`,
      `Shop genuine tech at the best price in Nepal: DJI cameras, phones, laptops and audio with official warranty, 0% EMI and fast delivery across Nepal.`, 0],
    ['products', 'All Products', `All Products — Best Price in Nepal | ${site}`,
      `Browse every product at ${site}: DJI Osmo cameras, action cameras, 360 cameras and more at the best prices in Nepal with warranty, EMI and nationwide delivery.`, 10],
    ['categories/dji-cameras', 'DJI Cameras', `DJI Camera Price in Nepal (2026) — Osmo Pocket, Action & 360 | ${site}`,
      `DJI camera price in Nepal: Osmo Pocket 4P, Pocket 4, Pocket 3, Osmo Action 6 / 5 Pro / 4, Osmo 360 & Ronin 4D. Genuine stock, warranty, EMI and fast delivery.`, 20],
    ['sale', 'On Sale', `DJI Camera Offers & Deals in Nepal | ${site}`,
      `Save on DJI Osmo cameras and combos in Nepal. Discounted prices, genuine stock, official warranty and fast nationwide delivery.`, 30],
    ['brands/DJI', 'DJI', `DJI Products Price in Nepal | ${site}`,
      `DJI price in Nepal — Osmo Pocket, Osmo Action, Osmo 360 and Ronin products with genuine stock, official warranty, EMI and fast delivery.`, 40],
    ['blog', 'Blog', `Blog — Buying Guides & Camera Tips | ${site}`,
      `Buying guides, comparisons and tips for cameras and tech in Nepal.`, 50],
    ['blog/dji-camera-price-in-nepal', 'DJI Camera Price in Nepal: Complete Buying Guide', `DJI Camera Price in Nepal (2026): Buying Guide | ${site}`,
      `Compare DJI camera prices in Nepal — Osmo Pocket, Osmo Action, Osmo 360 and Ronin. Specs, combos, warranty and EMI explained before you buy.`, 60],
  ]
  for (const [slug, title, metaTitle, metaDesc, sort] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, sort)
  }

  // FAQs shown on /faq (the page prefers CMS entries over the built-in list)
  const faqs = [
    ['Where can I buy genuine DJI cameras in Nepal?', `${site} stocks 100% genuine DJI Osmo cameras with official warranty, cash on delivery, 0% EMI and fast delivery across Nepal.`],
    ['Which DJI camera is best for vlogging in Nepal?', 'The DJI Osmo Pocket series is the easiest pick: a 1-inch sensor, 4K/240fps video and a 3-axis gimbal in a pocket-sized body. The Pocket 4 Creator Combo adds audio accessories for run-and-gun shooting.'],
    ['What is the DJI Osmo Pocket 4 price in Nepal?', 'The DJI Osmo Pocket 4 Standard Combo starts at Rs. 78,000 and the Creator Combo is Rs. 97,000 at Digital Store — both below the market MRP with official warranty.'],
    ['Do you deliver DJI cameras outside Kathmandu?', 'Yes. We deliver across Nepal: 1–2 days in Kathmandu Valley and 3–7 days elsewhere. Orders over Rs. 50,000 ship free.'],
    ['Is EMI available on DJI cameras?', 'Yes, 0% EMI up to 12 months is available on selected cards and banks for orders over Rs. 30,000.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  // one long-form SEO article linked from the category page
  const blogSlug = 'dji-camera-price-in-nepal'
  const blog = {
    title: 'DJI Camera Price in Nepal (2026): The Complete Buying Guide',
    body: `DJI makes the cameras most people in Nepal actually want to carry: a pocket gimbal camera for vlogging, an action camera for the weekend, a 360 camera for travel and a cinema system for professional crews. The tricky part is knowing which model fits your work — and what it should really cost.

Start with the Osmo Pocket line. The DJI Osmo Pocket 4 and Pocket 4P pair a 1-inch sensor with a 3-axis mechanical gimbal and 4K video up to 240fps, which is why they dominate wedding, travel and social content in Nepal. The Standard Combo is the value pick, while the Creator Combo adds audio and mounting accessories for people who shoot every day. If the budget is tighter, the Pocket 3 remains an outstanding 4K vlogging camera with a 1-inch sensor and a 2-inch rotatable screen.

For sports and outdoor shooting, the Osmo Action range covers every budget. The Osmo Action 6 is the current flagship with dual screens and serious stabilization, the Action 5 Pro adds a 1/1.3-inch sensor and up to four hours of continuous recording, and the Action 4 Standard Combo is the cheapest honest way into 4K/120fps action footage. If you want to wear the camera instead of holding it, the 52g Osmo Nano clips to a cap or strap and records 4K/120fps with a magnetic mount.

360 shooters should look at the Osmo 360 for native 8K panoramic video and the newer Osmo 360 II for 8K/60fps HDR, 120MP photos and 105GB of built-in storage. Both reframe into normal flat video later, so you can decide the shot after you get home. At the top end, the Ronin 4D-8K is a full-frame cinema system with 4-axis stabilization and LiDAR focusing — built for studios and rental houses rather than everyday use.

Whichever you choose, buy from an authorised retailer that gives you a real warranty, check the combo contents before paying, and confirm the price includes any accessories you need. Digital Store lists every DJI camera with transparent pricing, EMI options and delivery across Nepal.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 100)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
