import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CATEGORIES, PRODUCTS, U, rs, discount } from '../data.js'
import { ProductImage } from '../components/ProductCard.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../store.jsx'
import { NotFound } from './Info.jsx'
import { Icon } from '../components/ui.jsx'

export default function Product() {
  const { slug } = useParams()
  const base = PRODUCTS.find((x) => x.slug === slug)
  const [vid, setVid] = useState(null)
  const opts = base?.options || []
  const v = opts.find((o) => o.id === vid) || opts[0] || null
  const p = base && v ? { ...base, price: v.price, mrp: v.mrp, qty: v.qty, stock: v.stock } : base
  const { addToCart, toggleWish, wishlist, setToast } = useStore()
  const nav = useNavigate()
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('desc')
  const [shot, setShot] = useState(0)
  const max = p?.qty ?? 99
  // Descriptions are stored as one paragraph per blank line, so they render as real paragraphs.
  const paras = String(p?.description || '').split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)
  // Per-product SEO: Open Graph / Twitter tags + JSON-LD (the meta title & description
  // come from the matching entry under Admin › Content › SEO).
  useEffect(() => {
    if (!p) return
    const url = location.origin + '/products/' + p.slug
    const img = /^https?:/.test(p.image || '') ? p.image : location.origin + (p.image || '')
    const desc = (paras[0] || p.name).slice(0, 300)
    const created = []
    const setMeta = (attr, key, content) => {
      let m = document.head.querySelector(`meta[${attr}="${key}"]`)
      if (!m) { m = document.createElement('meta'); m.setAttribute(attr, key); document.head.appendChild(m); created.push(m) }
      m.setAttribute('content', content)
    }
    setMeta('property', 'og:title', `${p.name} Price in Nepal | Digital Store`)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:image', img)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:type', 'product')
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', `${p.name} Price in Nepal | Digital Store`)
    setMeta('name', 'twitter:description', desc)
    setMeta('name', 'twitter:image', img)
    const catName = CATEGORIES.find((c) => c.slug === p.category)?.name || p.category
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'
    ld.setAttribute('data-ns-product', '1')
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      image: [img, ...(base?.gallery || []).map((g) => (/^https?:/.test(g.image || '') ? g.image : location.origin + (g.image || '')))].filter(Boolean),
      description: desc,
      sku: p.sku,
      mpn: p.sku,
      brand: { '@type': 'Brand', name: p.brand },
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'NPR',
        price: p.price,
        availability: p.stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: location.origin + '/' },
          { '@type': 'ListItem', position: 2, name: catName, item: location.origin + '/categories/' + p.category },
          { '@type': 'ListItem', position: 3, name: p.name, item: url },
        ],
      },
    })
    document.head.appendChild(ld)
    return () => { created.forEach((m) => m.remove()); ld.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.slug, p?.price, p?.stock, p?.image])
  // every photo we hold for this product: the thumbnail first, then the gallery rows
  const shots = [base?.image, ...(base?.gallery || []).map((g) => g.image)].filter(Boolean)
  // switching product (or variant) starts back at the first photo
  useEffect(() => { setShot(0) }, [slug, vid])
  if (!p) return <NotFound />
  const d = discount(p)
  const share = async () => {
    const data = { title: p.name, url: location.href }
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); setToast?.('Link copied') } } catch { /* cancelled */ }
  }
  const related = PRODUCTS.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 5)

  return (
    <div className="container">
      <nav className="crumbs"><Link to="/">Home</Link> / <Link to={`/categories/${p.category}`}>{p.category}</Link> / <span>{p.name}</span></nav>
      <div className="pdetail">
        <div className="pgallery">
          <ProductImage product={{ ...p, image: shots[shot] || p.image }} big />
          {d > 0 && <span className="gtag">−{d}%</span>}
          <div className="gacts">
            <button className={'gbtn' + (wishlist.includes(p.id) ? ' on' : '')} onClick={() => toggleWish(p.id)} aria-pressed={wishlist.includes(p.id)} aria-label={wishlist.includes(p.id) ? 'Remove from wishlist' : 'Add to wishlist'}><Icon n="heart" size={19} fill={wishlist.includes(p.id)} /></button>
            <button className="gbtn" onClick={share} aria-label="Share product"><Icon n="arrow" size={18} /></button>
          </div>
          {shots.length > 1 && (
            <div className="gthumbs" role="group" aria-label="More photos">
              {shots.map((src, i) => (
                <button key={src + i} type="button" className={'gthumb' + (i === shot ? ' on' : '')} onClick={() => setShot(i)} aria-label={`Show photo ${i + 1} of ${shots.length}`} aria-pressed={i === shot}>
                  <img src={U(src, 160)} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="pinfo">
          <Link to={`/brands/${p.brand}`} className="brandchip">{p.brand}</Link>
          <h1>{p.name}</h1>
          <div className="stars">{[1,2,3,4,5].map((n) => <Icon key={n} n="star" size={16} fill />)}<small>{p.rating} ({p.reviews} reviews)</small></div>
          <div className="price big">
            <b>{rs(p.price)}</b>{p.mrp && <><s>{rs(p.mrp)}</s><em>{d}% OFF</em></>}
            {p.mrp > p.price && <span className="save">You save {rs(p.mrp - p.price)}</span>}
          </div>
          {opts.length > 1 && (
            <div className="vopts" role="radiogroup" aria-label="Choose an option">
              {opts.map((o) => <button key={o.id} role="radio" aria-checked={o.id === v.id} className={'vopt' + (o.id === v.id ? ' on' : '')} disabled={!o.stock} onClick={() => { setVid(o.id); setQty(1) }}>{o.name}{!o.stock && <small> · sold out</small>}</button>)}
            </div>
          )}
          <p className={p.stock ? 'instock' : 'outstock'}>{p.stock ? (p.qty <= 5 ? <span className="lowtxt">● Only {p.qty} left</span> : '● In stock') : '● Out of stock'}</p>
          {paras.length > 0 && <p className="muted pdesc-top">{paras[0]}</p>}
          <div className="row qtyrow">
            <span className="qlabel">Quantity</span>
            <div className="qty">
              <button aria-label="Decrease" onClick={() => setQty(Math.max(1, qty - 1))}><Icon n="minus" size={16} /></button><span>{qty}</span><button aria-label="Increase" disabled={qty >= max} onClick={() => setQty(Math.min(max, qty + 1))}><Icon n="plus" size={16} /></button>
            </div>
            <button className="btn desk-only" disabled={!p.stock} onClick={() => addToCart(p.id, qty, opts.length > 1 ? v?.id : null)}>Add to Cart</button>
            <button className="btn dark desk-only" disabled={!p.stock} onClick={() => { addToCart(p.id, qty, opts.length > 1 ? v?.id : null); nav('/checkout') }}>Buy Now</button>
            <button className={'heart static' + (wishlist.includes(p.id) ? ' on' : '')} onClick={() => toggleWish(p.id)}><Icon n="heart" size={20} fill={wishlist.includes(p.id)} /></button>
          </div>
          <div className="delivery">
            <div><Icon n="truck" size={18} /><span><b>{p.price >= 50000 ? 'Free delivery' : 'Delivery Rs. 200'}</b><small>1–2 days in Kathmandu Valley · 3–7 days elsewhere</small></span></div>
            <div><Icon n="card" size={18} /><span><b>Cash on delivery available</b><small>Or pay with eSewa, Khalti or bank transfer</small></span></div>
          </div>
          <ul className="assure">
            <li><Icon n="shield" size={18} />100% authentic with official warranty</li><li><Icon n="card" size={18} />EMI available up to 12 months</li>
            <li><Icon n="refresh" size={18} />7-day easy exchange</li><li><Icon n="truck" size={18} />Fast delivery across Nepal</li>
          </ul>
        </div>
      </div>
      <div className="tabs ptabs">
        <button className={tab === 'desc' ? 'on' : ''} onClick={() => setTab('desc')}>Description</button>
        <button className={tab === 'spec' ? 'on' : ''} onClick={() => setTab('spec')}>Specifications</button>
      </div>
      {tab === 'desc' ? <div className="tabbody">{paras.map((t, i) => <p key={i}>{t}</p>)}</div> : (
        <table className="spec"><tbody>{Object.entries(p.specs).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
      )}
      <div className="mbar">
        <div><small className="muted">{qty > 1 ? `${qty} items` : 'Price'}</small><b>{rs(p.price * qty)}</b></div>
        <button className="btn outline" disabled={!p.stock} onClick={() => addToCart(p.id, qty, opts.length > 1 ? v?.id : null)}>Add to cart</button>
        <button className="btn dark" disabled={!p.stock} onClick={() => { addToCart(p.id, qty, opts.length > 1 ? v?.id : null); nav('/checkout') }}>Buy now</button>
      </div>
      {related.length > 0 && <section className="section"><div className="sechead"><h2>Related products</h2></div><div className="grid">{related.map((r) => <ProductCard key={r.id} product={r} />)}</div></section>}
    </div>
  )
}
