import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { Icon } from '../components/ui.jsx'
import { BRANDS, CATEGORIES, PRODUCTS, rs } from '../data.js'

export default function Products({ title, saleOnly }) {
  const { slug, brand: brandParam } = useParams()
  const [sp] = useSearchParams()
  const q = (sp.get('q') || '').toLowerCase()
  const catQ = sp.get('cat')
  const cat = slug || catQ
  const catObj = CATEGORIES.find((c) => c.slug === cat)
  const heading = catObj ? catObj.name : brandParam || (q ? `Results for "${sp.get('q')}"` : title || 'All Products')

  const max = Math.max(...PRODUCTS.map((p) => p.price))
  const [brand, setBrand] = useState(brandParam || '')
  const [price, setPrice] = useState(max)
  const [inStock, setInStock] = useState(false)
  const [sort, setSort] = useState('newest')
  const [open, setOpen] = useState(false)
  const active = (brand ? 1 : 0) + (price < max ? 1 : 0) + (inStock ? 1 : 0)
  const reset = () => { setBrand(''); setPrice(max); setInStock(false) }
  // Mobile sheet: lock page scroll and close on Escape while open.
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && setOpen(false)
    document.body.classList.add('sheet-open'); addEventListener('keydown', k)
    return () => { document.body.classList.remove('sheet-open'); removeEventListener('keydown', k) }
  }, [open])

  const list = useMemo(() => {
    let r = PRODUCTS.filter((p) =>
      (!cat || p.category === cat) &&
      (!brandParam || p.brand === brandParam) &&
      (!brand || p.brand === brand) &&
      (!q || (p.name + ' ' + p.brand + ' ' + p.category).toLowerCase().includes(q)) &&
      (!saleOnly || p.mrp) && p.price <= price && (!inStock || p.stock))
    if (sort === 'low') r = [...r].sort((a, b) => a.price - b.price)
    if (sort === 'high') r = [...r].sort((a, b) => b.price - a.price)
    if (sort === 'name') r = [...r].sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'newest') r = [...r].sort((a, b) => b.id - a.id)
    return r
  }, [cat, brandParam, brand, q, saleOnly, price, inStock, sort])

  return (
    <div className="container listing">
      <div className={'sheetbg' + (open ? ' on' : '')} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className={'filters' + (open ? ' open' : '')} id="filters" aria-label="Filters" role={open ? 'dialog' : undefined} aria-modal={open || undefined}>
        <span className="grab" aria-hidden="true" />
        <div className="row between fhead"><h3>Filters</h3><button className="iconbtn sheet-x" onClick={() => setOpen(false)} aria-label="Close filters"><Icon n="close" size={20} /></button></div>
        <h4>Brand</h4>
        {['', ...new Set([...BRANDS, ...PRODUCTS.map((p) => p.brand)].filter(Boolean))].map((b) => (
          <label key={b}><input type="radio" name="brand" checked={brand === b} onChange={() => setBrand(b)} /> {b || 'Any brand'}</label>
        ))}
        <h4>Price Range</h4>
        <input type="range" min="0" max={max} step="1000" value={price} onChange={(e) => setPrice(+e.target.value)} />
        <div className="between row small"><span>Rs. 0</span><span>{rs(price)}</span></div>
        <h4>Availability</h4>
        <label><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /> In stock only</label>
        <div className="sheetacts">
          <button className="btn outline" onClick={reset} disabled={!active}>Reset</button>
          <button className="btn" onClick={() => setOpen(false)}>Show {list.length} product{list.length !== 1 && 's'}</button>
        </div>
      </aside>
      <div>
        <nav className="crumbs"><Link to="/">Home</Link> / <span>{heading}</span></nav>
        <h1>{heading}</h1>
        {catObj?.desc && (
          <div className="catintro prose">
            {catObj.desc.split(/\n{2,}/).map((t, i) => <p key={i}>{t}</p>)}
          </div>
        )}
        <div className="row between toolbar">
          <span className="muted">{list.length} product{list.length !== 1 && 's'}</span>
          <button className="fbtn" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="filters"><Icon n="layers" size={16} /> Filters{active > 0 && <i>{active}</i>}</button>
          <label>Sort by{' '}
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">Newest</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
        {list.length ? <div className="grid g3">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          : <div className="empty">{PRODUCTS.length ? 'No products match your filters.' : 'No products yet. New arrivals are on their way — check back soon.'}</div>}
      </div>
    </div>
  )
}
