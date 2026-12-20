import 'leaflet/dist/leaflet.css'
import './style.css'
import L from 'leaflet'
import { geocode, nearby } from './wiki'
import { distanceKm, rank } from './rank'
import type { Center, Place } from './types'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const form = $<HTMLFormElement>('search')
const q = $<HTMLInputElement>('q')
const wide = $<HTMLInputElement>('wide')
const level = $<HTMLInputElement>('level')
const status = $<HTMLParagraphElement>('status')
const hotList = $<HTMLOListElement>('hot')
const gemList = $<HTMLOListElement>('gems')

const COLORS = { hot: '#e4572e', gem: '#138a72' }

const map = L.map('map').setView([30, 110], 3)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap',
}).addTo(map)
const layer = L.layerGroup().addTo(map)
const markers = new Map<string, L.CircleMarker>()

let places: Place[] = []
let center: Center | null = null
let requestId = 0

const setStatus = (text: string) => (status.textContent = text)

function formatViews(v: number) {
  return v >= 10000 ? `${(v / 10000).toFixed(1)}万` : String(v)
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

function card(p: Place, kind: 'hot' | 'gem') {
  const li = el('li', `card ${kind}`)
  li.dataset.key = p.key
  li.tabIndex = 0

  if (p.thumb) {
    const img = el('img')
    img.src = p.thumb
    img.alt = ''
    img.loading = 'lazy'
    li.append(img)
  } else {
    li.append(el('div', 'noimg', '暂无图片'))
  }

  const body = el('div', 'body')
  body.append(el('h3', '', p.title))
  if (p.altTitle && p.altTitle !== p.title) body.append(el('p', 'alt', p.altTitle))
  if (p.description) body.append(el('p', 'desc', p.description))
  const km = center ? distanceKm(center, p).toFixed(1) : '?'
  body.append(el('p', 'meta', `月浏览 ${formatViews(p.views)} · 距中心 ${km} km`))

  const links = el('p', 'links')
  const entries: [string, string | undefined][] = [['中文维基', p.links.zh], ['English Wiki', p.links.en]]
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

function addMarker(p: Place, kind: 'hot' | 'gem') {
  const m = L.circleMarker([p.lat, p.lon], {
    radius: kind === 'hot' ? 9 : 7,
    color: '#fff',
    weight: 2,
    fillColor: COLORS[kind],
    fillOpacity: 0.95,
  })
  const tip = el('div')
  tip.append(el('strong', '', p.title))
  m.bindPopup(tip)
  m.bindTooltip(p.title)
  m.on('click', () => {
    const c = document.querySelector(`.card[data-key="${CSS.escape(p.key)}"]`)
    c?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    document.querySelectorAll('.card.active').forEach(x => x.classList.remove('active'))
    c?.classList.add('active')
  })
  m.addTo(layer)
  markers.set(p.key, m)
}

function render() {
  if (!center) return
  const r = rank(places, { gemLevel: Number(level.value), exclude: center.key })

  hotList.replaceChildren(...r.hot.map(p => card(p, 'hot')))
  gemList.replaceChildren(...r.gems.map(p => card(p, 'gem')))
  if (!r.gems.length) gemList.append(el('li', 'empty', '这里没找到够格的小众景点，试试勾选“扩大范围”。'))

  layer.clearLayers()
  markers.clear()
  r.gems.forEach(p => addMarker(p, 'gem'))
  r.hot.forEach(p => addMarker(p, 'hot'))

  setStatus(
    `${center.title}：找到 ${places.length} 个维基词条，去掉车站、学校、历史事件等后剩 ${r.pool.length} 个，其中 ${r.gemCount} 个可作小众候选。`,
  )
}

form.addEventListener('submit', async e => {
  e.preventDefault()
  const query = q.value.trim()
  if (!query) return
  const id = ++requestId
  form.classList.add('busy')
  setStatus('正在定位…')
  try {
    const c = await geocode(query)
    if (id !== requestId) return
    if (!c) {
      setStatus(`维基百科上找不到“${query}”的位置，换个写法试试。`)
      return
    }
    setStatus(`正在查 ${c.title} 附近的词条…`)
    map.setView([c.lat, c.lon], wide.checked ? 11 : 12)
    const found = await nearby(c.lat, c.lon, { wide: wide.checked })
    if (id !== requestId) return
    center = c
    places = found
    render()
  } catch (err) {
    console.error(err)
    if (id === requestId) setStatus('连不上维基百科。如果你在中国大陆，需要先开代理。')
  } finally {
    if (id === requestId) form.classList.remove('busy')
  }
})

level.addEventListener('input', render)
