import { useEffect, useRef, useState } from 'react'

const P = {
  search: 'M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15z',
  heart: 'M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.700 4 4.500 7.200 4.500c1.900 0 3.500 1 4.800 2.800 1.300-1.800 2.900-2.800 4.800-2.800 3.200 0 5.500 3.200 4.400 6.600-1.700 4.800-9.200 9.400-9.200 9.400z',
  cart: 'M3 4h2l2.4 11.200a1 1 0 001 .8h8.600a1 1 0 001-.8L20 8H6.200M9 20.500a.5.5 0 100-1 .5.5 0 000 1zM17 20.500a.5.5 0 100-1 .5.5 0 000 1z',
  user: 'M12 12a4.500 4.500 0 100-9 4.500 4.500 0 000 9zM4 21c0-4 3.600-6.500 8-6.500s8 2.500 8 6.500',
  phone: 'M5 4h3l2 5-2.500 1.500a11 11 0 005 5L14 13l5 2v3a2 2 0 01-2 2A14 14 0 013 6a2 2 0 012-2z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7zM7 19a1.500 1.500 0 100-3 1.500 1.500 0 000 3zM17 19a1.500 1.500 0 100-3 1.500 1.500 0 000 3z',
  shield: 'M12 3l8 3v6c0 4.500-3.200 8-8 9-4.800-1-8-4.500-8-9V6l8-3zM8.500 12l2.500 2.500 4.500-5',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  refresh: 'M20 12a8 8 0 11-2.400-5.700M20 4v4.500h-4.500',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 117 0v3',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  star: 'M12 3.500l2.600 5.300 5.900.9-4.300 4.100 1 5.800L12 16.800 6.800 19.600l1-5.800L3.500 9.700l5.900-.9L12 3.500z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chat: 'M4 5h16v11H9l-5 4V5z',
  chevron: 'M6 9l6 6 6-6',
  bolt: 'M13 3L5 13.500h6L10 21l8-10.500h-6L13 3z',
  dash: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  box: 'M3.500 7.500L12 3l8.500 4.500v9L12 21l-8.500-4.500v-9zM3.500 7.500L12 12l8.500-4.500M12 12v9',
  tag: 'M3 12V4h8l10 10-8 8L3 12zM7.500 8.500h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  users: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-3.200 2.700-5 6.500-5s6.500 1.800 6.500 5M16 4.200a3.500 3.500 0 010 6.600M18 15c2.200.5 3.500 2 3.500 5',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.500l9 5 9-5',
  logout: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
  store: 'M4 9l1.500-5h13L20 9M4 9v11h16V9M4 9c0 1.700 1.300 3 3 3s3-1.300 3-3c0 1.700 1.300 3 3 3s3-1.300 3-3',
  down: 'M12 5v14M6 13l6 6 6-6',
  up: 'M12 19V5M6 11l6-6 6 6',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
}

export function Icon({ n, size = 20, fill = false, className = '' }) {
  return (
    <svg className={'ico ' + className} width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n]} />
    </svg>
  )
}

// Fades/slides children in once they scroll into view.
export function Reveal({ children, delay = 0, as: Tag = 'div', className = '', ...rest }) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: 0.12 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <Tag ref={ref} className={`reveal ${on ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</Tag>
}

export function useCountdown(hours = 36) {
  const [end] = useState(() => Date.now() + hours * 3600e3)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.floor((end - now) / 1000))
  const pad = (n) => String(n).padStart(2, '0')
  return [pad(Math.floor(s / 3600)), pad(Math.floor((s % 3600) / 60)), pad(s % 60)]
}
