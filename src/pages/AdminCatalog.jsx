import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'

export function BackBtn() {
  const nav = useNavigate()
  return <button className="backbtn" onClick={() => nav(-1)}><Icon n="arrow" size={14} className="flip" /> Back</button>
}

export function Toggle({ on, onChange, label }) {
  return <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={'tgl' + (on ? ' on' : '')} onClick={() => onChange(!on)}><i /></button>
}

function PageHead({ title, sub }) {
  return <div className="hcard"><h1 className="dh">{title}</h1><p className="dsub">{sub}</p></div>
}

/* ---------- Brands / Series (same layout) ---------- */
function NameSlugModal({ item, noun, onClose, onSave, onDelete }) {
  const [f, setF] = useState(item)
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={(item.id ? 'Edit ' : 'New ') + noun} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="formbox modalbox" onSubmit={(e) => { e.preventDefault(); onSave(f) }}>
        <div className="row between"><h3>{item.id ? 'Edit' : 'New'} {noun}</h3><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon n="close" /></button></div>
        <label><span>Name<span className="req"> *</span></span><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label>Slug<input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} placeholder="Generated from the name when left blank" /></label>
        <label className="radio"><Toggle on={f.visible} onChange={(v) => setF({ ...f, visible: v ? 1 : 0 })} label="Visible" /> Visible on the storefront</label>
        <div className="row between"><button className="btn">{item.id ? 'Save' : 'Create ' + noun}</button>{item.id && <button type="button" className="btn outline" style={{ color: 'var(--red)' }} onClick={onDelete}>Delete</button>}</div>
      </form>
    </div>
  )
}

function NameSlugList({ noun, nouns, title, sub, rows, load, setErr, base, row, rowLink, extra }) {
  const [q, setQ] = useState('')
  const [show, setShow] = useState('active')
  const [edit, setEdit] = useState(null)
  const shown = (rows || []).filter((r) => (show === 'all' || (show === 'active' ? r.visible : !r.visible)) && (r.name + r.slug).toLowerCase().includes(q.toLowerCase()))
  const save = async (f) => {
    try { await api(f.id ? `${row}/${f.id}` : base, { method: f.id ? 'PUT' : 'POST', body: f }); setEdit(null); load() } catch (x) { setErr(x.message) }
  }
  const remove = async () => {
    if (!window.confirm(`Delete "${edit.name}"? This can't be undone.`)) return
    try { await api(`${row}/${edit.id}`, { method: 'DELETE' }); setEdit(null); load() } catch (x) { setErr(x.message) }
  }
  const toggle = async (r) => { try { await api(`${row}/${r.id}`, { method: 'PUT', body: { ...r, visible: r.visible ? 0 : 1 } }); load() } catch (x) { setErr(x.message) } }
  return (
    <>
      <BackBtn />
      <PageHead title={title} sub={sub} />
      <div className="listbar">
        <label className="fsel wide"><span className="caps">Search {nouns}</span><div className="fsearch"><Icon n="search" size={16} /><input placeholder={`Search ${nouns}…`} aria-label={`Search ${nouns}`} value={q} onChange={(e) => setQ(e.target.value)} /></div></label>
        <label className="fsel"><span>Show</span><select value={show} onChange={(e) => setShow(e.target.value)}><option value="active">Active {nouns}</option><option value="hidden">Hidden {nouns}</option><option value="all">All {nouns}</option></select></label>
        <button className="pillbtn dark" onClick={() => setEdit({ name: '', slug: '', visible: 1 })}><Icon n="plus" size={15} /> New {noun}</button>
      </div>
      <section className="dpanel tpanel">
        <div className="dtable"><table>
          <caption className="sr">Catalog {nouns}</caption>
          <thead><tr><th>Name</th><th>Slug</th><th>Visible</th><th>Actions</th></tr></thead>
          <tbody>{rows === null ? <tr><td colSpan="4"><div className="skel" /></td></tr> : shown.map((r) => (
            <tr key={r.id}>
              <td><button className="linkcell" onClick={() => setEdit({ ...r })}><b>{r.name}</b> <Icon n="chevron" size={14} className="rr" /></button></td>
              <td><span className="slugpill">{r.slug}</span></td>
              <td><Toggle on={r.visible} onChange={() => toggle(r)} label={`${r.name} visible`} /></td>
              <td>{extra?.(r)}</td>
            </tr>))}</tbody>
        </table></div>
        {rows && !shown.length && <p className="dempty">No {nouns} match.</p>}
        <p className="count">{shown.length} {shown.length === 1 ? noun : nouns}</p>
      </section>
      {edit && <NameSlugModal item={edit} noun={noun} onClose={() => setEdit(null)} onSave={save} onDelete={remove} />}
    </>
  )
}

export function Brands({ setErr }) {
  const [rows, setRows] = useState(null)
  const load = useCallback(() => api('/admin/brands').then(setRows).catch((e) => setErr(e.message)), [setErr])
  useEffect(() => { load() }, [load])
  return <NameSlugList noun="brand" nouns="brands" title="Brands" sub="Manufacturers and labels products are attributed to." rows={rows} load={load} setErr={setErr}
    base="/admin/brands" row="/admin/brands" extra={(r) => <Link className="linkact" to={`/admin/catalog/brands/${r.id}/series`}>Series</Link>} />
}

export function BrandSeries({ setErr }) {
  const { id } = useParams()
  const [rows, setRows] = useState(null)
  const [brand, setBrand] = useState(null)
  const load = useCallback(() => {
    api(`/admin/brands/${id}/series`).then(setRows).catch((e) => setErr(e.message))
    api('/admin/brands').then((b) => setBrand(b.find((x) => x.id === +id))).catch(() => {})
  }, [id, setErr])
  useEffect(() => { load() }, [load])
  return <NameSlugList noun="series" nouns="series" title={brand ? `${brand.name} series` : 'Series'} sub="Product lines within this brand." rows={rows} load={load} setErr={setErr}
    base={`/admin/brands/${id}/series`} row="/admin/series" />
}
