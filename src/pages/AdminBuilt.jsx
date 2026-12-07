import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { CATEGORIES } from '../data.js'
import { BackBtn, Toggle } from './AdminCatalog.jsx'
import { npr } from './AdminDash.jsx'
import { LivePill, Pill, RecordDialog, RecordPage, fmtDate, liveState, useRecords, windowText } from './AdminRecords.jsx'

const Two = ({ a, b }) => <><b className="cellmain">{a}</b>{b && <small className="cellsub">{b}</small>}</>
const LIVE_TABS = [['all', 'All'], ['active', 'Active'], ['scheduled', 'Scheduled'], ['expired', 'Expired'], ['paused', 'Paused']]
const liveFilter = (x, t) => t === 'all' || liveState(x)[0].toLowerCase() === t
const dates = [{ k: 'start', label: 'Starts', type: 'date', help: 'Leave empty to start now.' }, { k: 'end', label: 'Ends', type: 'date', help: 'Leave empty to run until you pause it.' }]
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const initials = (n = '') => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()
const d = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')

/* ---------- Catalog ---------- */
export function Categories({ products = [] }) {
  const counts = useMemo(() => { const m = {}; products.forEach((p) => { m[(p.category || '').toLowerCase()] = (m[(p.category || '').toLowerCase()] || 0) + 1 }); return m }, [products])
  const builtIn = CATEGORIES.map((c) => c.slug)
  return (
    <RecordPage kind="categories" title="Categories" noun="category" sub="Storefront categories. They appear in the shop menu and in the product form; hide one to remove it from the menu."
      fields={[{ k: 'name', label: 'Name', req: true, ph: 'e.g. Tablets' }, { k: 'slug', label: 'Slug', ph: 'Made from the name if left empty', help: 'Products use this as their category. Use an existing slug (like “camera”) to rename or hide a built-in category.' },
        { k: 'children', label: 'Subcategories', ph: 'iPad, Galaxy Tab, Accessories', help: 'Comma-separated. Shown in the menu dropdown.', wide: true }, { k: 'sort', label: 'Menu order', type: 'number', ph: '0' }, { k: 'visible', label: 'Show in the storefront menu', type: 'bool' }]}
      defaults={{ visible: true, sort: 0 }} toggleKey="visible" toggleLabel="Visible"
      search={(x) => x.name + ' ' + x.slug}
      cols={[['Name', (x) => <Two a={x.name} b={x.children} />], ['Slug', (x) => <span className="slugpill">{x.slug}</span>], ['Order', (x) => x.sort ?? 0],
        ['Products', (x) => <Link className="linkact" to={`/admin/products`}>{counts[x.slug] || 0}</Link>], ['Type', (x) => (builtIn.includes(x.slug) ? <Pill>Overrides built-in</Pill> : <Pill tone="ok">Custom</Pill>)]]}
      emptyTitle="No categories yet" emptyText="Create your first category, then add products to it.">
      {CATEGORIES.length > 0 && <section className="dpanel builtins"><h3>Built-in categories</h3><p className="dsub">Defined by the store. Create a category with the same slug to rename, reorder or hide one.</p>
        <div className="chips">{CATEGORIES.map((c) => <span key={c.slug} className="tag2">{c.name} · {counts[c.slug] || 0}</span>)}</div></section>}
    </RecordPage>
  )
}
export function Tags() {
  return (
    <RecordPage kind="tags" title="Tags" noun="tag" sub="Labels that group products across categories, like “Bestseller” or “Gift idea”."
      fields={[{ k: 'name', label: 'Name', req: true }, { k: 'slug', label: 'Slug', ph: 'Made from the name if left empty' }, { k: 'color', label: 'Colour', type: 'select', options: [['', 'Grey'], ['ok', 'Green'], ['low', 'Amber'], ['no', 'Red']] }, { k: 'description', label: 'Description', type: 'textarea', rows: 3, wide: true }]}
      search={(x) => x.name + ' ' + x.slug + ' ' + (x.description || '')}
      cols={[['Tag', (x) => <Pill tone={x.color}>{x.name}</Pill>], ['Slug', (x) => <span className="slugpill">{x.slug}</span>], ['Description', (x) => <span className="muted">{x.description || '—'}</span>]]}
      emptyTitle="No tags yet" emptyText="Create your first tag, like “Bestseller” or “New Arrival”." />
  )
}

/* ---------- Ads & banners ---------- */
const usePlacementOptions = () => { const { list } = useRecords('placements'); return [['home_hero', 'Homepage Hero Slider'], ['home_side', 'Homepage side cards (right of slider)'], ...(list || []).filter((p) => p.key !== 'home_hero' && p.key !== 'home_side').map((p) => [p.key, p.name])] }
export function Banners() {
  const opts = usePlacementOptions()
  return (
    <RecordPage kind="banners" title="Banners" back={false} noun="banner" sub="Slides for the homepage hero. With no live banners, the homepage shows a simple welcome block instead."
      fields={[{ k: 'title', label: 'Headline', req: true, ph: 'Galaxy S25 Ultra.' }, { k: 'kicker', label: 'Small label above the headline', ph: 'Now in stock' },
        { k: 'sub', label: 'Sub-headline', ph: 'Samsung AI · 8GB + 256GB' },
        { k: 'image', label: 'Product image URL', type: 'image', req: true, wide: true, ph: '/uploads/…webp', help: 'A product photo on a white or transparent background works best.' },
        { k: 'price', label: 'Price shown (NPR)', type: 'number', min: 0, help: 'Leave empty to use the linked product price.' }, { k: 'mrp', label: 'Old price (crossed out)', type: 'number', min: 0 },
        { k: 'theme', label: 'Background', type: 'select', options: [['lavender', 'Lavender'], ['sky', 'Sky blue'], ['mint', 'Mint'], ['peach', 'Peach'], ['sand', 'Sand'], ['night', 'Dark']] },
        { k: 'cta', label: 'Button text', ph: 'Shop now' }, { k: 'link', label: 'Button link', ph: '/sale or /search?q=JBL' },
        { k: 'placement', label: 'Placement', type: 'select', options: opts }, { k: 'sort', label: 'Order', type: 'number', ph: '0' }, ...dates, { k: 'active', label: 'Live', type: 'bool' }]}
      defaults={{ active: true, placement: 'home_hero', cta: 'Shop now', sort: 0 }} toggleKey="active" toggleLabel="Live"
      search={(x) => x.title + ' ' + (x.kicker || '')} tabs={LIVE_TABS} tabFilter={liveFilter}
      cols={[['Banner', (x) => <div className="row bancell"><img src={x.image} alt="" /><Two a={x.title} b={x.kicker} /></div>], ['Placement', (x) => opts.find((o) => o[0] === x.placement)?.[1] || x.placement], ['Window', (x) => windowText(x)], ['Status', (x) => <LivePill x={x} />]]}
      emptyTitle="No banners yet" emptyText="Create a banner to add a slide to the homepage." />
  )
}
export function Placements() {
  return (
    <RecordPage kind="placements" title="Placements" noun="placement" sub="Named slots where banners can appear. Pausing a placement hides every banner in it."
      fields={[{ k: 'name', label: 'Name', req: true }, { k: 'key', label: 'Key', req: true, ph: 'home_hero', help: 'Used by banners to target this slot.' }, { k: 'layout', label: 'Layout', type: 'select', options: [['Full Slider', 'Full slider'], ['Inline Card', 'Inline card'], ['Strip', 'Strip']] },
        { k: 'page', label: 'Page', ph: '/' }, { k: 'max', label: 'Max banners', type: 'number', min: 1 }, { k: 'dims', label: 'Dimensions', ph: '1600×600' }, { k: 'active', label: 'Active', type: 'bool' }]}
      defaults={{ active: true, layout: 'Inline Card', page: '/', max: 1 }} toggleKey="active"
      cols={[['Placement', (x) => <Two a={x.name} b={x.key} />], ['Layout', (x) => x.layout], ['Page', (x) => x.page], ['Max banners', (x) => x.max ?? '—'], ['Dimensions', (x) => x.dims || '—']]}
      emptyTitle="No placements" emptyText="Create a slot for banners." />
  )
}
export function Campaigns() {
  const opts = usePlacementOptions()
  return (
    <RecordPage kind="campaigns" title="Campaigns" noun="campaign" sub="Group banner activity into time-boxed marketing campaigns, with a budget and notes."
      fields={[{ k: 'name', label: 'Name', req: true, ph: 'Dashain Sale 2026' }, { k: 'placement', label: 'Main placement', type: 'select', options: [['', '— Any —'], ...opts] }, ...dates, { k: 'budget', label: 'Budget (NPR)', type: 'number', min: 0 }, { k: 'notes', label: 'Notes', type: 'textarea', wide: true }, { k: 'active', label: 'Active', type: 'bool' }]}
      defaults={{ active: true }} toggleKey="active" search={(x) => x.name + ' ' + (x.notes || '')} tabs={LIVE_TABS} tabFilter={liveFilter}
      cols={[['Campaign', (x) => <Two a={x.name} b={x.notes?.slice(0, 60)} />], ['Placement', (x) => opts.find((o) => o[0] === x.placement)?.[1] || 'Any'], ['Window', (x) => windowText(x)], ['Budget', (x) => (x.budget ? npr(x.budget) : '—')], ['Status', (x) => <LivePill x={x} />]]}
      emptyTitle="No campaigns yet" emptyText="Create a campaign to plan banners for a sale or season." />
  )
}
export function SpecialDeals() {
  return (
    <RecordPage kind="deals" title="Special Deals" back={false} noun="deal" sub="Percentage discounts on products, brands or categories. Live deals change the prices shoppers see and pay — the deal price is checked again on the server at checkout."
      fields={[{ k: 'name', label: 'Name', req: true, ph: 'JBL week' }, { k: 'percent', label: 'Discount %', type: 'number', req: true, min: 1, max: 90, step: 1 },
        { k: 'target', label: 'Applies to', type: 'select', options: [['brand', 'A brand'], ['category', 'A category'], ['product', 'One product'], ['all', 'Everything']] },
        { k: 'value', label: 'Which one', ph: 'JBL · camera · product slug', help: 'Brand name, category slug, or product slug/ID.', hide: (f) => f.target === 'all' }, ...dates, { k: 'active', label: 'Active', type: 'bool' }]}
      defaults={{ active: true, target: 'brand', percent: 10 }} toggleKey="active" search={(x) => x.name + ' ' + (x.value || '')} tabs={LIVE_TABS} tabFilter={liveFilter}
      cols={[['Deal', (x) => <Two a={x.name} b={`${x.percent}% off`} />], ['Targets', (x) => (x.target === 'all' ? 'Everything' : `${cap(x.target)}: ${x.value || '—'}`)], ['Window', (x) => windowText(x)], ['Status', (x) => <LivePill x={x} />]]}
      emptyTitle="No deals yet" emptyText="Create a deal to discount a brand, category or product for a while." />
  )
}
export function Coupons() {
  return (
    <RecordPage kind="promotions" title="Promotions" noun="promotion" sub="Coupon codes shoppers type at checkout, and automatic discounts applied to every qualifying cart."
      fields={[{ k: 'code', label: 'Code', req: true, ph: 'DASHAIN10', help: 'Letters, numbers, - and _. Shoppers type this at checkout.' },
        { k: 'auto', label: 'Apply automatically (no code needed)', type: 'bool' },
        { k: 'type', label: 'Discount type', type: 'select', options: [['percent', 'Percentage'], ['fixed', 'Fixed amount (NPR)']] }, { k: 'value', label: 'Amount', type: 'number', req: true, min: 1 },
        { k: 'min', label: 'Minimum order (NPR)', type: 'number', min: 0 }, { k: 'max_uses', label: 'Max uses', type: 'number', min: 0, help: 'Empty = unlimited.' }, ...dates, { k: 'active', label: 'Active', type: 'bool' }]}
      defaults={{ active: true, type: 'percent', auto: false }} toggleKey="active" search={(x) => x.code} tabs={LIVE_TABS} tabFilter={liveFilter}
      cols={[['Code', (x) => <Two a={<span className="slugpill">{x.code}</span>} b={x.auto ? 'Automatic' : 'Coupon code'} />], ['Discount', (x) => (x.type === 'fixed' ? npr(x.value) : `${x.value}%`)], ['Min. order', (x) => (x.min ? npr(x.min) : '—')],
        ['Used', (x) => `${x.used || 0}${x.max_uses ? ' / ' + x.max_uses : ''}`], ['Window', (x) => windowText(x)], ['Status', (x) => <LivePill x={x} />]]}
      emptyTitle="No promotions yet" emptyText="Create a coupon code or an automatic cart discount." />
  )
}
export function Newsletter() {
  return (
    <RecordPage kind="newsletter" title="Newsletter" back={false} noun="campaign" sub="Write and keep email campaigns. No email service is connected yet, so campaigns are saved as drafts — connect one in Settings before sending."
      fields={[{ k: 'subject', label: 'Subject', req: true, wide: true }, { k: 'audience', label: 'Audience', type: 'select', options: [['all', 'All customers'], ['buyers', 'Customers with orders'], ['new', 'New sign-ups']] },
        { k: 'status', label: 'Status', type: 'select', options: [['draft', 'Draft'], ['ready', 'Ready to send']] }, { k: 'body', label: 'Message', type: 'textarea', rows: 8, wide: true }]}
      defaults={{ status: 'draft', audience: 'all' }} search={(x) => x.subject}
      cols={[['Campaign', (x) => <Two a={x.subject} b={(x.body || '').slice(0, 70)} />], ['Audience', (x) => ({ all: 'All customers', buyers: 'Customers with orders', new: 'New sign-ups' })[x.audience] || '—'], ['Status', (x) => <Pill tone={x.status === 'ready' ? 'low' : ''}>{x.status === 'ready' ? 'Ready' : 'Draft'}</Pill>], ['Updated', (x) => d(x.updated_at)]]}
      emptyTitle="No campaigns yet" emptyText="Draft your first newsletter." />
  )
}
export function Emi() {
  const { list } = useRecords('emi_banks')
  const [tab, setTab] = useState('banks')
  const tenures = [...new Set((list || []).flatMap((b) => String(b.tenures || '').split(',').map((t) => t.trim()).filter(Boolean)))].sort((a, b) => a - b)
  return (
    <>
      <BackBtn />
      <div className="reftabs" role="tablist">{[['banks', 'Banks'], ['tenures', 'Tenures'], ['eligibility', 'Eligibility']].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>)}</div>
      {tab === 'banks' ? (
        <RecordPage kind="emi_banks" back={false} title="EMI Banks" noun="bank" sub="Participating banks, their interest rates and the repayment periods each offers."
          fields={[{ k: 'name', label: 'Bank', req: true, ph: 'Nabil Bank' }, { k: 'rate', label: 'Interest rate % per year', type: 'number', min: 0, help: '0 for 0% EMI.' }, { k: 'tenures', label: 'Tenures (months)', ph: '3, 6, 9, 12', help: 'Comma-separated.' }, { k: 'min', label: 'Minimum order (NPR)', type: 'number', min: 0 }, { k: 'active', label: 'Active', type: 'bool' }]}
          defaults={{ active: true, rate: 0, tenures: '3, 6, 12', min: 10000 }} toggleKey="active" search={(x) => x.name}
          cols={[['Bank', (x) => <b>{x.name}</b>], ['Rate', (x) => (x.rate ? `${x.rate}%` : <Pill tone="ok">0% EMI</Pill>)], ['Tenures', (x) => (x.tenures ? x.tenures + ' months' : '—')], ['Min. order', (x) => (x.min ? npr(x.min) : '—')]]}
          emptyTitle="No banks yet" emptyText="Add a participating bank to start offering EMI." />
      ) : tab === 'tenures' ? (
        <section className="dpanel"><h3>Tenures on offer</h3><p className="dsub">Combined from every active bank. Edit a bank to change its tenures.</p>
          {tenures.length ? <div className="chips">{tenures.map((t) => <span key={t} className="tag2">{t} months</span>)}</div> : <p className="muted">Add a bank first.</p>}</section>
      ) : (
        <section className="dpanel"><h3>Who can use EMI</h3><p className="dsub">An order qualifies when it meets a bank's minimum order amount.</p>
          <ul className="elist">{(list || []).filter((b) => b.active !== false).map((b) => <li key={b.id}><b>{b.name}</b> — orders from {npr(b.min || 0)}</li>)}{!(list || []).length && <li className="muted">Add a bank first.</li>}</ul></section>
      )}
    </>
  )
}

/* ---------- Content ---------- */
export function Navigation() {
  return (
    <RecordPage kind="nav" title="Navigation" noun="menu link" sub="Extra links added to the storefront header menu, after the categories."
      fields={[{ k: 'label', label: 'Label', req: true, ph: 'Gift Guide' }, { k: 'url', label: 'Link', req: true, ph: '/search?q=gift or https://…' }, { k: 'sort', label: 'Order', type: 'number', ph: '0' }, { k: 'active', label: 'Show in menu', type: 'bool' }]}
      defaults={{ active: true, sort: 0 }} toggleKey="active" toggleLabel="Shown"
      cols={[['Label', (x) => <b>{x.label}</b>], ['Link', (x) => <span className="slugpill">{x.url}</span>], ['Order', (x) => x.sort ?? 0]]}
      emptyTitle="No custom links yet" emptyText="Built-in items (All Products, categories, Brands, On Sale) are always shown. Add links to extend the menu." />
  )
}

/* ---------- Access ---------- */
const USER_FIELDS = [{ k: 'name', label: 'Full name', req: true }, { k: 'email', label: 'Email', type: 'email', req: true }, { k: 'phone', label: 'Phone', ph: '98XXXXXXXX' },
  { k: 'password', label: 'Temporary password', type: 'password', req: true, minLength: 8, help: 'At least 8 characters. Share it privately and ask them to change it.' },
  { k: 'role', label: 'Account type', type: 'select', options: [['customer', 'Customer'], ['admin', 'Team member (admin panel access)']] }]
function UserActions({ u, me, onChange, setErr, canTeam = true }) {
  const patch = async (body) => { try { onChange(await api('/admin/users/' + u.id, { method: 'PATCH', body })) } catch (e) { setErr(e.message) } }
  if (u.id === me) return <span className="muted">You</span>
  return (
    <div className="row">
      {canTeam && <button className="pillbtn" onClick={() => patch({ role: u.role === 'admin' ? 'customer' : 'admin' })}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>}
      {!canTeam && u.role === 'admin' ? <span className="muted">Team member</span> : null}
      <button className={'pillbtn' + (u.status === 'banned' ? '' : ' danger')} onClick={() => (u.status === 'banned' || window.confirm(`Suspend ${u.name}? They won't be able to sign in.`)) && patch({ status: u.status === 'banned' ? 'active' : 'banned' })}>{u.status === 'banned' ? 'Restore' : 'Suspend'}</button>
    </div>
  )
}
const meId = () => { try { return JSON.parse(localStorage.getItem('ns_user') || '{}').id } catch { return null } }
const roleField = (roles) => ({ k: 'role_id', label: 'Team role', type: 'select', options: [['', 'Full admin (everything)'], ...(roles || []).map((r) => [String(r.id), r.name])], help: 'Limits which parts of the admin panel they can use. Manage roles on the Roles page.' })
export function Users2({ customers = [], refresh, perms = ['*'] }) {
  const canTeam = perms.includes('*') || perms.includes('settings')
  const { list: roles } = useRecords(canTeam ? 'roles' : '')
  const [list, setList] = useState(null), [err, setErr] = useState(''), [add, setAdd] = useState(false), [q, setQ] = useState('')
  const all = list || customers
  const shown = all.filter((c) => (c.name + c.email + (c.phone || '')).toLowerCase().includes(q.toLowerCase()))
  const upd = (u) => setList(all.map((c) => (c.id === u.id ? { ...c, ...u } : c)))
  return (
    <>
      <div className="hcard row between wrap"><div><small className="kicker">Access</small><h1 className="dh">Users</h1><p className="dsub">Every customer and admin account. Suspended users can't sign in.</p></div>
        <button className="pillbtn dark" onClick={() => setAdd(true)}><Icon n="plus" size={15} /> New User</button></div>
      {err && <p className="aerr" role="alert">{err}</p>}
      <div className="rbar"><label className="fsel wide"><span className="caps">Search</span><div className="fsearch"><Icon n="search" size={16} /><input aria-label="Search users" placeholder="Name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} /></div></label></div>
      <section className="dpanel tpanel"><div className="dtable"><table><caption className="sr">Users</caption>
        <thead><tr><th>User</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Joined</th><th>Orders</th><th className="ract">Actions</th></tr></thead>
        <tbody>{shown.map((c) => <tr key={c.id}><td><div className="row"><span className="avatar sm">{initials(c.name)}</span><b>{c.name}</b></div></td><td>{c.email}</td><td>{c.phone || '—'}</td>
          <td>{c.role === 'admin' ? <Pill tone="low">Admin</Pill> : 'Customer'}</td><td>{c.status === 'banned' ? <Pill tone="no">Suspended</Pill> : <Pill tone="ok">Active</Pill>}</td><td>{d(c.created_at)}</td><td>{c.orders ?? 0}</td>
          <td className="ract">{!canTeam && c.role === 'admin' ? <span className="muted">Team member</span> : <UserActions u={c} me={meId()} onChange={upd} setErr={setErr} canTeam={canTeam} />}</td></tr>)}
          {!shown.length && <tr><td colSpan={8} className="dempty center">No users match.</td></tr>}</tbody></table></div>
        <p className="count">{shown.length} users</p></section>
      {add && <RecordDialog title="New user" fields={canTeam ? [...USER_FIELDS, { ...roleField(roles), hide: (f) => f.role !== 'admin' }] : USER_FIELDS.filter((f) => f.k !== 'role')} initial={{ role: 'customer', role_id: '' }} saveLabel="Create user" onClose={() => setAdd(false)}
        onSave={async (f) => { const u = await api('/admin/users', { method: 'POST', body: f }); setList([{ ...u, orders: 0 }, ...all]); setAdd(false); refresh?.() }} />}
    </>
  )
}
export function Team({ customers = [], refresh }) {
  const { list: roles } = useRecords('roles')
  const [list, setList] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('all'), [add, setAdd] = useState(false)
  const all = list || customers
  const team = all.filter((c) => c.role === 'admin')
  const shown = team.filter((c) => tab === 'all' || (tab === 'banned' ? c.status === 'banned' : c.status !== 'banned'))
  const upd = (u) => setList(all.map((c) => (c.id === u.id ? { ...c, ...u } : c)))
  return (
    <>
      <div className="hcard row between wrap"><div><small className="kicker">Access</small><h1 className="dh">Team</h1><p className="dsub">People with access to this panel. A full admin can use everything; give others a role to limit what they see and change.</p></div>
        <button className="pillbtn dark" onClick={() => setAdd(true)}><Icon n="plus" size={15} /> Add Team Member</button></div>
      {err && <p className="aerr" role="alert">{err}</p>}
      <div className="reftabs" role="tablist">{[['all', 'All'], ['active', 'Active'], ['banned', 'Suspended']].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>)}</div>
      <section className="dpanel tpanel"><div className="dtable"><table><caption className="sr">Team members</caption>
        <thead><tr><th>Member</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th className="ract">Actions</th></tr></thead>
        <tbody>{shown.map((c) => <tr key={c.id}><td><div className="row"><span className="avatar sm">{initials(c.name)}</span><b>{c.name}</b></div></td><td>{c.email}</td>
          <td>{c.id === meId() ? <span>{c.role_id ? roles?.find((r) => r.id === c.role_id)?.name || 'Role' : 'Full admin'} <small className="muted">(you)</small></span> : (
            <select className="inlinesel" aria-label={`Role of ${c.name}`} value={c.role_id ? String(c.role_id) : ''} onChange={async (e) => { try { upd(await api('/admin/users/' + c.id, { method: 'PATCH', body: { role_id: e.target.value || null } })) } catch (x) { setErr(x.message) } }}>
              <option value="">Full admin</option>{(roles || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>)}</td>
          <td>{c.status === 'banned' ? <Pill tone="no">Suspended</Pill> : <Pill tone="ok">Active</Pill>}</td><td>{d(c.created_at)}</td><td className="ract"><UserActions u={c} me={meId()} onChange={upd} setErr={setErr} /></td></tr>)}
          {!shown.length && <tr><td colSpan={6} className="dempty center">No team members here.</td></tr>}</tbody></table></div>
        <p className="count">Team members ({shown.length})</p></section>
      {add && <RecordDialog title="Add team member" saveLabel="Give admin access" onClose={() => setAdd(false)} initial={{}}
        fields={[{ k: 'email', label: 'Email of an existing account', type: 'email', req: true, help: 'To invite someone new, create their account on the Users page as a team member.' }, roleField(roles)]}
        onSave={async (f) => { const u = await api('/admin/team', { method: 'POST', body: f }); setList(all.some((c) => c.id === u.id) ? all.map((c) => (c.id === u.id ? { ...c, ...u } : c)) : [{ ...u, orders: 0 }, ...all]); setAdd(false); refresh?.() }} />}
    </>
  )
}
const PERMS = [['catalog', 'Catalog & products'], ['orders', 'Orders & payments'], ['content', 'Content & SEO'], ['marketing', 'Banners & promotions'], ['customers', 'Customers'], ['settings', 'Settings & system']]
export function Roles({ customers = [] }) {
  const members = (id) => customers.filter((c) => c.role === 'admin' && c.role_id === id).length
  return (
    <RecordPage kind="roles" title="Roles" back={false} kicker="System" noun="role" sub="Each role lists the parts of the admin panel its team members may use. Anything not ticked is hidden from them and blocked on the server."
      fields={[{ k: 'name', label: 'Name', req: true, ph: 'Content editor' }, { k: 'description', label: 'Description', type: 'textarea', rows: 3, wide: true }, { k: 'permissions', label: 'Can manage', type: 'multi', options: PERMS }]}
      defaults={{ permissions: [] }}
      cols={[['Role', (x) => <Two a={x.name} b={x.description} />], ['Members', (x) => members(x.id)], ['Can manage', (x) => (x.permissions?.length ? x.permissions.map((p) => PERMS.find((q) => q[0] === p)?.[1] || p).join(', ') : '—')], ['Updated', (x) => fmtDate(x.updated_at?.slice(0, 10))]]}
      emptyTitle="No custom roles yet" emptyText="Built-in roles: Admin (everything) and Customer (shop and see their own orders).">
      <section className="dpanel builtins"><h3>Built-in roles</h3><div className="chips"><span className="tag2 low">Full admin · everything in this panel</span><span className="tag2">Customer · shop, check out, see own orders</span></div></section>
    </RecordPage>
  )
}

/* ---------- Orders: manual order ---------- */
export function NewOrderButton({ products = [], onCreated }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(null)
  const [items, setItems] = useState([{ id: '', vid: '', qty: 1 }])
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const sellable = products.filter((p) => p.lifecycle !== 'archived')
  const start = () => { setF({ name: '', phone: '', email: '', city: '', address: '', province: 'Bagmati', pay: 'cod', coupon: '' }); setItems([{ id: '', vid: '', qty: 1 }]); setErr(''); setOpen(true) }
  const total = items.reduce((s, it) => { const p = sellable.find((x) => String(x.id) === String(it.id)); const v = p?.options?.find((o) => String(o.id) === String(it.vid)); return s + ((v || p)?.price || 0) * (+it.qty || 0) }, 0)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      const r = await api('/admin/orders', { method: 'POST', body: { ...f, items: items.filter((i) => i.id).map((i) => ({ id: +i.id, vid: i.vid ? +i.vid : undefined, qty: +i.qty })) } })
      setOpen(false); onCreated?.(r)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <button className="pillbtn dark" onClick={start}><Icon n="plus" size={15} /> New order</button>
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="New order" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form className="formbox modalbox wide rform" onSubmit={submit}>
            <div className="row between"><h3>New order</h3><button type="button" className="iconbtn" aria-label="Close" onClick={() => setOpen(false)}><Icon n="close" /></button></div>
            <p className="dsub">For phone or walk-in customers. Prices, deals and stock are checked on the server, the same as online checkout.</p>
            <div className="rfgrid">
              <label>Customer name<span className="req"> *</span><input required value={f.name} onChange={set('name')} /></label>
              <label>Phone<span className="req"> *</span><input required value={f.phone} onChange={set('phone')} /></label>
              <label>Email<input type="email" value={f.email} onChange={set('email')} /></label>
              <label>City<span className="req"> *</span><input required value={f.city} onChange={set('city')} /></label>
              <label className="rfwide">Address<span className="req"> *</span><input required value={f.address} onChange={set('address')} /></label>
              <label>Province<select value={f.province} onChange={set('province')}>{['Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'].map((p) => <option key={p}>{p}</option>)}</select></label>
              <label>Payment<select value={f.pay} onChange={set('pay')}><option value="cod">Cash on delivery</option><option value="esewa">eSewa</option><option value="khalti">Khalti</option><option value="bank">Bank transfer</option></select></label>
              <label>Coupon code<input value={f.coupon} onChange={set('coupon')} placeholder="Optional" /></label>
            </div>
            <fieldset className="oitems"><legend>Items</legend>
              {items.map((it, i) => {
                const p = sellable.find((x) => String(x.id) === String(it.id)), opts = p?.options || []
                const up = (k, v) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v, ...(k === 'id' ? { vid: '' } : {}) } : x)))
                return (
                  <div key={i} className="oitem">
                    <select aria-label={`Product ${i + 1}`} required value={it.id} onChange={(e) => up('id', e.target.value)}><option value="">Choose a product…</option>{sellable.map((x) => <option key={x.id} value={x.id} disabled={!x.stock}>{x.name}{x.stock ? '' : ' (out of stock)'}</option>)}</select>
                    {opts.length > 1 && <select aria-label={`Option for product ${i + 1}`} required value={it.vid} onChange={(e) => up('vid', e.target.value)}><option value="">Option…</option>{opts.map((o) => <option key={o.id} value={o.id} disabled={!o.stock}>{o.name} · {npr(o.price)}</option>)}</select>}
                    <input aria-label={`Quantity ${i + 1}`} type="number" min="1" max="20" value={it.qty} onChange={(e) => up('qty', e.target.value)} />
                    {items.length > 1 && <button type="button" className="iconbtn" aria-label={`Remove item ${i + 1}`} onClick={() => setItems(items.filter((_, j) => j !== i))}><Icon n="close" size={16} /></button>}
                  </div>
                )
              })}
              <button type="button" className="pillbtn" onClick={() => setItems([...items, { id: '', vid: '', qty: 1 }])}><Icon n="plus" size={14} /> Add item</button>
            </fieldset>
            <p className="ototal">Estimated subtotal: <b>{npr(total)}</b> <small className="muted">(final total with delivery and discounts is worked out when you create it)</small></p>
            {err && <p className="aerr" role="alert">{err}</p>}
            <div className="row between rfacts"><button className="pillbtn dark" disabled={busy}>{busy ? 'Creating…' : 'Create order'}</button></div>
          </form>
        </div>
      )}
    </>
  )
}
export { Toggle }
