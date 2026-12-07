import * as INV from './AdminInventory.jsx'
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { api, loadProducts } from '../api.js'
import { Icon } from '../components/ui.jsx'
import { useStore } from '../store.jsx'
import '../admin.css'
import Dashboard from './AdminDash.jsx'
import Products from './AdminProducts.jsx'
import { Brands, BrandSeries } from './AdminCatalog.jsx'
import { ProductDetail, ProductForm } from './AdminProductPages.jsx'
import Content from './AdminContent.jsx'
import * as R from './AdminRef.jsx'
import PagesCms from './AdminPagesCms.jsx'

const NAV = [
  ['Overview', 'dash', [['', 'Dashboard'], ['analytics', 'Analytics']]],
  ['Catalog', 'tag', [['catalog/categories', 'Categories'], ['catalog/brands', 'Brands'], ['catalog/tags', 'Tags'], ['catalog/jobs', 'Catalog jobs']]],
  ['Products', 'box', [['products', 'Products'], ['products/jobs', 'Product jobs']]],
  ['Inventory', 'layers', [['inventory', 'Stock levels'], ['inventory/history', 'Stock history'], ['inventory/jobs', 'Import & export'], ['inventory/labels', 'Barcode labels']]],
  ['Orders & Payments', 'cart', [['orders', 'Orders'], ['payments', 'Payments'], ['refunds', 'Refunds'], ['returns', 'Returns'], ['checkout-sessions', 'Checkout Sessions'], ['carts', 'Carts']]],
  ['Commerce', 'truck', [['shipping', 'Shipping'], ['emi', 'EMI']]],
  ['Content', 'chat', [['content/pages', 'Pages'], ['seo', 'SEO'], ['page-seo', 'Page SEO'], ['navigation', 'Navigation'], ['content/blog', 'Blog'], ['content/faqs', 'FAQs']]],
  ['Ads & Banners', 'star', [['ads/banners', 'Banners'], ['ads/placements', 'Placements'], ['ads/campaigns', 'Campaigns'], ['ads/special-deals', 'Special Deals'], ['promotions', 'Coupons'], ['newsletter', 'Newsletter'], ['ads/analytics', 'Banner Analytics']]],
  ['Access', 'users', [['users', 'Users'], ['access/team', 'Team'], ['access/roles', 'Roles']]],
  ['Support', 'mail', [['support/feedback', 'Feedback'], ['reviews', 'Reviews'], ['reviews/reports', 'Reported reviews']]],
  ['System', 'shield', [['settings', 'Settings'], ['activity', 'Activity Log'], ['system/maintenance', 'Maintenance'], ['system/backups/keys', 'Backup key'], ['system/backups', 'Backups']]],
]
const crumbsFor = (path) => {
  const seg = path.replace(/^\/admin\/?/, '').split('/').filter(Boolean)
  const out = [['Dashboard', '/admin']]
  if (!seg.length) return out
  const top = { products: 'Products', catalog: 'Catalog', inventory: 'Inventory', orders: 'Orders', users: 'Users' }[seg[0]]
  if (seg[0] === 'catalog') { out.push(['Catalog', '/admin/catalog/categories']); out.push([{ brands: 'Brands', categories: 'Categories' }[seg[1]] || 'Page', '/admin/catalog/' + seg[1]]); if (seg[3]) out.push(['Series', null]); return out }
  if (seg[0] === 'products') { out.push(['Products', '/admin/products']); if (seg[1]) out.push([seg[1] === 'new' ? 'New' : 'Product', seg[2] ? '/admin/products/' + seg[1] : null]); if (seg[2]) out.push(['Edit', null]); return out }
  out.push([top || LABELS['/admin/' + seg.join('/')] || 'Page', null])
  return out
}
const LABELS = Object.fromEntries(NAV.flatMap(([, , items]) => items.map(([p, l]) => ['/admin' + (p ? '/' + p : ''), l])))

// Which permission each admin page needs (mirrors the server's checks in server/index.js).
export function pagePerm(p) {
  p = p.replace(/^\/admin\/?/, '')
  if (p === '' || p === 'profile') return null
  const top = p.split('/')[0]
  if (['catalog', 'products', 'inventory'].includes(top)) return 'catalog'
  if (['analytics', 'orders', 'payments', 'refunds', 'returns', 'checkout-sessions', 'carts', 'shipping', 'emi'].includes(top)) return 'orders'
  if (['content', 'seo', 'page-seo', 'navigation'].includes(top)) return 'content'
  if (['ads', 'promotions', 'newsletter'].includes(top)) return 'marketing'
  if (['users', 'support', 'reviews'].includes(top)) return 'customers'
  return 'settings'
}
export const hasPerm = (perms, need) => !need || (perms || []).includes('*') || (perms || []).includes(need)
const PERM_NAMES = { catalog: 'Catalog & products', orders: 'Orders & payments', content: 'Content & SEO', marketing: 'Banners & promotions', customers: 'Customers', settings: 'Settings & system' }
function NoAccess({ need }) {
  return (
    <div className="dpanel soon">
      <h1 className="dh">No access</h1>
      <p className="dsub">Your role doesn't include <b>{PERM_NAMES[need] || need}</b>. Ask a full admin to update your role on the Team page.</p>
      <Link to="/admin" className="pillbtn">Back to dashboard</Link>
    </div>
  )
}

function ComingSoon() {
  const { pathname } = useLocation()
  const title = LABELS[pathname] || 'This section'
  return (
    <div className="dpanel soon">
      <h1 className="dh">{title}</h1>
      <p className="dsub">This section isn't built yet. It's listed here so the layout matches the full dashboard.</p>
      <Link to="/admin" className="pillbtn">Back to dashboard</Link>
    </div>
  )
}

export default function Admin() {
  const { user, logout } = useStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [closed, setClosed] = useState({})
  const [data, setData] = useState({ orders: [], products: [], customers: [] })
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [perms, setPerms] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const me = await api('/auth/me')
      setPerms(me.perms || [])
      const p = me.perms || [], ok = (k) => p.includes('*') || p.includes(k)
      const [orders, products, customers] = await Promise.all([
        ok('orders') ? api('/admin/orders') : [], api('/products?all=1'), ok('customers') || ok('settings') ? api('/admin/customers') : []])
      setData({ orders, products, customers, perms: p }); setErr(''); loadProducts()
    } catch (e) { setErr(e.message) } finally { setLoading(false) }
  }, [])
  useEffect(() => { if (user?.role === 'admin') refresh() }, [user, refresh])
  useEffect(() => setOpen(false), [pathname])

  if (!user) return <div className="container empty big"><h1>Admin login required</h1><Link className="btn inline" to="/login?next=/admin">Login</Link></div>
  if (user.role !== 'admin') return <div className="container empty big"><h1>Admins only</h1><p>This account doesn't have access.</p></div>

  const ctx = { ...data, refresh, setErr }
  const q = filter.trim().toLowerCase()
  return (
    <div className="adm">
      <aside className={'sidebar' + (open ? ' open' : '')} aria-label="Admin navigation">
        <Link to="/admin" className="logo"><span className="logo-mark"><Icon n="bolt" size={18} fill /></span><span className="logo-text">Digital Store<small>Admin</small></span></Link>
        <div className="menusearch"><Icon n="search" size={16} /><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search menu…" aria-label="Search menu" /></div>
        <nav>
          {NAV.map(([group, icon, items]) => {
            const shown = items.filter(([p, label]) => hasPerm(perms, pagePerm('/admin/' + p)) && (!q || label.toLowerCase().includes(q) || group.toLowerCase().includes(q)))
            if (!shown.length) return null
            const isOpen = q || !closed[group]
            return (
              <div key={group} className="ngroup">
                <button className="ghead" aria-expanded={!!isOpen} onClick={() => setClosed({ ...closed, [group]: !closed[group] })}>
                  <Icon n={icon} size={17} /><span>{group}</span><Icon n="chevron" size={15} className={isOpen ? '' : 'rot'} />
                </button>
                {isOpen && shown.map(([p, label]) => (
                  <NavLink key={p} to={'/admin' + (p ? '/' + p : '')} end className="navitem">{label}</NavLink>
                ))}
              </div>
            )
          })}
        </nav>
        <div className="sidefoot">
          <Link to="/admin/profile" className="prof"><span className="avatar">{user.name[0]}</span><div><b>{user.name}</b><small>{user.email}</small></div></Link>
          <Link to="/" className="navitem"><Icon n="store" size={17} />View storefront</Link>
          <button className="navitem" onClick={logout}><Icon n="logout" size={17} />Log out</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="admmain">
        <header className="admtop">
          <button className="iconbtn burger2" onClick={() => setOpen(true)} aria-label="Open sidebar"><Icon n="menu" /></button>
          <nav className="bc" aria-label="Breadcrumb">{crumbsFor(pathname).map(([l, to], i, a) => <span key={l + i}>{i > 0 && ' > '}{to && i < a.length - 1 ? <Link to={to}>{l}</Link> : <b>{l}</b>}</span>)}</nav>
          <div className="row"><button className="iconbtn" onClick={refresh} aria-label="Refresh data"><Icon n="refresh" size={18} /></button></div>
        </header>
        <div className="admbody">
          {err && <p role="alert" className="aerr">{err}</p>}
          {loading ? <div className="skel" aria-busy="true" /> : !hasPerm(perms, pagePerm(pathname)) ? <NoAccess need={pagePerm(pathname)} /> : (
            <Routes>
              <Route index element={<Dashboard perms={perms || []} allow={(p) => hasPerm(perms, pagePerm('/admin/' + p))} />} />
              <Route path="analytics" element={<R.Analytics2 {...ctx} />} />
              <Route path="products" element={<Products {...ctx} />} />
              <Route path="products/new" element={<ProductForm {...ctx} />} />
              <Route path="products/jobs" element={<R.ProductJobs {...ctx} />} />
              <Route path="products/:id" element={<ProductDetail {...ctx} />} />
              <Route path="products/:id/edit" element={<ProductForm {...ctx} edit />} />
              <Route path="catalog/categories" element={<R.Categories {...ctx} />} />
              <Route path="catalog/brands" element={<Brands {...ctx} />} />
              <Route path="catalog/brands/:id/series" element={<BrandSeries {...ctx} />} />
              <Route path="catalog/tags" element={<R.Tags />} />
              <Route path="catalog/jobs" element={<R.CatalogJobs {...ctx} />} />
              <Route path="inventory" element={<INV.StockLevels />} />
              <Route path="inventory/history" element={<INV.StockHistory />} />
              <Route path="inventory/jobs" element={<INV.InventoryJobs />} />
              <Route path="inventory/labels" element={<INV.Labels />} />
              <Route path="orders" element={<R.Orders2 {...ctx} />} />
              <Route path="payments" element={<R.Payments2 {...ctx} />} />
              <Route path="refunds" element={<R.Refunds2 {...ctx} />} />
              <Route path="returns" element={<R.Returns2 />} />
              <Route path="checkout-sessions" element={<R.CheckoutSessions {...ctx} />} />
              <Route path="carts" element={<R.Carts {...ctx} />} />
              <Route path="shipping" element={<R.Shipping2 {...ctx} />} />
              <Route path="emi" element={<R.Emi />} />
              <Route path="content/pages" element={<PagesCms setErr={setErr} />} />
              {['seo', 'blog', 'faqs'].map((k) => <Route key={k} path={k === 'seo' ? 'seo' : 'content/' + k} element={<Content kind={k} setErr={setErr} />} />)}
              <Route path="page-seo" element={<R.PageSeo {...ctx} />} />
              <Route path="navigation" element={<R.Navigation />} />
              <Route path="ads/banners" element={<R.Banners />} />
              <Route path="ads/placements" element={<R.Placements />} />
              <Route path="ads/campaigns" element={<R.Campaigns />} />
              <Route path="ads/special-deals" element={<R.SpecialDeals />} />
              <Route path="promotions" element={<R.Coupons />} />
              <Route path="newsletter" element={<R.Newsletter />} />
              <Route path="ads/analytics" element={<R.BannerAnalytics />} />
              <Route path="users" element={<R.Users2 {...ctx} />} />
              <Route path="access/team" element={<R.Team {...ctx} />} />
              <Route path="access/roles" element={<R.Roles {...ctx} />} />
              <Route path="support/feedback" element={<R.Feedback setErr={setErr} />} />
              <Route path="reviews" element={<R.Reviews />} />
              <Route path="reviews/reports" element={<R.ReportedReviews />} />
              <Route path="settings" element={<R.Settings {...ctx} />} />
              <Route path="activity" element={<R.Activity {...ctx} />} />
              <Route path="system/maintenance" element={<R.Maintenance {...ctx} />} />
              <Route path="system/backups" element={<R.Backups {...ctx} />} />
              <Route path="system/backups/keys" element={<R.BackupKey />} />
              <Route path="profile" element={<R.Profile />} />
              <Route path="*" element={<ComingSoon />} />
            </Routes>
          )}
        </div>
      </div>
    </div>
  )
}
