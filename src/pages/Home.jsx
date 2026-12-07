import { CmsLink, CtaBanner, lines, usePage } from '../content.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { Icon, Reveal, useCountdown } from '../components/ui.jsx'
import { api } from '../api.js'
import { BANNERS, CATEGORIES, PRODUCTS, U, rs, discount } from '../data.js'
import { useRef } from 'react'

function Rail({ title, sub, to, items, children, tone = '' }) {
  const ref = useRef(null)
  const by = (d) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section className={'container rsec ' + tone}>
      <div className="rhead">
        <div>{sub && <small>{sub}</small>}<h2>{title}</h2></div>
        <div className="rnav">
          {to && <Link to={to} className="rall">View all <Icon n="arrow" size={15} /></Link>}
          <button onClick={() => by(-1)} aria-label={`Scroll ${title} left`}><Icon n="chevron" size={16} /></button>
          <button onClick={() => by(1)} aria-label={`Scroll ${title} right`}><Icon n="chevron" size={16} /></button>
        </div>
      </div>
      <div className="rtrack" ref={ref}>{children || items.map((p, i) => <ProductCard key={p.id} product={p} i={i} />)}</div>
    </section>
  )
}
const Grid = ({ items }) => <div className="grid">{items.map((p, i) => <ProductCard key={p.id} product={p} i={i} />)}</div>
function Head({ kicker, title, to }) {
  return (
    <Reveal className="sechead">
      <div><span className="kicker">{kicker}</span><h2>{title}</h2></div>
      {to && <Link to={to} className="more">View all <Icon n="arrow" size={16} /></Link>}
    </Reveal>
  )
}

const TILES = [
  ['Smartphones', 'smartphones', '1511707171634-5f897ff02aa9', 'big'],
  ['Laptops', 'laptop', '1517336714731-489689fd1ca8', ''],
  ['Audio', 'headphone', '1505740420928-5e560c06d30e', ''],
  ['DJI Drones', 'dji-drones', '/uploads/dji-mini-5-pro-fly-more-combo-with-rc-2-remote.webp', 'wide'],
  ['DJI Cameras', 'dji-cameras', '1516035069371-29a1b244cc32', 'big'],
  ['Insta360 Cameras', 'insta360-cameras', '/uploads/insta360-x5-price-in-nepal.webp', 'wide'],
  ['Samsung Phones', 'samsung-phones', '/uploads/samsung-galaxy-s26-ultra.webp', 'big'],
  ['Apple iPhones', 'apple-phones', '/uploads/iphone-17-pro-max-price-in-nepal.webp', 'big'],
  ['K&F Accessories', 'kandf-accessories', '/uploads/kandf-concept-effect-lens-and-nd-filter-kit-for-dji-os-17fxfom.webp', 'wide'],
]

const PERK_ICONS = ['shield', 'card', 'refresh', 'truck', 'lock']

const prodFor = (b) => PRODUCTS.find((p) => b.link && b.link.replace(/[?#].*$/, '').endsWith('/products/' + p.slug))
const npr = (n) => 'Rs.' + Math.round(n).toLocaleString('en-IN')
function PromoCard({ b, big, on, first }) {
  const p = prodFor(b), price = b.price || p?.price, mrp = b.mrp || (b.price ? 0 : p?.mrp)
  return (
    <CmsLink to={b.link || '/products'} className={`pcard t-${b.theme || (big ? 'lavender' : 'sky')}${big ? ' big' : ''}${on ? ' on' : ''}`} aria-hidden={!on} tabIndex={on ? 0 : -1}>
      <div className="pcopy">
        {b.kicker && <span className="pkick">{b.kicker}</span>}
        <h2>{b.title}</h2>
        {b.sub && <p className="psub">{b.sub}</p>}
        {price > 0 && <div className="pprice">{big && <small>Now available at</small>}<span>{mrp > price && <s>{npr(mrp)}</s>}<b>{npr(price)}</b></span>
          {big && price >= 20000 && <small className="pemi">EMI from <b>{npr(price / 12)}</b>/month</small>}</div>}
        {big && <span className="pcta">{b.cta || 'Shop now'} <Icon n="arrow" size={16} /></span>}
      </div>
      <img src={U(b.image, big ? 1000 : 500)} alt={p?.name || b.title} fetchpriority={first ? 'high' : 'low'} decoding="async" />
    </CmsLink>
  )
}

export default function Home() {
  const cms = usePage('home').sections
  const trust = lines(cms.trust?.items)
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [slides, setSlides] = useState(BANNERS)
  const [side, setSide] = useState([])
  useEffect(() => {
    api('/records/banners').then((r) => {
      const mine = (r || []).filter((b) => b.placement === 'home_hero' && b.image).slice(0, 6)
      if (mine.length) { setSlides(mine.map((b) => ({ ...b, img: null }))); setSlide(0) }
      setSide((r || []).filter((b) => b.placement === 'home_side' && b.image).slice(0, 2))
    }).catch(() => {})
  }, [])
  const go = (d) => setSlide((x) => (x + d + slides.length) % slides.length)
  const [h, m, s] = useCountdown(36)
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setSlide((x) => (x + 1) % slides.length), 6000)
    return () => clearInterval(t)
  }, [slide, paused, slides.length])
  const deals = PRODUCTS.filter((p) => p.mrp && p.mrp > p.price).sort((a, b) => discount(b) - discount(a)).slice(0, 12)
  const brands = [...new Set(PRODUCTS.map((p) => p.brand).filter(Boolean))]
  const cats = CATEGORIES.map((c) => { const list = PRODUCTS.filter((p) => p.category === c.slug); return { ...c, n: list.length, img: list.find((p) => p.featured)?.image || list[0]?.image, items: list } }).filter((c) => c.n > 0)
  const featured = PRODUCTS.filter((p) => p.featured)
  const trending = (featured.length >= 4 ? featured : PRODUCTS.filter((p) => p.stock)).slice(0, 12)
  const fresh = (PRODUCTS.some((p) => p.isNew) ? PRODUCTS.filter((p) => p.isNew) : [...PRODUCTS].sort((a, b) => b.id - a.id)).slice(0, 12)
  const catRails = cats.filter((c) => c.n >= 4).sort((a, b) => b.n - a.n).slice(0, 4).map((c) => ({ ...c, items: c.items.filter((p) => p.stock).concat(c.items.filter((p) => !p.stock)).slice(0, 12) }))
  const duo = [...cats].sort((a, b) => b.n - a.n).slice(0, 2)

  return (
    <>
      <h1 className="sr">Authentic tech gadgets, delivered across Nepal</h1>
      {!slides.length ? (
        <section className="container hero">
          <div className="emptyhero">
            <span className="kicker light">Digital Store</span>
            <h2>Authentic tech, delivered across Nepal.</h2>
            <p>{PRODUCTS.length ? 'Browse the latest phones, laptops, audio and more.' : "We're stocking the shelves. New products are on their way — check back soon."}</p>
            <div className="row wrap">{PRODUCTS.length ? <Link to="/products" className="btn accent lg">Shop all products <Icon n="arrow" size={18} /></Link> : <Link to="/contact" className="btn accent lg">Contact us <Icon n="arrow" size={18} /></Link>}</div>
          </div>
        </section>
      ) : (
      <section className={'container phero' + (side.length ? '' : ' solo')} aria-roledescription="carousel" aria-label="Featured promotions">
        <div className="pslider" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          {slides.map((b, i) => <PromoCard key={b.title + i} b={b} big on={i === slide} first={i === 0} />)}
          {slides.length > 1 && <>
            <button className="parrow prev" onClick={() => go(-1)} aria-label="Previous slide"><Icon n="chevron" size={18} /></button>
            <button className="parrow next" onClick={() => go(1)} aria-label="Next slide"><Icon n="chevron" size={18} /></button>
            <div className="pdots">{slides.map((b, i) => <button key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Show slide ${i + 1}: ${b.title}`} aria-current={i === slide} />)}</div>
          </>}
        </div>
        {side.length > 0 && <div className="pside">{side.map((b, i) => <PromoCard key={b.title + i} b={b} on />)}</div>}
      </section>
      )}

      <section className="container perks trustbar" aria-label="Why shop with us">
        {(trust.length ? trust.map(([t, sub], k) => [PERK_ICONS[k % PERK_ICONS.length], t, sub || '']) : [['shield', 'Official product', '100% authentic'], ['card', 'EMI available', '0% up to 12 mo'], ['refresh', 'Easy exchange', '7-day returns'], ['truck', 'Fast delivery', 'Across Nepal'], ['lock', 'Secure payment', 'Encrypted checkout']]).map(([i, t, sub], k) => (
          <Reveal key={t + k} delay={k * 70} className="perk"><span><Icon n={i} size={22} /></span><b>{t}</b><small>{sub}</small></Reveal>
        ))}
      </section>

      {!PRODUCTS.length && (
        <section className="container section">
          <div className="emptystore">
            <Icon n="box" size={30} />
            <h2>New arrivals coming soon</h2>
            <p>Our catalogue is being updated. Have something specific in mind? Ask us — we can help you find it.</p>
            <div className="row wrap"><Link to="/contact" className="btn">Contact us</Link><a href="tel:0000000000" className="btn outline">Call 0000000000</a></div>
          </div>
        </section>
      )}

      {cats.length > 0 && <Rail title="Shop by category" sub="Explore" to="/products">
        {cats.map((c) => (
          <Link key={c.slug} to={`/categories/${c.slug}`} className="catbub">
            <span><img src={U(c.img, 300)} alt="" loading="lazy" /></span>
            <b>{c.name}</b><small>{c.n} products</small>
          </Link>
        ))}
      </Rail>}

      {deals.length > 0 && <section className="container dotd">
        <div className="dotdhead">
          <div><small>Limited time</small><h2>Deals of the day</h2></div>
          <div className="timer" role="timer" aria-label="Deals end in">
            <span>Ends in</span>{[[h, 'h'], [m, 'm'], [s, 's']].map(([v, l]) => <b key={l}>{v}<i>{l}</i></b>)}
          </div>
          <Link to="/sale" className="rall light">All deals <Icon n="arrow" size={15} /></Link>
        </div>
        <div className="rtrack">{deals.map((p, i) => <ProductCard key={p.id} product={p} i={i} />)}</div>
      </section>}

      {trending.length > 0 && <Rail title="Trending for you" sub="Popular right now" to="/products" items={trending} />}

      {duo.length === 2 && <section className="container duo">
        {duo.map((c, i) => (
          <Link key={c.slug} to={`/categories/${c.slug}`} className={'duocard ' + (i ? 'cream' : 'navy')}>
            <div><small>{c.n} products</small><h3>{c.name}</h3><span className="duocta">Shop now <Icon n="arrow" size={15} /></span></div>
            <img src={U(c.img, 600)} alt="" loading="lazy" />
          </Link>
        ))}
      </section>}

      {fresh.length > 0 && <Rail title="New arrivals" sub="Just landed" to="/products" items={fresh} />}

      {catRails.map((c) => <Rail key={c.slug} title={`Top picks in ${c.name}`} sub={c.n + ' products'} to={`/categories/${c.slug}`} items={c.items} />)}

      {brands.length > 0 && <section className="container rsec">
        <div className="rhead"><div><small>Official brands</small><h2>Shop by brand</h2></div><div className="rnav"><Link to="/brands" className="rall">All brands <Icon n="arrow" size={15} /></Link></div></div>
        <div className="brandrow">{brands.map((b) => <Link key={b} to={`/brands/${encodeURIComponent(b)}`} className="brandchip2"><b>{b}</b><small>{PRODUCTS.filter((p) => p.brand === b).length} products</small></Link>)}</div>
      </section>}

      {cms.how?.items && (
        <section className="container section">
          <Reveal className="sechead"><div><span className="kicker">Simple</span><h2>{cms.how.title || 'How it works'}</h2></div></Reveal>
          <div className="howgrid">{lines(cms.how.items).map(([t, d], i) => <Reveal key={i} delay={i * 90} className="howcard"><span className="hownum">{i + 1}</span><b>{t}</b>{d && <p>{d}</p>}</Reveal>)}</div>
        </section>)}

      <section className="container section">
        <Reveal className="newsletter">
          <div><span className="kicker light">Stay in the loop</span><h2>New drops & deals, first.</h2></div>
          <form onSubmit={(e) => e.preventDefault()}>
            <input type="email" required placeholder="you@email.com" aria-label="Email address" />
            <button className="btn accent">Subscribe</button>
          </form>
        </Reveal>
      </section>
      <div className="container"><CtaBanner s={cms.cta} /></div>
    </>
  )
}
