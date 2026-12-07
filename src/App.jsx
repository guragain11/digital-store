import { Routes, Route, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import BottomNav from './components/BottomNav.jsx'
import { Icon } from './components/ui.jsx'
import { useStore } from './store.jsx'
// the admin panel is a separate download, so shoppers don't load it
const Admin = lazy(() => import('./pages/Admin.jsx'))
import Home from './pages/Home.jsx'
import Products from './pages/Products.jsx'
import Product from './pages/Product.jsx'
import { Cart, Checkout, OrderDone } from './pages/Cart.jsx'
import { Login, Register, Account, Wishlist } from './pages/Account.jsx'
import { Blog, BlogPost, CmsPage, LegalPage, SeoManager } from './content.jsx'
import { Brands, About, FAQ, Contact, NotFound } from './pages/Info.jsx'

export default function App() {
  const { pathname } = useLocation()
  const { toast } = useStore()
  const isAdmin = pathname.startsWith('/admin')
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const [prog, setProg] = useState(0)
  useEffect(() => {
    let raf = 0
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const h = document.documentElement; setProg(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) }) }
    on(); window.addEventListener('scroll', on, { passive: true }); return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [pathname])
  // Cursor-follow spotlight on product cards (sets CSS vars; no re-render).
  useEffect(() => {
    const move = (e) => { const c = e.target.closest?.('.card'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px') }
    document.addEventListener('pointermove', move, { passive: true }); return () => document.removeEventListener('pointermove', move)
  }, [])
  return (
    <>
      {!isAdmin && <div className="scrollprog" aria-hidden="true" style={{ transform: `scaleX(${prog})` }} />}
      {!isAdmin && <Header />}
      <main key={isAdmin ? 'admin' : pathname} className={isAdmin ? '' : 'pageenter'}>
        <SeoManager />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products title="All Products" />} />
          <Route path="/sale" element={<Products title="On Sale" saleOnly />} />
          <Route path="/search" element={<Products title="Search results" />} />
          <Route path="/categories/:slug" element={<Products />} />
          <Route path="/brands" element={<Brands />} />
          <Route path="/brands/:brand" element={<Products />} />
          <Route path="/products/:slug" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order/:id" element={<OrderDone />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/account" element={<Account />} />
          <Route path="/account/wishlist" element={<Wishlist />} />
          <Route path="/admin/*" element={<Suspense fallback={null}><Admin /></Suspense>} />
          <Route path="/about" element={<About />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/privacy" element={<LegalPage page="privacy" fallback="Privacy Policy" />} />
          <Route path="/terms" element={<LegalPage page="terms" fallback="Terms of Service" />} />
          <Route path="/returns" element={<LegalPage page="returns" fallback="Return Policy" />} />
          <Route path="/p/:slug" element={<CmsPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isAdmin && <Footer />}
      {!isAdmin && <BottomNav />}
      {!isAdmin && pathname !== '/checkout' && <a className={'wa' + (pathname.startsWith('/products/') ? ' wa-up' : '')} href="https://wa.me/00000000000" target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><Icon n="chat" size={26} /></a>}
      {!isAdmin && <button className={'totop' + (prog > 0.15 ? ' show' : '')} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" tabIndex={prog > 0.15 ? 0 : -1}><Icon n="arrow" size={18} /></button>}
      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </>
  )
}
