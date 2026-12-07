import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Icon } from './ui.jsx'
import { usePage } from '../content.jsx'

const SOC = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'], ['twitter', 'X'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']]

const COLS = [
  ['Shop', [['/products', 'All Products'], ['/sale', 'On Sale'], ['/brands', 'Brands'], ['/categories/smartphones', 'Smartphones'], ['/categories/laptop', 'Laptops']]],
  ['Help', [['/about', 'About Us'], ['/faq', 'FAQ'], ['/contact', 'Contact'], ['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service'], ['/returns', 'Return Policy']]],
  ['Account', [['/login', 'Login'], ['/register', 'Register'], ['/account', 'My Orders'], ['/account/wishlist', 'Wishlist']]],
]
const mq = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 761px)').matches

export default function Footer() {
  const [wide, setWide] = useState(mq)
  useEffect(() => { const m = window.matchMedia('(min-width: 761px)'); const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const f = usePage('footer').sections, d = f.details
  const [soc, setSoc] = useState({})
  useEffect(() => { fetch('/api/social').then((r) => (r.ok ? r.json() : {})).then(setSoc).catch(() => {}) }, [])
  const links = SOC.filter(([k]) => /^https:\/\/\S+$/i.test(soc[k] || ''))
  return (
    <footer className="footer">
      <div className="container fgrid">
        <div>
          <div className="logo light"><span className="logo-mark"><Icon n="bolt" size={18} fill /></span><span className="logo-text">digital<b>store</b></span></div>
          <p>{f.about?.text || 'Authentic tech — phones, laptops, cameras, drones and audio — delivered across Nepal with official warranty.'}</p>
          <div className="fcontact">
            <a href={'tel:' + (d?.phone || '0000000000').replace(/[^+\d]/g, '')}><Icon n="phone" size={16} /> <span className="fcv">{d?.phone || '0000000000'}</span><span className="fcl">Call us</span></a>
            <a href={'mailto:' + (d?.email || 'support@digitalstore.example')}><Icon n="mail" size={16} /> <span className="fcv">{d?.email || 'support@digitalstore.example'}</span><span className="fcl">Email us</span></a>
          </div>
          {d?.address && <p className="row"><Icon n="store" size={16} /> {d.address}</p>}
          {d?.hours && <p className="row"><Icon n="refresh" size={16} /> {d.hours}</p>}
          {links.length > 0 && <div className="social">{links.map(([k, l]) => <a key={k} href={soc[k]} target="_blank" rel="noreferrer noopener" aria-label={l}>{l}</a>)}</div>}
        </div>
        {COLS.map(([title, links]) => (
          <details key={title} className="fcol" open={wide || undefined} onToggle={(e) => { if (wide && !e.currentTarget.open) e.currentTarget.open = true }}>
            <summary><h4>{title}</h4><Icon n="chevron" size={18} /></summary>
            <div className="flinks">{links.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</div>
          </details>
        ))}
      </div>
      <div className="container fpay">
        <div><small>Pay securely with</small><div className="paylist">{['eSewa', 'Khalti', 'Fonepay', 'Visa', 'Mastercard', 'Cash on Delivery'].map((x) => <span key={x}>{x}</span>)}</div></div>
        <div className="fguar">{[['shield', '100% genuine, official warranty'], ['truck', 'Delivery to all 77 districts'], ['lock', 'Encrypted checkout']].map(([i, t]) => <span key={t}><Icon n={i} size={16} />{t}</span>)}</div>
      </div>
      <div className="copy">© {new Date().getFullYear()} Digital Store · Genuine products, official warranty.</div>
    </footer>
  )
}
