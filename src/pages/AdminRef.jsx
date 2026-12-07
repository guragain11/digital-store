// Admin pages modelled on the reference dashboard: same headers, filters, tables and empty states.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, getToken } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { useStore } from '../store.jsx'
import { npr, AreaChart, LineChart, HBars, Panel } from './AdminDash.jsx'
import { BackBtn, Toggle } from './AdminCatalog.jsx'
import { STATUSES, useStats } from './AdminPages.jsx'
import { NewOrderButton } from './AdminBuilt.jsx'
export { Categories, Tags, Emi, Navigation, Banners, Placements, Campaigns, SpecialDeals, Coupons, Newsletter, Users2, Team, Roles } from './AdminBuilt.jsx'

/* ---------- shared scaffold ---------- */
const d = (s) => (s ? new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z')).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const PAY = { cod: 'CASH ON DELIVERY', esewa: 'ESEWA', khalti: 'KHALTI', bank: 'BANK TRANSFER' }
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const useLoad = (path, setErr) => {
  const [data, setData] = useState(null)
  const load = useCallback(() => api(path).then(setData).catch((e) => { setErr?.(e.message); setData([]) }), [path, setErr])
  useEffect(() => { load() }, [load])
  return [data, load]
}

export function RefPage({ title, sub, back = true, kicker, actions, children }) {
  return (
    <>
      {back && <BackBtn />}
      <div className="hcard row between wrap">
        <div>{kicker && <small className="kicker">{kicker}</small>}<h1 className="dh">{title}</h1>{sub && <p className="dsub">{sub}</p>}</div>
        {actions && <div className="row wrap">{actions}</div>}
      </div>
      {children}
    </>
  )
}
export function Empty({ title, text }) {
  return <section className="dpanel emptycard"><b>{title}</b><p>{text}</p></section>
}
function Sel({ label, value, onChange, options }) {
  return <label className="fsel"><span>{label}</span><select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option> })}</select></label>
}
function Search({ label = 'Search', value, onChange, placeholder }) {
  return <label className="fsel wide"><span className="caps">{label}</span><div className="fsearch"><Icon n="search" size={16} /><input placeholder={placeholder || label + '…'} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} /></div></label>
}
function Tabs({ tabs, value, onChange }) {
  return <div className="reftabs" role="tablist">{tabs.map((t) => { const [v, l] = Array.isArray(t) ? t : [t, t]; return <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button> })}</div>
}
export function Table({ caption, cols, rows, count, empty = 'No results.' }) {
  return (
    <section className="dpanel tpanel">
      <div className="dtable"><table>
        {caption && <caption className="sr">{caption}</caption>}
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows === null ? <tr><td colSpan={cols.length}><div className="skel" /></td></tr>
          : !rows.length ? <tr><td colSpan={cols.length} className="dempty center">{empty}</td></tr>
            : rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table></div>
      {count && <p className="count">{count}</p>}
    </section>
  )
}
const Two = ({ a, b }) => <><b className="cellmain">{a}</b>{b && <small className="cellsub">{b}</small>}</>
const Pill = ({ tone = '', children }) => <span className={'tag2 ' + tone}>{children}</span>
const csv = (name, rows) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click(); URL.revokeObjectURL(url)
}

/* ---------- Catalog ---------- */
function JobsPage({ title, sub, exportLabel, exportNote, importLabel, onExport, cols = ['Job', 'Status', 'Progress', 'Requested by', 'Actions'], extra }) {
  const { user } = useStore()
  const [jobs, setJobs] = useState([])
  const run = () => { const n = onExport(); setJobs([{ kind: 'Export', what: exportLabel, n, by: user?.email, at: new Date() }, ...jobs]) }
  return (
    <RefPage title={title} sub={sub}>
      <section className="dpanel psec"><h3 className="caps">Export {exportLabel.toLowerCase()}</h3>{exportNote && <p className="dsub">{exportNote}</p>}{extra}<button className="pillbtn dark" onClick={run}>Start export</button></section>
      <section className="dpanel psec"><h3 className="caps">Import {importLabel}</h3>
        <div className="dropzone disabled"><b>Import isn't available in this build</b><small>CSV — max 25 MB. Exports work; imports will report rows that fail validation per row.</small></div>
      </section>
      <Table caption={`${title} jobs`} cols={cols} count={`${jobs.length} job${jobs.length === 1 ? '' : 's'}`} empty="No jobs yet."
        rows={jobs.map((j) => [<Two key="j" a={j.kind} b={j.what} />, <Pill key="s" tone="ok">Completed</Pill>, `${j.n} / ${j.n} (100%)`, j.by, <span key="a" className="muted">Downloaded</span>])} />
    </RefPage>
  )
}
export function CatalogJobs({ products }) {
  return <JobsPage title="Import & export" sub="Bulk catalog jobs. Exports run in the background — you can leave this page and come back." exportLabel="Categories" importLabel="catalog data"
    onExport={() => { const cats = [...new Set(products.map((p) => p.category))]; csv('categories.csv', [['name', 'slug', 'displayOrder', 'isVisible'], ...cats.map((c) => [cap(c), c, 0, true])]); return cats.length }} />
}
export function ProductJobs({ products }) {
  return <JobsPage title="Product import & export" sub="Bulk product jobs with live progress." exportLabel="Products" exportNote="Runs in the background — you can leave this page." importLabel="products"
    onExport={() => { csv('products.csv', [['id', 'sku', 'name', 'brand', 'category', 'price', 'mrp', 'qty', 'lifecycle'], ...products.map((p) => [p.id, p.sku, p.name, p.brand, p.category, p.price, p.mrp ?? '', p.qty, p.lifecycle])]); return products.length }} />
}
export function InventoryJobs({ setErr }) {
  const [inv] = useLoad('/admin/inventory', setErr)
  const [st, setSt] = useState('all')
  return <JobsPage title="Inventory import & export" sub="Stock jobs run in the background. Narrow the filters if an export is rejected as too large." exportLabel="Stock status" importLabel="stock"
    extra={<Sel label="Export stock status" value={st} onChange={setSt} options={[['all', 'All statuses'], ['in', 'In stock'], ['out', 'Out of stock']]} />}
    onExport={() => { const rows = (inv || []).filter((v) => st === 'all' || (st === 'in' ? v.qty > 0 : v.qty <= 0)); csv('inventory.csv', [['sku', 'product', 'variant', 'on_hand', 'active'], ...rows.map((v) => [v.sku, v.product, v.variant, v.qty, v.active])]); return rows.length }} />
}

/* ---------- Inventory ---------- */
export function StockLevels({ setErr }) {
  const [inv] = useLoad('/admin/inventory', setErr)
  const [sort, setSort] = useState('recent'), [dir, setDir] = useState('desc')
  const rows = useMemo(() => {
    if (!inv) return null
    const by = { recent: (a, b) => a.id - b.id, name: (a, b) => a.product.localeCompare(b.product), qty: (a, b) => a.qty - b.qty }
    const r = [...inv].sort(by[sort]); return dir === 'desc' ? r.reverse() : r
  }, [inv, sort, dir])
  return (
    <RefPage title="Inventory" sub="Stock levels and reservations. Orders take stock straight away, so nothing sits reserved.">
      <div className="listbar two"><Sel label="Sort by" value={sort} onChange={setSort} options={[['recent', 'Recently updated'], ['name', 'Name'], ['qty', 'On hand']]} /><Sel label="Direction" value={dir} onChange={setDir} options={[['desc', 'Descending'], ['asc', 'Ascending']]} /></div>
      <Table caption="Inventory by product" cols={['Product / Variant', 'On hand', 'Reserved', 'Available', 'Status', 'Labels']} count={rows && `${rows.length} variants`}
        rows={rows && rows.map((v) => [<Link key="p" to={`/admin/products/${v.product_id}`} className="plainlink"><Two a={v.product} b={<>{v.variant}<br />SKU {v.sku || '—'}</>} /></Link>, v.qty, 0, v.qty,
          v.qty <= 0 ? <Pill key="s" tone="no">Out of stock</Pill> : v.qty <= 5 ? <Pill key="s" tone="low">Low stock</Pill> : <Pill key="s" tone="ok">In stock</Pill>,
          <Link key="l" className="linkact" to={`/admin/inventory/labels?sku=${encodeURIComponent(v.sku || '')}&id=${v.id}`}>Print labels</Link>])} />
    </RefPage>
  )
}
export function Labels({ setErr }) {
  const [inv] = useLoad('/admin/inventory', setErr)
  const [q, setQ] = useState(''), [queue, setQueue] = useState([]), [size, setSize] = useState('50x25')
  useEffect(() => {
    const id = +new URLSearchParams(location.search).get('id')
    if (id && inv) { const v = inv.find((x) => x.id === id); if (v) setQueue((qq) => (qq.some((x) => x.id === id) ? qq : [...qq, { ...v, copies: 1 }])) }
  }, [inv])
  const hits = q && inv ? inv.filter((v) => (v.product + v.sku).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  const total = queue.reduce((a, v) => a + v.copies, 0)
  return (
    <RefPage title="Barcode labels" sub="Print Code128 labels for variants. Prices are the regular selling price.">
      <div className="dgrid2 even">
        <section className="dpanel psec">
          <Search label="Search products" value={q} onChange={setQ} />
          {hits.map((v) => <button key={v.id} className="hitrow" onClick={() => { setQueue([...queue.filter((x) => x.id !== v.id), { ...v, copies: 1 }]); setQ('') }}><b>{v.product}</b><small>{v.variant} · {v.sku || 'no SKU'}</small></button>)}
          <h3 className="caps">Queue</h3>
          {!queue.length ? <p className="dsub">Nothing queued yet.</p> : queue.map((v) => (
            <div key={v.id} className="row between qrow"><span>{v.product}<small className="cellsub">{v.variant}</small></span>
              <div className="row"><input type="number" min="1" max="200" aria-label="Copies" value={v.copies} onChange={(e) => setQueue(queue.map((x) => (x.id === v.id ? { ...x, copies: Math.max(1, +e.target.value || 1) } : x)))} style={{ width: 80 }} /><button className="iconbtn" aria-label="Remove" onClick={() => setQueue(queue.filter((x) => x.id !== v.id))}>✕</button></div></div>))}
          <p className="dsub">{total} labels ready</p>
          <Sel label="Label size" value={size} onChange={setSize} options={[['50x25', '50 × 25 mm (default)'], ['38x25', '38 × 25 mm'], ['60x40', '60 × 40 mm']]} />
          <button className="pillbtn dark" disabled={!total} onClick={() => window.print()}>Print</button>
        </section>
        <section className="dpanel psec"><h3 className="caps">Preview</h3>
          {!queue.length ? <Empty title="No labels yet" text="Search for a product, or use Print labels from the inventory list." /> : (
            <div className={'labels s' + size}>{queue.flatMap((v) => Array.from({ length: Math.min(v.copies, 40) }, (_, i) => (
              <div key={v.id + '-' + i} className="lbl"><b>{v.product}</b><small>{v.variant}</small><code>{v.sku || 'NO-SKU'}</code><span>{npr(v.price)}</span></div>)))}</div>
          )}
        </section>
      </div>
    </RefPage>
  )
}

/* ---------- Orders & payments ---------- */
export function Orders2({ orders, products, refresh, setErr }) {
  const [list, setList] = useState(orders)
  useEffect(() => setList(orders), [orders])
  const [no, setNo] = useState(''), [qno, setQno] = useState(''), [st, setSt] = useState(''), [pm, setPm] = useState(''), [queue, setQueue] = useState('')
  const setStatus = async (id, status) => {
    try { await api('/admin/orders/' + id, { method: 'PATCH', body: { status } }); setList((l) => l.map((o) => (o.id === id ? { ...o, status } : o))) } catch (e) { setErr(e.message) }
  }
  const shown = list.filter((o) => (!qno || o.id.toLowerCase().includes(qno.toLowerCase())) && (!st || o.status === st) && (!pm || o.payment === pm)
    && (!queue || (queue === 'short' ? o.status === 'pending' : o.payment === 'cod' && o.status !== 'delivered' && o.status !== 'cancelled')))
  return (
    <RefPage title="Orders" sub="Search, review and move orders through fulfilment. Money — refunds and payment reconciliation — is handled from its own screens." actions={<NewOrderButton products={products} onCreated={() => refresh?.()} />}>
      <form className="dpanel filters3" onSubmit={(e) => { e.preventDefault(); setQno(no) }}>
        <label className="fsel"><span>Order number</span><div className="row"><input value={no} onChange={(e) => setNo(e.target.value)} placeholder="NS1234567" /><button className="pillbtn">Go</button></div></label>
        <Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], ...STATUSES.map((s) => [s, cap(s)])]} />
        <Sel label="Payment method" value={pm} onChange={setPm} options={[['', 'Any'], ...Object.entries(PAY).map(([k, v]) => [k, cap(v.toLowerCase())])]} />
        <Sel label="Channel" value="online" onChange={() => {}} options={[['online', 'Online store']]} />
      </form>
      <div className="queues"><small className="caps">Queues</small>{[['short', 'Short orders'], ['cod', 'COD not collected']].map(([k, l]) => <button key={k} className={'pillbtn' + (queue === k ? ' dark' : '')} onClick={() => setQueue(queue === k ? '' : k)}>{l}</button>)}</div>
      <Table caption="Orders" cols={['Order', 'Customer', 'Channel', 'Status', 'Payment', 'Total', 'Placed']} count={`${shown.length} orders`} empty="No orders match."
        rows={shown.map((o) => [<Two key="o" a={o.id} b={o.city} />, <Two key="c" a={o.name} b={o.phone} />, 'Online store',
          <select key="s" className="inlinesel" aria-label={`Status of ${o.id}`} value={o.status} onChange={(e) => setStatus(o.id, e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select>,
          PAY[o.payment] || o.payment, npr(o.total), d(o.created_at)])} />
    </RefPage>
  )
}
const payStatus = (o) => (o.status === 'cancelled' ? ['Voided', 'mute'] : o.payment !== 'cod' || o.status === 'delivered' ? (o.payment === 'cod' ? ['Succeeded', 'ok'] : ['Awaiting reconciliation', 'low']) : ['Pending', ''])
export function Payments2({ orders }) {
  const [st, setSt] = useState(''), [m, setM] = useState(''), [rec, setRec] = useState(false)
  const shown = orders.filter((o) => (!m || o.payment === m) && (!st || payStatus(o)[0] === st) && (!rec || payStatus(o)[0] === 'Awaiting reconciliation'))
  return (
    <RefPage title="Payments" sub="Every attempt to pay, and the reconciliation queue for money that moved without a sale being recorded.">
      <div className="listbar three"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], 'Succeeded', 'Pending', 'Awaiting reconciliation', 'Voided']} /><Sel label="Method" value={m} onChange={setM} options={[['', 'Any'], ...Object.entries(PAY).map(([k, v]) => [k, cap(v.toLowerCase())])]} />
        <label className="radio switchrow"><Toggle on={rec} onChange={setRec} label="Awaiting reconciliation" /> Awaiting reconciliation</label></div>
      <Table caption="Payments" cols={['Transaction', 'Method', 'Status', 'Amount', 'Created']} count={`${shown.length} payments`}
        rows={shown.map((o) => { const [s, t] = payStatus(o); return [<Two key="t" a={o.id} b="Attempt #1" />, PAY[o.payment] || o.payment, <Pill key="s" tone={t}>{s}</Pill>, npr(o.total), d(o.created_at)] })} />
    </RefPage>
  )
}
export function Refunds2({ orders }) {
  const [st, setSt] = useState(''), [sort, setSort] = useState('new')
  const rows = orders.filter((o) => o.status === 'cancelled' && o.payment !== 'cod')
  return (
    <RefPage title="Refunds" sub="The settlement queue — approve a request, refuse it, or record that the money actually moved. The amount has already been decided elsewhere; nothing here changes it.">
      <div className="listbar two"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], 'Requested', 'Approved', 'Settled', 'Refused']} /><Sel label="Sort" value={sort} onChange={setSort} options={[['new', 'Newest'], ['old', 'Oldest']]} /></div>
      {!rows.length ? <Empty title="Nothing in the queue" text="Refunds appear here once a prepaid order is cancelled, or a return is approved." />
        : <Table caption="Refunds" cols={['Order', 'Customer', 'Method', 'Amount', 'Status']} rows={(sort === 'old' ? [...rows].reverse() : rows).map((o) => [o.id, o.name, PAY[o.payment], npr(o.total), <Pill key="s" tone="low">Requested</Pill>])} count={`${rows.length} refunds`} />}
    </RefPage>
  )
}
export function Returns2() {
  const [st, setSt] = useState(''), [sort, setSort] = useState('new')
  return (
    <RefPage title="Returns" sub="The review queue — approve or refuse a request, confirm the goods arrived, and record what inspection decided.">
      <div className="listbar two"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], 'Requested', 'Approved', 'Received', 'Refused']} /><Sel label="Sort" value={sort} onChange={setSort} options={[['new', 'Newest'], ['old', 'Oldest']]} /></div>
      <Empty title="Nothing in the queue" text="Returns appear here once a customer requests one." />
    </RefPage>
  )
}
export function CheckoutSessions({ setErr }) {
  const [rows] = useLoad('/admin/sessions', setErr)
  const [st, setSt] = useState(''), [sort, setSort] = useState('new')
  const list = rows && rows.filter((s) => s.checkouts > 0).map((s) => ({ ...s, status: s.order_id ? 'Completed' : 'Abandoned' })).filter((s) => !st || s.status === st)
  return (
    <RefPage title="Checkout Sessions" sub="Purchase attempts, frozen at the instant a customer started checkout.">
      <div className="listbar two"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], 'Completed', 'Abandoned']} /><Sel label="Sort" value={sort} onChange={setSort} options={[['new', 'Newest'], ['old', 'Oldest']]} /></div>
      <Table caption="Checkout sessions" cols={['Session', 'Total', 'Status', 'Created', 'Actions']} count={list && `${list.length} sessions`}
        rows={list && (sort === 'old' ? [...list].reverse() : list).map((s) => [<Two key="s" a={s.sid.slice(0, 24)} b={s.order_id ? 'Order ' + s.order_id : 'No order'} />, s.total ? npr(s.total) : '—', <Pill key="t" tone={s.order_id ? 'ok' : 'mute'}>{s.status}</Pill>, d(s.created), <span key="a" className="muted">{s.order_id ? 'Paid — this session is closed.' : '—'}</span>])} />
    </RefPage>
  )
}
export function Carts({ setErr }) {
  const [rows] = useLoad('/admin/sessions', setErr)
  const [st, setSt] = useState(''), [days, setDays] = useState(''), [sort, setSort] = useState('last')
  const list = rows && rows.filter((s) => s.carts > 0).map((s) => ({ ...s, status: s.order_id ? 'Converted to order' : 'Active' }))
    .filter((s) => (!st || s.status === st) && (!days || (s.status === 'Active' && (Date.now() - new Date(s.last.replace(' ', 'T') + 'Z')) / 864e5 >= +days)))
  return (
    <RefPage title="Carts" sub="What customers have added to their basket. Read only — there is no support action here for editing what someone is about to buy.">
      <div className="listbar three"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], 'Active', 'Converted to order']} />
        <label className="fsel"><span>Untouched for (days) — combine with Active</span><input type="number" min="0" value={days} onChange={(e) => setDays(e.target.value)} /></label>
        <Sel label="Sort" value={sort} onChange={setSort} options={[['last', 'Last activity'], ['first', 'First activity']]} /></div>
      <Table caption="Customer carts" cols={['Customer', 'Adds to cart', 'Subtotal', 'Status', 'Last activity']} count={list && `${list.length} carts`}
        rows={list && (sort === 'first' ? [...list].reverse() : list).map((s) => [s.customer || 'Guest', s.carts, s.total ? npr(s.total) : '—', <Pill key="s" tone={s.order_id ? 'ok' : ''}>{s.status}</Pill>, d(s.last)])} />
    </RefPage>
  )
}

/* ---------- Commerce ---------- */
const PROVS = ['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim']
export function Shipping2({ setErr }) {
  const [rows, load] = useLoad('/admin/districts', setErr)
  const [q, setQ] = useState(''), [prov, setProv] = useState(''), [st, setSt] = useState(''), [pr, setPr] = useState(''), [page, setPage] = useState(1), [bulk, setBulk] = useState(null), [draft, setDraft] = useState({})
  const shown = (rows || []).filter((r) => (r.name + r.slug).toLowerCase().includes(q.toLowerCase()) && (!prov || r.province === prov) && (!st || (st === 'active' ? r.active : !r.active)) && (!pr || (pr === 'free' ? r.fee === 0 : r.fee > 0)))
  const PER = 20, pages = Math.max(1, Math.ceil(shown.length / PER)), slice = shown.slice((page - 1) * PER, page * PER)
  const save = async (r, patch) => { try { await api('/admin/districts/' + r.id, { method: 'PUT', body: { fee: r.fee, active: r.active, ...patch } }); setDraft(({ [r.id]: _, ...x }) => x); load() } catch (e) { setErr(e.message) } }
  const doBulk = async (e) => { e.preventDefault(); try { await api('/admin/districts/bulk', { method: 'POST', body: bulk }); setBulk(null); load() } catch (x) { setErr(x.message) } }
  const n = (f) => (rows || []).filter(f).length
  return (
    <RefPage title="Shipping" sub="Delivery coverage across all 77 districts of Nepal — set a fee or pause delivery to a district.">
      <div className="dkpis three">{[[n((r) => r.active), 'Serviceable'], [n((r) => !r.active), 'Paused'], [0, 'Unconfigured']].map(([v, l]) => <div key={l} className="dkpi"><b>{v}</b><small>{l}</small></div>)}</div>
      <div className="dpanel filters3"><Search value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Search districts…" /><Sel label="Province" value={prov} onChange={(v) => { setProv(v); setPage(1) }} options={[['', 'Any'], ...PROVS]} />
        <Sel label="Status" value={st} onChange={setSt} options={[['', 'Any'], ['active', 'Active'], ['paused', 'Paused']]} /><Sel label="Pricing" value={pr} onChange={setPr} options={[['', 'Any'], ['free', 'Free'], ['paid', 'Paid']]} />
        <button className="pillbtn dark" onClick={() => setBulk({ province: '', fee: 150 })}>Bulk update</button></div>
      {bulk && <form className="dpanel psec" onSubmit={doBulk}><h3 className="caps">Bulk update delivery fee</h3><div className="two"><Sel label="Province" value={bulk.province} onChange={(v) => setBulk({ ...bulk, province: v })} options={[['', 'All provinces'], ...PROVS]} /><label>Fee (NPR)<input type="number" min="0" value={bulk.fee} onChange={(e) => setBulk({ ...bulk, fee: e.target.value })} /></label></div><div className="row"><button className="pillbtn dark">Apply</button><button type="button" className="pillbtn" onClick={() => setBulk(null)}>Cancel</button></div></form>}
      <Table caption="Districts" cols={['District', 'Province', 'Delivery fee', 'Status', '']}
        rows={rows && slice.map((r) => [<Two key="d" a={r.name} b={r.slug} />, r.province,
          <div key="f" className="row"><span className="feeval">{npr(r.fee)}</span><input type="number" min="0" aria-label={`Fee for ${r.name}`} value={draft[r.id] ?? r.fee} onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })} style={{ width: 110 }} />{draft[r.id] !== undefined && <button className="pillbtn" onClick={() => save(r, { fee: +draft[r.id] })}>Save</button>}</div>,
          <Pill key="s" tone={r.active ? 'ok' : 'mute'}>{r.active ? 'Active' : 'Paused'}</Pill>, <button key="p" className="pillbtn" onClick={() => save(r, { active: r.active ? 0 : 1 })}>{r.active ? 'Pause' : 'Resume'}</button>])} />
      <footer className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}-{Math.min(page * PER, shown.length)} of {shown.length}</span><div className="row"><button className="pillbtn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="pillbtn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></footer>
      <p className="dsub" style={{ marginTop: 10 }}>Note: checkout still charges the storefront's flat delivery fee (free over Rs. 50,000). These district fees aren't applied to orders yet.</p>
    </RefPage>
  )
}
/* ---------- Content ---------- */
export function PageSeo({ setErr }) {
  const [f, setF] = useState(null), [msg, setMsg] = useState('')
  useEffect(() => { api('/admin/settings/site_seo').then((v) => setF({ site_name: '', favicon: '', google: '', description: '', ...v })).catch((e) => { setErr(e.message); setF({ site_name: '', favicon: '', google: '', description: '' }) }) }, [setErr])
  const save = async (e) => { e.preventDefault(); try { await api('/admin/settings/site_seo', { method: 'PUT', body: f }); setMsg('Saved') } catch (x) { setErr(x.message) } }
  if (!f) return <div className="skel" />
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setMsg('') }
  return (
    <RefPage title="Page SEO & Indexing" sub="Site-wide SEO defaults. Per-page titles and descriptions live under SEO.">
      <form className="dpanel pform" onSubmit={save}>
        <h3 className="caps">Site SEO defaults</h3>
        <label><span>Default meta description</span><textarea rows="3" value={f.description} onChange={set('description')} /><small className="muted">Used where a page has no description of its own.</small></label>
        <label><span>Site name</span><input value={f.site_name} onChange={set('site_name')} placeholder="Digital Store" /><small className="muted">Used in page titles and the social site name.</small></label>
        <label><span>Favicon URL</span><input value={f.favicon} onChange={set('favicon')} placeholder="/favicon.ico" /></label>
        <label><span>Google verification</span><input value={f.google} onChange={set('google')} placeholder="The token from Search Console" /></label>
        <div className="row formfoot">{msg && <span className="okmsg inline">{msg}</span>}<button className="pillbtn dark">Save</button></div>
        <small className="muted">Stored now; the storefront doesn't read these defaults yet.</small>
      </form>
    </RefPage>
  )
}
/* ---------- Ads & banners ---------- */
const PLACEMENTS = [['Homepage Hero Slider', 'home_hero', 'Full Slider', '/', 4, '—'], ['Homepage Category Tiles', 'home_categories', 'Inline Card', '/', 6, '—'], ['Homepage Deal Strip', 'home_deals', 'Inline Card', '/', 1, '—']]
export function BannerAnalytics() {
  const [tab, setTab] = useState('stats')
  return (
    <RefPage title="Banner Analytics" sub="Impressions, clicks, and CTR for banners across placements and campaigns.">
      <Tabs tabs={[['stats', 'Stats'], ['events', 'Events']]} value={tab} onChange={setTab} />
      <div className="dpanel filters3"><label className="fsel"><span>From</span><input type="date" /></label><label className="fsel"><span>To</span><input type="date" /></label><Sel label="Placement" value="" onChange={() => {}} options={[['', 'Any'], ...PLACEMENTS.map((p) => [p[1], p[0]])]} /><button className="pillbtn dark">Apply</button></div>
      <Empty title="No analytics data" text="No banner impressions or clicks recorded for this date range and filters." />
    </RefPage>
  )
}

/* ---------- Access ---------- */
const initials = (n) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()
/* ---------- Support ---------- */
export function Feedback({ setErr }) {
  const [rows, load] = useLoad('/admin/messages', setErr)
  const [tab, setTab] = useState('all'), [q, setQ] = useState(''), [open, setOpen] = useState(null)
  const list = (rows || []).filter((m) => (tab === 'all' || m.status === tab) && (m.name + ' ' + m.email + ' ' + m.body).toLowerCase().includes(q.toLowerCase()))
  const n = (st) => (rows || []).filter((m) => st === 'all' || m.status === st).length
  const act = async (fn) => { try { await fn(); load() } catch (e) { setErr?.(e.message) } }
  const mark = (m, status) => act(() => api('/admin/messages/' + m.id, { method: 'PUT', body: { status } }))
  const del = (m) => window.confirm(`Delete the message from ${m.name}? This can't be undone.`) && act(() => api('/admin/messages/' + m.id, { method: 'DELETE' }))
  return (
    <RefPage title="Feedback" sub="Messages sent from the storefront Contact page. Mark as reviewed or delete entries." back={false}>
      <Tabs tabs={[['all', `All (${n('all')})`], ['new', `New (${n('new')})`], ['reviewed', `Reviewed (${n('reviewed')})`]]} value={tab} onChange={setTab} />
      <div className="listbar"><Search label="Search messages" value={q} onChange={setQ} placeholder="Name, email or text…" /></div>
      {rows !== null && !list.length ? <Empty title="No feedback yet" text={rows.length ? 'No messages match your criteria.' : 'Messages sent from the Contact page will appear here.'} /> : (
        <Table caption="Contact messages" cols={['From', 'Message', 'Status', 'Received', 'Actions']} count={`${list.length} message${list.length !== 1 ? 's' : ''}`}
          rows={rows === null ? null : list.map((m) => [
            <Two key="f" a={m.name} b={<>{m.email}{m.phone && <> · {m.phone}</>}</>} />,
            <button key="m" className={'msgbody' + (open === m.id ? ' open' : '')} onClick={() => setOpen(open === m.id ? null : m.id)} aria-expanded={open === m.id} title={open === m.id ? 'Collapse' : 'Show full message'}>{m.body}</button>,
            <Pill key="s" tone={m.status === 'new' ? 'low' : 'ok'}>{m.status === 'new' ? 'New' : 'Reviewed'}</Pill>,
            d(m.created_at),
            <span key="a" className="rowacts">
              <a className="pillbtn" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message to Digital Store')}`}>Reply</a>
              {m.status === 'new' ? <button className="pillbtn dark" onClick={() => mark(m, 'reviewed')}>Mark reviewed</button> : <button className="pillbtn" onClick={() => mark(m, 'new')}>Mark new</button>}
              <button className="pillbtn danger" onClick={() => del(m)}>Delete</button>
            </span>,
          ])} />)}
    </RefPage>
  )
}
export function Reviews() {
  const [st, setSt] = useState(''), [sort, setSort] = useState('pending'), [rep, setRep] = useState(false)
  return (
    <RefPage title="Reviews" sub="The moderation queue. Approve what is fine, refuse or hide what is not — and say why.">
      <div className="listbar three"><Sel label="Status" value={st} onChange={setSt} options={[['', 'Any status'], 'Pending', 'Approved', 'Hidden']} /><Sel label="Sort" value={sort} onChange={setSort} options={[['pending', 'Oldest pending — drain the backlog'], ['new', 'Newest']]} /><label className="radio switchrow"><Toggle on={rep} onChange={setRep} label="Reported only" /> Reported only</label></div>
      <Empty title="Nothing to moderate" text="Reviews appear here as customers write them. Product reviews aren't collected on the storefront yet." />
    </RefPage>
  )
}
export function ReportedReviews() {
  const [tab, setTab] = useState('open')
  return <RefPage title="Reported reviews" sub="Reviews customers have flagged. Dismiss a report that is fine, or open the review to hide it."><Tabs tabs={['open', 'dismissed', 'actioned']} value={tab} onChange={setTab} /><Empty title="No reports" text="Nothing has been flagged with this status." /></RefPage>
}

/* ---------- System ---------- */
export function Settings({ setErr }) {
  const [env] = useLoad('/admin/env', setErr)
  const [tab, setTab] = useState('secret')
  const SECRET = ['JWT_SECRET', 'ADMIN_PASSWORD'], list = (env || []).filter((e) => (tab === 'secret' ? SECRET.includes(e.key) : !SECRET.includes(e.key)))
  return (
    <RefPage title="Settings" sub="Manage runtime environment variables and configuration keys." kicker="Configuration" back={false}>
      <Tabs tabs={[['secret', 'Secret keys'], ['runtime', 'Runtime / public keys']]} value={tab} onChange={setTab} />
      <section className="dpanel psec"><h3 className="caps">{tab === 'secret' ? 'Secret backend keys' : 'Runtime keys'}</h3>
        <p className="dsub">These are read from the server's environment when it starts. Values are never shown here; change them in the environment and restart the API.</p>
        {list.map((e) => <div key={e.key} className="envrow"><code>{e.key}</code>{SECRET.includes(e.key) && <Pill tone="low">Restart required</Pill>}<Pill tone={e.set ? 'ok' : 'mute'}>{e.set ? 'Set' : 'Using default'}</Pill></div>)}
      </section>
    </RefPage>
  )
}
export function Activity({ setErr }) {
  const [mod, setMod] = useState('')
  const [data] = useLoad('/admin/activity' + (mod ? '?module=' + mod : ''), setErr)
  const t = data?.total
  return (
    <RefPage title="Activity Log" sub="Track all admin actions across the platform." kicker="System" back={false}>
      <div className="dkpis">{[['Total actions', t?.c ?? '—'], ['Unique users', t?.u ?? '—'], ['Success / Failure', t ? `${t.ok || 0} / ${t.bad || 0}` : '—']].map(([l, v]) => <div key={l} className="dkpi"><small>{l}</small><b>{v}</b></div>)}
        <div className="dkpi"><small>Top actions</small>{(data?.top || []).slice(0, 3).map((x) => <span key={x.a} className="cellsub">{x.a} · {x.n}</span>)}</div></div>
      <div className="listbar two"><Sel label="Module" value={mod} onChange={setMod} options={[['', 'All modules'], 'products', 'orders', 'brands', 'series', 'variants', 'content', 'districts', 'backups', 'maintenance', 'upload']} /></div>
      <Table caption="Activity" cols={['ID', 'Action', 'Module', 'Status', 'User', 'When']} count={data?.rows && `${data.rows.length} shown`} empty="No admin actions recorded yet."
        rows={data && (data.rows || []).map((r) => [r.id, <code key="a">{r.method} {r.path}</code>, cap(r.module), <Pill key="s" tone={r.status < 400 ? 'ok' : 'no'}>{r.status < 400 ? 'SUCCESS' : 'FAILED ' + r.status}</Pill>, r.user_name || '—', d(r.created_at)])} />
    </RefPage>
  )
}
export function Maintenance({ setErr }) {
  const [m, setM] = useState(null)
  useEffect(() => { api('/admin/maintenance').then(setM).catch((e) => { setErr(e.message); setM({ on: false }) }) }, [setErr])
  const flip = async () => {
    if (!m.on && !window.confirm('Turn maintenance ON? Customers won’t be able to place orders until you turn it off.')) return
    try { setM(await api('/admin/maintenance', { method: 'PUT', body: { on: !m.on } })) } catch (e) { setErr(e.message) }
  }
  if (!m) return <div className="skel" />
  return (
    <RefPage title="Maintenance" sub="Site-wide kill switch for customer orders. The admin panel, health checks and logins stay reachable either way." back={false}>
      <section className={'dpanel psec maint' + (m.on ? ' on' : '')}>
        <div className="row between"><div><b className="cellmain">Maintenance {m.on ? 'ON' : 'OFF'}</b><p className="dsub">{m.on ? 'New orders are refused with a “try again shortly” message.' : 'Customer traffic is being served normally.'}</p></div><Toggle on={m.on} onChange={flip} label="Maintenance mode" /></div>
        {m.at && <dl className="kv"><div><dt>Changed at</dt><dd>{new Date(m.at).toLocaleString()}</dd></div><div><dt>Changed by</dt><dd>{m.by}</dd></div></dl>}
      </section>
    </RefPage>
  )
}
export function Backups({ setErr }) {
  const [rows, load] = useLoad('/admin/backups', setErr)
  const [busy, setBusy] = useState(false)
  const run = async () => { setBusy(true); try { await api('/admin/backups', { method: 'POST' }); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const download = async (n) => {
    const r = await fetch('/api/admin/backups/' + encodeURIComponent(n), { headers: { Authorization: 'Bearer ' + getToken() } })
    if (!r.ok) return setErr('Download failed')
    const url = URL.createObjectURL(await r.blob()); Object.assign(document.createElement('a'), { href: url, download: n }).click(); URL.revokeObjectURL(url)
  }
  const del = async (n) => { if (!window.confirm(`Delete ${n}? This can't be undone.`)) return; try { await api('/admin/backups/' + encodeURIComponent(n), { method: 'DELETE' }); load() } catch (e) { setErr(e.message) } }
  return (
    <RefPage title="Backups" sub="Database snapshots of this deployment. Uploaded images aren't included — a backup restores rows, not the files they reference."
      actions={<><Link className="pillbtn" to="/admin/system/backups/keys">Backup key</Link><button className="pillbtn dark" disabled={busy} onClick={run}>{busy ? 'Running…' : 'Run now'}</button></>}>
      <Table caption="Database backups" cols={['Backup', 'Status', 'Includes', 'Size', 'Created', 'Actions']} count={rows && `${rows.length} backups`} empty="No backups yet. Run one now."
        rows={rows && rows.map((b) => [<Two key="b" a="Manual" b={b.name} />, <Pill key="s" tone="ok">Completed</Pill>, 'Database only', (b.size / 1048576).toFixed(1) + ' MB', new Date(b.created).toLocaleString(),
          <div key="a" className="row"><button className="pillbtn" onClick={() => download(b.name)}>Download database</button><button className="pillbtn danger" onClick={() => del(b.name)}>Delete</button></div>])} />
      <p className="dsub" style={{ marginTop: 10 }}>To restore, stop the API and replace <code>server/store.db</code> with a downloaded backup.</p>
    </RefPage>
  )
}
export const BackupKey = () => (
  <RefPage title="Backup signing key" sub="The key that decides whether a backup archive can be verified and restored.">
    <section className="dpanel psec"><h3 className="caps">Current key</h3><b>No key</b><p className="dsub">Backups in this build are plain SQLite snapshots and aren't signed. Keep downloaded backups somewhere private — they contain customer data and password hashes.</p></section>
  </RefPage>
)
export function Profile() {
  const { user, logout } = useStore()
  const nav = useNavigate()
  const [f, setF] = useState({ current: '', next: '', confirm: '' }), [msg, setMsg] = useState(''), [err, setErr2] = useState('')
  const submit = async (e) => {
    e.preventDefault(); setMsg(''); setErr2('')
    if (f.next !== f.confirm) return setErr2('The new passwords don’t match')
    try { await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } }); setMsg('Password changed'); setF({ current: '', next: '', confirm: '' }) } catch (x) { setErr2(x.message) }
  }
  return (
    <RefPage title="My Profile">
      <section className="dpanel psec"><h3 className="caps">Account</h3><div className="row"><span className="avatar">{initials(user.name)}</span><div><b className="cellmain">{user.name}</b><small className="cellsub">{user.role}</small></div></div><dl className="kv"><div><dt>Email</dt><dd>{user.email}</dd></div></dl></section>
      <form className="dpanel psec" onSubmit={submit}><h3 className="caps">Change password</h3>
        <label><span>Current Password</span><input type="password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></label>
        <label><span>New Password</span><input type="password" autoComplete="new-password" required minLength="8" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></label>
        <label><span>Confirm Password</span><input type="password" autoComplete="new-password" required value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></label>
        {err && <p role="alert" className="aerr">{err}</p>}{msg && <p role="status" className="okmsg">{msg}</p>}
        <button className="pillbtn dark">Change Password</button></form>
      <section className="dpanel psec"><h3 className="caps">Session</h3><div className="row between"><div><b>Sign out</b><p className="dsub">End your current session on this device.</p></div><button className="pillbtn danger" onClick={() => { logout(); nav('/login') }}>Sign Out</button></div></section>
    </RefPage>
  )
}

/* ---------- Analytics ---------- */
export function Analytics2({ orders }) {
  const [tab, setTab] = useState('overview'), [sub, setSub] = useState('channels'), [days, setDays] = useState(30)
  const st = useStats(days), month = useStats(31)
  const today = new Date().toISOString().slice(0, 10), yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10)
  const sum = (s, f) => (s?.series || []).filter(f).reduce((a, x) => a + x.revenue, 0)
  const now = new Date(), dow = (now.getUTCDay() + 6) % 7, weekStart = new Date(Date.now() - dow * 864e5).toISOString().slice(0, 10), monthStart = today.slice(0, 8) + '01'
  const live = orders.filter((o) => o.status !== 'cancelled')
  const byPay = Object.entries(live.reduce((m, o) => ((m[o.payment] = (m[o.payment] || 0) + o.total), m), {})).map(([k, v]) => ({ label: cap((PAY[k] || k).toLowerCase()), value: v }))
  const t = sum(month, (x) => x.date === today), y = sum(month, (x) => x.date === yest)
  return (
    <RefPage title="Analytics" sub="Sales, customers and operations across the shop.">
      <Tabs tabs={[['overview', 'Overview'], ['reports', 'Reports'], ['exports', 'Exports'], ['sync', 'Sync']]} value={tab} onChange={setTab} />
      {tab !== 'overview' ? <Empty title={tab === 'exports' ? 'Use the job pages' : 'Not available yet'} text={tab === 'exports' ? 'Product, catalog and inventory exports live under their own Jobs pages.' : 'Only the overview is built in this version.'} /> : (
        <>
          <div className="listbar two"><Sel label="Period" value={String(days)} onChange={(v) => setDays(+v)} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} /><Sel label="Channel" value="all" onChange={() => {}} options={[['all', 'All channels']]} /></div>
          <div className="dkpis three">
            <div className="dkpi"><small>Today's revenue</small><b>{npr(t)}</b><small>{y ? `${t >= y ? '▲' : '▼'} vs yesterday` : '— vs yesterday'}</small></div>
            <div className="dkpi"><small>Week to date</small><b>{npr(sum(month, (x) => x.date >= weekStart))}</b></div>
            <div className="dkpi"><small>Month to date</small><b>{npr(sum(month, (x) => x.date >= monthStart))}</b></div>
          </div>
          {!st ? <div className="skel" /> : (
            <div className="dgrid2 even">
              <Panel title="Revenue trend" sub="Net revenue by day, over the selected period." table={{ head: ['Date', 'Net revenue'], rows: st.series.map((s) => [s.date, npr(s.revenue)]) }}><AreaChart values={st.series.map((s) => s.revenue)} labels={st.series.map((s) => s.date)} fmt={npr} /></Panel>
              <Panel title="Volume" sub="Orders, units and new customers per day." table={{ head: ['Date', 'Orders', 'Units', 'New customers'], rows: st.series.map((s) => [s.date, s.orders, s.units, s.customers]) }}>
                <LineChart labels={st.series.map((s) => s.date)} series={[{ name: 'Orders', color: 'var(--viz1)', values: st.series.map((s) => s.orders) }, { name: 'Units sold', color: 'var(--viz2)', values: st.series.map((s) => s.units) }, { name: 'New customers', color: 'var(--viz3)', values: st.series.map((s) => s.customers) }]} /></Panel>
            </div>)}
          <Tabs tabs={[['channels', 'Channels'], ['geo', 'Geography'], ['pay', 'Payment methods'], ['reviews', 'Reviews']]} value={sub} onChange={setSub} />
          <div className="dgrid2 even">
            {sub === 'channels' && <Panel title="Channels" sub="Net revenue by sales channel." table={{ head: ['Channel', 'Revenue'], rows: [['Online', npr(live.reduce((a, o) => a + o.total, 0))]] }}><HBars rows={[{ label: 'Online', value: live.reduce((a, o) => a + o.total, 0) }]} fmt={npr} /></Panel>}
            {sub === 'geo' && st && <Panel title="Geography" sub="Orders by province." table={{ head: ['Province', 'Orders'], rows: Object.entries(st.provinces) }}><HBars rows={Object.entries(st.provinces).map(([k, v]) => ({ label: k, value: v }))} fmt={(v) => v} /></Panel>}
            {sub === 'pay' && <Panel title="Payment methods" sub="Net revenue by payment method." table={{ head: ['Method', 'Revenue'], rows: byPay.map((r) => [r.label, npr(r.value)]) }}>{byPay.length ? <HBars rows={byPay} fmt={npr} /> : <p className="dempty">No orders yet.</p>}</Panel>}
            {sub === 'reviews' && <Empty title="No reviews yet" text="Product reviews aren't collected on the storefront yet." />}
          </div>
        </>
      )}
    </RefPage>
  )
}
