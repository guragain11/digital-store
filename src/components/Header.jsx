import { CmsLink, safeHref, usePage } from '../content.jsx'
import { api } from '../api.js'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CATEGORIES, PRODUCTS } from '../data.js'
import { useStore } from '../store.jsx'
import { Icon } from './ui.jsx'

function useMenu() {
  const [cats, setCats] = useState(CATEGORIES.slice(0, 6))
  const [links, setLinks] = useState([])
  useEffect(() => {
    Promise.all([api('/records/categories').catch(() => []), api('/records/nav').catch(() => [])]).then(([over, nav]) => {
      const bySlug = Object.fromEntries((over || []).map((c) => [c.slug, c]))
      const kids = (c) => String(c.children || '').split(',').map((x) => x.trim()).filter(Boolean)
      const base = CATEGORIES.map((c, i) => { const o = bySlug[c.slug]; return o ? { ...c, name: o.name || c.name, children: kids(o).length ? kids(o) : c.children, visible: o.visible !== false, sort: o.sort ?? i } : { ...c, visible: i < 6, sort: i } })
      const extra = (over || []).filter((c) => !CATEGORIES.some((b) => b.slug === c.slug)).map((c) => ({ slug: c.slug, name: c.name, children: kids(c), visible: c.visible !== false, sort: c.sort ?? 99 }))
      setCats([...base, ...extra].filter((c) => c.visible).sort((a, b) => a.sort - b.sort).slice(0, 8))
      setLinks((nav || []).filter((n) => safeHref(n.url)))
    })
  }, [])
  return [cats, links]
}

export default function Header() {
  const [cats, links] = useMenu()
  const { cart, wishlist, user } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const count = cart.filter((i) => PRODUCTS.some((p) => p.id === i.id)).reduce((s, i) => s + i.qty, 0)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const submit = (e) => { e.preventDefault(); nav('/search?q=' + encodeURIComponent(q)) }
  const close = () => setMenu(false)
  useEffect(() => {
    if (!menu) return
    document.body.classList.add('sheet-open')
    const k = (e) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', k)
    return () => { document.body.classList.remove('sheet-open'); window.removeEventListener('keydown', k) }
  }, [menu])
  const ann = usePage('header').sections.announcement

  return (
    <header className={'header' + (scrolled ? ' scrolled' : '')}>
      <div className="topbar">
        <div className="container row between">
          <span className="row"><Icon n="truck" size={15} /> {ann?.text ? (safeHref(ann.link) ? <CmsLink to={ann.link} className="annlink">{ann.text}</CmsLink> : ann.text) : 'Free delivery on orders over Rs. 50,000'}</span>
          <span className="toplinks"><Link to="/about">About</Link><Link to="/faq">FAQ</Link><Link to="/contact">Contact</Link></span>
        </div>
      </div>
      <div className="container mainbar">
        <button className="iconbtn burger" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><Icon n={menu ? 'close' : 'menu'} /></button>
        <Link to="/" className="logo" aria-label="Digital Store home"><span className="logo-mark"><Icon n="bolt" size={18} fill /></span><span className="logo-text">digital<b>store</b></span></Link>
        <form className="search" onSubmit={submit} role="search">
          <Icon n="search" size={18} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search iPhone, AirPods, drones…" aria-label="Search products" />
          <button type="submit" className="btn sm">Search</button>
        </form>
        <div className="actions">
          <a href="tel:0000000000" className="phone"><Icon n="phone" size={18} /><span>0000000000</span></a>
          <Link to="/account/wishlist" className="iconbtn" aria-label={`Wishlist, ${wishlist.length} items`}><Icon n="heart" />{wishlist.length > 0 && <i className="badge" key={wishlist.length}>{wishlist.length}</i>}</Link>
          <Link to="/cart" className="iconbtn" aria-label={`Cart, ${count} items`}><Icon n="cart" />{count > 0 && <i className="badge" key={count}>{count}</i>}</Link>
          <Link to={user ? '/account' : '/login'} className="iconbtn" aria-label={user ? 'My account' : 'Login'}><Icon n="user" /></Link>
        </div>
      </div>
      <nav className={'catnav' + (menu ? ' open' : '')} aria-label="Primary">
        <ul className="container" onClick={close}>
          <li><NavLink to="/products" end>All Products</NavLink></li>
          {cats.map((c) => (
            <li key={c.slug} className="has-sub">
              <NavLink to={`/categories/${c.slug}`}>{c.name}{c.children.length > 0 && <Icon n="chevron" size={14} />}</NavLink>
              {c.children.length > 0 && (
                <div className="sub">{c.children.map((s) => <Link key={s} to={`/search?q=${encodeURIComponent(s)}`}>{s}</Link>)}</div>
              )}
            </li>
          ))}
          <li><NavLink to="/brands">Brands</NavLink></li>
          <li><NavLink to="/sale" className="sale-link">On Sale</NavLink></li>
          {links.map((l) => <li key={l.label + l.url}><CmsLink to={l.url}>{l.label}</CmsLink></li>)}
        </ul>
      </nav>
      {createPortal(
        <div className={'mdrawer' + (menu ? ' open' : '')} aria-hidden={!menu}>
          <div className="mdbg" onClick={close} />
          <aside className="mdpanel" role="dialog" aria-label="Menu">
            <div className="mdhead">
              <Link to="/" className="logo" onClick={close}><span className="logo-mark"><Icon n="bolt" size={18} fill /></span><span className="logo-text">digital<b>store</b></span></Link>
              <button className="iconbtn" onClick={close} aria-label="Close menu"><Icon n="close" /></button>
            </div>
            <Link to={user ? '/account' : '/login'} className="mduser" onClick={close}>
              <span className="mdav"><Icon n="user" size={18} /></span>
              <span><b>{user ? `Hi, ${user.name?.split(' ')[0] || 'there'}` : 'Sign in'}</b><small>{user ? 'Orders, wishlist & account' : 'Track orders and save favourites'}</small></span>
              <Icon n="chevron" size={16} />
            </Link>
            <div className="mdscroll">
              <p className="mdlabel">Shop</p>
              <Link to="/products" className="mdrow" onClick={close}>All Products <Icon n="chevron" size={16} /></Link>
              {cats.map((c) => c.children.length > 0 ? (
                <details key={c.slug} className="mdcat">
                  <summary className="mdrow">{c.name}<Icon n="chevron" size={16} /></summary>
                  <div className="mdsub">
                    <Link to={`/categories/${c.slug}`} onClick={close}>All {c.name}</Link>
                    {c.children.map((s) => <Link key={s} to={`/search?q=${encodeURIComponent(s)}`} onClick={close}>{s}</Link>)}
                  </div>
                </details>
              ) : (
                <Link key={c.slug} to={`/categories/${c.slug}`} className="mdrow" onClick={close}>{c.name}<Icon n="chevron" size={16} /></Link>
              ))}
              <Link to="/brands" className="mdrow" onClick={close}>Brands <Icon n="chevron" size={16} /></Link>
              <Link to="/sale" className={'mdrow' + (links.length ? '' : ' mdsale')} onClick={close} style={links.length ? { color: 'var(--accent)' } : undefined}>On Sale <Icon n="chevron" size={16} /></Link>
              {links.map((l, i) => <CmsLink key={l.label + l.url} to={l.url} className={'mdrow' + (i === links.length - 1 ? ' mdsale mdlast' : '')} onClick={close}>{l.label} <Icon n="chevron" size={16} /></CmsLink>)}
              <p className="mdlabel">Help</p>
              <div className="mdlinks">
                <Link to="/about" onClick={close}>About</Link><Link to="/faq" onClick={close}>FAQ</Link><Link to="/contact" onClick={close}>Contact</Link><Link to="/account/wishlist" onClick={close}>Wishlist{wishlist.length > 0 && ` (${wishlist.length})`}</Link>
              </div>
            </div>
            <a href="tel:0000000000" className="mdcall"><Icon n="phone" size={18} /><span><small>Need help? Call us</small><b>0000000000</b></span></a>
          </aside>
        </div>, document.body)}
    </header>
  )
}
