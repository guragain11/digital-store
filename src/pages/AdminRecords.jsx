import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { BackBtn, Toggle } from './AdminCatalog.jsx'

/* Shared list + create/edit dialog for the simple admin record types
   (categories, tags, banners, placements, campaigns, deals, promotions, EMI banks,
   navigation items, newsletter drafts, roles). Data lives in /api/admin/records/:kind. */

export function useRecords(kind) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => !kind ? Promise.resolve(setList([])) : api('/admin/records/' + kind).then((r) => { setList(r); setErr('') }).catch((e) => { setErr(e.message); setList([]) }), [kind])
  useEffect(() => { load() }, [load])
  return { list, setList, err, setErr, load }
}

const today = () => new Date().toISOString().slice(0, 10)
export const liveState = (x) => (x.active === false ? ['Paused', 'mute'] : x.start && x.start > today() ? ['Scheduled', 'low'] : x.end && x.end < today() ? ['Expired', 'no'] : ['Active', 'ok'])
export const Pill = ({ tone = '', children }) => <span className={'tag2 ' + tone}>{children}</span>
export const LivePill = ({ x }) => { const [l, t] = liveState(x); return <Pill tone={t}>{l}</Pill> }
export const fmtDate = (s) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const windowText = (x) => (x.start || x.end ? `${fmtDate(x.start)} → ${x.end ? fmtDate(x.end) : 'no end'}` : 'Always on')

function Field({ f, value, onChange }) {
  const id = 'rf-' + f.k
  const label = <span>{f.label}{f.req && <span className="req"> *</span>}</span>
  if (f.type === 'bool') return <label className="radio rfbool"><Toggle on={value !== false && value !== undefined ? !!value : false} onChange={onChange} label={f.label} /> {f.label}{f.help && <small className="muted"> — {f.help}</small>}</label>
  if (f.type === 'multi') {
    const v = Array.isArray(value) ? value : []
    return (
      <fieldset className="rfmulti"><legend>{f.label}</legend>
        {f.options.map(([o, l]) => <label key={o} className="radio"><input type="checkbox" checked={v.includes(o)} onChange={(e) => onChange(e.target.checked ? [...v, o] : v.filter((x) => x !== o))} /> {l}</label>)}
      </fieldset>
    )
  }
  const common = { id, required: f.req, value: value ?? '', onChange: (e) => onChange(e.target.value), placeholder: f.ph || '' }
  return (
    <label htmlFor={id} className={f.wide ? 'rfwide' : ''}>
      {label}
      {f.type === 'select' ? <select {...common}>{f.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
        : f.type === 'textarea' ? <textarea rows={f.rows || 4} {...common} />
          : <input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'url' ? 'text' : f.type === 'password' ? 'password' : f.type === 'email' ? 'email' : 'text'}
            step={f.step || (f.type === 'number' ? 'any' : undefined)} min={f.min} max={f.max} minLength={f.minLength} autoComplete={f.type === 'password' ? 'new-password' : undefined} {...common} />}
      {f.type === 'image' && value && <img className="rfimg" src={value} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} onLoad={(e) => { e.currentTarget.style.display = '' }} />}
      {f.help && <small className="muted">{f.help}</small>}
    </label>
  )
}

export function RecordDialog({ title, fields, initial, onClose, onSave, onDelete, saveLabel }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); document.body.classList.add('sheet-open')
    return () => { window.removeEventListener('keydown', k); document.body.classList.remove('sheet-open') }
  }, [onClose])
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await onSave(f) } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="formbox modalbox wide rform" onSubmit={submit}>
        <div className="row between"><h3>{title}</h3><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon n="close" /></button></div>
        <div className="rfgrid">{fields.filter((x) => !x.hide || !x.hide(f)).map((x) => <Field key={x.k} f={x} value={f[x.k]} onChange={(v) => setF((o) => ({ ...o, [x.k]: v }))} />)}</div>
        {err && <p className="aerr" role="alert">{err}</p>}
        <div className="row between rfacts">
          <button className="pillbtn dark" disabled={busy}>{busy ? 'Saving…' : saveLabel || (initial.id ? 'Save changes' : 'Create')}</button>
          {onDelete && initial.id && <button type="button" className="pillbtn danger" onClick={onDelete}>Delete</button>}
        </div>
      </form>
    </div>
  )
}

/* A complete list page for one record kind. */
export function RecordPage({ kind, title, sub, kicker, back = true, noun, fields, defaults = {}, cols, tabs, tabFilter, search, emptyTitle, emptyText, toggleKey, toggleLabel, extra, onSaved, children }) {
  const { list, setList, err, setErr } = useRecords(kind)
  const [edit, setEdit] = useState(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState(tabs ? tabs[0][0] : '')
  const shown = useMemo(() => (list || []).filter((x) => (!search || !q || search(x).toLowerCase().includes(q.toLowerCase())) && (!tabFilter || tabFilter(x, tab))), [list, q, tab, search, tabFilter])
  const save = async (f) => {
    const r = await api(`/admin/records/${kind}${f.id ? '/' + f.id : ''}`, { method: f.id ? 'PUT' : 'POST', body: f })
    setList((l) => (f.id ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r])); setEdit(null); onSaved?.()
  }
  const del = async (x) => {
    if (!window.confirm(`Delete “${x[fields[0].k]}”? This can't be undone.`)) return
    try { await api(`/admin/records/${kind}/${x.id}`, { method: 'DELETE' }); setList((l) => l.filter((y) => y.id !== x.id)); setEdit(null); onSaved?.() } catch (e) { setErr(e.message) }
  }
  const flip = async (x, v) => {
    try { const r = await api(`/admin/records/${kind}/${x.id}`, { method: 'PUT', body: { [toggleKey]: v } }); setList((l) => l.map((y) => (y.id === r.id ? r : y))); onSaved?.() } catch (e) { setErr(e.message) }
  }
  const count = (t) => (list || []).filter((x) => tabFilter(x, t)).length
  return (
    <>
      {back && <BackBtn />}
      <div className="hcard row between wrap">
        <div>{kicker && <small className="kicker">{kicker}</small>}<h1 className="dh">{title}</h1>{sub && <p className="dsub">{sub}</p>}</div>
        <div className="row wrap"><button className="pillbtn dark" onClick={() => setEdit({ ...defaults })}><Icon n="plus" size={15} /> New {noun}</button></div>
      </div>
      {err && <p className="aerr" role="alert">{err}</p>}
      {children}
      {(search || tabs) && (
        <div className="rbar">
          {search && <label className="fsel wide"><span className="caps">Search</span><div className="fsearch"><Icon n="search" size={16} /><input aria-label={`Search ${title.toLowerCase()}`} placeholder={`Search ${title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} /></div></label>}
          {tabs && <div className="reftabs" role="tablist">{tabs.map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l} <small>({count(v)})</small></button>)}</div>}
        </div>
      )}
      <section className="dpanel tpanel">
        <div className="dtable"><table>
          <caption className="sr">{title}</caption>
          <thead><tr>{cols.map(([h]) => <th key={h}>{h}</th>)}{toggleKey && <th>{toggleLabel || 'Active'}</th>}<th className="ract">Actions</th></tr></thead>
          <tbody>
            {list === null ? <tr><td colSpan={cols.length + 2}><div className="skel" /></td></tr>
              : !shown.length ? <tr><td colSpan={cols.length + 2} className="dempty center"><b>{list.length ? 'Nothing matches' : emptyTitle}</b><br /><span className="muted">{list.length ? 'Try a different search or tab.' : emptyText}</span></td></tr>
                : shown.map((x) => (
                  <tr key={x.id}>
                    {cols.map(([h, r]) => <td key={h}>{r(x)}</td>)}
                    {toggleKey && <td><Toggle on={x[toggleKey] !== false} onChange={(v) => flip(x, v)} label={`${x[fields[0].k]} ${toggleLabel || 'active'}`} /></td>}
                    <td className="ract"><div className="row"><button className="pillbtn" onClick={() => setEdit(x)}>Edit</button><button className="pillbtn danger" aria-label={`Delete ${x[fields[0].k]}`} onClick={() => del(x)}><Icon n="close" size={14} /></button>{extra?.(x, setList, setErr)}</div></td>
                  </tr>
                ))}
          </tbody>
        </table></div>
        {list && <p className="count">{shown.length} of {list.length} {list.length === 1 ? noun : noun + 's'}</p>}
      </section>
      {edit && <RecordDialog title={(edit.id ? 'Edit ' : 'New ') + noun} fields={fields} initial={edit} onClose={() => setEdit(null)} onSave={save} onDelete={() => del(edit)} />}
    </>
  )
}
