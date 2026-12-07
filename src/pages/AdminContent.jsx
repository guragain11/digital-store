import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { dt } from './AdminPages.jsx'

const CFG = {
  pages: { title: 'Pages', sub: 'Edit CMS pages, sections and footer content.', one: 'page', slug: true, body: 'Content', cols: ['Title', 'URL', 'Status', 'Updated'] },
  seo: { title: 'SEO Entries', sub: 'Manage meta titles and descriptions for any URL path.', one: 'SEO entry', slug: true, meta: true, cols: ['Path', 'Meta title', 'Status', 'Updated'] },
  blog: { title: 'Blog', sub: 'Manage blog posts and articles.', one: 'post', slug: true, body: 'Article', meta: true, cols: ['Post', 'Category', 'Author', 'Status', 'Date'] },
  faqs: { title: 'FAQs', sub: 'Manage frequently asked questions shown to customers', one: 'FAQ', add: 'Add FAQ', body: 'Answer', cols: ['#', 'Question', 'Answer', 'Created'], q: true },
}
const EMPTY = { title: '', slug: '', body: '', meta_title: '', meta_desc: '', published: 1, sort: 0 }

export default function Content({ kind, setErr }) {
  const c = CFG[kind]
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [tab, setTab] = useState('all')
  const load = useCallback(() => api('/admin/content/' + kind).then(setRows).catch((e) => setErr(e.message)), [kind, setErr])
  useEffect(() => { setRows(null); load() }, [load])
  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    try {
      await api('/admin/content/' + kind + (edit.id ? '/' + edit.id : ''), { method: edit.id ? 'PUT' : 'POST', body: edit })
      setEdit(null); load()
    } catch (x) { setErr(x.message) }
  }
  const remove = async () => {
    if (!window.confirm(`Delete "${edit.title}"? This can't be undone.`)) return
    try { await api('/admin/content/' + kind + '/' + edit.id, { method: 'DELETE' }); setEdit(null); load() } catch (x) { setErr(x.message) }
  }
  return (
    <>
      <div className="hcard row between wrap"><div><h1 className="dh">{c.title}</h1><p className="dsub">{kind === 'seo' && rows ? `${rows.length} entries · ` : ''}{c.sub}</p></div>
        <button className="pillbtn dark" onClick={() => setEdit({ ...EMPTY })}><Icon n="plus" size={15} /> {c.add || 'New ' + c.one}</button></div>
      {kind === 'blog' && <div className="reftabs" role="tablist">{[['all', 'All'], ['pub', 'Published'], ['draft', 'Draft']].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}{rows ? ` (${rows.filter((r) => v === 'all' || (v === 'pub' ? r.published : !r.published)).length})` : ''}</button>)}</div>}
      <section className="dpanel">
        {rows === null ? <div className="skel" /> : !rows.length ? <p className="dempty">Nothing here yet. Add your first {c.one}.</p> : (
          <div className="dtable big"><table>
            <thead><tr>{c.cols.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{rows.filter((r) => kind !== 'blog' || tab === 'all' || (tab === 'pub' ? r.published : !r.published)).map((r, i) => {
              const st = <span className={'tag2 ' + (r.published ? 'ok' : 'mute')}>{r.published ? 'Published' : 'Draft'}</span>
              const cells = kind === 'faqs' ? [i, <b key="q">{r.title}</b>, <span key="a" className="clamp2">{r.body}</span>, dt(r.created_at || r.updated_at)]
                : kind === 'blog' ? [<><b className="cellmain">{r.title}</b><small className="cellsub">{r.slug}</small></>, 'General', 'Admin', st, dt(r.updated_at)]
                  : [<b key="t">{r.title}</b>, kind === 'seo' ? r.meta_title || '—' : '/' + r.slug, st, dt(r.updated_at)]
              return <tr key={r.id} className="clickrow" tabIndex={0} onClick={() => setEdit({ ...r })} onKeyDown={(e) => e.key === 'Enter' && setEdit({ ...r })}>{cells.map((x, j) => <td key={j}>{x}</td>)}</tr>
            })}</tbody>
          </table></div>
        )}
      </section>
      {edit && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={edit.id ? 'Edit ' + c.one : 'New ' + c.one} onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <form className="formbox modalbox" onSubmit={save}>
            <div className="row between"><h3>{edit.id ? 'Edit' : 'New'} {c.one}</h3><button type="button" className="iconbtn" aria-label="Close" onClick={() => setEdit(null)}><Icon n="close" /></button></div>
            <label>{c.q ? 'Question' : kind === 'seo' ? 'Label' : 'Title'}<input required value={edit.title} onChange={f('title')} /></label>
            {c.slug && <label>{kind === 'seo' ? 'Path (e.g. products)' : 'URL slug'}<input value={edit.slug} onChange={f('slug')} placeholder="about-us" /></label>}
            {c.body && <label>{c.body}<textarea rows="7" value={edit.body} onChange={f('body')} /></label>}
            {c.meta && <><label>Meta title<input maxLength="120" value={edit.meta_title} onChange={f('meta_title')} /><small className="muted">{edit.meta_title.length}/120</small></label>
              <label>Meta description<textarea rows="2" maxLength="300" value={edit.meta_desc} onChange={f('meta_desc')} /><small className="muted">{edit.meta_desc.length}/300</small></label></>}
            <div className="two"><label>Order<input type="number" value={edit.sort} onChange={f('sort')} /></label>
              <label className="radio"><input type="checkbox" checked={!!edit.published} onChange={(e) => setEdit({ ...edit, published: e.target.checked ? 1 : 0 })} /> Published</label></div>
            <div className="row between"><button className="btn">Save</button>{edit.id && <button type="button" className="btn outline" style={{ color: 'var(--red)' }} onClick={remove}>Delete</button>}</div>
          </form>
        </div>
      )}
    </>
  )
}
