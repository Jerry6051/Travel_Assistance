import 'leaflet/dist/leaflet.css'
import './style.css'
import L from 'leaflet'
import { geocode, nearby } from './wiki'
import { TIERS, distanceKm, rank, timesLess, type RankResult, type Tier } from './rank'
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
const gemList = $<HTMLOListElement>('gems')
const langBtn = $<HTMLButtonElement>('lang')

const TIER_COLORS: Record<Tier, string> = { known: '#d98e04', niche: '#138a72', secret: '#5b4bb7' }
const SHOW_MAX = 24

const map = L.map('map').setView([30, 110], 3)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap',
}).addTo(map)
const layer = L.layerGroup().addTo(map)
const markers = new Map<string, L.CircleMarker>()

let center: Center | null = null
let requestId = 0
let result: RankResult | null = null
let tier: Tier = 'niche'

const LANG_KEY = 'travel-finder-lang'

function readSavedLang() {
  try {
    return localStorage.getItem(LANG_KEY)
  } catch {
    return null
  }
}

let lang: UiLang = initialLang(readSavedLang(), navigator.language)
const t = () => STRINGS[lang]

let statusMessage: (s: Strings) => string = s => s.intro
function setStatus(message: (s: Strings) => string) {
  statusMessage = message
  status.textContent = message(t())
}

function applyLanguage() {
  const s = t()
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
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
  status.textContent = statusMessage(s)
  render()
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

function focusPlace(p: Place) {
  map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 15), { duration: 0.6 })
  markers.get(p.key)?.openPopup()
  document.querySelectorAll('.card.active').forEach(c => c.classList.remove('active'))
  document.querySelector(`.card[data-key="${CSS.escape(p.key)}"]`)?.classList.add('active')
}

function card(p: Place) {
  const li = el('li', `card ${tier}`)
  li.dataset.key = p.key
  li.tabIndex = 0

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
  body.append(el('h3', '', placeName(p, lang)))
  const alt = placeAltName(p, lang)
  if (alt) body.append(el('p', 'alt', alt))
  const desc = placeDescription(p, lang)
  if (desc) body.append(el('p', 'desc', desc))
  const km = center ? distanceKm(center, p).toFixed(1) : '?'
  body.append(el('p', 'meta', t().meta(formatViews(p.views, lang), km)))
  const base = result?.baseline
  if (base) {
    const n = timesLess(p.views, base.views)
    body.append(el('p', 'ratio', t().ratio(placeName(base, lang), Number.isFinite(n) ? n.toLocaleString() : '∞')))
  }

  const links = el('p', 'links')
  const wikiLinks: [string, string | undefined][] = [
    [t().zhWiki, p.links.zh],
    [t().enWiki, p.links.en],
  ]
  const entries = lang === 'zh' ? wikiLinks : [...wikiLinks].reverse()
  for (const [label, url] of entries) {
    if (!url) continue
    const a = el('a', '', label)
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener'
    a.addEventListener('click', e => e.stopPropagation())
    links.append(a)
  }
  body.append(links)
  li.append(body)

  li.addEventListener('click', () => focusPlace(p))
  li.addEventListener('keydown', e => e.key === 'Enter' && focusPlace(p))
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
    const c = document.querySelector(`.card[data-key="${CSS.escape(p.key)}"]`)
    c?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    document.querySelectorAll('.card.active').forEach(x => x.classList.remove('active'))
    c?.classList.add('active')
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
  setStatus(s => s.summary(c.title, r.pool.length, r.famous.length))
}

function pickTier(r: RankResult) {
  if (r.tiers[tier].length) return tier
  return (['niche', 'secret', 'known'] as Tier[]).find(id => r.tiers[id].length) ?? tier
}

form.addEventListener('submit', async e => {
  e.preventDefault()
  const query = q.value.trim()
  if (!query) return
  const id = ++requestId
  form.classList.add('busy')
  setStatus(s => s.locating)
  try {
    const c = await geocode(query)
    if (id !== requestId) return
    if (!c) {
      setStatus(s => s.notFound(query))
      return
    }
    setStatus(s => s.searching(c.title))
    map.setView([c.lat, c.lon], wide.checked ? 11 : 12)
    const found = await nearby(c.lat, c.lon, { wide: wide.checked })
    if (id !== requestId) return
    center = c
    result = rank(found, { exclude: c.key })
    tier = pickTier(result)
    render()
  } catch (err) {
    console.error(err)
    if (id === requestId) setStatus(s => s.offline)
  } finally {
    if (id === requestId) form.classList.remove('busy')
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
