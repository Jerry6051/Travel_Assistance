import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchChinese, nearbyOnce, toPlace } from './wiki'

afterEach(() => vi.unstubAllGlobals())

const stubFetch = (bodies: unknown[]) => {
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (u: URL) => {
    urls.push(String(u))
    return new Response(JSON.stringify(bodies[urls.length - 1]))
  }))
  return urls
}

describe('nearbyOnce', () => {
  it('follows continue until pageviews arrive for every page', async () => {
    const urls = stubFetch([
      {
        continue: { pvipcontinue: 'Nishiki_Market', continue: '||pageimages|description' },
        query: { pages: [
          { pageid: 1, title: 'Gion', description: 'Geisha district', thumbnail: { source: 'g.jpg' },
            coordinates: [{ lat: 35.0035, lon: 135.775 }], pageprops: { wikibase_item: 'Q1' },
            pageviews: { '2026-12-01': 70, '2026-12-02': null, '2026-12-03': 30 }, fullurl: 'https://en.wikipedia.org/wiki/Gion' },
          { pageid: 2, title: 'Nishiki Market', coordinates: [{ lat: 35.005, lon: 135.765 }] },
        ] },
      },
      {
        query: { pages: [
          { pageid: 2, title: 'Nishiki Market', description: 'Marketplace', thumbnail: { source: 'n.jpg' },
            pageviews: { '2026-12-01': 5, '2026-12-02': 6 } },
        ] },
      },
    ])
    const out = await nearbyOnce(35.01, 135.77)
    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('en.wikipedia.org')
    expect(urls[1]).toContain('pvipcontinue=Nishiki_Market')
    const byTitle = Object.fromEntries(out.map(p => [p.title, p]))
    expect(byTitle['Gion']).toMatchObject({ views: 100, qid: 'Q1', thumb: 'g.jpg' })
    expect(byTitle['Nishiki Market']).toMatchObject({ views: 11, description: 'Marketplace' })
  })
})

describe('fetchChinese', () => {
  it('keeps Chinese labels and ignores English fallbacks', async () => {
    stubFetch([{
      entities: {
        Q34600: {
          labels: { 'zh-cn': { language: 'zh-cn', value: '京都市' } },
          descriptions: { 'zh-cn': { language: 'zh-cn', value: '日本城市', 'source-language': 'zh' } },
          sitelinks: { zhwiki: { url: 'https://zh.wikipedia.org/wiki/京都市' } },
        },
        Q9: {
          labels: { 'zh-cn': { language: 'en', 'for-language': 'zh-cn', value: 'Chisō Gallery' } },
          descriptions: { 'zh-cn': { language: 'en', 'for-language': 'zh-cn', value: 'Museum in Kyoto' } },
          sitelinks: {},
        },
      },
    }])
    const zh = await fetchChinese(['Q34600', 'Q9', 'Q9'])
    expect(zh.get('Q34600')).toEqual({ label: '京都市', description: '日本城市', url: 'https://zh.wikipedia.org/wiki/京都市' })
    expect(zh.get('Q9')).toEqual({ label: undefined, description: undefined, url: undefined })
  })

  it('splits more than 50 ids into batches', async () => {
    const urls = stubFetch([{ entities: {} }, { entities: {} }])
    await fetchChinese(Array.from({ length: 60 }, (_, i) => `Q${i}`))
    expect(urls).toHaveLength(2)
  })
})

describe('toPlace', () => {
  const raw = { pageid: 52, title: 'Gion', description: 'Geisha district in Kyoto', lat: 35, lon: 135.7, views: 2000, qid: 'Q1', url: 'en-url' }

  it('shows the Chinese name with the English one underneath', () => {
    const p = toPlace(raw, { label: '祇园', description: '京都的花街', url: 'zh-url' })
    expect(p).toMatchObject({ key: 'Q1', title: '祇园', altTitle: 'Gion', description: '京都的花街', links: { en: 'en-url', zh: 'zh-url' } })
    expect(p.text).toContain('Geisha district')
  })

  it('falls back to English when Wikidata has no Chinese', () => {
    const p = toPlace(raw, { label: undefined, description: undefined })
    expect(p).toMatchObject({ title: 'Gion', altTitle: undefined, description: 'Geisha district in Kyoto' })
  })
})
