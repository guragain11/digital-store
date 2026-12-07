import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/ui.jsx'
import { useStats, delta, greet } from './AdminPages.jsx'

export const npr = (n) => 'NPR ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const short = (d) => d.slice(5)

export function Panel({ title, sub, children, table, className = '' }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className={'dpanel ' + className}>
      <header><h3>{title}</h3><p>{sub}</p></header>
      {asTable && table ? (
        <div className="dtable"><table><thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
      ) : children}
      {table && <button className="linkbtn" onClick={() => setAsTable(!asTable)} aria-pressed={asTable}>{asTable ? 'View as chart' : 'View data as a table'}</button>}
    </section>
  )
}

function Kpi({ label, value, icon, d, hint }) {
  return (
    <div className="dkpi">
      <div className="row between"><small>{label}</small><span className="dkico"><Icon n={icon} size={16} /></span></div>
      <b>{value}</b>
      {hint ? <small>{hint}</small> : d === null ? <small>— vs previous period</small> : <small className={d >= 0 ? 'pos' : 'neg'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}% vs previous period</small>}
    </div>
  )
}

export function AreaChart({ values, labels, fmt }) {
  const W = 720, H = 170, pad = 6
  const max = Math.max(1, ...values), step = (W - pad * 2) / Math.max(1, values.length - 1)
  const pts = values.map((v, i) => [pad + i * step, H - 22 - ((H - 40) * v) / max])
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  const [hover, setHover] = useState(null)
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => Math.round(t * (values.length - 1)))
  return (
    <div className="chartbox">
      <div className="chartnote" aria-live="polite">{hover !== null ? <><b>{fmt(values[hover])}</b> · {labels[hover]}</> : <span>Hover the chart for daily values</span>}</div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Net revenue trend, ${values.length} data points, from ${fmt(Math.min(...values))} to ${fmt(max)}`}
        onMouseLeave={() => setHover(null)} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - r.left) / r.width * W - pad) / step)))) }}>
        <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--viz1)" stopOpacity=".35" /><stop offset="1" stopColor="var(--viz1)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H - 22 - (H - 40) * g} y2={H - 22 - (H - 40) * g} className="gl" />)}
        <path d={`${line} L ${pts.at(-1)[0]} ${H - 22} L ${pts[0][0]} ${H - 22} Z`} fill="url(#ag)" />
        <path d={line} fill="none" stroke="var(--viz1)" strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && <><line x1={pts[hover][0]} x2={pts[hover][0]} y1="4" y2={H - 22} className="gl" /><circle cx={pts[hover][0]} cy={pts[hover][1]} r="4.5" fill="#fff" stroke="var(--viz1)" strokeWidth="2" /></>}
        {ticks.map((t) => <text key={t} x={Math.min(W - 24, Math.max(18, pts[t][0]))} y={H - 4} textAnchor="middle" className="ax">{labels[t]}</text>)}
      </svg>
    </div>
  )
}

export function LineChart({ series, labels }) {
  const W = 460, H = 190, pad = 22
  const all = series.flatMap((s) => s.values), max = Math.max(3, ...all), step = (W - pad * 2) / Math.max(1, labels.length - 1)
  const y = (v) => H - 24 - ((H - 44) * v) / max
  return (
    <div className="chartbox">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Orders, units sold and new customers per day">
        {[0, 1, 2, 3].map((g) => <g key={g}><line x1={pad} x2={W} y1={y((max * g) / 3)} y2={y((max * g) / 3)} className="gl" /><text x="0" y={y((max * g) / 3) + 3} className="ax">{Math.round((max * g) / 3)}</text></g>)}
        {series.map((s) => <path key={s.name} d={s.values.map((v, i) => (i ? 'L' : 'M') + (pad + i * step).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />)}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => { const i = Math.round(t * (labels.length - 1)); return <text key={t} x={pad + i * step} y={H - 6} textAnchor="middle" className="ax">{labels[i]}</text> })}
      </svg>
      <ul className="legend">{series.map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}</li>)}</ul>
    </div>
  )
}

export function HBars({ rows, fmt }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="hbars">{rows.map((r) => (
      <div key={r.label} className="hrow"><span title={r.label}>{r.label}</span><div className="htrack"><i style={{ width: (r.value / max) * 100 + '%' }} /></div><small>{fmt(r.value)}</small></div>
    ))}</div>
  )
}

const TILE = { Sudurpashchim: [0, 0], Karnali: [1, 0], Lumbini: [0, 1], Gandaki: [1, 1], Bagmati: [2, 1], Madhesh: [1, 2], Koshi: [2, 2] }
export function ProvinceMap({ data }) {
  const max = Math.max(1, ...Object.values(data))
  return (
    <div className="chartbox">
      <div className="pmap" role="img" aria-label="Orders by province across Nepal">
        {Object.entries(TILE).map(([p, [x, yy]]) => (
          <div key={p} className="ptile" style={{ gridColumn: x + 1, gridRow: yy + 1, background: `color-mix(in srgb, var(--viz1) ${data[p] ? 20 + (data[p] / max) * 80 : 0}%, #e4e4e7)`, color: data[p] / max > 0.55 ? '#fff' : 'var(--ink)' }}>
            <b>{data[p] || 0}</b><small>{p}</small>
          </div>
        ))}
      </div>
      <div className="scale"><span>Less</span><i /><span>More</span></div>
    </div>
  )
}

function Funnel({ rows }) {
  const max = Math.max(1, rows[0][1])
  return (
    <div className="funnel">{rows.map(([l, n], i) => (
      <div key={l} className="frow"><span>{l}</span><div className="ftrack"><i style={{ width: Math.max(4, (n / max) * 100) + '%', opacity: 1 - i * 0.14 }} /></div><b>{n}</b></div>
    ))}</div>
  )
}

const GROUPS = [
  ['Content', [['Pages', 'Edit CMS pages, sections and footer content', 'content/pages'], ['SEO', 'Manage meta titles, descriptions and links', 'seo'], ['Blog', 'Manage blog posts and articles', 'content/blog'], ['FAQs', 'Manage frequently asked questions', 'content/faqs']]],
  ['Ads & Banners', [['Banners', 'Create and schedule banner creatives', 'ads/banners'], ['Placements', 'Define the ad slots served across pages', 'ads/placements'], ['Campaigns', 'Group placements and flights into campaigns', 'ads/campaigns'], ['Banner Analytics', 'Impressions, clicks and performance', 'ads/analytics']]],
  ['Access', [['Users', 'View and manage end-user accounts', 'users'], ['Team', 'Manage admin team members', 'access/team'], ['Roles', 'Define roles and permission sets', 'access/roles']]],
  ['Support', [['Feedback', 'Review user feedback and bug reports', 'support/feedback']]],
  ['System', [['Settings', 'Manage runtime and integration configuration', 'settings'], ['Activity Log', 'Audit trail of all system activity', 'activity']]],
]

const ICONS = { Content: 'layers', 'Ads & Banners': 'tag', Access: 'users', Support: 'chat', System: 'dash' }

export default function Dashboard({ perms = ['*'], allow = () => true }) {
  const full = perms.includes('*'), canOrders = full || perms.includes('orders')
  const st = useStats(30)
  return (
    <>
      <section className="dwelcome">
        <div>
          <small className="ddate">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</small>
          <h1 className="dh">{greet()}</h1>
          <p className="dsub">Here's how Digital Store is doing. Manage products, orders and content from one place.</p>
        </div>
        <div className="dquick">
          {allow('products/new') && <Link to="/admin/products/new" className="pillbtn dark"><Icon n="plus" size={15} /> Add product</Link>}
          {allow('orders') && <Link to="/admin/orders" className="pillbtn"><Icon n="box" size={15} /> Orders</Link>}
          <a href="/" target="_blank" rel="noreferrer" className="pillbtn"><Icon n="store" size={15} /> View store</a>
        </div>
      </section>

      {!full && <p className="dsub rolenote">You're signed in with a limited role. You can use: {perms.length ? perms.map((p) => ({ catalog: 'Catalog', orders: 'Orders', content: 'Content', marketing: 'Marketing', customers: 'Customers', settings: 'Settings' })[p]).join(', ') : 'nothing yet — ask a full admin'}.</p>}
      {canOrders && <>
      <div className="dhead"><div><h2>Analytics</h2><p>Last 30 days, across the shop.</p></div><Link to="/admin/analytics" className="pillbtn">View full analytics <Icon n="arrow" size={14} /></Link></div>
      {st === null ? <div className="skel" /> : st === false ? <p className="aerr">Couldn't load analytics.</p> : (
        <>
          <div className="dkpis">
            <Kpi label="Net revenue" icon="card" value={npr(st.current.revenue)} d={delta(st.current.revenue, st.previous.revenue)} />
            <Kpi label="Orders" icon="cart" value={st.current.orders} d={delta(st.current.orders, st.previous.orders)} />
            <Kpi label="Average order value" icon="tag" value={npr(st.aov)} d={delta(st.aov, st.prevAov)} />
            <Kpi label="Checkout conversion" icon="chart" value={st.conversion + '%'} hint=" " />
          </div>
          <div className="dgrid2">
            <Panel title="Revenue trend" sub="Net revenue by day for the selected period." className="span2"
              table={{ head: ['Date', 'Net revenue'], rows: st.series.map((s) => [s.date, npr(s.revenue)]) }}>
              <AreaChart values={st.series.map((s) => s.revenue)} labels={st.series.map((s) => s.date)} fmt={npr} />
            </Panel>
            <Panel title="Top products" sub="By revenue, this period." table={{ head: ['Product', 'Units', 'Revenue'], rows: st.top.map((t) => [t.name, t.qty, npr(t.revenue)]) }}>
              {st.top.length ? <HBars rows={st.top.map((t) => ({ label: t.name, value: t.revenue }))} fmt={(v) => npr(v)} /> : <p className="dempty">No sales in this period yet.</p>}
            </Panel>
          </div>
          <div className="dgrid2 even">
            <Panel title="Volume" sub="Orders, units and new customers per day."
              table={{ head: ['Date', 'Orders', 'Units sold', 'New customers'], rows: st.series.map((s) => [s.date, s.orders, s.units, s.customers]) }}>
              <LineChart labels={st.series.map((s) => s.date)} series={[
                { name: 'Orders', color: 'var(--viz1)', values: st.series.map((s) => s.orders) },
                { name: 'Units sold', color: 'var(--viz2)', values: st.series.map((s) => s.units) },
                { name: 'New customers', color: 'var(--viz3)', values: st.series.map((s) => s.customers) }]} />
            </Panel>
            <Panel title="Orders by province" sub="Where orders are coming from." table={{ head: ['Province', 'Orders'], rows: Object.entries(st.provinces) }}>
              <ProvinceMap data={st.provinces} />
            </Panel>
            <Panel title="Step conversion" sub="Where customers drop out, stage to stage." table={{ head: ['Step', 'Conversion'], rows: st.steps.map(([l, v]) => [l, v + '%']) }}>
              <HBars rows={st.steps.map(([l, v]) => ({ label: l, value: v }))} fmt={(v) => v + '%'} />
            </Panel>
            <Panel title="Conversion funnel" sub="Cart to completed order." table={{ head: ['Stage', 'Count'], rows: st.funnel }}>
              <Funnel rows={st.funnel} />
              <p className="overall">Overall conversion: {st.conversion}%</p>
            </Panel>
          </div>
        </>
      )}
      </>}
      {GROUPS.map(([g, all]) => [g, all.filter(([, , to]) => allow(to))]).filter(([, items]) => items.length).map(([g, items]) => (
        <section key={g} className="shortgroup">
          <h4>{g}</h4>
          <div className="shortgrid">{items.map(([t, d, to]) => (
            <Link key={t} to={'/admin/' + to} className="shortcard"><span className="scico"><Icon n={ICONS[g] || 'layers'} size={18} /></span><span className="sctext"><b>{t}</b><span>{d}</span></span><Icon n="chevron" size={16} /></Link>
          ))}</div>
        </section>
      ))}
    </>
  )
}
