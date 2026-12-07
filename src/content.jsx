import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

const cache = {}
// Published CMS entries for a kind; null while loading, [] if none or the API is unreachable.
export function useContent(kind) {
  const [rows, setRows] = useState(cache[kind] ?? null)
  useEffect(() => {
    let live = true
    fetch('/api/content/' + kind).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((d) => { cache[kind] = d; if (live) setRows(d) })
    return () => { live = false }
  }, [kind])
  return rows
}

export const Paragraphs = ({ text }) => text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)

// Applies SEO-entry meta title/description for the current path (slug "products" matches /products, "" matches /).
const DEFAULT_TITLE = typeof document !== 'undefined' ? document.title : ''
export function SeoManager() {
  const { pathname } = useLocation()
  const seo = useContent('seo')
  useEffect(() => {
    const path = pathname.replace(/^\/|\/$/g, '')
    const hit = seo?.find((s) => s.slug.replace(/^\/|\/$/g, '') === path)
    document.title = hit?.meta_title || DEFAULT_TITLE
    if (hit?.meta_desc) {
      let m = document.querySelector('meta[name="description"]')
      if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m) }
      m.content = hit.meta_desc
    }
  }, [pathname, seo])
  return null
}

export function CmsPage() {
  const { slug } = useParams()
  const pages = useContent('pages')
  if (pages === null) return <div className="container prose"><div className="skel" /></div>
  const p = pages.find((x) => x.slug === slug)
  if (!p) return <div className="container empty big"><h1>Page not found</h1><Link className="btn inline" to="/">Back home</Link></div>
  return <div className="container prose"><h1>{p.title}</h1><Paragraphs text={p.body} /></div>
}

export function Blog() {
  const posts = useContent('blog')
  const pg = usePage('blogs')
  return (
    <div className="container prose">
      <PageHeader s={pg.sections.header} fallback={pg.title || 'Blog'} />
      {posts === null ? <div className="skel" /> : !posts.length ? <p>No posts yet.</p> : posts.map((p) => (
        <article key={p.id}><h2><Link to={'/blog/' + p.slug}>{p.title}</Link></h2><p>{p.body.slice(0, 160)}{p.body.length > 160 && '…'}</p></article>
      ))}
    </div>
  )
}

export function BlogPost() {
  const { slug } = useParams()
  const posts = useContent('blog')
  if (posts === null) return <div className="container prose"><div className="skel" /></div>
  const p = posts.find((x) => x.slug === slug)
  if (!p) return <div className="container empty big"><h1>Post not found</h1><Link className="btn inline" to="/blog">All posts</Link></div>
  return <div className="container prose"><h1>{p.title}</h1><Paragraphs text={p.body} /><Link to="/blog">← All posts</Link></div>
}

/* ---- Pages CMS (admin → Content → Pages) ---- */
const pageCache = {}
export function usePage(page) {
  const [d, setD] = useState(pageCache[page] ?? null)
  useEffect(() => {
    let live = true
    fetch('/api/pages/' + page).then((r) => (r.ok ? r.json() : { sections: {} })).catch(() => ({ sections: {} })).then((x) => { pageCache[page] = x; if (live) setD(x) })
    return () => { live = false }
  }, [page])
  return d || { title: '', sections: {} }
}
// "a | b | c" per line → [[a,b,c], …]
export const lines = (s) => String(s || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0])
// Only allow safe link targets from CMS text: site paths or http(s)/mailto/tel.
export const safeHref = (u) => { const v = String(u || '').trim(); return /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i.test(v) ? v : '' }
export function CmsLink({ to, className, children, ...rest }) {
  const h = safeHref(to)
  if (!h) return null
  return h.startsWith('/') ? <Link className={className} to={h} {...rest}>{children}</Link> : <a className={className} href={h} target="_blank" rel="noreferrer noopener" {...rest}>{children}</a>
}
export function PageHeader({ s, fallback, sub }) {
  return <header className="pghead"><h1>{s?.title || fallback}</h1>{(s?.subtitle || sub) && <p className="lead">{s?.subtitle || sub}</p>}</header>
}
export function CtaBanner({ s }) {
  if (!s?.title) return null
  return <section className="ctaband reveal in"><div><h2>{s.title}</h2>{s.text && <p>{s.text}</p>}</div>{s.button && <CmsLink to={s.link || '/products'} className="btn accent lg">{s.button}</CmsLink>}</section>
}
export function LegalPage({ page, fallback }) {
  const p = usePage(page), s = p.sections
  return (
    <div className="container prose">
      <PageHeader s={s.header} fallback={p.title || fallback} />
      {s.body?.body ? <Paragraphs text={s.body.body} /> : <p className="muted">This policy hasn't been published yet. Questions? <Link to="/contact">Contact us</Link>.</p>}
    </div>
  )
}
