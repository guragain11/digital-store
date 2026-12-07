// The catalogue is managed in the admin panel and loaded from the API at startup.
// Categories below are the store's built-in ones (Admin › Catalog › Built-ins shows them);
// create a record with the same slug in the admin to rename, reorder or hide one.
export const CATEGORIES = [
  {
    slug: 'dji-cameras',
    name: 'DJI Cameras',
    children: ['Osmo Pocket', 'Osmo Action', 'Osmo 360', 'Ronin'],
    desc: `Every DJI camera we sell is 100% genuine, comes with official warranty and ships across Nepal — cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000.

The range covers pocket gimbal cameras for vlogging (Osmo Pocket 4P, Pocket 4 and Pocket 3), rugged action cameras for sport and travel (Osmo Action 6, Action 5 Pro, Action 4 and the wearable Osmo Nano), 360 cameras for immersive storytelling (Osmo 360 II and Osmo 360) and the Ronin 4D-8K cinema system for professional crews. Each listing shows the exact combo contents, full specifications and a transparent price — always below the market MRP.

Not sure which one to pick? Compare sensors, frame rates and combo accessories above, or message us on WhatsApp and we will help you choose the right DJI camera for your budget and use case.`,
  },
  {
    slug: 'dji-drones',
    name: 'DJI Drones',
    children: ['Mini 5 Pro', 'Mavic', 'Air', 'Avata', 'Neo', 'Flip', 'Lito', 'AGRAS'],
    desc: `Every DJI drone we sell is 100% genuine, comes with official warranty and ships across Nepal — cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000.

The range covers sub-250 g travel drones (Mini 5 Pro, Mini 4 Pro and the entry-level Mini 4K), mid-size camera drones (Air 3S and Air 2S), flagship aerial platforms (Mavic 4 Pro and Mavic 3), immersive FPV and 360 aircraft (Avata 2, Avata 360, Neo and Neo 2), beginner-friendly palm-launchers (Flip, Lito 1 and Lito X1) and the AGRAS T25 and T50 agricultural drones for precision farming. Each listing shows the exact combo contents, controller type, full specifications and a transparent price — always below the market MRP.

Not sure which one to pick? Compare sensors, flight time, obstacle sensing and combo accessories above, or message us on WhatsApp and we will help you choose the right DJI drone for your budget and use case.`,
  },
  {
    slug: 'insta360-cameras',
    name: 'Insta360 Cameras',
    children: ['X Series', 'Ace Series', 'GO Series', 'Luna Series', 'ONE Series'],
    desc: `Every Insta360 camera we sell is 100% genuine, comes with official warranty and ships across Nepal — cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000.

The range covers 360 cameras for immersive storytelling (X5, X6, X4), action cameras for sport and travel (Ace Pro 2, Ace Pro, Ace, ONE RS and ONE R 1-Inch editions), tiny wearable cameras for POV content (GO Ultra, GO 3S and GO 2) and the Leica-powered Luna Ultra gimbal camera for vloggers. Each listing shows bundle contents, full specifications and a transparent price — always below the market MRP.

Not sure which one to pick? Compare sensors, resolution, waterproofing and bundle accessories above, or message us on WhatsApp and we will help you choose the right Insta360 camera for your budget and use case.`,
  },
  {
    slug: 'samsung-phones',
    name: 'Samsung Phones',
    children: ['Galaxy S', 'Galaxy Z', 'Galaxy A', 'Galaxy M', 'Open Box'],
    desc: `Every Samsung phone we sell is 100% genuine, comes with official warranty and ships across Nepal — cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000.

The range covers flagship Galaxy S phones (S26 Ultra, S26, S25 Ultra, S25+, S25 and the Fan Edition S25 FE), foldables (Z Fold8 Ultra, Z Fold8, Z Fold7 and the pocket-friendly Z Flip8 and Z Flip6), mid-range stars (Galaxy A56, A36, A26, A17 5G and A05) and the battery-first M series (M15, M16 and M17) — plus tested Open Box units at a discount. Each listing shows every colour and storage option, full specifications and a transparent price.

Not sure which one to pick? Compare display, camera, battery and storage options above, or message us on WhatsApp and we will help you choose the right Samsung phone for your budget.`,
  },
  {
    slug: 'apple-phones',
    name: 'Apple iPhones',
    children: ['iPhone 18', 'iPhone 17', 'iPhone Air', 'iPhone 16', 'iPhone Duo', 'Open Box'],
    desc: `Every Apple iPhone we sell is 100% genuine, comes with official warranty and ships across Nepal — cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000.

The range covers the 18 generation (iPhone 18 Pro Max and 18 Pro with the A20 Pro chip), the 17 line (iPhone 17 Pro Max, 17 Pro, iPhone 17 and the ultra-slim iPhone Air), the value-focused iPhone 17e and long-standing favourites (iPhone 16, 15 and 14) — alongside the iPhone Duo foldable and tested Open Box deals. Each listing shows every colour and storage option from 128GB to 2TB, full specifications and a transparent price.

Not sure which one to pick? Compare display size, camera, storage and battery above, or message us on WhatsApp and we will help you choose the right iPhone for your budget.`,
  },
  {
    slug: 'kandf-accessories',
    name: 'K&F Concept Accessories',
    children: ['DJI Osmo Pocket', 'DJI Osmo Action', 'Insta360', 'Filter', 'Mount', 'Battery'],
    desc: `Every K&F Concept accessory we sell is 100% genuine, ships across Nepal with cash on delivery, 0% EMI up to 12 months and free delivery on orders over Rs. 50,000 — and every item is 10% off the listed price.

The range covers exactly what creators ask for: ND, CPL and diffusion filter kits for DJI Osmo Pocket 3/4, Pocket 4P, Osmo Action 6, Insta360 Ace Pro 2 and Luna Ultra; rabbit cages and aluminium expansion frames; suction, helmet, neck and chest mounts; charging bases, battery handles and triple-charger kits for GoPro, DJI and Insta360 cameras; plus storage cases, lanyards, screen protectors and a magnetic fill light. Each listing shows exactly which model it fits, full specifications and the discounted price.

Not sure which filter or mount fits your camera? Check the "Fits" line on each product page, or message us on WhatsApp and we will match the right K&F Concept accessory to your camera and shooting style.`,
  },
]

export const BRANDS = ['DJI', 'Insta360', 'Samsung', 'Apple', 'K&F Concept']

// Image URL for a display width. Our uploads have smaller copies (uploads/w500/<name>, uploads/w1000/<name>,
// made by server/images.js), so cards download ~10x less than the 1440px originals.
export const U = (id, w = 700) => {
  if (id && /^\/uploads\/[\w.-]+$/.test(id)) return w <= 500 ? id.replace('/uploads/', '/uploads/w500/') : w <= 1000 ? id.replace('/uploads/', '/uploads/w1000/') : id
  return id && /^(\/|https?:)/.test(id) ? id : `https://images.unsplash.com/photo-${id}?w=${w}&q=75&auto=format&fit=crop`
}

export const PRODUCTS = []

export const BANNERS = []

export const FAQS = [
  ['Are your products genuine?', 'Yes. Every product is 100% authentic and comes with official brand warranty.'],
  ['Do you deliver outside Kathmandu?', 'We deliver across Nepal. Orders over Rs. 50,000 get free delivery.'],
  ['Is EMI available?', 'Yes, 0% EMI up to 12 months on selected cards and banks.'],
  ['What is your return policy?', 'Easy exchange and 7-day returns on eligible products in original condition.'],
  ['Which payment methods do you accept?', 'Cash on delivery, eSewa, Khalti, bank transfer and cards.'],
]

export const rs = (n) => 'Rs. ' + n.toLocaleString('en-US')
export const discount = (p) => (p.mrp ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0)
