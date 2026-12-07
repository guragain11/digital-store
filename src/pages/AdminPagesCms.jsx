// Pages CMS — modelled on the reference: page rail, Page meta card, Sections card (enabled + available).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { Toggle } from './AdminCatalog.jsx'

// Field kinds: text | area | lines (one item per line, parts separated by " | ")
const F = {
  title: ['title', 'Title', 'text'], subtitle: ['subtitle', 'Subtitle', 'area'],
  text: ['text', 'Text', 'area'], button: ['button', 'Button label', 'text'], link: ['link', 'Button link', 'text'],
}
const HEADER = { name: 'Page Header', desc: 'Title and subtitle at the top of the page', fields: [F.title, F.subtitle] }
const CTA = { name: 'Call-to-Action Banner', desc: 'Full-width prompt with a button', fields: [F.title, F.text, F.button, F.link] }
const BODY = { name: 'Page Body', desc: 'The policy text. Blank lines start a new paragraph.', fields: [['body', 'Body', 'area', 14]] }
export const SECTIONS = {
  home: {
    trust: { name: 'Trust Badges', desc: 'The reassurance row under the homepage hero', fields: [['items', 'Badges', 'lines', 4, 'Title | Short line — one badge per line']] },
    how: { name: 'How It Works', desc: 'Icon cards explaining the buying process', fields: [F.title, ['items', 'Steps', 'lines', 4, 'Step title | Explanation']] },
    cta: CTA,
  },
  about: {
    header: HEADER,
    stats: { name: 'Stats Row', desc: 'The four counters — 10+ years, 50K+ customers…', fields: [['items', 'Counters', 'lines', 4, 'Value | Label — e.g. 50K+ | Happy customers']] },
    story: { name: 'Our Story', desc: 'The story text and the banner photo beside it', fields: [F.title, ['text', 'Story', 'area', 8], ['image', 'Image URL', 'text']] },
    team: { name: 'Meet the Team', desc: 'The team grid — names, roles and photos', fields: [F.title, ['items', 'Members', 'lines', 5, 'Name | Role | Photo URL (optional)']] },
    values: { name: 'Our Values', desc: 'Short value cards', fields: [F.title, ['items', 'Values', 'lines', 4, 'Value | Explanation']] },
    cta: CTA,
  },
  faq: { header: HEADER, cta: CTA },
  contact: {
    header: HEADER,
    details: { name: 'Contact Details', desc: 'Phone, email, address and opening hours', fields: [['phone', 'Phone', 'text'], ['email', 'Email', 'text'], ['address', 'Address', 'area'], ['hours', 'Opening hours', 'text']] },
    map: { name: 'Map', desc: 'A Google Maps link shown under the details', fields: [['link', 'Google Maps URL', 'text']] },
  },
  blogs: { header: HEADER },
  privacy: { header: HEADER, body: BODY },
  terms: { header: HEADER, body: BODY },
  returns: { header: HEADER, body: BODY },
  header: { announcement: { name: 'Announcement Strip', desc: 'The promotional line above the header', fields: [F.text, ['link', 'Link (optional)', 'text']] } },
  footer: {
    details: { name: 'Contact Details', desc: 'Phone, email, address and opening hours', fields: [['phone', 'Phone', 'text'], ['email', 'Email', 'text'], ['address', 'Address', 'area'], ['hours', 'Opening hours', 'text']] },
    about: { name: 'About Blurb', desc: 'The short line under the footer logo', fields: [F.text] },
  },
}
const GROUPS = [['Site', [['home', 'Home'], ['about', 'About'], ['faq', 'FAQ'], ['contact', 'Contact'], ['blogs', 'Blogs']]],
  ['Legal', [['privacy', 'Privacy Policy'], ['terms', 'Terms of Service'], ['returns', 'Return Policy']]],
  ['Layout', [['header', 'Header'], ['footer', 'Footer']]]]
const SOCIAL = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'], ['twitter', 'Twitter / X'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']]

function SectionModal({ def, item, onClose, onSave, onDelete }) {
  const [d, setD] = useState(item?.data || {})
  const [busy, setBusy] = useState(false)
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={def.name} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="formbox modalbox wide" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSave(d); setBusy(false) }}>
        <div className="row between"><div><h3>{def.name}</h3><small className="muted">{def.desc}</small></div><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon n="close" /></button></div>
        {def.fields.map(([k, label, kind, rows, hint]) => (
          <label key={k}><span>{label}</span>
            {kind === 'text' ? <input value={d[k] || ''} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
              : <textarea rows={rows || 3} value={d[k] || ''} placeholder={hint} onChange={(e) => setD({ ...d, [k]: e.target.value })} />}
            {hint && <small className="muted">{hint}</small>}
          </label>))}
        <div className="row between"><button className="pillbtn dark" disabled={busy}>{busy ? 'Saving…' : item ? 'Save section' : 'Create section'}</button>
          {item && <button type="button" className="pillbtn danger" onClick={onDelete}>Remove section</button>}</div>
      </form>
    </div>
  )
}

function SocialLinks({ setErr }) {
  const [f, setF] = useState(null), [msg, setMsg] = useState('')
  useEffect(() => { api('/admin/settings/social').then(setF).catch((e) => { setErr(e.message); setF({}) }) }, [setErr])
  if (!f) return <div className="skel" />
  const bad = SOCIAL.find(([k]) => f[k] && !/^https:\/\/\S+$/i.test(f[k]))
  const save = async (e) => {
    e.preventDefault(); if (bad) return
    try { setF(await api('/admin/settings/social', { method: 'PUT', body: Object.fromEntries(SOCIAL.map(([k]) => [k, (f[k] || '').trim()])) })); setMsg('Saved') } catch (x) { setErr(x.message) }
  }
  const any = SOCIAL.some(([k]) => f[k])
  return (
    <form className="dpanel psec" onSubmit={save}>
      <small className="kicker">Public</small><h3 className="caps">Social Links</h3>
      <p className="dsub">Shown in the storefront footer. Leave a field blank to remove that link.</p>
      {!any && <p className="dsub">No social links configured yet. Fill in at least one URL below and save.</p>}
      <div className="two">{SOCIAL.map(([k, l]) => <label key={k}><span>{l}</span><input type="url" inputMode="url" placeholder="https://" value={f[k] || ''} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setMsg('') }} aria-invalid={bad?.[0] === k} /></label>)}</div>
      {bad && <p role="alert" className="aerr">{bad[1]} must be a full https:// link.</p>}
      <div className="row formfoot">{msg && <span className="okmsg inline">{msg}</span>}<button className="pillbtn dark" disabled={!!bad}>Save social links</button></div>
    </form>
  )
}

export default function PagesCms({ setErr }) {
  const [page, setPage] = useState('home')
  const [pg, setPg] = useState(null)
  const [seo, setSeo] = useState([])
  const [meta, setMeta] = useState({ title: '', seo_id: '' })
  const [q, setQ] = useState(''), [msg, setMsg] = useState(''), [modal, setModal] = useState(null)
  const load = useCallback(() => api('/admin/pages/' + page).then((p) => { setPg(p); setMeta({ title: p.meta.title || '', seo_id: p.meta.seo_id ?? '' }) }).catch((e) => setErr(e.message)), [page, setErr])
  useEffect(() => { setPg(null); setMsg(''); load() }, [load])
  useEffect(() => { api('/admin/content/seo').then(setSeo).catch(() => {}) }, [])
  const defs = SECTIONS[page], keys = Object.keys(defs)
  const on = pg ? keys.filter((k) => pg.sections[k]) : [], avail = keys.filter((k) => !on.includes(k))
  const call = async (fn) => { try { setPg(await fn()) } catch (x) { setErr(x.message) } }
  const saveMeta = async (e) => { e.preventDefault(); try { await api(`/admin/pages/${page}/meta`, { method: 'PUT', body: meta }); setMsg('Meta saved') } catch (x) { setErr(x.message) } }
  const purge = async () => { try { const r = await api('/admin/pages/purge', { method: 'POST' }); setMsg(`Cache purged (${r.purged} page${r.purged === 1 ? '' : 's'})`) } catch (x) { setErr(x.message) } }
  const linked = seo.find((s) => String(s.id) === String(meta.seo_id))
  const hits = q ? seo.filter((s) => (s.title + s.meta_title + s.slug).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  return (
    <>
      <div className="hcard row between wrap"><div><h1 className="dh">Pages</h1><p className="dsub">Edit storefront pages, their sections and the shared header and footer.</p></div>
        <button className="pillbtn" onClick={purge}><Icon n="refresh" size={15} /> Purge Cache</button></div>
      {msg && <p role="status" className="okmsg">{msg}</p>}
      <div className="cmsgrid">
        <nav className="dpanel cmsrail" aria-label="Pages">{GROUPS.map(([g, items]) => (
          <div key={g}><small className="caps">{g}</small>{items.map(([k, l]) => <button key={k} className={page === k ? 'on' : ''} aria-current={page === k ? 'page' : undefined} onClick={() => setPage(k)}>{l}</button>)}</div>))}
        </nav>
        <div className="cmsmain">
          {page !== 'footer' && page !== 'header' && (
            <form className="dpanel psec" onSubmit={saveMeta}>
              <h3 className="caps">Page meta</h3>
              <label><span>Display title</span><input value={meta.title} maxLength="160" onChange={(e) => setMeta({ ...meta, title: e.target.value })} placeholder="Shown as the page heading when the header section has no title" /></label>
              <label><span>SEO — search entries</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SEO entries…" /></label>
              {hits.map((s) => <button type="button" key={s.id} className="hitrow" onClick={() => { setMeta({ ...meta, seo_id: s.id }); setQ('') }}><b>{s.meta_title || s.title}</b><small>/{s.slug}</small></button>)}
              <div className="linkedseo"><small className="caps">Linked entry</small>{linked ? <><b>{linked.meta_title || linked.title}</b><small className="cellsub">{linked.meta_desc}</small><button type="button" className="linkact" onClick={() => setMeta({ ...meta, seo_id: '' })}>Unlink</button></> : <span className="muted">No SEO entry linked. Create one under Content → SEO.</span>}</div>
              <div className="row formfoot"><button className="pillbtn dark">Save meta</button></div>
            </form>)}
          <section className="dpanel psec">
            <div className="row between"><h3 className="caps">Sections</h3><span className="tag2">{on.length} / {keys.length}</span></div>
            {!pg ? <div className="skel" /> : <>
              {!on.length && <p className="dsub">No sections yet — create one below. Until then the storefront shows its built-in content.</p>}
              {on.map((k) => (
                <div key={k} className="seccard">
                  <div><b>{defs[k].name}</b><small>{defs[k].desc}</small></div>
                  <div className="row"><span className="caps tiny">{pg.sections[k].enabled ? 'Enabled' : 'Hidden'}</span>
                    <Toggle on={pg.sections[k].enabled} label={`${defs[k].name} enabled`} onChange={(v) => call(() => api(`/admin/pages/${page}/sections/${k}`, { method: 'PUT', body: { enabled: v } }))} />
                    <button className="pillbtn" onClick={() => setModal(k)}>Edit</button></div>
                </div>))}
              {avail.length > 0 && <><h4 className="caps sub2">Available sections</h4>{avail.map((k) => (
                <div key={k} className="seccard avail"><div><b>{defs[k].name}</b><small>{defs[k].desc}</small></div><button className="pillbtn" onClick={() => setModal(k)}><Icon n="plus" size={14} /> Create</button></div>))}</>}
            </>}
          </section>
          {page === 'footer' && <SocialLinks setErr={setErr} />}
        </div>
      </div>
      {modal && <SectionModal def={defs[modal]} item={pg.sections[modal]} onClose={() => setModal(null)}
        onSave={async (data) => { await call(() => api(`/admin/pages/${page}/sections/${modal}`, { method: 'PUT', body: { data } })); setModal(null) }}
        onDelete={async () => { if (!window.confirm(`Remove “${defs[modal].name}”? Its content will be deleted.`)) return; await call(() => api(`/admin/pages/${page}/sections/${modal}`, { method: 'DELETE' })); setModal(null) }} />}
    </>
  )
}
