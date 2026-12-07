import { useState } from 'react'
import { api } from '../api.js'
import { Link } from 'react-router-dom'
import { Reveal, Icon } from '../components/ui.jsx'
import { BRANDS, FAQS, PRODUCTS } from '../data.js'
import { CmsLink, CtaBanner, PageHeader, Paragraphs, lines, safeHref, useContent, usePage } from '../content.jsx'

const brandList = () => [...new Set([...BRANDS, ...PRODUCTS.map((p) => p.brand)].filter(Boolean))].sort()
export function Brands() {
  return (
    <div className="container">
      <h1>Brands</h1>
      {!brandList().length && <div className="empty">No brands yet. They'll appear here as products are added.</div>}
      <div className="brandgrid">
        {brandList().map((b) => (
          <Link key={b} to={`/brands/${encodeURIComponent(b)}`} className="brandtile"><b>{b}</b><small>{PRODUCTS.filter((p) => p.brand === b).length} products</small></Link>
        ))}
      </div>
    </div>
  )
}

const VAL_ICONS = ['shield', 'card', 'truck', 'chat']
const DEFAULT_VALUES = [
  ['100% genuine', 'Sourced from authorised distributors, sealed and with official warranty.'],
  ['Easy EMI', '0% EMI on eligible products for up to 12 months.'],
  ['Fast delivery', '1–2 days in Kathmandu Valley, 3–7 days across Nepal.'],
  ['Real support', 'Talk to real people by phone, email or WhatsApp.'],
]
export function About() {
  const pages = useContent('pages')
  const legacy = pages?.find((p) => p.slug === 'about')
  const pg = usePage('about'), s = pg.sections
  return (
    <div className="container prose wide infopage">
      <div className="pagehero"><PageHeader s={s.header || { title: pg.title || 'About Us', subtitle: 'Genuine tech, delivered across Nepal with official warranty.' }} fallback={pg.title || legacy?.title || 'About Us'} /></div>
      {s.stats?.items && <div className="statrow">{lines(s.stats.items).map(([v, l], i) => <Reveal key={i} delay={i * 80} className="stat"><b>{v}</b><small>{l}</small></Reveal>)}</div>}
      {!(s.story?.text || s.story?.title) && (legacy ? <Paragraphs text={legacy.body} /> : <>
        <p>Digital Store is Nepal's destination for authentic tech gadgets — smartphones, laptops, cameras, drones and audio — every one with official brand warranty.</p>
        <p>We source directly from authorised distributors, so what you order is what you get: genuine, sealed and supported.</p></>)}
      {(s.story?.text || s.story?.title) && (
        <section className="story">
          <div>{s.story.title && <h2>{s.story.title}</h2>}<Paragraphs text={s.story.text} /></div>
          {safeHref(s.story.image) && <img src={safeHref(s.story.image)} alt="" loading="lazy" />}
        </section>)}
      <section><h2>{s.values?.title || 'Why shop with us'}</h2><div className="valgrid">{(s.values?.items ? lines(s.values.items) : DEFAULT_VALUES).map(([t, d], i) => <Reveal key={i} delay={i * 70} className="valcard"><span className="vico"><Icon n={VAL_ICONS[i % VAL_ICONS.length]} size={20} /></span><b>{t}</b>{d && <p>{d}</p>}</Reveal>)}</div></section>
      {s.team?.items && <section><h2>{s.team.title || 'Meet the team'}</h2><div className="teamgrid">{lines(s.team.items).map(([n, r, ph], i) => (
        <Reveal key={i} delay={i * 70} className="member">{safeHref(ph) ? <img src={safeHref(ph)} alt="" loading="lazy" /> : <span className="mav">{n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('')}</span>}<b>{n}</b>{r && <small>{r}</small>}</Reveal>))}</div></section>}
      <CtaBanner s={s.cta || { title: 'Questions before you buy?', text: 'Our team is happy to help you choose the right gadget.', button: 'Contact us', link: '/contact' }} />
    </div>
  )
}

export function FAQ() {
  const [open, setOpen] = useState(0)
  const cms = useContent('faqs')
  const items = cms?.length ? cms.map((f) => [f.title, f.body]) : FAQS
  const pg = usePage('faq')
  return (
    <div className="container prose">
      <PageHeader s={pg.sections.header} fallback={pg.title || 'Frequently Asked Questions'} />
      {items.map(([q, a], i) => (
        <div key={q + i} className="faq">
          <button onClick={() => setOpen(open === i ? -1 : i)}>{q}<Icon n={open === i ? 'minus' : 'plus'} size={18} /></button>
          {open === i && <p>{a}</p>}
        </div>
      ))}
      <CtaBanner s={pg.sections.cta} />
    </div>
  )
}

export function Contact() {
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [m, setM] = useState({ name: '', email: '', phone: '', message: '', website: '' })
  const setF = (k) => (e) => setM({ ...m, [k]: e.target.value })
  const send = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await api('/messages', { method: 'POST', body: m }); setSent(true) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const pg = usePage('contact'), s = pg.sections
  const d = { phone: '0000000000', email: 'support@digitalstore.example', hours: 'Sun–Fri, 10am – 7pm', ...(s.details || {}) }
  const tel = d.phone.replace(/[^+\d]/g, '')
  return (
    <div className="container prose infopage">
      <div className="pagehero"><PageHeader s={s.header || { title: pg.title || 'Contact us', subtitle: "Questions about a product or an order? We usually reply within a few hours." }} fallback={pg.title || 'Contact'} /></div>
      <div className="quickacts">
        <a href={'tel:' + tel}><Icon n="phone" size={20} /><span>Call</span></a>
        <a href="https://wa.me/00000000000" target="_blank" rel="noreferrer"><Icon n="chat" size={20} /><span>WhatsApp</span></a>
        <a href={'mailto:' + d.email}><Icon n="mail" size={20} /><span>Email</span></a>
      </div>
      <div className="contactcards">
        <a className="ccard" href={'tel:' + tel}><Icon n="phone" size={18} /><span><small>Phone</small>{d.phone}</span></a>
        <a className="ccard" href={'mailto:' + d.email}><Icon n="mail" size={18} /><span><small>Email</small>{d.email}</span></a>
        {d.address && <div className="ccard"><Icon n="store" size={18} /><span><small>Visit us</small>{d.address}</span></div>}
        {d.hours && <div className="ccard"><Icon n="refresh" size={18} /><span><small>Opening hours</small>{d.hours}</span></div>}
      </div>
      {s.map?.link && <p><CmsLink to={s.map.link} className="btn outline sm">Open in Google Maps</CmsLink></p>}
      <section className="contactform">
        <h2>Send us a message</h2>
        {sent ? <div className="sentok"><span className="emptyico"><Icon n="check" size={30} /></span><b>Message sent</b><p className="muted">Thanks{m.name ? ', ' + m.name.split(' ')[0] : ''} — we'll reply to {m.email} soon.</p><button type="button" className="btn outline sm" onClick={() => { setSent(false); setM({ name: '', email: '', phone: '', message: '', website: '' }) }}>Send another</button></div> : (
          <form className="authform" onSubmit={send}>
            <label>Name<span className="ifield"><Icon n="user" size={18} /><input required maxLength={100} autoComplete="name" placeholder="Your name" value={m.name} onChange={setF('name')} /></span></label>
            <label>Email<span className="ifield"><Icon n="mail" size={18} /><input required type="email" maxLength={160} autoComplete="email" inputMode="email" placeholder="you@example.com" value={m.email} onChange={setF('email')} /></span></label>
            <label>Phone <small className="muted">(optional)</small><span className="ifield"><Icon n="phone" size={18} /><input type="tel" maxLength={30} autoComplete="tel" inputMode="tel" placeholder="98XXXXXXXX" value={m.phone} onChange={setF('phone')} /></span></label>
            <label>Message<textarea required rows="5" maxLength={4000} placeholder="How can we help?" value={m.message} onChange={setF('message')} /></label>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={m.website} onChange={setF('website')} name="website" />
            {err && <p role="alert" className="autherr">{err}</p>}
            <button className="btn full authbtn" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
          </form>
        )}
      </section>
    </div>
  )
}

export const NotFound = () => (
  <div className="container empty big"><h1>Page not found</h1><Link className="btn inline" to="/">Back home</Link></div>
)
