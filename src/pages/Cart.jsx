import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PRODUCTS, rs } from '../data.js'
import { ProductImage } from '../components/ProductCard.jsx'
import { useStore } from '../store.jsx'
import { api, sid, track } from '../api.js'
import { Icon } from '../components/ui.jsx'

const useLines = () => {
  const { cart } = useStore()
  const lines = cart.map((i) => {
    const base = PRODUCTS.find((x) => x.id === i.id)
    if (!base) return { ...i, p: null }
    const opts = base.options || []
    const v = opts.find((o) => o.id === i.vid) || (opts.length === 1 ? opts[0] : null)
    const label = opts.length > 1 && v ? `${base.name} — ${v.name}` : base.name
    return { ...i, p: v ? { ...base, name: label, price: v.price, qty: v.qty, stock: v.stock } : base, base }
  }).filter((l) => l.p)
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0)
  const shipping = subtotal === 0 || subtotal >= 50000 ? 0 : 200
  return { lines, subtotal, shipping, total: subtotal + shipping }
}

const FREE = 50000
function Steps({ at }) {
  return (
    <ol className="cksteps" aria-label="Checkout progress">
      {['Cart', 'Details', 'Confirmed'].map((t, i) => (
        <li key={t} className={i < at ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>
          <span>{i < at ? <Icon n="check" size={13} /> : i + 1}</span>{t}
        </li>
      ))}
    </ol>
  )
}
function FreeBar({ subtotal }) {
  const left = FREE - subtotal
  return (
    <div className="freebar">
      <div className="row"><Icon n="truck" size={18} />{left > 0 ? <span>Add <b>{rs(left)}</b> more for <b>free delivery</b></span> : <span>You've unlocked <b>free delivery</b></span>}</div>
      <div className="fbtrack"><i style={{ width: Math.min(100, (subtotal / FREE) * 100) + '%' }} /></div>
    </div>
  )
}

function Summary({ subtotal, shipping, total, top, children, discount = 0, discountLabel = '' }) {
  return (
    <aside className="summary">
      <h3>Order Summary</h3>
      {top}
      <div className="row between"><span>Subtotal</span><span>{rs(subtotal)}</span></div>
      {discount > 0 && <div className="row between discline"><span>Discount{discountLabel && ` (${discountLabel})`}</span><span>− {rs(discount)}</span></div>}
      <div className="row between"><span>Delivery</span><span>{shipping ? rs(shipping) : 'Free'}</span></div>
      <div className="row between tot"><span>Total</span><span>{rs(total)}</span></div>
      {children}
    </aside>
  )
}

export function Cart() {
  const { setQty, removeFromCart } = useStore()
  const { lines, ...sum } = useLines()
  if (!lines.length) return <div className="container empty big cartempty"><span className="emptyico"><Icon n="cart" size={34} /></span><h1>Your cart is empty</h1><p className="muted">Browse genuine phones, cameras, drones and more.</p><Link className="btn inline" to="/products">Start shopping</Link></div>
  return (
    <div className="container">
      <Steps at={0} />
      <h1>Shopping Cart <small className="h1count">{lines.reduce((n, l) => n + l.qty, 0)} items</small></h1>
      <div className="cartgrid">
        <div>
          <FreeBar subtotal={sum.subtotal} />
          {lines.map(({ p, qty, vid, base }) => (
            <div className="line" key={p.id + ':' + (vid || 0)}>
              <Link to={`/products/${p.slug}`}><ProductImage product={p} /></Link>
              <div className="grow"><Link to={`/products/${p.slug}`} className="ptitle">{p.name}</Link><small className="muted">{p.brand}</small><div>{rs(p.price)}</div></div>
              <div className="qty"><button aria-label="Decrease" onClick={() => setQty(p.id, qty - 1, vid)}><Icon n="minus" size={16} /></button><span>{qty}</span><button aria-label="Increase" disabled={qty >= (p.qty ?? 99)} onClick={() => setQty(p.id, Math.min(p.qty ?? 99, qty + 1), vid)}><Icon n="plus" size={16} /></button></div>
              <b className="linetotal">{rs(p.price * qty)}</b>
              <button className="x" onClick={() => removeFromCart(p.id, vid)} aria-label="Remove"><Icon n="close" size={18} /></button>
            </div>
          ))}
        </div>
        <Summary {...sum}><Link className="btn inline full desk-only" to="/checkout">Proceed to Checkout</Link><Link className="contshop" to="/products">← Continue shopping</Link></Summary>
      </div>
      <div className="placebar">
        <div className="row between"><div><small className="muted">Total</small><b>{rs(sum.total)}</b></div>
          <Link className="btn" to="/checkout">Checkout <Icon n="arrow" size={16} /></Link></div>
      </div>
    </div>
  )
}

export function Checkout() {
  const { cart, clearCart, user } = useStore()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const { lines, ...base } = useLines()
  const [promo, setPromo] = useState({ code: '', discount: 0, label: '', auto: false })
  const [code, setCode] = useState(''), [codeErr, setCodeErr] = useState(''), [checking, setChecking] = useState(false)
  const checkPromo = async (c) => {
    setChecking(true); setCodeErr('')
    try { const r = await api('/promo/check', { method: 'POST', body: { code: c, subtotal: base.subtotal } }); setPromo(r); if (c) setCode(r.code) } catch (x) { if (c) setCodeErr(x.message); else setPromo({ code: '', discount: 0, label: '', auto: false }) } finally { setChecking(false) }
  }
  useEffect(() => { checkPromo(promo.code && !promo.auto ? promo.code : '') }, [base.subtotal]) // eslint-disable-line react-hooks/exhaustive-deps
  const discount = Math.min(promo.discount || 0, base.subtotal)
  const ship2 = base.subtotal - discount >= 50000 ? 0 : 200
  const sum = { subtotal: base.subtotal, shipping: ship2, total: base.subtotal - discount + ship2, discount, discountLabel: promo.code ? `${promo.code} · ${promo.label}` : promo.label }
  const [f, setF] = useState({ name: user?.name || '', phone: '', email: user?.email || '', city: '', province: '', address: '', pay: 'cod' })
  useEffect(() => { track('checkout') }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  if (!lines.length) return <div className="container empty big"><h1>Nothing to check out</h1><Link className="btn inline" to="/products">Shop now</Link></div>
  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      track('payment')
      const o = await api('/orders', { method: 'POST', body: { ...f, items: cart, sid: sid(), coupon: promo.code && !promo.auto ? promo.code : '' } })
      clearCart()
      nav(`/order/${o.id}`)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="container">
      <Steps at={1} />
      <h1>Checkout</h1>
      <details className="mobsum">
        <summary><span><Icon n="cart" size={17} /> Order summary · {lines.reduce((n, l) => n + l.qty, 0)} items</span><b>{rs(sum.total)}</b></summary>
        {lines.map(({ p, qty }) => <div key={p.id} className="row between small sumline"><span>{qty} × {p.name}</span><span>{rs(p.price * qty)}</span></div>)}
        {discount > 0 && <div className="row between small sumline discline"><span>Discount</span><span>− {rs(discount)}</span></div>}
        <div className="row between small sumline"><span>Delivery</span><span>{sum.shipping ? rs(sum.shipping) : 'Free'}</span></div>
      </details>
      <form className="cartgrid" onSubmit={submit}>
        <div className="formbox">
          <h3 className="numh"><span>1</span>Delivery details</h3>
          <div className="two">
            <label>Full name<input required name="name" autoComplete="name" value={f.name} onChange={set('name')} /></label>
            <label>Phone<input required type="tel" name="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={set('phone')} /></label>
          </div>
          <label>Email (optional)<input type="email" name="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} /></label>
          <label>Province<select required name="province" value={f.province} onChange={set('province')}>
            <option value="">Select province…</option>
            {['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'].map((p) => <option key={p}>{p}</option>)}
          </select></label>
          <div className="two">
            <label>City<input required name="city" autoComplete="address-level2" value={f.city} onChange={set('city')} /></label>
            <label>Address<input required name="address" autoComplete="street-address" enterKeyHint="done" value={f.address} onChange={set('address')} /></label>
          </div>
          <h3 className="numh"><span>2</span>Payment</h3>
          <div className="paygrid">
            {[['cod', 'Cash on delivery', 'Pay when it arrives', 'truck'], ['esewa', 'eSewa', 'Digital wallet', 'card'], ['khalti', 'Khalti', 'Digital wallet', 'card'], ['bank', 'Bank transfer', 'Direct deposit', 'store']].map(([v, l, d, ic]) => (
              <label key={v} className="radio paytile"><input type="radio" name="pay" checked={f.pay === v} onChange={() => setF({ ...f, pay: v })} /><Icon n={ic} size={20} /><span><b>{l}</b><small>{d}</small></span></label>
            ))}
          </div>
          <p className="muted small">eSewa, Khalti and bank transfer orders are recorded as pending; online payment capture isn't connected yet.</p>
        </div>
        <Summary {...sum} top={<>{lines.map(({ p, qty }) => <div key={p.id} className="row between small sumline"><span>{qty} × {p.name}</span><span>{rs(p.price * qty)}</span></div>)}
          <div className="coupon">
            {promo.code && !promo.auto ? (
              <div className="row between couponon"><span><Icon n="tag" size={15} /> <b>{promo.code}</b> applied</span><button type="button" className="linkbtn" onClick={() => { setPromo({ code: '', discount: 0, label: '', auto: false }); setCode(''); checkPromo('') }}>Remove</button></div>
            ) : (
              <div className="row couponrow">
                <input aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); code && checkPromo(code) } }} />
                <button type="button" className="btn outline sm" disabled={!code || checking} onClick={() => checkPromo(code)}>{checking ? '…' : 'Apply'}</button>
              </div>
            )}
            {codeErr && <small role="alert" className="couponerr">{codeErr}</small>}
            {promo.auto && promo.discount > 0 && <small className="couponok">Automatic discount applied: {promo.label}</small>}
          </div></>}>
          {err && <p role="alert" style={{ color: 'var(--red)' }}>{err}</p>}
          <button className="btn full desk-only" type="submit" disabled={busy}>{busy ? 'Placing order…' : 'Place Order'}</button>
        </Summary>
        <div className="placebar">
          {err && <p role="alert" className="placeerr">{err}</p>}
          <div className="row between"><div><small className="muted">Total</small><b>{rs(sum.total)}</b></div>
            <button className="btn" type="submit" disabled={busy}><Icon n="lock" size={15} /> {busy ? 'Placing…' : 'Place order'}</button></div>
        </div>
      </form>
    </div>
  )
}

export function OrderDone() {
  const { id } = useParams()
  const { user } = useStore()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard unavailable */ }
  }
  return (
    <div className="container done">
      <div className="okmark"><Icon n="check" size={40} /></div>
      <h1>Thank you! Your order is placed.</h1>
      <p className="muted">We'll call you to confirm delivery.</p>
      <div className="ordernum">
        <div><small className="muted">Order number</small><b>{id}</b></div>
        <button className="btn outline sm" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <ol className="steps">
        <li><b>Confirmation call</b><span>We'll phone you to confirm your address and items.</span></li>
        <li><b>Packed and shipped</b><span>Orders over Rs. 50,000 ship free across Nepal.</span></li>
        <li><b>Delivered</b><span>Pay on delivery if you chose cash on delivery.</span></li>
      </ol>
      <div className="doneacts">
        <Link className="btn" to="/products">Continue shopping</Link>
        {user ? <Link className="btn outline" to="/account">View my orders</Link>
          : <a className="btn outline" href={`https://wa.me/00000000000?text=${encodeURIComponent('Hi! My order number is ' + id)}`} target="_blank" rel="noreferrer">Message us on WhatsApp</a>}
      </div>
    </div>
  )
}
