import { useMemo, useState } from 'react'
import { npr } from './AdminDash.jsx'
import { dt, StatusBadge } from './AdminPages.jsx'

const LABEL = { cod: 'Cash on delivery', esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank transfer' }

function Table({ head, rows, empty }) {
  if (!rows.length) return <p className="dempty">{empty}</p>
  return (
    <div className="dtable"><table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

function Stat({ label, value }) {
  return <div className="dkpi"><small>{label}</small><b>{value}</b></div>
}

function Page({ title, sub, stats, children }) {
  return (
    <>
      <h1 className="dh">{title}</h1>
      <p className="dsub">{sub}</p>
      <div className="dkpis">{stats.map(([l, v]) => <Stat key={l} label={l} value={v} />)}</div>
      <section className="dpanel">{children}</section>
    </>
  )
}

export function Payments({ orders }) {
  const live = orders.filter((o) => o.status !== 'cancelled')
  const by = useMemo(() => {
    const m = {}
    live.forEach((o) => { const k = o.payment; (m[k] ||= { n: 0, sum: 0 }); m[k].n++; m[k].sum += o.total })
    return m
  }, [orders])
  const [method, setMethod] = useState('')
  const shown = live.filter((o) => !method || o.payment === method)
  return (
    <Page title="Payments" sub="Payment method and amount for every active order. Online capture isn't connected, so only cash on delivery settles on delivery."
      stats={[['Active orders', live.length], ['Value', npr(live.reduce((a, o) => a + o.total, 0))], ['Cash on delivery', by.cod?.n || 0], ['Online / bank (pending)', live.length - (by.cod?.n || 0)]]}>
      <label className="fsel" style={{ maxWidth: 220, marginBottom: 12 }}><span>Method</span>
        <select value={method} onChange={(e) => setMethod(e.target.value)}><option value="">All methods</option>{Object.keys(LABEL).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}</select></label>
      <Table empty="No payments yet." head={['Order', 'Date', 'Customer', 'Method', 'Amount', 'Order status']}
        rows={shown.map((o) => [`#${o.id}`, dt(o.created_at), o.name, LABEL[o.payment] || o.payment, npr(o.total), <StatusBadge key="s" s={o.status} />])} />
    </Page>
  )
}

export function Refunds({ orders }) {
  const c = orders.filter((o) => o.status === 'cancelled')
  return (
    <Page title="Refunds" sub="Cancelled orders that may need money returned. Stock is restored automatically on cancel."
      stats={[['Cancelled orders', c.length], ['Value to review', npr(c.reduce((a, o) => a + o.total, 0))]]}>
      <Table empty="No cancelled orders." head={['Order', 'Date', 'Customer', 'Method', 'Amount']}
        rows={c.map((o) => [`#${o.id}`, dt(o.created_at), o.name, LABEL[o.payment] || o.payment, npr(o.total)])} />
    </Page>
  )
}

export function Shipping({ orders }) {
  const live = orders.filter((o) => o.status !== 'cancelled')
  const pending = live.filter((o) => ['pending', 'confirmed'].includes(o.status))
  const prov = useMemo(() => {
    const m = {}
    live.forEach((o) => { const k = o.province || 'Unspecified'; (m[k] ||= { n: 0, fee: 0 }); m[k].n++; m[k].fee += o.shipping || 0 })
    return Object.entries(m).sort((a, b) => b[1].n - a[1].n)
  }, [orders])
  return (
    <Page title="Shipping" sub="Orders waiting to ship and delivery volume by province. Delivery is free over Rs. 50,000."
      stats={[['Awaiting dispatch', pending.length], ['In transit', live.filter((o) => o.status === 'shipped').length], ['Delivered', live.filter((o) => o.status === 'delivered').length]]}>
      <h3 style={{ margin: '0 0 8px' }}>By province</h3>
      <Table empty="No orders yet." head={['Province', 'Orders', 'Delivery fees']} rows={prov.map(([p, v]) => [p, v.n, npr(v.fee)])} />
      <h3 style={{ margin: '18px 0 8px' }}>Ready to dispatch</h3>
      <Table empty="Nothing waiting." head={['Order', 'Customer', 'Phone', 'Address']} rows={pending.map((o) => [`#${o.id}`, o.name, o.phone, `${o.address}, ${o.city}`])} />
    </Page>
  )
}
