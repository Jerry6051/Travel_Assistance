// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import axe from 'axe-core'
import { STRINGS } from './i18n'

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')
const img = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

const page = (pageid: number, title: string, description: string, views: number, qid: string) => ({
  pageid, title, description, thumbnail: { source: img },
  coordinates: [{ lat: 35 + pageid / 1000, lon: 135.76 }],
  pageprops: { wikibase_item: qid }, pageviews: { '2026-12-01': views },
  fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
})

const pages = [
  page(1, 'Kiyomizu-dera', 'Buddhist temple in Kyoto, Japan', 30000, 'Q1'),
  page(2, 'Gion', 'Geisha district in Kyoto, Japan', 9000, 'Q2'),
  page(3, 'Kyoto Station', 'Railway station in Kyoto, Japan', 20000, 'Q3'),
  page(4, 'Rokkaku-dō', 'Buddhist temple in Nakagyō-ku, Kyoto', 900, 'Q4'),
  page(5, 'Goō Shrine', 'Shinto shrine in Kyoto', 150, 'Q5'),
  page(6, 'Nishiki Tenmangū', 'Shrine in Kyoto, Japan', 700, 'Q6'),
]

const zh: Record<string, unknown> = {
  Q4: {
    labels: { 'zh-cn': { language: 'zh-cn', value: '六角堂' } },
    descriptions: { 'zh-cn': { language: 'zh-cn', value: '京都的佛教寺院' } },
    sitelinks: { zhwiki: { url: 'https://zh.wikipedia.org/wiki/六角堂' } },
  },
}

type Mode = 'ok' | 'offline' | 'not_found'
let mode: Mode = 'ok'

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

function fakeFetch(input: URL | string) {
  if (mode === 'offline') return Promise.reject(new TypeError('Failed to fetch'))
  const url = new URL(String(input))
  const p = url.searchParams
  if (url.host.includes('wikidata')) {
    const ids = p.get('ids')!.split('|')
    return Promise.resolve(json({ entities: Object.fromEntries(ids.map(i => [i, zh[i] ?? { labels: {}, descriptions: {}, sitelinks: {} }])) }))
  }
  if (p.get('generator') === 'search') {
    if (mode === 'not_found') return Promise.resolve(json({ query: { pages: [] } }))
    return Promise.resolve(json({
      query: { pages: [{ pageid: 99, title: 'Kyoto', index: 1, coordinates: [{ lat: 35.0116, lon: 135.7681 }], pageprops: { wikibase_item: 'Q34600' } }] },
    }))
  }
  return Promise.resolve(json({ query: { pages } }))
}

async function runAxe() {
  const res = await axe.run(document.documentElement, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  return res.violations.map(v => `${v.id}: ${v.help} -> ${v.nodes.map(n => n.target.join(' ')).join(', ')}`).join('\n')
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T

async function until(check: () => boolean) {
  for (let i = 0; i < 200 && !check(); i++) await new Promise(r => setTimeout(r, 5))
  expect(check()).toBe(true)
}

async function searchFor(query: string) {
  $<HTMLInputElement>('#q').value = query
  $<HTMLFormElement>('#search').requestSubmit()
  await until(() => !$('#search').classList.contains('busy'))
}

beforeAll(async () => {
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>\s*$/, '')
  document.querySelector('script')?.remove()
  localStorage.setItem('travel-finder-lang', 'zh')
  vi.stubGlobal('fetch', vi.fn(fakeFetch))
  await import('./main')
})

describe('page accessibility', () => {
  it('the start page has no axe violations', async () => {
    expect(await runAxe()).toBe('')
  })

  it('every control has a name, and the language button names itself in its own language', () => {
    expect($('label[for="q"]').textContent).toBe(STRINGS.zh.searchLabel)
    expect($('#tiers').getAttribute('aria-label')).toBe(STRINGS.zh.tierGroup)
    expect($('#lang').textContent).toBe('English')
    expect($('#lang').getAttribute('lang')).toBe('en')
    expect($('#lang').hasAttribute('aria-label')).toBe(false)
  })

  it('status and errors are live regions', () => {
    expect($('#status').getAttribute('role')).toBe('status')
    expect($('#alert').getAttribute('role')).toBe('alert')
  })

  it('a search moves focus to the results and announces a summary', async () => {
    $<HTMLInputElement>('#q').focus()
    await searchFor('Kyoto')
    expect(document.activeElement).toBe($('#results-heading'))
    expect($('#status').textContent).toContain('Kyoto')
    expect($('#alert').textContent).toBe('')
    expect(document.querySelectorAll('#gems .card').length).toBeGreaterThan(0)
  })

  it('the results page has no axe violations', async () => {
    expect(await runAxe()).toBe('')
  })

  it('each place is a real button, and each wiki link says which place it is for', () => {
    const card = [...document.querySelectorAll<HTMLElement>('#gems .card')].find(c => c.textContent!.includes('六角堂'))!
    const btn = card.querySelector('button')!
    expect(btn.textContent).toBe(`六角堂${STRINGS.zh.onMap}`)
    const links = [...card.querySelectorAll('a')]
    expect(links.map(a => a.getAttribute('aria-label'))).toEqual(['中文维基：六角堂', 'English Wiki：六角堂'])
    for (const a of links) expect(a.getAttribute('aria-label')!.startsWith(a.textContent!)).toBe(true)
  })

  it('English names inside the Chinese page are marked as English', () => {
    const card = [...document.querySelectorAll<HTMLElement>('#gems .card')].find(c => c.textContent!.includes('Nishiki Tenmangū'))!
    expect(card.querySelector('button span')!.getAttribute('lang')).toBe('en')
  })

  it('switching to English keeps the page accessible', async () => {
    $<HTMLButtonElement>('#lang').click()
    expect(document.documentElement.lang).toBe('en')
    expect($('#lang').getAttribute('lang')).toBe('zh-CN')
    expect($('#tiers').getAttribute('aria-label')).toBe(STRINGS.en.tierGroup)
    expect(await runAxe()).toBe('')
    $<HTMLButtonElement>('#lang').click()
  })
})

describe('error messages', () => {
  it('a network failure is shown as an alert and focus stays in the form', async () => {
    mode = 'offline'
    $<HTMLInputElement>('#q').focus()
    await searchFor('Kyoto')
    expect($('#alert').textContent).toBe(STRINGS.zh.offline)
    expect(document.activeElement).toBe($('#q'))
  })

  it('an unknown place says it was not found, not that the network is down', async () => {
    mode = 'not_found'
    await searchFor('asdfgh')
    expect($('#alert').textContent).toBe(STRINGS.zh.notFound('asdfgh'))
  })

  it('a successful search clears the old error', async () => {
    mode = 'ok'
    await searchFor('Kyoto')
    expect($('#alert').textContent).toBe('')
  })
})
