import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, loadProducts, uploadImage } from '../api.js'
import { U } from '../data.js'
import { npr } from './AdminDash.jsx'
import { BackBtn, Toggle } from './AdminCatalog.jsx'

const Head = ({ title, sub }) => <div className="hcard"><h1 className="dh">{title}</h1><p className="dsub">{sub}</p></div>
const Req = () => <span className="req"> *</span>

/* ---------- New product / Edit details ---------- */
export function ProductForm({ products, refresh, setErr, edit }) {
  const nav = useNavigate()
  const { id } = useParams()
  const [brands, setBrands] = useState([])
  const [series, setSeries] = useState([])
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({ name: '', sku: '', slug: '', mrp: '', price: '', category: '', subcategory: '', brand: '', series: '', short_description: '', description: '' })
  const [orig, setOrig] = useState(null)
  const [extraCats, setExtraCats] = useState([])
  useEffect(() => { api('/admin/records/categories').then((r) => setExtraCats(r.map((c) => c.slug))).catch(() => {}) }, [])
  const categories = [...new Set([...products.map((p) => p.category), ...extraCats].filter(Boolean))].sort()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => { api('/admin/brands').then(setBrands).catch(() => {}) }, [])
  useEffect(() => {
    if (!edit) return
    api('/admin/products/' + id).then((p) => {
      setOrig(p)
      setF({ name: p.name, sku: p.sku || '', slug: p.slug, mrp: p.mrp || '', price: p.price, category: p.category, subcategory: p.extra.subcategory || '', brand: p.brand, series: p.extra.series || '', short_description: p.extra.short_description || '', description: p.description || '' })
    }).catch((e) => setErr(e.message))
  }, [edit, id, setErr])
  useEffect(() => {
    const b = brands.find((x) => x.name === f.brand)
    if (!b) return setSeries([])
    api(`/admin/brands/${b.id}/series`).then(setSeries).catch(() => setSeries([]))
  }, [f.brand, brands])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      const body = { name: f.name, sku: f.sku, brand: f.brand, category: f.category, price: +f.price, mrp: f.mrp ? +f.mrp : null, description: f.description, image: orig?.image || '', qty: orig?.qty ?? 0, featured: orig?.featured, lifecycle: orig?.lifecycle || 'draft' }
      let pid = id
      if (edit) await api('/admin/products/' + id, { method: 'PUT', body })
      else pid = (await api('/admin/products', { method: 'POST', body })).id
      await api(`/admin/products/${pid}/extra`, { method: 'PATCH', body: { subcategory: f.subcategory, series: f.series, short_description: f.short_description, ...(f.slug ? { slug: f.slug } : {}) } })
      await refresh(); loadProducts()
      nav('/admin/products/' + pid)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <>
      <BackBtn />
      <Head title={edit ? 'Edit details' : 'New product'} sub={edit ? 'Core fields. Pricing, media, SEO and stock are edited on the product page.' : 'Products start as drafts. Stock is untracked until the first adjustment.'} />
      <form className="dpanel pform" onSubmit={submit}>
        <label><span>Name<Req /></span><input required placeholder="Wireless headphones" value={f.name} onChange={set('name')} /></label>
        <label>SKU<input value={f.sku} onChange={set('sku')} /></label>
        <label>Slug<input placeholder="Generated from the name when left blank" value={f.slug} onChange={set('slug')} /></label>
        <div className="stack"><label><span>MRP<Req /></span><input required type="number" min="1" placeholder="100.00" value={f.mrp} onChange={set('mrp')} /></label>
          <label><span>Selling price<Req /></span><input required type="number" min="1" value={f.price} onChange={set('price')} /></label></div>
        <label><span>Category<Req /></span><select required value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, subcategory: '' })}><option value="">Select</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Subcategory<input disabled={!f.category} placeholder="— None —" value={f.subcategory} onChange={set('subcategory')} />{!f.category && <small className="muted">Choose a category first.</small>}</label>
        <label>Brand<select value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value, series: '' })}><option value="">— None —</option>{brands.map((b) => <option key={b.id}>{b.name}</option>)}</select></label>
        <label>Series<select disabled={!f.brand} value={f.series} onChange={set('series')}><option value="">— None —</option>{series.map((s) => <option key={s.id}>{s.name}</option>)}</select>{!f.brand && <small className="muted">Choose a brand first.</small>}</label>
        <label>Short description<textarea rows="2" maxLength="300" value={f.short_description} onChange={set('short_description')} /></label>
        <label>Description<textarea rows="6" value={f.description} onChange={set('description')} /></label>
        <div className="row formfoot"><button type="button" className="pillbtn" onClick={() => nav(-1)}>Cancel</button><button className="pillbtn dark" disabled={busy || (edit && !orig)}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Create product'}</button></div>
      </form>
    </>
  )
}

/* ---------- Product detail ---------- */
const SEO_FIELDS = [['meta_title', 'Meta title', 1], ['meta_description', 'Meta description', 1], ['meta_keywords', 'Meta keywords', 1], ['og_title', 'OG title'], ['og_type', 'OG type'], ['og_site_name', 'OG site name'], ['og_description', 'OG description'], ['twitter_card', 'Twitter card'], ['twitter_site', 'Twitter site'], ['twitter_creator', 'Twitter creator'], ['twitter_title', 'Twitter title'], ['twitter_description', 'Twitter description'], ['canonical_url', 'Canonical URL'], ['og_url', 'OG URL']]
const DIMS = [['length', 'Length'], ['width', 'Width'], ['height', 'Height'], ['weight', 'Weight']]

function Section({ title, children, caps }) {
  return <section className="dpanel psec"><h3 className={caps ? 'caps' : ''}>{title}</h3>{children}</section>
}


/* ---------- Options (axes) + Variants ---------- */
function VariantCard({ v, axes, multi, onSaved, setErr }) {
  const [f, setF] = useState(v)
  const [busy, setBusy] = useState(false)
  useEffect(() => setF(v), [v])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); await onSaved() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const body = (extra = {}) => ({ ...f, ...extra, price: +f.price, mrp: f.mrp ? +f.mrp : null, qty: +f.qty || 0 })
  const upload = async (e) => {
    const file = e.target.files[0]; if (!file) return
    run(async () => { const image = await uploadImage(file); await api('/admin/variants/' + v.id, { method: 'PUT', body: body({ image }) }) }); e.target.value = ''
  }
  return (
    <div className={'vcard' + (f.active ? '' : ' off')}>
      <h4>{v.name} {v.is_default ? <span className="tag2 ok">Default</span> : null} {!v.active && <span className="tag2 mute">Inactive</span>}</h4>
      <div className="vgrid">
        <label>Name<input value={f.name} onChange={set('name')} /></label>
        <label>SKU<input value={f.sku || ''} onChange={set('sku')} /></label>
        <label>MRP<input type="number" min="0" value={f.mrp || ''} onChange={set('mrp')} /></label>
        <label>Selling price<input type="number" min="1" value={f.price} onChange={set('price')} /></label>
        <label>Quantity<input type="number" min="0" value={f.qty} onChange={set('qty')} /></label>
        {axes.map((a) => <label key={a.name}>{a.name}<input value={f.attrs?.[a.name] || ''} onChange={(e) => setF({ ...f, attrs: { ...f.attrs, [a.name]: e.target.value } })} /></label>)}
      </div>
      <div className="glabel">Gallery ({f.image ? 1 : 0}/20) — first image is the thumbnail</div>
      <div className="row wrap">
        {f.image ? <img src={U(f.image, 120)} alt="" width="48" height="48" style={{ borderRadius: 10, objectFit: 'cover' }} /> : <span className="muted">No image</span>}
        <label className="pillbtn">Add image<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} /></label>
      </div>
      <div className="row wrap">
        <button className="pillbtn dark" disabled={busy} onClick={() => run(() => api('/admin/variants/' + v.id, { method: 'PUT', body: body() }))}>Save</button>
        <button className="pillbtn" disabled={busy} onClick={() => run(() => api('/admin/variants/' + v.id, { method: 'PUT', body: body({ active: f.active ? 0 : 1 }) }))}>{f.active ? 'Deactivate' : 'Activate'}</button>
        {multi && <button className="pillbtn danger" disabled={busy} onClick={() => window.confirm(`Delete variant "${v.name}"?`) && run(() => api('/admin/variants/' + v.id, { method: 'DELETE' }))}>Delete</button>}
      </div>
    </div>
  )
}

function VariantsEditor({ pid, onChange, setErr }) {
  const [vs, setVs] = useState(null)
  const [axes, setAxes] = useState([])
  const [ax, setAx] = useState({ name: '', first: '' })
  const [nv, setNv] = useState(null)
  const load = useCallback(async () => {
    try {
      const [v, p] = await Promise.all([api(`/admin/products/${pid}/variants`), api('/admin/products/' + pid)])
      setVs(v); setAxes(p.extra.axes || []); onChange?.(v)
    } catch (e) { setErr(e.message) }
  }, [pid, setErr, onChange])
  useEffect(() => { load() }, [load])
  const addAxis = async (e) => {
    e.preventDefault(); setErr('')
    try { await api(`/admin/products/${pid}/axes`, { method: 'POST', body: ax }); setAx({ name: '', first: '' }); load() } catch (x) { setErr(x.message) }
  }
  const dropAxis = async (name) => { try { await api(`/admin/products/${pid}/axes/${encodeURIComponent(name)}`, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) } }
  const addVariant = async (e) => {
    e.preventDefault(); setErr('')
    try { await api(`/admin/products/${pid}/variants`, { method: 'POST', body: { ...nv, attrs: nv.attrs || {} } }); setNv(null); load() } catch (x) { setErr(x.message) }
  }
  if (!vs) return <div className="skel" />
  return (
    <>
      <Section title="Options" caps>
        <p className="dsub">The axes a customer chooses along, such as Storage or Size. Every variant carries exactly one value per axis, so adding an axis assigns its first value to all {vs.length} existing variants.</p>
        {axes.length ? <ul className="axes">{axes.map((a) => <li key={a.name}><b>{a.name}</b> <button className="iconbtn" aria-label={`Remove ${a.name}`} onClick={() => window.confirm(`Remove option "${a.name}"?`) && dropAxis(a.name)}>✕</button></li>)}</ul> : <p className="dsub">No options yet. This product has a single line of variants.</p>}
        <form className="two" onSubmit={addAxis}>
          <label>Name<input required placeholder="Text — Storage, Size, Material" value={ax.name} onChange={(e) => setAx({ ...ax, name: e.target.value })} /></label>
          <label>First value — every existing variant becomes this<input required value={ax.first} onChange={(e) => setAx({ ...ax, first: e.target.value })} /></label>
          <button className="pillbtn dark" style={{ justifySelf: 'start' }}>Add axis</button>
        </form>
      </Section>
      <Section title="Variants" caps>
        <p className="dsub">Price, SKU and stock live here. The product's displayed price is the lowest across its live variants and is recalculated whenever one is saved.</p>
        {vs.map((v) => <VariantCard key={v.id} v={v} axes={axes} multi={vs.length > 1} onSaved={load} setErr={setErr} />)}
        {nv ? (
          <form className="vcard" onSubmit={addVariant}>
            <div className="vgrid">
              <label>Name<input required value={nv.name} onChange={(e) => setNv({ ...nv, name: e.target.value })} /></label>
              <label>SKU<input value={nv.sku || ''} onChange={(e) => setNv({ ...nv, sku: e.target.value })} /></label>
              <label>MRP<input type="number" min="0" value={nv.mrp || ''} onChange={(e) => setNv({ ...nv, mrp: e.target.value })} /></label>
              <label>Selling price<input required type="number" min="1" value={nv.price || ''} onChange={(e) => setNv({ ...nv, price: e.target.value })} /></label>
              <label>Quantity<input type="number" min="0" value={nv.qty ?? 0} onChange={(e) => setNv({ ...nv, qty: e.target.value })} /></label>
              {axes.map((a) => <label key={a.name}>{a.name}<input required value={nv.attrs?.[a.name] || ''} onChange={(e) => setNv({ ...nv, attrs: { ...nv.attrs, [a.name]: e.target.value } })} /></label>)}
            </div>
            <div className="row"><button className="pillbtn dark">Create variant</button><button type="button" className="pillbtn" onClick={() => setNv(null)}>Cancel</button></div>
          </form>
        ) : <button className="pillbtn" style={{ justifySelf: 'start' }} onClick={() => setNv({ name: '', price: '', qty: 0 })}>Add variant</button>}
      </Section>
    </>
  )
}

export function ProductDetail({ refresh, setErr }) {
  const { id } = useParams()
  const nav = useNavigate()
  const [p, setP] = useState(null)
  const [x, setX] = useState({})
  const [specs, setSpecs] = useState([])
  const [qty, setQty] = useState('')
  const [life, setLife] = useState('draft')
  const [flags, setFlags] = useState({})
  const [msg, setMsg] = useState('')
  const [upl, setUpl] = useState(false)
  const [vlist, setVlist] = useState([])

  const load = useCallback(() => api('/admin/products/' + id).then((d) => {
    setP(d); setX(d.extra || {}); setSpecs(Object.entries(d.specs || {})); setQty(String(d.qty)); setLife(d.lifecycle)
    setFlags({ featured: d.featured, is_new: d.isNew, trending: !!d.extra.trending, best_seller: !!d.extra.best_seller })
  }).catch((e) => setErr(e.message)), [id, setErr])
  useEffect(() => { load() }, [load])

  const patch = async (body, label) => {
    setErr(''); setMsg('')
    try { await api(`/admin/products/${id}/extra`, { method: 'PATCH', body }); setMsg(label + ' saved'); await load(); refresh(); loadProducts() } catch (e) { setErr(e.message) }
  }
  const remove = async () => {
    if (!window.confirm(`Delete "${p.name}"? This can't be undone.`)) return
    try { await api('/admin/products/' + id, { method: 'DELETE' }); await refresh(); nav('/admin/products') } catch (e) { setErr(e.message) }
  }
  const saveStock = async () => {
    const n = Math.max(0, Math.floor(+qty) || 0)
    try { await api(`/admin/products/${id}/stock`, { method: 'PATCH', body: { qty: n } }); await patch({ stock_status: x.stock_status || 'in_stock' }, 'Stock') } catch (e) { setErr(e.message) }
  }
  const upload = async (e) => {
    const file = e.target.files[0]; if (!file) return
    setUpl(true)
    try { const image = await uploadImage(file); await patch({ image }, 'Thumbnail') } catch (er) { setErr(er.message) } finally { setUpl(false); e.target.value = '' }
  }
  const gal = p?.gallery || []
  const addGal = async (e) => {
    const file = e.target.files[0]; if (!file) return
    setUpl(true); setErr(''); setMsg('')
    try {
      const image = await uploadImage(file)
      await api(`/admin/products/${id}/gallery`, { method: 'POST', body: { image } })
      await load(); loadProducts()
    } catch (er) { setErr(er.message) } finally { setUpl(false); e.target.value = '' }
  }
  const dropGal = async (gid) => {
    if (!window.confirm('Remove this photo from the gallery?')) return
    setErr(''); setMsg('')
    try { await api(`/admin/products/${id}/gallery/${gid}`, { method: 'DELETE' }); await load(); loadProducts() } catch (er) { setErr(er.message) }
  }
  const onVariants = useCallback((v) => { setVlist(v); load() }, [load])
  if (!p) return <div className="skel" aria-busy="true" />
  const seo = x.seo || {}, dims = x.dims || {}
  const setSeo = (k) => (e) => setX({ ...x, seo: { ...seo, [k]: e.target.value } })
  const setDim = (k) => (e) => setX({ ...x, dims: { ...dims, [k]: e.target.value } })

  return (
    <>
      <BackBtn />
      <div className="hcard row between wrap"><div><h1 className="dh">{p.name}</h1><p className="dsub">{[p.category, p.brand].filter(Boolean).join(' · ')}</p></div>
        <div className="row wrap"><Link className="pillbtn" to={'/products/' + p.slug} target="_blank">View as customer</Link><Link className="pillbtn" to={`/admin/products/${id}/edit`}>Edit details</Link><button className="pillbtn danger" onClick={remove}>Delete</button></div></div>
      {msg && <p role="status" className="okmsg">{msg}</p>}

      <Section title="Pricing" caps>
        {(() => { const ps = vlist.filter((v) => v.active).map((v) => v.price); const lo = Math.min(...ps), hi = Math.max(...ps); return (
          <dl className="kv"><div><dt>Price range</dt><dd>{ps.length ? (lo === hi ? npr(lo) : `${npr(lo)} – ${npr(hi)}`) : npr(p.price)}</dd></div><div><dt>MRP</dt><dd>{p.mrp ? npr(p.mrp) : '—'}</dd></div><div><dt>Variants</dt><dd>{vlist.length}</dd></div><div><dt>Charged now</dt><dd>{npr(p.price)}</dd></div></dl>) })()}
        <p className="dsub">These are the lowest and highest across this product's live variants, recalculated automatically. Edit them in Variants below, which is where the price is stored.</p>
      </Section>

      <VariantsEditor pid={id} onChange={onVariants} setErr={setErr} />

      <Section title="Lifecycle & discovery" caps>
        <label className="fsel" style={{ maxWidth: 260 }}><span>Lifecycle</span><select value={life} onChange={(e) => setLife(e.target.value)}><option value="published">Published</option><option value="unlisted">Unlisted</option><option value="draft">Draft</option></select></label>
        <div className="flags">{[['featured', 'Featured'], ['trending', 'Trending'], ['best_seller', 'Best seller'], ['is_new', 'New arrival']].map(([k, l]) => (
          <label key={k} className="radio"><Toggle on={flags[k]} onChange={(v) => setFlags({ ...flags, [k]: v })} label={l} /> {l}</label>))}</div>
        <button className="pillbtn dark" onClick={() => patch({ lifecycle: life, ...flags }, 'Lifecycle')}>Save</button>
      </Section>

      <Section title="Media" caps>
        <div className="uploadrow">{p.image ? <img src={U(p.image, 200)} alt={x.thumb_alt || ''} width="96" height="96" /> : <div className="noimg">No image</div>}
          <div><label className="pillbtn">{upl ? 'Uploading…' : 'Browse files'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} disabled={upl} /></label>
            <small className="muted" style={{ display: 'block', marginTop: 6 }}>Supported: JPG, PNG, WebP (max 5 MB)</small></div></div>
        <label>Thumbnail alt text<input value={x.thumb_alt || ''} onChange={(e) => setX({ ...x, thumb_alt: e.target.value })} /></label>
        <div className="glabel">Gallery ({1 + gal.length}/20) — photos shown under the main image</div>
        <div className="row wrap">
          {gal.length ? gal.map((g) => (
            <span key={g.id} className="galitem">
              <img src={U(g.image, 120)} alt="" width="56" height="56" />
              <button type="button" className="iconbtn galx" aria-label="Remove photo" onClick={() => dropGal(g.id)}>✕</button>
            </span>
          )) : <span className="muted">No extra photos yet.</span>}
          <label className="pillbtn">{upl ? 'Uploading…' : 'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={addGal} disabled={upl} /></label>
        </div>
        <button className="pillbtn dark" onClick={() => patch({ thumb_alt: x.thumb_alt || '' }, 'Media')}>Save media</button>
      </Section>

      <Section title="Specifications & dimensions" caps>
        {!specs.length && <p className="dsub">No specifications yet.</p>}
        {specs.map(([k, v], i) => (
          <div className="two spec" key={i}>
            <input aria-label="Name" placeholder="Name" value={k} onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [e.target.value, s[1]] : s)))} />
            <div className="row"><input aria-label="Value" placeholder="Value" value={v} onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [s[0], e.target.value] : s)))} /><button type="button" className="iconbtn" aria-label="Remove" onClick={() => setSpecs(specs.filter((_, j) => j !== i))}>✕</button></div>
          </div>))}
        <button type="button" className="pillbtn" onClick={() => setSpecs([...specs, ['', '']])}>Add specification</button>
        <div className="dimgrid">{DIMS.map(([k, l]) => <label key={k}>{l}<input type="number" min="0" step="any" value={dims[k] || ''} onChange={setDim(k)} /></label>)}
          <label>Length unit<select value={dims.length_unit || 'cm'} onChange={setDim('length_unit')}><option>cm</option><option>mm</option><option>in</option></select></label>
          <label>Mass unit<select value={dims.mass_unit || 'g'} onChange={setDim('mass_unit')}><option>g</option><option>kg</option><option>lb</option></select></label></div>
        <button className="pillbtn dark" onClick={() => patch({ specs: Object.fromEntries(specs.filter(([k]) => k.trim())), dims }, 'Attributes')}>Save attributes</button>
      </Section>

      <Section title="SEO" caps>
        <div className="seogrid">{SEO_FIELDS.map(([k, l, r]) => <label key={k}><span>{l}{r && <Req />}</span><input value={seo[k] || ''} onChange={setSeo(k)} /></label>)}</div>
        <button className="pillbtn dark" onClick={() => patch({ seo }, 'SEO')}>Save SEO</button>
      </Section>

      <Section title="Stock" caps>
        <p><b>{p.qty > 0 ? `${p.qty} in stock` : 'Out of stock'}</b></p>
        <div className="two">
          <label>Quantity<input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <label>Stock status<select value={x.stock_status || 'in_stock'} onChange={(e) => setX({ ...x, stock_status: e.target.value })}><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option><option value="pre_order">Pre-order</option></select></label>
        </div>
        <button className="pillbtn dark" onClick={saveStock}>Save stock status</button>
      </Section>

      <Section title="Details" caps>
        <dl className="kv">
          <div><dt>SKU</dt><dd>{p.sku || '—'}</dd></div><div><dt>Slug</dt><dd>{p.slug}</dd></div><div><dt>Category</dt><dd>{p.category || '—'}</dd></div><div><dt>Brand</dt><dd>{p.brand || '—'}</dd></div>
          <div><dt>Series</dt><dd>{x.series || '—'}</dd></div><div><dt>Visibility</dt><dd>{p.lifecycle === 'published' ? 'Visible' : 'Hidden'}</dd></div><div><dt>Sale status</dt><dd>{p.mrp && p.mrp > p.price ? 'On sale' : 'Regular price'}</dd></div><div><dt>Tags</dt><dd>{x.tags || 'None'}</dd></div>
        </dl>
      </Section>
    </>
  )
}
