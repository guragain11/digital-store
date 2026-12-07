import { PRODUCTS } from '../data.js'
import { NavLink, useLocation } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { Icon } from './ui.jsx'

// App-style tab bar shown on phones only (CSS hides it above 760px).
export default function BottomNav() {
  const { cart, user } = useStore()
  const { pathname } = useLocation()
  const count = cart.filter((i) => PRODUCTS.some((p) => p.id === i.id)).reduce((s, i) => s + i.qty, 0)
  if (pathname.startsWith('/products/') || pathname === '/checkout' || pathname === '/cart') return null
  const tabs = [['/', 'store', 'Home', true], ['/products', 'layers', 'Shop'], ['/sale', 'tag', 'Deals'], ['/cart', 'cart', 'Cart'], [user ? '/account' : '/login', 'user', user ? 'Account' : 'Login']]
  return (
    <nav className="bnav" aria-label="Quick navigation">
      {tabs.map(([to, ic, label, end]) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => (isActive ? 'on' : '')}>
          <span className="bico"><Icon n={ic} size={21} />{label === 'Cart' && count > 0 && <i className="badge" key={count}>{count}</i>}</span>
          <small>{label}</small>
        </NavLink>
      ))}
    </nav>
  )
}
