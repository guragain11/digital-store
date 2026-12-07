/*
 * Seeds the Insta360 Cameras collection into the store database.
 *
 *   node server/seed-insta360-cameras.mjs
 *
 * - Downloads the product photos into server/uploads (served at /uploads/…)
 * - Inserts products + variants (price = Oliz price − 2,000, MRP = Oliz price)
 * - Adds SEO entries, FAQs and a blog post for the collection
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
const CATEGORY = 'insta360-cameras'
const BRAND = 'Insta360'
const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
const slugify = (s) => s.toLowerCase().replace(/&/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/* ------------------------------------------------------------------ catalogue */
const PRODUCTS = [
  {
    slug: 'insta360-x6-8k-360-camera-essentials-bundle', sku: 'INS-X6-ESS', file: 'product_image-insta360-x6-essential-bundle-5636.webp',
    name: 'Insta360 X6 8K 360° Camera (Essentials Bundle)', mrp: 139999, price: 137999, qty: 10, featured: 1, isNew: 1,
    subcategory: '360 Camera', series: 'X6 Series', tags: '360 camera, 8K, travel',
    short: 'Dual 1/1.1-inch sensor 360 camera with 8K 360° video, 120MP photos, selfie stick, spare battery and fast-charge case.',
    desc: `The Insta360 X6 Essentials Bundle is built around dual 1/1.1-inch sensors that record 8K 360° video and capture 120MP spherical photos, with 10-bit colour and Dolby Vision preserving detail in harsh light. A triple-chip imaging pipeline controls noise after dark, while FlowState stabilization and 360° Horizon Lock deliver gimbal-smooth footage without carrying a gimbal.

Both lenses are replaceable and the body is waterproof, so the camera survives trekking, riding and water sports. Shoot first and choose the framing later inside the Insta360 app — the selfie stick vanishes from the frame for floating third-person shots, and a 5K/60fps single-lens mode gives a normal wide angle when you do not want to reframe.

The Essentials Bundle adds an extra battery, a fast-charging case and the invisible selfie stick, so shooting continues away from a power socket. Buy the Insta360 X6 Essentials Bundle price in Nepal from Digital Store with genuine stock, official warranty, easy EMI and fast nationwide delivery.`,
    specs: {
      'Sensor': 'Dual 1/1.1-inch sensors',
      '360 video': 'Up to 8K 360°, 10-bit colour, Dolby Vision',
      'Photo': '120MP 360° stills',
      'Single-lens mode': '5K/60fps ultra-wide',
      'Stabilization': 'FlowState + 360° Horizon Lock',
      'Lenses': 'Replaceable, waterproof body',
      'In the box': 'X6 camera, selfie stick, extra battery, fast-charging case',
      'Use case': 'Travel, action sports, immersive content',
    },
  },
  {
    slug: 'insta360-x6-8k-360-camera-standard-bundle', sku: 'INS-X6-STD', file: 'product_image-insta360-x6-(standard-bundle)-3727.webp',
    name: 'Insta360 X6 8K 360° Camera (Standard Bundle)', mrp: 127999, price: 125999, qty: 10, featured: 1, isNew: 1,
    subcategory: '360 Camera', series: 'X6 Series', tags: '360 camera, 8K, adventure',
    short: 'Flagship 8K 360° camera with triple-chip AI imaging and built-in storage — camera, Xtreme Battery, USB-C cable and pouch.',
    desc: `The Insta360 X6 Standard Bundle is the streamlined version of Insta360's flagship 360 camera: dual 1/1.1-inch sensors, a triple-chip AI imaging system and native 8K 360° video at up to 50fps, producing sharper detail and cleaner low-light footage than the previous generation.

Because both lenses record at the same time, you can shoot first and decide the angle afterwards — reframe to a flat 16:9 clip, a vertical reel or a full spherical video inside the Insta360 app. FlowState stabilization, 360° Horizon Lock, built-in storage and a rugged waterproof body mean the camera is ready the moment you open the box.

In the box: the Insta360 X6, an X6 Xtreme Battery, a USB-C cable and a protective pouch. Check the Insta360 X6 Standard Bundle price in Nepal and order online with official warranty, EMI and quick delivery across Nepal.`,
    specs: {
      'Sensor': 'Dual 1/1.1-inch sensors, triple-chip AI imaging',
      '360 video': 'Native 8K 360° up to 50fps',
      'Single-lens mode': '5K/60fps ultra-wide',
      'Stabilization': 'FlowState + 360° Horizon Lock',
      'Storage': 'Built-in storage, no card needed to start',
      'Durability': 'Rugged, waterproof body, replaceable lenses',
      'In the box': 'X6 camera, X6 Xtreme Battery, USB-C cable, protective pouch',
      'Use case': 'Travel, adventure, creative content',
    },
  },
  {
    slug: 'insta360-luna-ultra-creator-bundle-price-in-nepal', sku: 'INS-LUNA-UC', file: 'product_image-insta360-luna-ultra-creator-bundle-2114.webp',
    name: 'Insta360 Luna Ultra Creator Bundle', mrp: 158500, price: 156500, qty: 15, featured: 1, isNew: 1,
    subcategory: 'Gimbal Camera', series: 'Luna Series', tags: 'gimbal camera, 8K, Leica, creator kit',
    short: 'Leica Summicron 1-inch 8K gimbal camera with 1/1.3-inch telephoto, plus Mic Pro, wide-angle lens, battery handle and bag.',
    desc: `The Insta360 Luna Ultra Creator Bundle is a stabilised camera system for creators who need cinematic 8K video and clean audio in one kit. A Leica Summicron lens sits in front of a 1-inch 8K sensor alongside a 1/1.3-inch telephoto lens, while a triple AI chip drives subject tracking, intelligent exposure and dependable low-light performance.

The built-in gimbal steadies handheld footage for vlogs, travel films, interviews and run-and-gun shooting, and the two focal lengths cover everything from wide establishing frames to tight, flattering portraits without changing cameras. It is available in Cosmic Black and Stellar White.

The Creator Bundle adds a Mic Pro Transmitter for professional audio, a wide-angle lens, a battery handle and a carry bag, plus the protective cover, wind guard, 1/4-inch thread handle and wrist strap. See the Insta360 Luna Ultra Creator Bundle price in Nepal at Digital Store with official warranty, EMI and fast delivery.`,
    specs: {
      'Sensor': '1-inch 8K main sensor + 1/1.3-inch telephoto',
      'Lens': 'Leica Summicron',
      'Processor': 'Triple AI chip',
      'Video': '8K with intelligent tracking and low-light modes',
      'Stabilization': 'Built-in gimbal',
      'Audio': 'Mic Pro Transmitter included',
      'In the box': 'Camera, wide-angle lens, battery handle, carry bag, protective cover, wind guard, thread handle, wrist strap',
      'Colours': 'Cosmic Black, Stellar White',
    },
    variants: [
      { name: 'Cosmic Black', sku: 'INS-LUNA-UC-BLK', mrp: 158500, price: 156500, qty: 10, isDefault: 1 },
      { name: 'Stellar White', sku: 'INS-LUNA-UC-WHT', mrp: 158500, price: 156500, qty: 5 },
    ],
  },
  {
    slug: 'insta360-luna-ultra-standard-bundle-price-in-nepal', sku: 'INS-LUNA-US', file: 'product_image-insta360-luna-ultra-standard-bundle-7211.webp',
    name: 'Insta360 Luna Ultra Standard Bundle', mrp: 125500, price: 123500, qty: 10, featured: 0, isNew: 1,
    subcategory: 'Gimbal Camera', series: 'Luna Series', tags: 'gimbal camera, 8K, Leica',
    short: 'Leica Summicron 1-inch 8K gimbal camera with telephoto lens and triple AI chip — the essential Luna Ultra package.',
    desc: `The Insta360 Luna Ultra Standard Bundle packs the Luna Ultra imaging system — Leica Summicron lens, 1-inch 8K sensor, 1/1.3-inch telephoto lens and triple AI chip — into a compact stabilised camera that produces detailed 8K video, natural portraits and confident results after dark.

Intelligent subject tracking and built-in stabilisation handle the movement for you, so walking shots, travel vlogs and everyday clips come out smooth without a separate gimbal. The dual focal lengths move from wide travel scenes to compressed, cinematic close-ups in the same shoot.

The Standard Bundle includes the camera, protective cover, wind guard, 1/4-inch thread handle and wrist strap — everything needed to start filming. Buy the Insta360 Luna Ultra Standard Bundle price in Nepal with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Sensor': '1-inch 8K main sensor + 1/1.3-inch telephoto',
      'Lens': 'Leica Summicron',
      'Processor': 'Triple AI chip',
      'Video': '8K with subject tracking',
      'Stabilization': 'Built-in gimbal',
      'In the box': 'Camera, protective cover, wind guard, 1/4-inch thread handle, wrist strap',
      'Colours': 'Cosmic Black',
      'Use case': 'Vlogging, travel, social content',
    },
    variants: [
      { name: 'Cosmic Black', sku: 'INS-LUNA-US-BLK', mrp: 125500, price: 123500, qty: 10, isDefault: 1 },
    ],
  },
  {
    slug: 'insta360-ace-pro-2-xplorer-bundle-price-in-nepal', sku: 'INS-AP2-XPL', file: 'product_image-insta360-ace-pro-2-xplorer-bundle-or-oliz-store-7760.webp',
    name: 'Insta360 Ace Pro 2 Xplorer Bundle', mrp: 90000, price: 88000, qty: 2, featured: 1, isNew: 1,
    subcategory: 'Action Camera', series: 'Ace Series', tags: 'action camera, 8K, street photography',
    short: 'Leica SUMMARIT 1/1.3-inch 8K action camera with flip touchscreen, wind guard and the Xplorer grip, frame and shutter button.',
    desc: `The Insta360 Ace Pro 2 Xplorer Bundle turns the Ace Pro 2 into a street-photography and travel kit. The camera pairs a 1/1.3-inch 50MP sensor with a Leica SUMMARIT lens for detailed 8K video, 48MP stills and strong low-light performance, while a 2.5-inch flip touchscreen makes self-recording and vlogging easy to frame.

A pre-installed Wind Guard reduces outdoor wind noise, and gesture control, voice commands, pre-recording and a rugged waterproof build keep the camera ready for spontaneous moments. FlowState stabilization and horizon lock hold the frame steady while walking, riding or shooting handheld.

Xplorer accessories include an ergonomic grip, utility frame, cold-shoe shutter button and wrist strap, alongside batteries, a standard mount, USB-C cable and mic cap. Check the Insta360 Ace Pro 2 Xplorer Bundle price in Nepal and order with warranty, EMI and fast delivery.`,
    specs: {
      'Sensor': '1/1.3-inch 50MP, Leica SUMMARIT lens',
      'Video': '8K, 4K/60 Active HDR, 4K/120 slow motion',
      'Photo': '48MP stills',
      'Display': '2.5-inch flip touchscreen',
      'Water resistance': '12m',
      'Audio': 'Wind Guard pre-installed, wind reduction',
      'Xplorer extras': 'Grip, utility frame, cold-shoe shutter button, wrist strap',
      'In the box': 'Batteries, standard mount, USB-C cable, mic cap',
    },
  },
  {
    slug: 'insta360-ace-pro-2-price-in-nepal', sku: 'INS-AP2', file: 'product_image-insta360-ace-pro-2-4-1103.webp',
    name: 'Insta360 Ace Pro 2', mrp: 70500, price: 68500, qty: 4, featured: 0, isNew: 1,
    subcategory: 'Action Camera', series: 'Ace Series', tags: 'action camera, 8K, Leica',
    short: '8K/30 action camera with 1/1.3-inch 50MP sensor, Leica optics, 2.5-inch flip screen and 12m waterproofing — two bundles.',
    desc: `The Insta360 Ace Pro 2 is a flagship action camera built around a 1/1.3-inch 50MP sensor and Leica-engineered optics. It records 8K at 30fps, 4K/60 Active HDR and 4K/120 slow motion, with a dual-AI chip handling processing, noise reduction and low-light modes so footage stays clean when the sun goes down.

A large 2.5-inch flip touchscreen handles framing and playback, while FlowState stabilization, horizon lock and a waterproof rating of 12m keep shots steady above and below the surface. Gesture control, voice command, pre-recording and wind reduction cover the situations where you cannot reach the buttons.

Choose the Single Battery bundle or the Dual Battery bundle for longer shoots. See the Insta360 Ace Pro 2 price in Nepal at Digital Store — genuine stock, official warranty, 0% EMI and quick nationwide delivery.`,
    specs: {
      'Sensor': '1/1.3-inch 50MP with Leica optics',
      'Video': '8K/30, 4K/60 Active HDR, 4K/120 slow motion',
      'Processor': 'Dual-AI chip',
      'Display': '2.5-inch flip touchscreen',
      'Stabilization': 'FlowState + horizon lock',
      'Water resistance': '12m',
      'Controls': 'Gesture control, voice command, pre-recording',
      'Bundles': 'Single Battery and Dual Battery',
    },
    variants: [
      { name: 'Single Battery', sku: 'INS-AP2-1B', mrp: 70500, price: 68500, qty: 0 },
      { name: 'Dual Battery', sku: 'INS-AP2-2B', mrp: 82500, price: 80500, qty: 4, isDefault: 1 },
    ],
  },
  {
    slug: 'insta360-x5-starter-bundle-price-in-nepal', sku: 'INS-X5-START', file: 'product_image-insta360-x5-starter-bundle-5710.webp',
    name: 'Insta360 X5 Starter Bundle', mrp: 107000, price: 102000, qty: 10, featured: 1, isNew: 1,
    subcategory: '360 Camera', series: 'X5 Series', tags: '360 camera, 8K, bundle',
    short: 'Flagship 8K 360 camera with PureVideo low-light mode, IP68 waterproofing and the accessories needed to film on day one.',
    desc: `The Insta360 X5 Starter Bundle introduces Insta360's flagship 360 camera with the accessories needed to shoot on day one. Dual 1/1.28-inch sensors record 8K 360° video at 30fps and 5.7K at 60fps, while PureVideo mode uses AI noise reduction for brighter, cleaner footage after dark.

FlowState stabilization and 360° Horizon Lock remove shake and keep the horizon level without a gimbal, and the rugged body is IP68 waterproof to 15m with replaceable lenses for on-the-go repairs. InstaFrame records a ready-to-share flat clip and the full 360° capture at the same time.

The Starter Bundle gives you the essentials to begin filming immediately. Buy the Insta360 X5 Starter Bundle price in Nepal from Digital Store with genuine stock, official warranty, easy EMI and fast nationwide delivery.`,
    specs: {
      'Sensor': 'Dual 1/1.28-inch sensors',
      '360 video': '8K/30 and 5.7K/60 with PureVideo low-light mode',
      'Photo': '72MP spherical stills',
      'Water resistance': 'IP68, 15m',
      'Stabilization': 'FlowState + 360° Horizon Lock',
      'Lenses': 'Replaceable glass lens guards',
      'Modes': 'InstaFrame, Bullet Time, Me Mode, Active HDR',
      'Package': 'Starter Bundle',
    },
  },
  {
    slug: 'insta360-x5-price-in-nepal', sku: 'INS-X5', file: 'product_image-insta360-x5-8k-action-camera-9896.webp',
    name: 'Insta360 X5 360° 8K Action Camera', mrp: 94500, price: 92500, qty: 10, featured: 1, isNew: 1,
    subcategory: '360 Camera', series: 'X5 Series', tags: '360 camera, 8K, night video',
    short: 'Dual 1/1.28-inch 360 camera with 8K/30 video, PureVideo low light, IP68 waterproofing to 15m and magnetic quick release.',
    desc: `The Insta360 X5 is a next-generation 360 camera with dual 1/1.28-inch sensors that capture 8K 30fps and 5.7K 60fps spherical video. A PureVideo mode applies AI noise reduction for noticeably cleaner low-light shots, and 72MP spherical stills keep detail in photographs.

The body is IP68 waterproof to 15m, the lenses are replaceable and a magnetic quick-release mounts the camera to any accessory in seconds. Around 80 minutes of continuous 8K shooting, an Endurance Mode, gesture control and a wind-guarded microphone make it practical for full days outside.

Shoot first and reframe later with InstaFrame, Bullet Time, Me Mode and Active HDR inside the Insta360 app. See the Insta360 X5 price in Nepal — genuine stock, official warranty, EMI and quick delivery.`,
    specs: {
      'Sensor': 'Dual 1/1.28-inch sensors',
      '360 video': '8K/30, 5.7K/60 with PureVideo',
      'Photo': '72MP spherical stills',
      'Water resistance': 'IP68, 15m',
      'Battery': 'About 80 minutes at 8K, Endurance Mode',
      'Mounting': 'Magnetic quick-release system',
      'Stabilization': 'FlowState + horizon lock',
      'Audio': 'Wind-guarded microphone, gesture control',
    },
  },
  {
    slug: 'insta360-go-ultra-creator-bundle-price-in-nepal', sku: 'INS-GOU-CRE', file: 'product_image-insta360-go-ultra-in-the-box-5637.webp',
    name: 'Insta360 GO Ultra Creator Bundle', mrp: 85000, price: 83000, qty: 5, featured: 1, isNew: 1,
    subcategory: 'Action Camera', series: 'GO Series', tags: 'wearable camera, POV, 4K',
    short: 'Pocket-sized 4K action camera with flip touchscreen, magnetic mounting and FlowState — plus pendant, selfie stick and clip mounts.',
    desc: `The Insta360 GO Ultra Creator Bundle packs 4K video into one of the smallest cameras Insta360 makes. The body flips up a touchscreen for framing and playback, records up to 4K/60fps and uses FlowState stabilization to keep handheld and POV footage smooth.

A magnetic mounting system clips the camera to clothing, helmets and surfaces for hands-free shooting, while dual field-of-view modes and improved low-light performance cover everything from travel vlogs to everyday clips. Long battery life and Insta360's AI editing tools shorten the gap between capture and publish.

The Creator Bundle adds a remote pendant, selfie stick, clip mounts and more. Check the Insta360 GO Ultra Creator Bundle price in Nepal and order online with official warranty, EMI and fast delivery across Nepal.`,
    specs: {
      'Video': 'Up to 4K/60fps, dual field-of-view modes',
      'Stabilization': 'FlowState',
      'Display': 'Flip-up touchscreen',
      'Mounting': 'Magnetic clip system (clothing, helmets, surfaces)',
      'Low light': 'Improved night performance',
      'Editing': 'Insta360 AI editing tools',
      'In the box': 'Camera, remote pendant, selfie stick, clip mounts',
      'Use case': 'Vlogging, travel, POV capture',
    },
  },
  {
    slug: 'insta360-go-3s-standard-edition-price-in-nepal', sku: 'INS-GO3S-STD', file: 'product_image-insta360-go-3s-6433.webp',
    name: 'Insta360 GO 3S Standard Edition (128GB)', mrp: 72500, price: 70500, qty: 10, featured: 1, isNew: 1,
    subcategory: 'Action Camera', series: 'GO Series', tags: 'wearable camera, POV, 4K',
    short: 'Ultra-compact 4K POV camera with magnetic body, FlowState stabilization, voice control and hands-free mounting anywhere.',
    desc: `The Insta360 GO 3S is an ultra-compact action camera for hands-free POV content. It records in 4K with FlowState stabilization, and its magnetic body mounts on helmets, pets, dashboards, collars or a shirt pocket for angles a handheld camera cannot reach.

Voice control, timelapse and slow-motion modes are built in, and the camera stays waterproof and light enough to wear all day. Footage is edited quickly in the Insta360 app, where templates and auto-edit turn short clips into finished reels.

Available in Midnight Black and Arctic White. Buy the Insta360 GO 3S Standard Edition 128GB price in Nepal from Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Video': '4K with FlowState stabilization',
      'Storage': '128GB built in',
      'Mounting': 'Magnetic body — helmets, pets, dashboards, clothing',
      'Controls': 'Voice control, timelapse, slow motion',
      'Durability': 'Waterproof, lightweight',
      'Editing': 'Insta360 app templates and auto-edit',
      'Colours': 'Midnight Black, Arctic White',
      'Use case': 'POV content, travel, everyday capture',
    },
    variants: [
      { name: 'Midnight Black', sku: 'INS-GO3S-BLK', mrp: 72500, price: 70500, qty: 5, isDefault: 1 },
      { name: 'Arctic White', sku: 'INS-GO3S-WHT', mrp: 72500, price: 70500, qty: 5 },
    ],
  },
  {
    slug: 'insta360-ace-and-ace-pro-8k-action-camera-price-in-nepal', sku: 'INS-ACE-ACP', file: 'product_image-insta360-ace-pro-and-insta360-ace-9553.webp',
    name: 'Insta360 Ace & Ace Pro 8K Action Camera', mrp: 49500, price: 47500, qty: 10, featured: 0, isNew: 0,
    subcategory: 'Action Camera', series: 'Ace Series', tags: 'action camera, 8K, HDR',
    short: 'Two ways into 8K action shooting — pick the balanced Ace or the higher-end Ace Pro, both with FlowState and horizon lock.',
    desc: `The Insta360 Ace and Ace Pro are action cameras that shoot 8K video with FlowState stabilization and horizon lock, delivering gimbal-like smoothness without carrying a gimbal. Both are built for travel, sports and everyday content, with a wide single-lens angle that keeps the whole scene in frame.

Features include HDR video, time-lapse, Night Shot, bullet time and voice control, with waterproofing to 5m and quick editing in the Insta360 app. Choose the standard Insta360 Ace for balanced everyday shooting, or the Ace Pro for the higher-resolution sensor and stronger low-light results.

Select your camera below — the price shown is per variant. See the Insta360 Ace and Ace Pro price in Nepal at Digital Store with genuine stock, official warranty and fast delivery.`,
    specs: {
      'Video': 'Up to 8K, HDR video, bullet time',
      'Stabilization': 'FlowState + horizon lock',
      'Modes': 'Time-lapse, Night Shot, voice control',
      'Water resistance': '5m',
      'Photo': 'Time-lapse and night stills',
      'Editing': 'Insta360 app auto-editing',
      'Bundles': 'Insta360 Ace and Insta360 Ace Pro',
      'Use case': 'Sports, travel, daily content',
    },
    variants: [
      { name: 'Ace', sku: 'INS-ACE', mrp: 55000, price: 47500, qty: 10, isDefault: 1 },
      { name: 'Ace Pro', sku: 'INS-ACP', mrp: 58500, price: 56500, qty: 0 },
    ],
  },
  {
    slug: 'insta360-one-rs-1-inch-360-price-in-nepal', sku: 'INS-ONERS-1I360', file: 'product_image-insta360-one-rs-1-inch-3601-3365.webp',
    name: 'Insta360 ONE RS 1-Inch 360 Edition', mrp: 125000, price: 123000, qty: 1, featured: 0, isNew: 0,
    subcategory: '360 Camera', series: 'ONE RS Series', tags: '360 camera, 6K, modular',
    short: 'Modular dual-lens 360 camera with 1-inch sensors for 6K video and 21MP stills, waterproof to 5m with swappable lens guards.',
    desc: `The Insta360 ONE RS 1-Inch 360 Edition is a modular 360 camera built around 1-inch sensors that record 6K video and 21MP stills. The larger sensors gather more light than typical small-sensor 360 cameras, giving better dynamic range and cleaner results indoors and after sunset.

FlowState stabilization keeps footage steady during fast movement, the body is waterproof to 5m and the lens guards can be swapped when they wear. Voice control works without shaking the camera, and the Insta360 app handles reframing and automatic edits.

Buy the Insta360 ONE RS 1-Inch 360 price in Nepal with genuine stock, official warranty, EMI and fast nationwide delivery from Digital Store.`,
    specs: {
      'Sensor': 'Dual 1-inch sensors',
      'Video': '6K 360°',
      'Photo': '21MP stills',
      'Stabilization': 'FlowState',
      'Water resistance': '5m',
      'Modularity': 'Swappable lens guards and modules',
      'Controls': 'Voice control, app auto-editing',
      'Use case': 'Action, travel, immersive VR content',
    },
  },
  {
    slug: 'insta360-one-r-1-inch-edition-price-in-nepal', sku: 'INS-ONER-1I', file: 'product_image-insta360-one-r-1-inch-edition-4814.webp',
    name: 'Insta360 ONE R 1-Inch Edition', mrp: 74500, price: 72500, qty: 2, featured: 0, isNew: 0,
    subcategory: 'Action Camera', series: 'ONE R Series', tags: 'action camera, 5K, Leica, modular',
    short: 'Leica-co-engineered modular action camera with 5.3K video, 19MP photos, swappable lenses and 5m waterproofing.',
    desc: `The Insta360 ONE R 1-Inch Edition is a modular action camera co-engineered with Leica that records 5.3K video and 19MP photos with strong detail even in difficult light.

The core unit separates from the lens and battery modules, so lenses can be swapped, the touchscreen flipped and the battery upgraded as your needs change. FlowState stabilization delivers smooth results at 60fps and 120fps, and the camera is waterproof to 5m.

Voice control, TimeShift, Night Shot and remote control from a phone or Apple Watch round out the package. See the Insta360 ONE R 1-Inch Edition price in Nepal — order online with official warranty and quick delivery.`,
    specs: {
      'Sensor': '1-inch Leica-co-engineered module',
      'Video': '5.3K up to 60fps, 120fps slow motion',
      'Photo': '19MP stills',
      'Modularity': 'Swappable lens and battery modules, flip touchscreen',
      'Stabilization': 'FlowState',
      'Water resistance': '5m',
      'Modes': 'TimeShift, Night Shot, voice control',
      'Control': 'Remote control via phone or Apple Watch',
    },
  },
  {
    slug: 'insta360-x5-essential-bundle-price-in-nepal', sku: 'INS-X5-ESS', file: 'product_image-insta360-x5-360-action-camera-essentials-bundle-8082.webp',
    name: 'Insta360 X5 Essentials Bundle', mrp: 114000, price: 112000, qty: 0, featured: 0, isNew: 1,
    subcategory: '360 Camera', series: 'X5 Series', tags: '360 camera, 8K, travel kit',
    short: 'Full X5 travel kit: 8K 360 camera with spare battery, fast-charge case, 114cm invisible selfie stick, lens guards and carry case.',
    desc: `The Insta360 X5 Essentials Bundle is the complete travel kit for the X5 360 camera. Dual 1/1.28-inch sensors and a triple AI chip capture 8K 30fps or 5.7K 60fps 360 video with PureVideo low-light mode and 72MP spherical photos.

The camera is IP68 waterproof to 15m with replaceable glass lens guards, a wind-guarded microphone housing and gesture control so recording can start with a wave. InstaFrame, Bullet Time, Me Mode and Active HDR produce finished-looking shots straight from the app, and the invisible selfie stick gives floating third-person perspectives.

The bundle adds a spare battery, fast-charge case, 114cm invisible selfie stick, lens guards, carry case and lens cap. See the Insta360 X5 Essentials Bundle price in Nepal — genuine stock, official warranty and fast delivery.`,
    specs: {
      'Sensor': 'Dual 1/1.28-inch sensors, triple AI chip',
      '360 video': '8K/30 or 5.7K/60 with PureVideo',
      'Photo': '72MP spherical stills',
      'Water resistance': 'IP68, 15m',
      'Modes': 'InstaFrame, Bullet Time, Me Mode, Active HDR, gesture control',
      'In the box': 'Spare battery, fast-charge case, 114cm selfie stick, lens guards, carry case, lens cap',
      'Use case': 'Hiking, travel, underwater and city shooting',
    },
  },
  {
    slug: 'insta360-go-ultra-price-in-nepal', sku: 'INS-GOU-STD', file: 'product_image-insta360-go-ultra-a-standard-bundle-6147.webp',
    name: 'Insta360 GO Ultra Standard Bundle', mrp: 72500, price: 70500, qty: 0, featured: 0, isNew: 1,
    subcategory: 'Action Camera', series: 'GO Series', tags: 'wearable camera, 4K, magnetic',
    short: 'Pocket 4K camera with flip touchscreen, FlowState stabilization and magnetic mounting — camera plus core mounts.',
    desc: `The Insta360 GO Ultra Standard Bundle is the simple way into the GO Ultra system: the camera plus the core mounts. It records up to 4K/60fps with FlowState stabilization and flips up a touchscreen for quick framing and playback.

The magnetic body attaches to clothing, helmets and everyday surfaces for POV shots, while dual field-of-view modes and improved low-light performance handle travel, lifestyle and spontaneous clips.

Check the Insta360 GO Ultra Standard Bundle price in Nepal and order online with genuine stock, official warranty and quick delivery across Nepal.`,
    specs: {
      'Video': 'Up to 4K/60fps, dual field-of-view modes',
      'Stabilization': 'FlowState',
      'Display': 'Flip touchscreen',
      'Mounting': 'Magnetic body with core mounts',
      'Low light': 'Improved night performance',
      'Package': 'Standard Bundle — camera and core mounts',
      'Use case': 'Travel, lifestyle, spontaneous POV',
    },
  },
  {
    slug: 'insta360-x4-360-8k-camera-price-in-nepal', sku: 'INS-X4', file: 'product_image-insta360-x4-360a-8k-camera-0042.webp',
    name: 'Insta360 X4 360° 8K Camera', mrp: 83500, price: 76000, qty: 0, featured: 0, isNew: 0,
    subcategory: '360 Camera', series: 'X4 Series', tags: '360 camera, 8K, waterproof',
    short: '8K30 and 5.7K60 360 camera with 72MP photos, removable lens guards, 10m waterproofing and bullet time modes.',
    desc: `The Insta360 X4 records 8K30 and 5.7K60 360° video with H.265 encoding, capturing both lenses at once so you can reframe to any angle after the shot. 72MP photos and an 11K time-lapse mode cover stills and slow, highly detailed scenes.

FlowState stabilization with horizon lock keeps footage level through any activity, removable lens guards protect the optics and the body is waterproof to 10m without a housing. Gesture control, dual and single-lens modes and 5.7K120 bullet time add variety.

Editing happens in the Insta360 app with auto-edit templates and the invisible selfie stick effect. See the Insta360 X4 360 8K camera price in Nepal — genuine stock, official warranty and fast delivery.`,
    specs: {
      '360 video': '8K/30 and 5.7K/60 with H.265',
      'Slow motion': '5.7K/120 bullet time',
      'Photo': '72MP stills, 11K time-lapse',
      'Water resistance': '10m without housing',
      'Lenses': 'Removable lens guards',
      'Stabilization': 'FlowState + horizon lock',
      'Modes': 'Gesture control, dual and single-lens modes',
      'Editing': 'Insta360 app auto-edit templates',
    },
  },
  {
    slug: 'insta360-go-2-action-camera-price-in-nepal', sku: 'INS-GO2', file: 'product_image-insta360-go-2-action-camera-2961.webp',
    name: 'Insta360 GO 2 Action Camera', mrp: 33000, price: 31000, qty: 0, featured: 0, isNew: 0,
    subcategory: 'Action Camera', series: 'GO Series', tags: 'wearable camera, POV, compact',
    short: 'Thumb-sized 3K action camera with 6-axis FlowState stabilization, 32GB storage and a charging case that doubles as a remote.',
    desc: `The Insta360 GO 2 is a lightweight 3K action camera designed for hands-free POV shooting. It records up to 2560x1440 video, 9MP photos and 1080p120 slow motion, with FlowState 6-axis stabilization keeping shots steady through fast movement.

The camera sits in a charging case that doubles as a remote and a small tripod, and it pairs with iOS and Android for auto-editing, time-lapse modes and quick sharing. With 32GB of internal storage and waterproofing to 4m, it is ready for everyday adventures.

Buy the Insta360 GO 2 price in Nepal at Digital Store with genuine stock, official warranty and fast nationwide delivery.`,
    specs: {
      'Video': 'Up to 2560x1440, 1080p120 slow motion',
      'Photo': '9MP stills',
      'Stabilization': 'FlowState 6-axis',
      'Storage': '32GB internal',
      'Water resistance': '4m',
      'Battery': 'Charging case doubles as remote and tripod',
      'Compatibility': 'iOS and Android app with auto-edit',
      'Use case': 'Hands-free POV and everyday capture',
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
  `Buy the ${p.name} in Nepal at ${rs(p.price)}. Genuine Insta360 cameras, official warranty, 0% EMI and fast delivery across Nepal. Order online today.`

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
      tags: p.tags, stock_status: totalQty > 0 ? 'in_stock' : 'out_of_stock',
      seo: { meta_title: seoTitle(p), meta_description: seoDesc(p), meta_keywords: `${p.name}, ${p.name} price in Nepal, Insta360 Nepal, buy Insta360 online`, og_title: seoTitle(p), og_description: seoDesc(p), og_type: 'product', og_site_name: 'Digital Store' },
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
      if (v.isDefault) db.prepare('UPDATE variants SET is_default=1 WHERE product_id=? AND name=?').run(pid, v.name)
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

  // collection SEO entries — only the Insta360-specific paths (home/products/sale keep their existing copy)
  const site = 'Digital Store'
  const pages = [
    ['categories/insta360-cameras', 'Insta360 Cameras', `Insta360 Camera Price in Nepal (2026) — X5, X6, Ace Pro 2, GO Ultra & Luna | ${site}`,
      `Insta360 camera price in Nepal: X5, X6, Ace Pro 2, GO Ultra, GO 3S, Luna Ultra and ONE RS. Genuine stock, official warranty, EMI and fast delivery.`, 21],
    ['blog/insta360-camera-price-in-nepal', 'Insta360 Camera Price in Nepal: Complete Buying Guide', `Insta360 Camera Price in Nepal (2026): Buying Guide | ${site}`,
      `Compare Insta360 camera prices in Nepal — X5, X6, Ace Pro 2, GO Ultra and Luna Ultra. Specs, bundles, warranty and EMI explained before you buy.`, 61],
  ]
  for (const [slug, title, metaTitle, metaDesc, sort] of pages) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='seo' AND slug=?").get(slug)
    if (cur) db.prepare('UPDATE content SET title=?,meta_title=?,meta_desc=?,published=1 WHERE id=?').run(title, metaTitle, metaDesc, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,meta_title,meta_desc,published,sort) VALUES('seo',?,?,?,?,?,1,?)").run(slug, title, '', metaTitle, metaDesc, sort)
  }

  // FAQs shown on /faq (the page prefers CMS entries over the built-in list)
  const faqs = [
    ['Where can I buy genuine Insta360 cameras in Nepal?', `${site} stocks 100% genuine Insta360 cameras — X5, X6, Ace Pro 2, GO Ultra and Luna Ultra — with official warranty, cash on delivery, 0% EMI and fast delivery across Nepal.`],
    ['Which Insta360 camera is best for travel in Nepal?', 'The Insta360 X5 and X6 are the best all-round travel picks: 8K 360° video means you shoot first and choose the angle later, and both are waterproof without a case. If you want something smaller, the GO Ultra clips to your shirt.'],
    ['What is the Insta360 X5 price in Nepal?', 'The Insta360 X5 is Rs. 92,500 and the X5 Starter Bundle is Rs. 102,000 at Digital Store, both with official warranty and nationwide delivery.'],
    ['Do you deliver Insta360 cameras outside Kathmandu?', 'Yes. We deliver across Nepal: 1–2 days in Kathmandu Valley and 3–7 days elsewhere. Orders over Rs. 50,000 ship free.'],
    ['Is EMI available on Insta360 cameras?', 'Yes, 0% EMI up to 12 months is available on selected cards and banks for orders over Rs. 30,000.'],
  ]
  for (const [q, a] of faqs) {
    const cur = db.prepare("SELECT id FROM content WHERE kind='faqs' AND title=?").get(q)
    if (cur) db.prepare('UPDATE content SET body=? WHERE id=?').run(a, cur.id)
    else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('faqs',?,?,?,?,?)").run(slugify(q), q, a, 1, 100)
  }

  // one long-form SEO article linked from the category page
  const blogSlug = 'insta360-camera-price-in-nepal'
  const blog = {
    title: 'Insta360 Camera Price in Nepal (2026): The Complete Buying Guide',
    body: `Insta360 covers almost every way of capturing video in Nepal — a 360 camera for travel, an action camera for sport, a thumb-sized camera for POV shots and a gimbal camera for vloggers. This guide explains what each line does and what it should really cost before you buy.

Start with the X series if you want one camera that can do everything. The Insta360 X5 and X6 record 8K 360° video, so you shoot first and decide the framing later; both are waterproof without a housing and use replaceable lenses. The X5 adds PureVideo for cleaner night footage, while the X6 brings dual 1/1.1-inch sensors and a triple-chip imaging pipeline. Bundle versions add spare batteries, fast-charge cases and the invisible selfie stick for long travel days. If your budget is tighter, the X4 still records 8K30 and costs considerably less.

For traditional action-camera shooting, the Ace Pro 2 records 8K with a Leica SUMMARIT lens, a 2.5-inch flip screen and 12m waterproofing, and the Xplorer Bundle adds a grip and frame for street photography. The older Ace and Ace Pro remain good value for anyone who does not need the newest sensor, and the ONE RS and ONE R 1-Inch editions suit buyers who want larger sensors and modular lenses.

Small-camera fans should look at the GO series. The GO Ultra shoots 4K with a flip touchscreen and magnetic mounting, the GO 3S records 4K in a body you can wear all day, and the GO 2 remains the cheapest way into hands-free capture. At the top of the range, the Luna Ultra pairs a 1-inch 8K sensor with a Leica Summicron lens and a built-in gimbal — the Creator Bundle adds a wireless mic, wide-angle lens and battery handle for serious vloggers.

Whatever you choose, compare the bundle contents, confirm the warranty covers Nepal, and buy from a retailer that ships genuine stock. Digital Store lists every Insta360 camera with transparent pricing, EMI options and delivery across Nepal.`,
  }
  const blogCur = db.prepare("SELECT id FROM content WHERE kind='blog' AND slug=?").get(blogSlug)
  if (blogCur) db.prepare('UPDATE content SET title=?,body=?,published=1 WHERE id=?').run(blog.title, blog.body, blogCur.id)
  else db.prepare("INSERT INTO content(kind,slug,title,body,published,sort) VALUES('blog',?,?,?,?,?)").run(blogSlug, blog.title, blog.body, 1, 101)

  db.exec('COMMIT')
  console.log(`\nDone. ${made} created, ${updated} updated, ${PRODUCTS.length} products in "${CATEGORY}".`)
} catch (e) {
  db.exec('ROLLBACK')
  console.error('Seed failed:', e)
  process.exitCode = 1
}
