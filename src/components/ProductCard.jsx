import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { rs, discount, U } from '../data.js'
import { Icon, Reveal } from './ui.jsx'

export function ProductImage({ product, big }) {
  return (
    <div className={'pimg' + (big ? ' big' : '')}>
      <img src={U(product.image, big ? 1000 : 500)} alt={product.name} loading="lazy" width="500" height="500" />
    </div>
  )
}

export default function ProductCard({ product: p, i = 0 }) {
  const { addToCart, toggleWish, wishlist } = useStore()
  const nav = useNavigate()
  const liked = wishlist.includes(p.id)
  const d = discount(p)
  const url = `/products/${p.slug}`
  return (
    <Reveal className="card pc" delay={(i % 5) * 60}>
      <div className="pctop">
        <span className="pcbrand">{p.brand}</span>
        {d > 0 ? <span className="pcoff" aria-label={`${d}% off`}>−{d}%<small>OFF</small></span> : p.isNew ? <span className="pcnew">New</span> : null}
      </div>
      <button className={'heart' + (liked ? ' on' : '')} onClick={() => toggleWish(p.id)} aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={liked}>
        <Icon n="heart" size={16} fill={liked} />
      </button>
      <Link to={url} className="imglink" aria-label={p.name}><ProductImage product={p} /></Link>
      <Link to={url} className="ptitle">{p.name}</Link>
      <div className="price">
        <b>{p.variants ? 'from ' : ''}{rs(p.price)}</b>
        {p.mrp > p.price && <s>{rs(p.mrp)}</s>}
      </div>
      {p.mrp > p.price ? <small className="pcsave">Save {rs(p.mrp - p.price)}</small> : <small className={'pcstock' + (p.stock ? '' : ' out')}>{p.stock ? 'In stock' : 'Out of stock'}</small>}
      <div className="pcact">
        {!p.stock ? <button className="btn" disabled>Out of stock</button>
          : p.variants ? <Link className="btn" to={url}>Choose options</Link>
            : <>
              <button className="btn" onClick={() => { addToCart(p.id); nav('/cart') }}>Buy now</button>
              <button className="pccart" onClick={() => addToCart(p.id)} aria-label={`Add ${p.name} to cart`}><Icon n="cart" size={17} /></button>
            </>}
      </div>
    </Reveal>
  )
}
