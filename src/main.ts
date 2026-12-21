import 'leaflet/dist/leaflet.css'
import './style.css'
import L from 'leaflet'
import { geocode, nearby } from './wiki'
import { TIERS, distanceKm, rank, timesLess, type RankResult, type Tier } from './rank'
import type { SearchError } from './result'
import type { Center, Place } from './types'
import {
  STRINGS,
  formatViews,
  initialLang,
  placeAltName,
  placeDescription,
  placeName,
  type StaticKey,
  type Strings,
  type UiLang,
} from './i18n'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const form = $<HTMLFormElement>('search')
const q = $<HTMLInputElement>('q')
const wide = $<HTMLInputElement>('wide')
const tierButtons = [...document.querySelectorAll<HTMLButtonElement>('#tiers button')]
const explain = $<HTMLParagraphElement>('explain')
const status = $<HTMLParagraphElement>('status')
const alertBox = $<HTMLDivElement>('alert')
const results = $<HTMLElement>('results')
const resultsHeading = $<HTMLHeadingElement>('results-heading')
const gemList = $<HTMLOListElement>('gems')
const langBtn = $<HTMLButtonElement>('lang')

const TIER_COLORS: Record<Tier, string> = { known: '#b07400', niche: '#0e7461', secret: '#5b4bb7' }
const SHOW_MAX = 24
const LANG_KEY = 'travel-finder-lang'

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const map = L.map('map').setView([30, 110], 3)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap',
}).addTo(map)
const layer = L.layerGroup().addTo(map)
const markers = new Map<string, L.CircleMarker>()

let center: Center | null = null
let result: RankResult | null = null
let notices: (keyof Strings)[] = []
let tier: Tier = 'niche'
let search: AbortController | null = null

function readSavedLang() {
  try {
    return localStorage.getItem(LANG_KEY)
  } catch {
    return null
  }
}

let lang: UiLang = initialLang(readSavedLang(), navigator.language)
const t = () => STRINGS[lang]
const htmlLang = (l: UiLang) => (l === 'zh' ? 'zh-CN' : 'en')

type Message = ((s: Strings) => string) | null
let statusMessage: Message = s => s.intro
let alertMessage: Message = null

function setStatus(message: Message) {
  statusMessage = message
  status.textContent = message ? message(t()) : ''
}

function setAlert(message: Message) {
  alertMessage = message
  alertBox.textContent = message ? message(t()) : ''
}

function errorMessage(error: SearchError, query: string): (s: Strings) => string {
  switch (error.kind) {
    case 'not_found':
      return s => s.notFound(query)
    case 'timeout':
      return s => s.timeout
    case 'rate_limited':
      return s => s.rateLimited
    case 'http':
      return s => s.httpError(error.status)
    case 'bad_response':
      return s => s.badResponse
    default:
      return s => s.offline
  }
}

function applyLanguage() {
  const s = t()
  document.documentElement.lang = htmlLang(lang)
  document.title = s.appTitle
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(e => {
    e.textContent = s[e.dataset.i18n as StaticKey]
  })
  document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach(e => {
    e.placeholder = s[e.dataset.i18nPlaceholder as StaticKey]
  })
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach(e => {
    e.setAttribute('aria-label', s[e.dataset.i18nAria as StaticKey])
  })
  langBtn.lang = htmlLang(lang === 'zh' ? 'en' : 'zh')
  status.textContent = statusMessage ? statusMessage(s) : ''
  alertBox.textContent = alertMessage ? alertMessage(s) : ''
  render()
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

function markActive(key: string) {
  document.querySelectorAll('.card.active').forEach(c => c.classList.remove('active'))
  const c = [...document.querySelectorAll<HTMLElement>('.card')].find(x => x.dataset.key === key)
  c?.classList.add('active')
  return c
}

function focusPlace(p: Place) {
  const zoom = Math.max(map.getZoom(), 15)
  if (reduceMotion()) map.setView([p.lat, p.lon], zoom)
  else map.flyTo([p.lat, p.lon], zoom, { duration: 0.6 })
  markers.get(p.key)?.openPopup()
  markActive(p.key)
}

function nameLang(p: Place) {
  return lang === 'zh' && !p.zhTitle ? 'en' : htmlLang(lang)
}

function card(p: Place) {
  const li = el('li', `card ${tier}`)
  li.dataset.key = p.key

  if (p.thumb) {
    const img = el('img')
    img.src = p.thumb
    img.alt = ''
    img.loading = 'lazy'
    li.append(img)
  } else {
    li.append(el('div', 'noimg', t().noImage))
  }

  const body = el('div', 'body')
  const name = placeName(p, lang)
  const h3 = el('h3')
  const btn = el('button', 'place-btn')
  btn.type = 'button'
  const nameSpan = el('span', '', name)
  nameSpan.lang = nameLang(p)
  btn.append(nameSpan, el('span', 'sr-only', t().onMap))
  h3.append(btn)
  body.append(h3)

  const alt = placeAltName(p, lang)
  if (alt) {
    const altP = el('p', 'alt', alt)
    altP.lang = lang === 'zh' ? 'en' : 'zh-CN'
    body.append(altP)
  }
  const desc = placeDescription(p, lang)
  if (desc) {
    const d = el('p', 'desc', desc)
    d.lang = lang === 'zh' && !p.zhDescription ? 'en' : htmlLang(lang)
    body.append(d)
  }
  const km = center ? distanceKm(center, p).toFixed(1) : '?'
  body.append(el('p', 'meta', t().meta(formatViews(p.views, lang), km)))
  const base = result?.baseline
  if (base) {
    const n = timesLess(p.views, base.views)
    body.append(el('p', 'ratio', t().ratio(placeName(base, lang), Number.isFinite(n) ? n.toLocaleString() : '∞')))
  }

  const links = el('p', 'links')
  const wikiLinks: [string, string | undefined, string][] = [
    [t().zhWiki, p.links.zh, 'zh-CN'],
    [t().enWiki, p.links.en, 'en'],
  ]
  for (const [label, url, hreflang] of lang === 'zh' ? wikiLinks : [...wikiLinks].reverse()) {
    if (!url) continue
    const a = el('a', '', label)
    a.href = url
    a.hreflang = hreflang
    a.target = '_blank'
    a.rel = 'noopener'
    a.setAttribute('aria-label', t().wikiLink(label, name))
    links.append(a)
  }
  body.append(links)
  li.append(body)

  li.addEventListener('click', e => {
    if ((e.target as Element).closest('a')) return
    focusPlace(p)
  })
  return li
}

function addMarker(p: Place) {
  const m = L.circleMarker([p.lat, p.lon], {
    radius: 8,
    color: '#fff',
    weight: 2,
    fillColor: TIER_COLORS[tier],
    fillOpacity: 0.95,
  })
  const tip = el('div')
  tip.append(el('strong', '', placeName(p, lang)))
  m.bindPopup(tip)
  m.bindTooltip(placeName(p, lang))
  m.on('click', () => {
    const c = markActive(p.key)
    c?.querySelector('button')?.focus({ preventScroll: true })
    c?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' })
  })
  m.addTo(layer)
  markers.set(p.key, m)
}

function renderTierButtons() {
  for (const b of tierButtons) {
    const id = b.dataset.tier as Tier
    const count = result ? result.tiers[id].length : undefined
    b.textContent = count === undefined ? t().tierNames[id] : `${t().tierNames[id]} · ${count}`
    b.disabled = !result
    b.setAttribute('aria-pressed', String(id === tier))
  }
}

function render() {
  renderTierButtons()
  if (!center || !result) return
  const r = result
  const shown = r.tiers[tier].slice(0, SHOW_MAX)

  gemList.replaceChildren(...shown.map(card))
  if (!shown.length) gemList.append(el('li', 'empty', t().emptyTier))

  layer.clearLayers()
  markers.clear()
  shown.forEach(addMarker)

  const rule = TIERS.find(x => x.id === tier)!
  explain.textContent = r.baseline
    ? t().explain(placeName(r.baseline, lang), formatViews(r.baseline.views, lang), t().rule(rule.min * 100, rule.max * 100))
    : ''

  const c = center
  const extra = notices
  setStatus(s => [s.summary(c.title, r.pool.length, r.famous.length), ...extra.map(k => s[k] as string)].join(' '))
}

function pickTier(r: RankResult) {
  if (r.tiers[tier].length) return tier
  return (['niche', 'secret', 'known'] as Tier[]).find(id => r.tiers[id].length) ?? tier
}

form.addEventListener('submit', async e => {
  e.preventDefault()
  const query = q.value.trim()
  if (!query) return
  search?.abort()
  const ctrl = new AbortController()
  search = ctrl
  const { signal } = ctrl

  form.classList.add('busy')
  results.setAttribute('aria-busy', 'true')
  setAlert(null)
  setStatus(s => s.locating)
  try {
    const c = await geocode(query, signal)
    if (signal.aborted) return
    if (!c.ok) {
      setStatus(null)
      setAlert(errorMessage(c.error, query))
      return
    }
    setStatus(s => s.searching(c.value.title))
    map.setView([c.value.lat, c.value.lon], wide.checked ? 11 : 12)
    const found = await nearby(c.value.lat, c.value.lon, { wide: wide.checked, signal })
    if (signal.aborted) return
    if (!found.ok) {
      setStatus(null)
      setAlert(errorMessage(found.error, query))
      return
    }
    center = c.value
    result = rank(found.value.places, { exclude: c.value.key })
    notices = [
      ...(found.value.partial ? (['partial'] as const) : []),
      ...(found.value.zhMissing ? (['zhMissing'] as const) : []),
    ]
    tier = pickTier(result)
    render()
    resultsHeading.focus()
  } finally {
    if (search === ctrl) {
      form.classList.remove('busy')
      results.removeAttribute('aria-busy')
    }
  }
})

for (const b of tierButtons) {
  b.addEventListener('click', () => {
    tier = b.dataset.tier as Tier
    render()
  })
}

langBtn.addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh'
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {}
  applyLanguage()
})

applyLanguage()
