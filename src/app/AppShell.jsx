import { useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import PulseOverlayHeader from '@/app/shell/PulseOverlayHeader'
import { routeGroupKey } from '@/app/RouteTransition'
import { useHomeEntrance } from '@/core/contexts'
import Footer from '@/app/shell/Footer'
import { seoForPath, SITE_NAME } from '@/shared/seo/seoConfig'

// Scrolls to the top before paint whenever the page changes, so a new page never flashes at the old scroll position.
// A module's stage change keeps the same page group and leaves the scroll position alone.
export function ScrollToTop() {
  const { pathname } = useLocation()
  const group = routeGroupKey(pathname)
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [group])
  return null
}

// Finds a head tag by selector, or creates it with the given attributes.
function ensureHeadTag(tagName, selector, attributes) {
  let element = document.head.querySelector(selector)
  if (!element) {
    element = document.createElement(tagName)
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
    document.head.appendChild(element)
  }
  return element
}

// Updates the document title and the SEO head tags (description, robots, canonical, Open Graph, Twitter) for the current route.
export function RouteSeo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const seo = seoForPath(pathname)
    document.title = seo.title

    ensureHeadTag('meta', 'meta[name="description"]', { name: 'description' }).setAttribute('content', seo.description)
    ensureHeadTag('meta', 'meta[name="robots"]', { name: 'robots' }).setAttribute('content', seo.robots)
    ensureHeadTag('link', 'link[rel="canonical"]', { rel: 'canonical' }).setAttribute('href', seo.canonical)

    ensureHeadTag('meta', 'meta[property="og:url"]', { property: 'og:url' }).setAttribute('content', seo.canonical)
    ensureHeadTag('meta', 'meta[property="og:title"]', { property: 'og:title' }).setAttribute('content', seo.title)
    ensureHeadTag('meta', 'meta[property="og:description"]', { property: 'og:description' }).setAttribute('content', seo.description)
    ensureHeadTag('meta', 'meta[property="og:site_name"]', { property: 'og:site_name' }).setAttribute('content', SITE_NAME)
    ensureHeadTag('meta', 'meta[name="twitter:title"]', { name: 'twitter:title' }).setAttribute('content', seo.title)
    ensureHeadTag('meta', 'meta[name="twitter:description"]', { name: 'twitter:description' }).setAttribute('content', seo.description)
  }, [pathname])

  return null
}

// Fixed site header, with a spacer under it on every page except Home.
export function SiteHeader({ dark, toggleTheme }) {
  const location = useLocation()
  const isHome = location.pathname === '/'
  return (
    <>
      <PulseOverlayHeader dark={dark} toggleTheme={toggleTheme} />
      {!isHome && <div style={{ height: 'calc(76px + env(safe-area-inset-top, 0px))' }} />}
    </>
  )
}

// Site footer; its entrance animation follows the Home entrance.
export function SiteFooter({ dark }) {
  const { playEntrance } = useHomeEntrance()
  return <Footer dark={dark} animate={playEntrance} />
}
