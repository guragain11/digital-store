import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/ui.jsx'
import { npr } from './AdminDash.jsx'

const PER = 20

function Select({ label, value, onChange, options }) {
  return (
    <label className="fsel"><span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  )
}

export default function Products({ products }) {
  const nav = useNavigate()
  const [f, setF] = useState({ q: '', show: 'active', life: '', stock: '', sale: '', feat: '', sort: 'recent' })
  const [page, setPage] = useState(1)
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setPage(1) }

  const list = useMemo(() => {
    const q = f.q.toLowerCase()
    let r = products.filter((p) =>
      (f.show === 'all' || p.lifecycle !== 'draft') &&
      (!f.life || p.lifecycle === f.life) &&
      (!f.stock || (f.stock === 'in' ? p.qty > 5 : f.stock === 'low' ? p.qty > 0 && p.qty <= 5 : p.qty <= 0)) &&
      (!f.sale || (f.sale === 'yes' ? !!p.mrp : !p.mrp)) &&
      (!f.feat || (f.feat === 'yes' ? p.featured : !p.featured)) &&
      (!q || (p.name + p.sku + p.brand + p.category).toLowerCase().includes(q)))
    const by = { recent: (a, b) => b.id - a.id, name: (a, b) => a.name.localeCompare(b.name), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price }
    return [...r].sort(by[f.sort])
  }, [products, f])
  const pages = Math.max(1, Math.ceil(list.length / PER))
  const shown = list.slice((page - 1) * PER, page * PER)

  return (
    <>
      <div className="phead">
        <button className="backbtn" onClick={() => nav(-1)}><Icon n="arrow" size={14} className="flip" /> Back</button>
        <div className="row between"><div><h1 className="dh">Products</h1><p className="dsub">Every product in the catalog, with its live stock position.</p></div>
          <button className="pillbtn dark" onClick={() => nav('/admin/products/new')}><Icon n="plus" size={15} /> New product</button></div>
      </div>
      <div className="dpanel filters2">
        <label className="fsel wide"><span>Search</span><div className="fsearch"><Icon n="search" size={16} /><input placeholder="Search products…" value={f.q} onChange={(e) => set('q')(e.target.value)} /></div></label>
        <Select label="Show" value={f.show} onChange={set('show')} options={[['active', 'Active products'], ['all', 'All products']]} />
        <Select label="Lifecycle" value={f.life} onChange={set('life')} options={[['', 'Any'], ['published', 'Published'], ['unlisted', 'Unlisted'], ['draft', 'Draft']]} />
        <Select label="Stock" value={f.stock} onChange={set('stock')} options={[['', 'Any'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']]} />
        <Select label="On sale" value={f.sale} onChange={set('sale')} options={[['', 'Any'], ['yes', 'On sale'], ['no', 'Not on sale']]} />
        <Select label="Featured" value={f.feat} onChange={set('feat')} options={[['', 'Any'], ['yes', 'Featured'], ['no', 'Not featured']]} />
        <Select label="Sort" value={f.sort} onChange={set('sort')} options={[['recent', 'Recently updated'], ['name', 'Name A–Z'], ['low', 'Price: low to high'], ['high', 'Price: high to low']]} />
      </div>
      <section className="dpanel tpanel">
        <h3 className="tt">Products</h3>
        <div className="dtable big"><table>
          <thead><tr><th className="cb"><input type="checkbox" aria-label="Select all" /></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>{shown.map((p) => (
            <tr key={p.id} className="clickrow" tabIndex={0} onClick={() => nav('/admin/products/' + p.id)} onKeyDown={(e) => e.key === 'Enter' && nav('/admin/products/' + p.id)}>
              <td className="cb" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${p.name}`} /></td>
              <td><b className="pname">{p.name} <Icon n="chevron" size={13} className="rr" /></b><small className="skutxt">{p.sku}</small></td>
              <td><div>{p.category}<br /><small>{p.brand}</small></div></td>
              <td>{npr(p.price)}{p.mrp && <><br /><small><s>{npr(p.mrp)}</s></small></>}</td>
              <td>{p.qty <= 0 ? <span className="tag2 no">Out of stock</span> : p.qty <= 5 ? <span className="tag2 low">Low · {p.qty}</span> : <span className="tag2">{p.qty} in stock</span>}<br /><small>Tracked</small></td>
              <td><span className={'tag2 ' + (p.lifecycle === 'published' ? 'ok' : 'mute')}>{p.lifecycle[0].toUpperCase() + p.lifecycle.slice(1)}</span>{p.qty <= 0 && <><br /><small className="neg">Not purchasable</small></>}</td>
            </tr>))}</tbody>
        </table></div>
        {!shown.length && <p className="dempty">No products match these filters.</p>}
        <footer className="pager">
          <span>Showing {list.length ? (page - 1) * PER + 1 : 0}–{Math.min(page * PER, list.length)} of {list.length}</span>
          <div className="row"><button className="pillbtn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="pillbtn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>
        </footer>
      </section>

    </>
  )
}
