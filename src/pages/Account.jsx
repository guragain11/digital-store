import { Icon } from '../components/ui.jsx'
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { PRODUCTS, rs } from '../data.js'
import { useStore } from '../store.jsx'

function AuthForm({ mode }) {
  const { login } = useStore()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const reg = mode === 'register'
  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      const r = await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: f })
      login(r.user, r.token)
      nav(sp.get('next') || '/account')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const [show, setShow] = useState(false)
  const next = sp.get('next')
  const q = next ? '?next=' + encodeURIComponent(next) : ''
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <div className="container authwrap">
      <aside className="authside" aria-hidden="true">
        <span className="logo-mark"><Icon n="bolt" size={20} fill /></span>
        <h2>{reg ? 'Join Digital Store' : 'Welcome back'}</h2>
        <p>{reg ? 'Create an account to track orders and save favourites.' : 'Sign in to track orders and see your wishlist.'}</p>
        <ul>{['Genuine products, official warranty', 'Track every order', 'Save items to your wishlist'].map((t) => <li key={t}><Icon n="check" size={15} />{t}</li>)}</ul>
      </aside>
      <div className="authbox">
        <div className="authtabs" role="tablist" aria-label="Account access">
          <Link role="tab" aria-selected={!reg} className={!reg ? 'on' : ''} to={'/login' + q}>Login</Link>
          <Link role="tab" aria-selected={reg} className={reg ? 'on' : ''} to={'/register' + q}>Register</Link>
        </div>
        <h1>{reg ? 'Create account' : 'Login'}</h1>
        <p className="muted authsub">{reg ? 'It takes less than a minute.' : 'Good to see you again.'}</p>
        <form onSubmit={submit} className="authform">
          {reg && <label>Full name<span className="ifield"><Icon n="user" size={18} /><input required autoComplete="name" value={f.name} onChange={set('name')} placeholder="Your name" /></span></label>}
          <label>Email<span className="ifield"><Icon n="mail" size={18} /><input required type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} placeholder="you@example.com" /></span></label>
          <label>Password<span className="ifield"><Icon n="lock" size={18} /><input required type={show ? 'text' : 'password'} minLength={6} autoComplete={reg ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} placeholder={reg ? 'At least 6 characters' : 'Your password'} /><button type="button" className="pwtoggle" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button></span></label>
          {err && <p role="alert" className="autherr">{err}</p>}
          <button className="btn full authbtn" disabled={busy}>{busy ? 'Please wait…' : reg ? 'Create account' : 'Login'}</button>
        </form>
        <p className="authalt">{reg ? <>Already have an account? <Link to={'/login' + q}>Login</Link></> : <>New here? <Link to={'/register' + q}>Create an account</Link></>}</p>
        <p className="authsafe"><Icon n="shield" size={14} /> Your details are encrypted and never shared.</p>
      </div>
    </div>
  )
}
export const Login = () => <AuthForm mode="login" />
export const Register = () => <AuthForm mode="register" />

const PAY = { cod: 'Cash on delivery', esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank transfer' }
const ST = { pending: 'Pending', confirmed: 'Confirmed', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' }
export function Account() {
  const { user, logout, wishlist, cart } = useStore()
  const [orders, setOrders] = useState(null)
  useEffect(() => { if (user) api('/orders/mine').then(setOrders).catch(() => setOrders([])) }, [user])
  if (!user) return <div className="container empty big cartempty"><span className="emptyico"><Icon n="user" size={32} /></span><h1>Please log in</h1><p className="muted">Track orders and keep your wishlist in one place.</p><Link className="btn inline" to="/login?next=/account">Login</Link></div>
  const cartN = cart.reduce((n, i) => n + i.qty, 0)
  const menu = [
    ['/account/wishlist', 'heart', 'Wishlist', `${wishlist.length} saved`],
    ['/cart', 'cart', 'Cart', cartN ? `${cartN} item${cartN > 1 ? 's' : ''}` : 'Empty'],
    ['/returns', 'refresh', 'Returns & refunds', '7-day easy returns'],
    ['/contact', 'chat', 'Help & support', 'Call, email or WhatsApp'],
    ...(user.role === 'admin' ? [['/admin', 'dash', 'Admin dashboard', 'Manage the store']] : []),
  ]
  return (
    <div className="container acct">
      <section className="acct-hero">
        <span className="avatar big" aria-hidden="true">{user.name[0]}</span>
        <div className="grow"><h1>{user.name}</h1><p>{user.email}</p></div>
        {user.role === 'admin' && <span className="acct-role">Admin</span>}
      </section>
      <div className="acct-stats">
        <div><b>{orders ? orders.length : '–'}</b><small>Orders</small></div>
        <Link to="/account/wishlist"><b>{wishlist.length}</b><small>Wishlist</small></Link>
        <Link to="/cart"><b>{cartN}</b><small>In cart</small></Link>
      </div>
      <h2 className="acct-h">Your orders</h2>
      {orders === null ? <div className="ordercard skel" style={{ height: 120 }} /> : orders.length ? orders.map((o) => (
        <article className="ordercard" key={o.id}>
          <div className="row between oc-top">
            <div><b>Order #{o.id}</b><small className="muted">{new Date(o.created_at + 'Z').toLocaleDateString([], { dateStyle: 'medium' })} · {PAY[o.payment] || o.payment}</small></div>
            <span className={'st st-' + o.status}>{ST[o.status] || o.status}</span>
          </div>
          <ul>{o.items.map((i) => <li key={i.product_id}><span>{i.qty}×</span>{i.name}</li>)}</ul>
          <div className="row between oc-foot"><span className="muted">Total</span><b>{rs(o.total)}</b></div>
        </article>
      )) : <div className="empty acct-empty"><Icon n="box" size={28} /><b>No orders yet</b><p className="muted">When you place an order, you can track it here.</p><Link className="btn sm" to="/products">Start shopping</Link></div>}
      <h2 className="acct-h">Account</h2>
      <nav className="acct-menu" aria-label="Account">
        {menu.map(([to, ic, t, d]) => (
          <Link key={to} to={to}><span className="mi"><Icon n={ic} size={19} /></span><span className="grow"><b>{t}</b><small>{d}</small></span><Icon n="chevron" size={18} /></Link>
        ))}
        <button onClick={logout} className="logout"><span className="mi"><Icon n="logout" size={19} /></span><span className="grow"><b>Log out</b></span></button>
      </nav>
    </div>
  )
}

export function Wishlist() {
  const { wishlist, addToCart, toggleWish } = useStore()
  const items = PRODUCTS.filter((p) => wishlist.includes(p.id))
  const ready = items.filter((p) => p.stock && (p.options || []).length < 2)
  const total = items.reduce((s, p) => s + p.price, 0)
  return (
    <div className="container wl">
      <nav className="crumbs"><Link to="/account">Account</Link> / <span>Wishlist</span></nav>
      <div className="wl-head">
        <div><h1>Wishlist</h1>{items.length > 0 && <p className="muted">{items.length} saved item{items.length > 1 ? 's' : ''} · worth {rs(total)}</p>}</div>
        {ready.length > 0 && <button className="btn sm" onClick={() => ready.forEach((p) => addToCart(p.id))}><Icon n="cart" size={15} /> Add {ready.length > 1 ? `all ${ready.length}` : ''} to cart</button>}
      </div>
      {items.length ? (
        <>
          <div className="grid wl-grid">{items.map((p, i) => <ProductCard key={p.id} product={p} i={i} />)}</div>
          <button className="wl-clear" onClick={() => items.forEach((p) => toggleWish(p.id))}>Clear wishlist</button>
        </>
      ) : (
        <div className="empty wl-empty cartempty"><span className="emptyico"><Icon n="heart" size={32} /></span><b>Nothing saved yet</b><p className="muted">Tap the heart on any product to keep it here for later.</p><Link className="btn inline" to="/products">Browse products</Link></div>
      )}
    </div>
  )
}
