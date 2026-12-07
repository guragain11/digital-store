import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, loadProducts } from '../api.js'
import { rs, U } from '../data.js'
import { Icon } from '../components/ui.jsx'

export const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']
export const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night' }
export const dt = (s) => new Date(s + 'Z').toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
export const LOW = 5
function StockPill({ qty }) {
  return qty <= 0 ? <span className="pill2 no">Out of stock</span> : qty <= LOW ? <span className="pill2 low">Low · {qty} left</span> : <span className="pill2 ok">{qty} in stock</span>
}
export const delta = (c, p) => (p ? Math.round(((c - p) / p) * 100) : null)
/* ---------- shared bits ---------- */
function Kpi({ label, value, icon, d, hint }) {
  return (
    <div className="kpi">
      <div className="row between"><small>{label}</small><span className="kico"><Icon n={icon} size={18} /></span></div>
      <b>{value}</b>
      {d === undefined ? <small className="muted">{hint}</small> : d === null
        ? <small className="muted">— vs previous period</small>
        : <small className={'chip ' + (d >= 0 ? 'up' : 'down')}><Icon n={d >= 0 ? 'up' : 'down'} size={12} /> {Math.abs(d)}% vs previous period</small>}
    </div>
  )
}

function RevenueChart({ series }) {
  const [hover, setHover] = useState(null)
  const W = 800, H = 240, pad = 8
  const max = Math.max(1, ...series.map((s) => s.revenue))
  const bw = (W - pad * 2) / series.length
  const sel = hover !== null ? series[hover] : null
  return (
    <div className="chartwrap">
      <div className="chartnote" aria-live="polite">{sel ? <><b>{rs(sel.revenue)}</b> · {sel.orders} order(s) · {sel.date}</> : <span className="muted">Hover a bar for daily revenue</span>}</div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Daily revenue, last ${series.length} days. Total ${rs(series.reduce((a, s) => a + s.revenue, 0))}`} onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1="0" x2={W} y1={H - 20 - (H - 40) * g} y2={H - 20 - (H - 40) * g} className="grid" />)}
        {series.map((s, i) => {
          const h = Math.max(s.revenue ? 4 : 1.5, ((H - 40) * s.revenue) / max)
          return <rect key={s.date} x={pad + i * bw + bw * 0.18} width={bw * 0.64} y={H - 20 - h} height={h} rx="3" className={'bar' + (hover === i ? ' on' : '')} onMouseEnter={() => setHover(i)} />
        })}
      </svg>
      <table className="sr"><caption>Daily revenue</caption><tbody>{series.map((s) => <tr key={s.date}><td>{s.date}</td><td>{s.revenue}</td></tr>)}</tbody></table>
    </div>
  )
}

export function useStats(days) {
  const [st, setSt] = useState(null)
  useEffect(() => { api('/admin/stats?days=' + days).then(setSt).catch(() => setSt(false)) }, [days])
  return st
}

export function StatusBadge({ s }) { return <span className={'st st-' + s}>{s}</span> }

export function Analytics() {
  const [days, setDays] = useState(30)
  const st = useStats(days)
  return (
    <>
      <div className="row between"><h1 className="admh">Analytics</h1>
        <div className="tabs" role="tablist" style={{ margin: 0 }}>{[7, 30, 90].map((d) => <button key={d} role="tab" aria-selected={days === d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>)}</div>
      </div>
      {!st ? <div className="skel" /> : (
        <>
          <div className="kpis">
            <Kpi label="Net revenue" icon="card" value={rs(st.current.revenue)} d={delta(st.current.revenue, st.previous.revenue)} />
            <Kpi label="Orders" icon="cart" value={st.current.orders} d={delta(st.current.orders, st.previous.orders)} />
            <Kpi label="Average order value" icon="tag" value={rs(st.aov)} d={delta(st.aov, st.prevAov)} />
            <Kpi label="Checkout conversion" icon="truck" value={(st.conversion ?? 0) + '%'} hint="Orders of all sessions" />
          </div>
          <section className="panel"><h3>Revenue per day</h3><RevenueChart series={st.series} /></section>
          <div className="cols">
            <section className="panel">
              <h3>Orders by status</h3>
              {STATUSES.map((s) => { const n = st.status[s] || 0, tot = Object.values(st.status).reduce((a, b) => a + b, 0) || 1; return (
                <div className="sbar" key={s}><StatusBadge s={s} /><div className="track2"><i style={{ width: (n / tot) * 100 + '%' }} /></div><b>{n}</b></div>) })}
            </section>
            <section className="panel"><h3>Top products</h3>{st.top.length ? st.top.map((t, i) => <div className="toprow" key={t.id}><span className="rank">{i + 1}</span><span className="grow">{t.name}</span><b>{rs(t.revenue)}</b></div>) : <p className="muted">No sales in this period.</p>}</section>
          </div>
        </>
      )}
    </>
  )
}

function OrderTable({ orders, setStatus, compact }) {
  const [open, setOpen] = useState(null)
  if (!orders.length) return <div className="empty">No orders yet.</div>
  return (
    <div className="tablewrap">
      <table className="atable">
        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th>{!compact && <th />}</tr></thead>
        <tbody>
          {orders.map((o) => (
            <Fragment key={o.id}>
              <tr>
                <td><b>#{o.id}</b><br /><small className="muted">{dt(o.created_at)}</small></td>
                <td>{o.name}<br /><small className="muted">{o.phone}</small></td>
                <td>{rs(o.total)}</td><td>{o.payment}</td>
                <td>{setStatus ? <select value={o.status} aria-label={`Status of ${o.id}`} onChange={(e) => setStatus(o.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select> : <StatusBadge s={o.status} />}</td>
                {!compact && <td><button className="aactbtn" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Hide' : 'Details'}</button></td>}
              </tr>
              {open === o.id && <tr className="detail"><td colSpan="6">
                <div className="dgrid"><div><small className="muted">Ship to</small><p>{o.name}<br />{o.address}, {o.city}<br />{o.phone}{o.email && <><br />{o.email}</>}</p></div>
                  <div><small className="muted">Items</small>{o.items.map((i) => <p key={i.product_id}>{i.qty} × {i.name} — {rs(i.price * i.qty)}</p>)}<p><small className="muted">Subtotal {rs(o.subtotal)} · Delivery {o.shipping ? rs(o.shipping) : 'Free'}</small></p></div></div>
              </td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Orders({ orders, refresh, setErr }) {
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [list, setList] = useState(orders)
  useEffect(() => setList(orders), [orders])
  const setStatus = async (id, status) => {
    try { await api('/admin/orders/' + id, { method: 'PATCH', body: { status } }); setList((l) => l.map((o) => (o.id === id ? { ...o, status } : o))) } catch (e) { setErr(e.message) }
  }
  const shown = list.filter((o) => (tab === 'all' || o.status === tab) && (o.id + o.name + o.phone).toLowerCase().includes(q.toLowerCase()))
  const exportCsv = () => {
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`
    const rows = [['Order', 'Date', 'Customer', 'Phone', 'City', 'Total', 'Payment', 'Status'], ...shown.map((o) => [o.id, o.created_at, o.name, o.phone, o.city, o.total, o.payment, o.status])]
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'orders.csv' }); a.click(); URL.revokeObjectURL(url)
  }
  return (
    <>
      <h1 className="admh">Orders</h1>
      <div className="tabs" role="tablist">{['all', ...STATUSES].map((s) => <button key={s} role="tab" aria-selected={tab === s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>{s[0].toUpperCase() + s.slice(1)} <small>{s === 'all' ? list.length : list.filter((o) => o.status === s).length}</small></button>)}</div>
      <div className="row between toolbar"><input className="asearch" placeholder="Search by order, name or phone…" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn outline sm" onClick={exportCsv}>Export CSV</button></div>
      <OrderTable orders={shown} setStatus={setStatus} />
    </>
  )
}
export function Inventory({ products, refresh, setErr }) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const [list, setList] = useState(products)
  const [drafts, setDrafts] = useState({})
  useEffect(() => setList(products), [products])
  const commit = async (p) => {
    const raw = drafts[p.id]
    if (raw === undefined || raw === '' || +raw === p.qty) return setDrafts(({ [p.id]: _, ...r }) => r)
    const qty = Math.max(0, Math.floor(+raw) || 0)
    setList((l) => l.map((x) => (x.id === p.id ? { ...x, qty, stock: qty > 0 } : x)))
    setDrafts(({ [p.id]: _, ...r }) => r)
    try { await api(`/admin/products/${p.id}/stock`, { method: 'PATCH', body: { qty } }); loadProducts() } catch (e) { setErr(e.message); refresh() }
  }
  const count = { all: list.length, low: list.filter((p) => p.qty > 0 && p.qty <= LOW).length, out: list.filter((p) => p.qty <= 0).length }
  const shown = list.filter((p) => (tab === 'all' || (tab === 'out' ? p.qty <= 0 : p.qty > 0 && p.qty <= LOW)) && (p.name + p.brand).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name))
  return (
    <>
      <h1 className="admh">Stock levels</h1>
      <p className="muted admsub">Orders reduce stock automatically; cancelling an order puts it back. Edit a number and press Enter to save.</p>
      <div className="tabs" role="tablist">{[['all', 'All'], ['low', 'Low stock'], ['out', 'Out of stock']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} <small>{count[k]}</small></button>)}</div>
      <div className="toolbar"><input className="asearch" placeholder="Search products…" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="tablewrap"><table className="atable"><thead><tr><th>Product</th><th>Brand</th><th>Status</th><th>Quantity</th></tr></thead>
        <tbody>{shown.map((p) => (
          <tr key={p.id}><td><div className="row"><img src={U(p.image, 100)} alt="" width="40" height="40" /> {p.name}</div></td><td>{p.brand}</td><td><StockPill qty={p.qty} /></td>
            <td><input className="qtyin" type="number" min="0" aria-label={`Quantity of ${p.name}`} value={drafts[p.id] ?? p.qty}
              onChange={(e) => setDrafts({ ...drafts, [p.id]: e.target.value })} onBlur={() => commit(p)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} /></td></tr>))}</tbody>
      </table></div>
      {!shown.length && <div className="empty" style={{ marginTop: 14 }}>Nothing here.</div>}
    </>
  )
}

export function Groups({ products, by, title, link }) {
  const groups = useMemo(() => {
    const m = {}
    products.forEach((p) => { const k = p[by] || '—'; (m[k] ||= { key: k, n: 0, image: p.image, value: 0 }); m[k].n++; m[k].value += p.price })
    return Object.values(m).sort((a, b) => b.n - a.n)
  }, [products, by])
  return (
    <>
      <h1 className="admh">{title} <small className="muted">({groups.length})</small></h1>
      <p className="muted admsub">Derived from your products. Change a product's {by} to move it.</p>
      <div className="gcards">{groups.map((g) => (
        <Link key={g.key} to={link(g.key)} className="gcard"><img src={U(g.image, 200)} alt="" loading="lazy" /><div><b>{g.key}</b><small className="muted">{g.n} product{g.n !== 1 && 's'}</small></div></Link>))}</div>
    </>
  )
}

export function Customers({ customers }) {
  const [q, setQ] = useState('')
  const shown = customers.filter((c) => (c.name + c.email).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <h1 className="admh">Customers <small className="muted">({customers.length})</small></h1>
      <div className="toolbar"><input className="asearch" placeholder="Search customers…" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="tablewrap"><table className="atable"><thead><tr><th>Name</th><th>Email</th><th>Orders</th><th>Spent</th><th>Joined</th></tr></thead>
        <tbody>{shown.map((c) => <tr key={c.id}><td>{c.name} {c.role === 'admin' && <span className="pill2 ok">admin</span>}</td><td>{c.email}</td><td>{c.orders}</td><td>{rs(c.spent)}</td><td>{dt(c.created_at)}</td></tr>)}</tbody>
      </table></div>
    </>
  )
}