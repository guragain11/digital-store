import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { BackBtn } from './AdminCatalog.jsx'
import { npr } from './AdminDash.jsx'
import { Pill } from './AdminRecords.jsx'

/* Inventory: stock levels, adjustments, receiving, stocktakes, movement history,
   CSV import/export and Code128 barcode labels. Server: /api/admin/inventory*. */

export const REASONS = {
  received: ['Received from supplier', 'ok'], returned: ['Customer return', 'ok'], correction: ['Correction', ''], stocktake: ['Stocktake count', ''],
  damaged: ['Damaged', 'no'], lost: ['Lost / stolen', 'no'], transfer: ['Transfer', ''], sale: ['Sale', 'low'], cancelled: ['Order cancelled', 'ok'],
  reinstated: ['Order reinstated', 'low'], opening: ['Opening stock', ''],
}
const ADD_REASONS = ['received', 'returned', 'correction', 'transfer']
const REMOVE_REASONS = ['damaged', 'lost', 'correction', 'transfer']
const SET_REASONS = ['stocktake', 'correction']

export function useInventory() {
  const [inv, setInv] = useState(null), [err, setErr] = useState('')
  const load = useCallback(() => api('/admin/inventory').then((r) => { setInv(r); setErr('') }).catch((e) => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  return { inv, setInv, err, setErr, load }
}
export const status = (v) => (!v.active ? ['Inactive', 'mute'] : v.qty <= 0 ? ['Out of stock', 'no'] : v.qty <= (v.low_at ?? 5) ? ['Low stock', 'low'] : ['In stock', 'ok'])
const fmtWhen = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z').toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—')
const label = (v) => (v.nvariants > 1 ? `${v.product} — ${v.variant}` : v.product)
const csvDownload = (name, rows) => {
  const esc = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((x) => x.trim() !== ''))
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); document.body.classList.add('sheet-open')
    return () => { window.removeEventListener('keydown', k); document.body.classList.remove('sheet-open') }
  }, [onClose])
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'formbox modalbox rform' + (wide ? ' wide' : '')}>
        <div className="row between"><h3>{title}</h3><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon n="close" /></button></div>
        {children}
      </div>
    </div>
  )
}

/* ---------- Adjust one item ---------- */
function AdjustDialog({ v, onClose, onDone }) {
  const [mode, setMode] = useState('add'), [qty, setQty] = useState(''), [reason, setReason] = useState('received'), [note, setNote] = useState(''), [ref, setRef] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const opts = mode === 'add' ? ADD_REASONS : mode === 'remove' ? REMOVE_REASONS : SET_REASONS
  useEffect(() => { if (!opts.includes(reason)) setReason(opts[0]) }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.max(0, Math.floor(+qty) || 0)
  const after = mode === 'set' ? n : mode === 'add' ? v.qty + n : v.qty - n
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api('/admin/inventory/adjust', { method: 'POST', body: { variant_id: v.id, mode, qty: n, reason, note, ref } }); onDone() } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (
    <Modal title="Adjust stock" onClose={onClose}>
      <form onSubmit={submit} className="invform">
        <div className="invitem"><b>{label(v)}</b><small>SKU {v.sku || '—'}{v.location ? ` · ${v.location}` : ''}</small><span>On hand now: <b>{v.qty}</b></span></div>
        <div className="seg" role="radiogroup" aria-label="Type of change">
          {[['add', 'Add'], ['remove', 'Remove'], ['set', 'Set to']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}
        </div>
        <div className="rfgrid">
          <label>{mode === 'set' ? 'Counted quantity' : 'Quantity'}<span className="req"> *</span><input type="number" min={mode === 'set' ? 0 : 1} max="1000000" required autoFocus value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <label>Reason<span className="req"> *</span><select value={reason} onChange={(e) => setReason(e.target.value)}>{opts.map((r) => <option key={r} value={r}>{REASONS[r][0]}</option>)}</select></label>
          <label>Reference<input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Invoice or PO number" /></label>
          <label>Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></label>
        </div>
        <p className={'invafter' + (after < 0 ? ' bad' : '')}>{qty === '' ? 'Enter a quantity to see the result.' : after < 0 ? `That would leave ${after}. You can't remove more than is on hand.` : <>New on-hand quantity: <b>{v.qty}</b> → <b>{after}</b> ({after - v.qty >= 0 ? '+' : ''}{after - v.qty})</>}</p>
        {err && <p className="aerr" role="alert">{err}</p>}
        <div className="row between rfacts"><button className="pillbtn dark" disabled={busy || qty === '' || after < 0 || (mode !== 'set' && n === 0)}>{busy ? 'Saving…' : 'Save change'}</button><Link className="linkact" to={`/admin/inventory/history?variant=${v.id}`} onClick={onClose}>View history</Link></div>
      </form>
    </Modal>
  )
}

/* ---------- Item settings: SKU, reorder level, cost, location ---------- */
function SettingsDialog({ v, onClose, onDone }) {
  const [f, setF] = useState({ sku: v.sku || '', low_at: v.low_at ?? 5, cost: v.cost ?? '', location: v.location || '' })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const margin = f.cost !== '' && v.price ? Math.round(((v.price - +f.cost) / v.price) * 100) : null
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await api('/admin/inventory/' + v.id, { method: 'PATCH', body: f }); onDone() } catch (x) { setErr(x.message); setBusy(false) } }
  return (
    <Modal title="Stock settings" onClose={onClose}>
      <form onSubmit={submit} className="invform">
        <div className="invitem"><b>{label(v)}</b><small>Selling price {npr(v.price)}</small></div>
        <div className="rfgrid">
          <label>SKU<input value={f.sku} onChange={set('sku')} placeholder="e.g. JBL-FLIP7-BLK" /><small className="muted">Printed on barcode labels and used for CSV imports.</small></label>
          <label>Shelf / location<input value={f.location} onChange={set('location')} placeholder="e.g. A2-03" /></label>
          <label>Low-stock alert at<input type="number" min="0" value={f.low_at} onChange={set('low_at')} /><small className="muted">Marked “Low stock” at or below this.</small></label>
          <label>Cost price (NPR)<input type="number" min="0" value={f.cost} onChange={set('cost')} placeholder="What you pay per unit" />{margin !== null && <small className={margin < 0 ? 'neg' : 'muted'}>Margin {margin}%</small>}</label>
        </div>
        {err && <p className="aerr" role="alert">{err}</p>}
        <div className="row between rfacts"><button className="pillbtn dark" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </Modal>
  )
}

/* ---------- Receive a delivery / stocktake (many lines) ---------- */
function BulkDialog({ inv, mode, preset = [], onClose, onDone }) {
  const [lines, setLines] = useState(preset.length ? preset.map((v) => ({ id: v.id, qty: mode === 'set' ? String(v.qty) : '' })) : [])
  const [q, setQ] = useState(''), [ref, setRef] = useState(''), [note, setNote] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const byId = useMemo(() => Object.fromEntries(inv.map((v) => [v.id, v])), [inv])
  const hits = q ? inv.filter((v) => !lines.some((l) => l.id === v.id) && (v.product + ' ' + v.variant + ' ' + (v.sku || '')).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  const add = (v) => { setLines([...lines, { id: v.id, qty: mode === 'set' ? String(v.qty) : '' }]); setQ('') }
  const units = lines.reduce((s, l) => s + (Math.floor(+l.qty) || 0), 0)
  const value = lines.reduce((s, l) => s + (Math.floor(+l.qty) || 0) * (byId[l.id]?.cost || 0), 0)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      await api('/admin/inventory/bulk', { method: 'POST', body: { mode, reason: mode === 'set' ? 'stocktake' : 'received', ref, note, items: lines.filter((l) => l.qty !== '').map((l) => ({ variant_id: l.id, qty: +l.qty })) } })
      onDone()
    } catch (x) { setErr(x.message + (x.data?.failed ? '' : '')); setBusy(false) }
  }
  return (
    <Modal wide title={mode === 'set' ? 'Stocktake' : 'Receive stock'} onClose={onClose}>
      <form onSubmit={submit} className="invform">
        <p className="dsub">{mode === 'set' ? 'Enter what you physically counted. Each item is set to that number and the difference is recorded.' : 'Add the items and quantities from a supplier delivery. Stock goes up by these amounts.'}</p>
        <div className="rfgrid">
          <label>{mode === 'set' ? 'Count reference' : 'Supplier invoice / PO'}<input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={mode === 'set' ? 'e.g. Dec 2026 count' : 'e.g. INV-2041'} /></label>
          <label>Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></label>
        </div>
        <label className="fsel wide"><span className="caps">Add an item</span><div className="fsearch"><Icon n="search" size={16} /><input aria-label="Search items to add" placeholder="Product name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); hits[0] && add(hits[0]) } }} /></div></label>
        {hits.length > 0 && <div className="hitlist">{hits.map((v) => <button type="button" key={v.id} className="hitrow" onClick={() => add(v)}><b>{label(v)}</b><small>{v.sku || 'no SKU'} · {v.qty} on hand</small></button>)}</div>}
        <div className="dtable"><table className="bulktable">
          <thead><tr><th>Item</th><th>On hand</th><th>{mode === 'set' ? 'Counted' : 'Receiving'}</th><th>{mode === 'set' ? 'Difference' : 'After'}</th><th /></tr></thead>
          <tbody>{lines.map((l, i) => { const v = byId[l.id]; if (!v) return null; const n = Math.floor(+l.qty) || 0; const after = mode === 'set' ? n : v.qty + n; return (
            <tr key={l.id}><td><b className="cellmain">{label(v)}</b><small className="cellsub">{v.sku || 'no SKU'}</small></td><td>{v.qty}</td>
              <td><input aria-label={`Quantity for ${label(v)}`} type="number" min="0" value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} /></td>
              <td>{l.qty === '' ? '—' : mode === 'set' ? <span className={after - v.qty < 0 ? 'neg' : after - v.qty > 0 ? 'pos' : ''}>{after - v.qty > 0 ? '+' : ''}{after - v.qty}</span> : after}</td>
              <td><button type="button" className="iconbtn" aria-label={`Remove ${label(v)}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Icon n="close" size={15} /></button></td></tr>) })}
            {!lines.length && <tr><td colSpan={5} className="dempty center">Search above to add items.</td></tr>}</tbody>
        </table></div>
        {mode !== 'set' && lines.length > 0 && <p className="dsub">{units} units{value ? ` · ${npr(value)} at cost` : ''}</p>}
        {err && <p className="aerr" role="alert">{err}</p>}
        <div className="row between rfacts"><button className="pillbtn dark" disabled={busy || !lines.some((l) => l.qty !== '')}>{busy ? 'Saving…' : mode === 'set' ? 'Apply count' : 'Receive stock'}</button></div>
      </form>
    </Modal>
  )
}

/* ---------- Stock levels ---------- */
export function StockLevels() {
  const { inv, err, setErr, load } = useInventory()
  const [q, setQ] = useState(''), [st, setSt] = useState('all'), [cat, setCat] = useState(''), [sort, setSort] = useState('name')
  const [adjust, setAdjust] = useState(null), [settings, setSettings] = useState(null), [bulk, setBulk] = useState(null), [sel, setSel] = useState([])
  const [flash, setFlash] = useState('')
  const done = (msg) => () => { setAdjust(null); setSettings(null); setBulk(null); setSel([]); setFlash(msg); load(); setTimeout(() => setFlash(''), 3500) }
  const cats = useMemo(() => [...new Set((inv || []).map((v) => v.category).filter(Boolean))].sort(), [inv])
  const rows = useMemo(() => {
    if (!inv) return null
    const by = { name: (a, b) => label(a).localeCompare(label(b)), qty: (a, b) => a.qty - b.qty, qtyd: (a, b) => b.qty - a.qty, value: (a, b) => b.qty * (b.cost || 0) - a.qty * (a.cost || 0), sold: (a, b) => b.sold30 - a.sold30, recent: (a, b) => String(b.last_move || '').localeCompare(String(a.last_move || '')) }
    return inv.filter((v) => (!q || (v.product + ' ' + v.variant + ' ' + (v.sku || '') + ' ' + (v.location || '')).toLowerCase().includes(q.toLowerCase()))
      && (!cat || v.category === cat) && (st === 'all' || status(v)[0].toLowerCase().startsWith(st))).sort(by[sort])
  }, [inv, q, st, cat, sort])
  const active = (inv || []).filter((v) => v.active)
  const sum = {
    skus: active.length, units: active.reduce((s, v) => s + v.qty, 0),
    cost: active.reduce((s, v) => s + v.qty * (v.cost || 0), 0), retail: active.reduce((s, v) => s + v.qty * v.price, 0),
    low: active.filter((v) => v.qty > 0 && v.qty <= (v.low_at ?? 5)).length, out: active.filter((v) => v.qty <= 0).length,
    nocost: active.filter((v) => v.qty > 0 && !v.cost).length,
  }
  const allSel = rows && rows.length > 0 && rows.every((v) => sel.includes(v.id))
  const exportCsv = () => csvDownload(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, [['sku', 'product', 'variant', 'category', 'location', 'on_hand', 'low_at', 'cost', 'price', 'stock_value_cost', 'stock_value_retail', 'sold_30d', 'status'],
    ...(rows || []).map((v) => [v.sku, v.product, v.variant, v.category, v.location, v.qty, v.low_at, v.cost ?? '', v.price, v.qty * (v.cost || 0), v.qty * v.price, v.sold30, status(v)[0]])])
  return (
    <>
      <BackBtn />
      <div className="hcard row between wrap">
        <div><small className="kicker">Inventory</small><h1 className="dh">Stock levels</h1><p className="dsub">Every sellable item, its stock on hand, value and recent sales. All changes are recorded in Stock history.</p></div>
        <div className="row wrap">
          <button className="pillbtn" onClick={exportCsv} disabled={!rows?.length}><Icon n="down" size={14} /> Export</button>
          <button className="pillbtn" onClick={() => setBulk({ mode: 'set', preset: [] })} disabled={!inv?.length}>Stocktake</button>
          <button className="pillbtn dark" onClick={() => setBulk({ mode: 'add', preset: [] })} disabled={!inv?.length}><Icon n="plus" size={15} /> Receive stock</button>
        </div>
      </div>
      {(err) && <p className="aerr" role="alert">{err}</p>}
      {flash && <p className="okmsg" role="status"><Icon n="check" size={15} /> {flash}</p>}
      <div className="dkpis invkpis">
        <button className="dkpi" onClick={() => setSt('all')}><small>Items (SKUs)</small><b>{sum.skus}</b><small>{sum.units.toLocaleString('en-IN')} units on hand</small></button>
        <div className="dkpi"><small>Stock value at cost</small><b>{npr(sum.cost)}</b><small>{sum.nocost ? `${sum.nocost} item${sum.nocost > 1 ? 's' : ''} missing a cost price` : 'All items have a cost'}</small></div>
        <div className="dkpi"><small>Stock value at retail</small><b>{npr(sum.retail)}</b><small>{sum.cost && sum.retail ? `Potential margin ${npr(sum.retail - sum.cost)}` : 'Selling price × on hand'}</small></div>
        <button className={'dkpi' + (st === 'low' ? ' on' : '')} onClick={() => setSt(st === 'low' ? 'all' : 'low')}><small>Low stock</small><b className={sum.low ? 'warn' : ''}>{sum.low}</b><small>At or below alert level</small></button>
        <button className={'dkpi' + (st === 'out' ? ' on' : '')} onClick={() => setSt(st === 'out' ? 'all' : 'out')}><small>Out of stock</small><b className={sum.out ? 'neg' : ''}>{sum.out}</b><small>Can't be ordered</small></button>
      </div>
      <div className="rbar">
        <label className="fsel wide"><span className="caps">Search</span><div className="fsearch"><Icon n="search" size={16} /><input aria-label="Search inventory" placeholder="Product, SKU or shelf…" value={q} onChange={(e) => setQ(e.target.value)} /></div></label>
        <label className="fsel"><span>Status</span><select value={st} onChange={(e) => setSt(e.target.value)}><option value="all">All</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option><option value="inactive">Inactive</option></select></label>
        <label className="fsel"><span>Category</span><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="fsel"><span>Sort</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">Name</option><option value="qty">On hand (low first)</option><option value="qtyd">On hand (high first)</option><option value="value">Stock value</option><option value="sold">Best selling (30 days)</option><option value="recent">Recently changed</option></select></label>
      </div>
      {sel.length > 0 && (
        <div className="selbar" role="region" aria-label="Selected items"><b>{sel.length} selected</b>
          <button className="pillbtn" onClick={() => setBulk({ mode: 'add', preset: inv.filter((v) => sel.includes(v.id)) })}>Receive</button>
          <button className="pillbtn" onClick={() => setBulk({ mode: 'set', preset: inv.filter((v) => sel.includes(v.id)) })}>Count</button>
          <Link className="pillbtn" to={`/admin/inventory/labels?ids=${sel.join(',')}`}>Print labels</Link>
          <button className="linkbtn" onClick={() => setSel([])}>Clear</button></div>
      )}
      <section className="dpanel tpanel">
        <div className="dtable"><table className="invtable">
          <caption className="sr">Stock levels</caption>
          <thead><tr><th className="cb"><input type="checkbox" aria-label="Select all shown" checked={!!allSel} onChange={(e) => setSel(e.target.checked ? rows.map((v) => v.id) : [])} /></th>
            <th>Item</th><th>SKU / shelf</th><th className="num">On hand</th><th>Status</th><th className="num">Cost</th><th className="num">Value</th><th className="num">Sold 30d</th><th className="num">Cover</th><th className="ract">Actions</th></tr></thead>
          <tbody>
            {rows === null ? <tr><td colSpan={10}><div className="skel" /></td></tr>
              : !rows.length ? <tr><td colSpan={10} className="dempty center"><b>{inv.length ? 'Nothing matches' : 'No products yet'}</b><br /><span className="muted">{inv.length ? 'Try another search or filter.' : <>Add products in <Link className="linkact" to="/admin/products/new">Products</Link> and their stock appears here.</>}</span></td></tr>
                : rows.map((v) => {
                  const [sl, tone] = status(v), cover = v.sold30 > 0 ? Math.floor(v.qty / (v.sold30 / 30)) : null
                  return (
                    <tr key={v.id} className={sel.includes(v.id) ? 'selrow' : ''}>
                      <td className="cb"><input type="checkbox" aria-label={`Select ${label(v)}`} checked={sel.includes(v.id)} onChange={(e) => setSel(e.target.checked ? [...sel, v.id] : sel.filter((x) => x !== v.id))} /></td>
                      <td><Link to={`/admin/products/${v.product_id}`} className="plainlink invname">{(v.vimage || v.image) && <img src={(v.vimage || v.image).startsWith('/') || (v.vimage || v.image).startsWith('http') ? v.vimage || v.image : `https://images.unsplash.com/photo-${v.vimage || v.image}?w=80&q=60&auto=format&fit=crop`} alt="" />}<span><b className="cellmain">{v.product}</b>{v.nvariants > 1 && <small className="cellsub">{v.variant}</small>}</span></Link></td>
                      <td><span className="slugpill">{v.sku || 'no SKU'}</span>{v.location && <small className="cellsub">Shelf {v.location}</small>}</td>
                      <td className="num"><b className={'qty ' + tone}>{v.qty}</b><small className="cellsub">alert ≤ {v.low_at ?? 5}</small></td>
                      <td><Pill tone={tone}>{sl}</Pill></td>
                      <td className="num">{v.cost ? npr(v.cost) : <button className="linkbtn" onClick={() => setSettings(v)}>Add cost</button>}</td>
                      <td className="num">{v.cost ? npr(v.qty * v.cost) : '—'}</td>
                      <td className="num">{v.sold30}</td>
                      <td className="num" title="Days the current stock lasts at the last 30 days' sales rate">{cover === null ? '—' : cover > 365 ? '1y+' : `${cover}d`}</td>
                      <td className="ract"><div className="row">
                        <button className="pillbtn dark" onClick={() => setAdjust(v)}>Adjust</button>
                        <button className="pillbtn" onClick={() => setSettings(v)} aria-label={`Stock settings for ${label(v)}`}>Settings</button>
                        <Link className="pillbtn" to={`/admin/inventory/history?variant=${v.id}`} aria-label={`History for ${label(v)}`}>History</Link>
                      </div></td>
                    </tr>
                  )
                })}
          </tbody>
        </table></div>
        {rows && <p className="count">{rows.length} of {inv.length} items</p>}
      </section>
      {adjust && <AdjustDialog v={adjust} onClose={() => setAdjust(null)} onDone={done('Stock updated')} />}
      {settings && <SettingsDialog v={settings} onClose={() => setSettings(null)} onDone={done('Settings saved')} />}
      {bulk && <BulkDialog inv={inv} mode={bulk.mode} preset={bulk.preset} onClose={() => setBulk(null)} onDone={done(bulk.mode === 'set' ? 'Stocktake applied' : 'Stock received')} />}
      {false && setErr}
    </>
  )
}

/* ---------- Stock history ---------- */
export function StockHistory() {
  const loc = useLocation()
  const initVariant = new URLSearchParams(loc.search).get('variant') || ''
  const [variant, setVariant] = useState(initVariant), [reason, setReason] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('')
  const [moves, setMoves] = useState(null), [err, setErr] = useState('')
  const { inv } = useInventory()
  useEffect(() => { setVariant(new URLSearchParams(loc.search).get('variant') || '') }, [loc.search])
  useEffect(() => {
    const p = new URLSearchParams(); if (variant) p.set('variant_id', variant); if (reason) p.set('reason', reason); if (from) p.set('from', from); if (to) p.set('to', to)
    setMoves(null); api('/admin/inventory/moves?' + p).then(setMoves).catch((e) => { setErr(e.message); setMoves([]) })
  }, [variant, reason, from, to])
  const item = inv?.find((v) => String(v.id) === String(variant))
  const net = (moves || []).reduce((s, m) => s + m.change, 0)
  const exportCsv = () => csvDownload(`stock-history-${new Date().toISOString().slice(0, 10)}.csv`, [['date', 'product', 'variant', 'sku', 'change', 'on_hand_after', 'reason', 'reference', 'note', 'by'],
    ...(moves || []).map((m) => [m.created_at, m.product, m.variant, m.sku, m.change, m.qty_after, REASONS[m.reason]?.[0] || m.reason, m.ref, m.note, m.user_name || (m.reason === 'sale' ? 'Customer' : '')])])
  return (
    <>
      <BackBtn />
      <div className="hcard row between wrap">
        <div><small className="kicker">Inventory</small><h1 className="dh">Stock history</h1><p className="dsub">{item ? <>Every change to <b>{label(item)}</b>. It has <b>{item.qty}</b> on hand now.</> : 'Every change to stock: sales, deliveries, returns, counts and corrections, with who made it.'}</p></div>
        <div className="row wrap"><button className="pillbtn" onClick={exportCsv} disabled={!moves?.length}><Icon n="down" size={14} /> Export</button></div>
      </div>
      {err && <p className="aerr" role="alert">{err}</p>}
      <div className="rbar">
        <label className="fsel wide"><span>Item</span><select value={variant} onChange={(e) => setVariant(e.target.value)}><option value="">All items</option>{(inv || []).map((v) => <option key={v.id} value={v.id}>{label(v)}{v.sku ? ` (${v.sku})` : ''}</option>)}</select></label>
        <label className="fsel"><span>Reason</span><select value={reason} onChange={(e) => setReason(e.target.value)}><option value="">All reasons</option>{Object.entries(REASONS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="fsel"><span>From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="fsel"><span>To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {(variant || reason || from || to) && <button className="linkbtn" onClick={() => { setVariant(''); setReason(''); setFrom(''); setTo('') }}>Clear filters</button>}
      </div>
      <section className="dpanel tpanel">
        <div className="dtable"><table>
          <caption className="sr">Stock movements</caption>
          <thead><tr><th>When</th><th>Item</th><th>Reason</th><th className="num">Change</th><th className="num">On hand after</th><th>Reference / note</th><th>By</th></tr></thead>
          <tbody>
            {moves === null ? <tr><td colSpan={7}><div className="skel" /></td></tr>
              : !moves.length ? <tr><td colSpan={7} className="dempty center"><b>No stock changes yet</b><br /><span className="muted">Sales, deliveries and adjustments will be listed here.</span></td></tr>
                : moves.map((m) => (
                  <tr key={m.id}>
                    <td><small>{fmtWhen(m.created_at)}</small></td>
                    <td><button className="linkbtn left" onClick={() => setVariant(String(m.variant_id))}><b className="cellmain">{m.product}</b></button>{m.variant && m.variant !== 'Standard' && <small className="cellsub">{m.variant}</small>}</td>
                    <td><Pill tone={REASONS[m.reason]?.[1]}>{REASONS[m.reason]?.[0] || m.reason}</Pill></td>
                    <td className="num"><b className={m.change > 0 ? 'pos' : m.change < 0 ? 'neg' : ''}>{m.change > 0 ? '+' : ''}{m.change}</b></td>
                    <td className="num">{m.qty_after}</td>
                    <td>{m.ref && (m.reason === 'sale' || m.reason === 'cancelled' || m.reason === 'reinstated' ? <Link className="linkact" to="/admin/orders">{m.ref}</Link> : <span className="slugpill">{m.ref}</span>)}{m.note && <small className="cellsub">{m.note}</small>}{!m.ref && !m.note && '—'}</td>
                    <td>{m.user_name || (m.reason === 'sale' ? <span className="muted">Customer</span> : '—')}</td>
                  </tr>
                ))}
          </tbody>
        </table></div>
        {moves && moves.length > 0 && <p className="count">{moves.length} changes · net {net > 0 ? '+' : ''}{net} units</p>}
      </section>
    </>
  )
}

/* ---------- Import & export ---------- */
export function InventoryJobs() {
  const { inv, load } = useInventory()
  const [st, setSt] = useState('all')
  const [file, setFile] = useState(null), [rows, setRows] = useState(null), [mode, setMode] = useState('set'), [ref, setRef] = useState('')
  const [err, setErr] = useState(''), [result, setResult] = useState(null), [busy, setBusy] = useState(false)
  const bySku = useMemo(() => Object.fromEntries((inv || []).filter((v) => v.sku).map((v) => [v.sku.toLowerCase(), v])), [inv])
  const template = () => csvDownload('stock-import-template.csv', [['sku', 'qty', 'cost', 'low_at', 'location'], ...(inv || []).filter((v) => v.sku).map((v) => [v.sku, v.qty, v.cost ?? '', v.low_at ?? 5, v.location || ''])])
  const exportCsv = () => {
    const list = (inv || []).filter((v) => st === 'all' || status(v)[0].toLowerCase().startsWith(st))
    csvDownload(`inventory-${st}-${new Date().toISOString().slice(0, 10)}.csv`, [['sku', 'product', 'variant', 'category', 'location', 'on_hand', 'low_at', 'cost', 'price', 'status'], ...list.map((v) => [v.sku, v.product, v.variant, v.category, v.location, v.qty, v.low_at, v.cost ?? '', v.price, status(v)[0]])])
  }
  const read = async (f) => {
    setErr(''); setResult(null); setRows(null); setFile(f)
    if (!f) return
    if (f.size > 2 * 1024 * 1024) return setErr('That file is over 2 MB. Split it into smaller files.')
    const data = parseCsv(await f.text())
    if (data.length < 2) return setErr('The file needs a header row and at least one item.')
    const head = data[0].map((h) => h.trim().toLowerCase().replace(/^﻿/, ''))
    const ix = (n) => head.indexOf(n), si = ix('sku'), qi = ix('qty') >= 0 ? ix('qty') : ix('on_hand')
    if (si < 0 || qi < 0) return setErr('The header row must include “sku” and “qty” columns. Download the template to see the format.')
    setRows(data.slice(1).map((r, i) => {
      const sku = (r[si] || '').trim(), qty = (r[qi] || '').trim(), v = bySku[sku.toLowerCase()]
      const pick = (n) => (ix(n) >= 0 ? (r[ix(n)] || '').trim() : undefined)
      const problem = !sku ? 'Missing SKU' : !v ? 'SKU not found' : !/^\d+$/.test(qty) ? 'Quantity must be a whole number' : mode === 'remove' && +qty > v.qty ? 'More than on hand' : ''
      return { line: i + 2, sku, qty, cost: pick('cost'), low_at: pick('low_at'), location: pick('location'), v, problem }
    }))
  }
  useEffect(() => { if (file) read(file) }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const good = (rows || []).filter((r) => !r.problem), bad = (rows || []).filter((r) => r.problem)
  const apply = async () => {
    setBusy(true); setErr('')
    try {
      const r = await api('/admin/inventory/bulk', { method: 'POST', body: { mode, reason: mode === 'set' ? 'stocktake' : mode === 'add' ? 'received' : 'correction', ref: ref || (file?.name || 'CSV import'), note: 'CSV import', items: good.map((x) => ({ sku: x.sku, qty: +x.qty, cost: x.cost, low_at: x.low_at, location: x.location })) } })
      setResult(r); setRows(null); setFile(null); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <>
      <BackBtn />
      <div className="hcard"><small className="kicker">Inventory</small><h1 className="dh">Import &amp; export</h1><p className="dsub">Download stock as a spreadsheet, or update many items at once from a CSV file matched by SKU.</p></div>
      <div className="dgrid2 even">
        <section className="dpanel psec">
          <h3 className="caps">Export stock</h3>
          <label className="fsel"><span>Include</span><select value={st} onChange={(e) => setSt(e.target.value)}><option value="all">All items</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></label>
          <button className="pillbtn dark" onClick={exportCsv} disabled={!inv?.length}><Icon n="down" size={14} /> Download CSV</button>
          <p className="dsub">Opens in Excel or Google Sheets.</p>
        </section>
        <section className="dpanel psec">
          <h3 className="caps">Import stock</h3>
          <p className="dsub">Columns: <code>sku</code>, <code>qty</code>, and optional <code>cost</code>, <code>low_at</code>, <code>location</code>. <button className="linkbtn" onClick={template} disabled={!inv?.length}>Download a template with your current stock</button>.</p>
          <label className="fsel"><span>The qty column means</span><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="set">Counted quantity (set stock to it)</option><option value="add">Received quantity (add to stock)</option><option value="remove">Quantity to remove</option></select></label>
          <label className="fsel"><span>Reference</span><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Defaults to the file name" /></label>
          <label className="dropzone"><input type="file" accept=".csv,text/csv" onChange={(e) => read(e.target.files?.[0] || null)} /><b>{file ? file.name : 'Choose a CSV file'}</b><small>Up to 2 MB. Nothing changes until you confirm.</small></label>
        </section>
      </div>
      {err && <p className="aerr" role="alert">{err}</p>}
      {result && <p className="okmsg" role="status"><Icon n="check" size={15} /> Updated {result.updated} item{result.updated === 1 ? '' : 's'}. <Link className="linkact" to="/admin/inventory/history">See the changes in Stock history</Link></p>}
      {rows && (
        <section className="dpanel tpanel">
          <div className="row between wrap" style={{ padding: '4px 4px 12px' }}><h3 style={{ margin: 0 }}>Preview: {good.length} ready{bad.length ? `, ${bad.length} with problems` : ''}</h3>
            <button className="pillbtn dark" onClick={apply} disabled={busy || !good.length}>{busy ? 'Applying…' : `Apply ${good.length} change${good.length === 1 ? '' : 's'}`}</button></div>
          {bad.length > 0 && <p className="dsub">Lines with problems are skipped. Fix them in the file and import again.</p>}
          <div className="dtable"><table>
            <thead><tr><th>Line</th><th>SKU</th><th>Item</th><th className="num">On hand</th><th className="num">File qty</th><th className="num">After</th><th>Check</th></tr></thead>
            <tbody>{rows.slice(0, 500).map((r) => { const after = r.v && !r.problem ? (mode === 'set' ? +r.qty : mode === 'add' ? r.v.qty + +r.qty : r.v.qty - +r.qty) : null; return (
              <tr key={r.line}><td>{r.line}</td><td><span className="slugpill">{r.sku || '—'}</span></td><td>{r.v ? label(r.v) : '—'}</td><td className="num">{r.v?.qty ?? '—'}</td><td className="num">{r.qty || '—'}</td><td className="num">{after ?? '—'}</td>
                <td>{r.problem ? <Pill tone="no">{r.problem}</Pill> : <Pill tone="ok">Ready</Pill>}</td></tr>) })}</tbody>
          </table></div>
          {rows.length > 500 && <p className="count">Showing the first 500 of {rows.length} lines.</p>}
        </section>
      )}
    </>
  )
}

/* ---------- Barcode labels (real Code128-B, rendered as SVG) ---------- */
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112']
export function Barcode({ value, height = 40 }) {
  const text = String(value || '').replace(/[^\x20-\x7e]/g, '')
  if (!text) return <span className="muted">No SKU</span>
  const codes = [104, ...[...text].map((c) => c.charCodeAt(0) - 32)]
  codes.push(codes.reduce((s, c, i) => s + c * (i || 1), 0) % 103, 106)
  const bars = []; let x = 10
  for (const c of codes) [...C128[c]].forEach((w, i) => { if (i % 2 === 0) bars.push([x, +w]); x += +w })
  const width = x + 10
  return (
    <svg className="barcode" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Barcode ${text}`}>
      <rect width={width} height={height} fill="#fff" />{bars.map(([bx, w], i) => <rect key={i} x={bx} y="0" width={w} height={height} fill="#000" />)}
    </svg>
  )
}
export function Labels() {
  const { inv } = useInventory()
  const loc = useLocation()
  const [q, setQ] = useState(''), [queue, setQueue] = useState([]), [size, setSize] = useState('50x25'), [showPrice, setShowPrice] = useState(true)
  useEffect(() => {
    if (!inv) return
    const p = new URLSearchParams(loc.search), ids = (p.get('ids') || p.get('id') || '').split(',').map(Number).filter(Boolean)
    if (ids.length) setQueue((qq) => [...qq, ...inv.filter((v) => ids.includes(v.id) && !qq.some((x) => x.id === v.id)).map((v) => ({ ...v, copies: Math.max(1, Math.min(v.qty || 1, 50)) }))])
  }, [inv, loc.search])
  const hits = q && inv ? inv.filter((v) => !queue.some((x) => x.id === v.id) && (v.product + ' ' + v.variant + ' ' + (v.sku || '')).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  const total = queue.reduce((a, v) => a + v.copies, 0)
  const noSku = queue.filter((v) => !v.sku).length
  return (
    <>
      <BackBtn />
      <div className="hcard noprint"><small className="kicker">Inventory</small><h1 className="dh">Barcode labels</h1><p className="dsub">Print scannable Code128 labels with the SKU. Works with any USB barcode scanner.</p></div>
      <div className="dgrid2 even">
        <section className="dpanel psec noprint">
          <label className="fsel wide"><span className="caps">Add items</span><div className="fsearch"><Icon n="search" size={16} /><input aria-label="Search items" placeholder="Product name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} /></div></label>
          {hits.map((v) => <button key={v.id} className="hitrow" onClick={() => { setQueue([...queue, { ...v, copies: 1 }]); setQ('') }}><b>{label(v)}</b><small>{v.sku || 'no SKU'} · {v.qty} on hand</small></button>)}
          {inv && inv.length > 0 && <div className="row wrap"><button className="linkbtn" onClick={() => setQueue(inv.filter((v) => v.active && v.qty > 0).map((v) => ({ ...v, copies: Math.min(v.qty, 50) })))}>Add everything in stock (one label per unit)</button></div>}
          <h3 className="caps">Print queue</h3>
          {!queue.length ? <p className="dsub">Nothing queued yet.</p> : queue.map((v) => (
            <div key={v.id} className="row between qrow"><span>{label(v)}<small className="cellsub">{v.sku || 'No SKU — add one in Stock settings'}</small></span>
              <div className="row"><input type="number" min="1" max="200" aria-label={`Copies of ${label(v)}`} value={v.copies} onChange={(e) => setQueue(queue.map((x) => (x.id === v.id ? { ...x, copies: Math.min(200, Math.max(1, +e.target.value || 1)) } : x)))} style={{ width: 80 }} />
                <button className="iconbtn" aria-label={`Remove ${label(v)}`} onClick={() => setQueue(queue.filter((x) => x.id !== v.id))}><Icon n="close" size={15} /></button></div></div>))}
          {noSku > 0 && <p className="aerr">{noSku} item{noSku > 1 ? 's have' : ' has'} no SKU, so no barcode can be printed for {noSku > 1 ? 'them' : 'it'}.</p>}
          <div className="rfgrid">
            <label className="fsel"><span>Label size</span><select value={size} onChange={(e) => setSize(e.target.value)}><option value="50x25">50 × 25 mm</option><option value="38x25">38 × 25 mm</option><option value="60x40">60 × 40 mm</option></select></label>
            <label className="radio" style={{ alignSelf: 'end' }}><input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> Show price</label>
          </div>
          <div className="row between"><span className="dsub">{total} label{total === 1 ? '' : 's'}</span><button className="pillbtn dark" disabled={!total} onClick={() => window.print()}><Icon n="down" size={14} /> Print labels</button></div>
        </section>
        <section className="dpanel psec printarea">
          <h3 className="caps noprint">Preview</h3>
          {!queue.length ? <p className="dsub noprint">Add items to see labels.</p> : (
            <div className={'labels s' + size}>{queue.flatMap((v) => Array.from({ length: Math.min(v.copies, 200) }, (_, i) => (
              <div key={v.id + '-' + i} className="lbl"><b>{v.product}</b>{v.nvariants > 1 && <small>{v.variant}</small>}<Barcode value={v.sku} /><code>{v.sku || 'NO SKU'}</code>{showPrice && <span>{npr(v.price)}</span>}</div>)))}</div>
          )}
        </section>
      </div>
    </>
  )
}
