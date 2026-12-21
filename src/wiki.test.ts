import { afterEach, describe, expect, it, vi } from 'vitest'
import { TIMEOUT_MS, fetchChinese, geocode, getJson, nearby, nearbyOnce, toPlace } from './wiki'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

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
    const res = await nearbyOnce(35.01, 135.77)
    if (!res.ok) throw new Error('expected ok')
    const out = res.value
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
    const { info: zh, failed } = await fetchChinese(['Q34600', 'Q9', 'Q9'])
    expect(failed).toBe(false)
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

  it('keeps both the English and the Chinese text', () => {
    const p = toPlace(raw, { label: '祇园', description: '京都的花街', url: 'zh-url' })
    expect(p).toMatchObject({ key: 'Q1', title: 'Gion', zhTitle: '祇园', zhDescription: '京都的花街', links: { en: 'en-url', zh: 'zh-url' } })
    expect(p.text).toContain('Geisha district')
  })

  it('leaves the Chinese fields empty when Wikidata has none', () => {
    const p = toPlace(raw, { label: undefined, description: undefined })
    expect(p).toMatchObject({ title: 'Gion', zhTitle: undefined, description: 'Geisha district in Kyoto' })
  })
})

const respond = (status: number, body: unknown) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })

describe('getJson errors', () => {
  it('tells apart HTTP errors, rate limits and unreadable data', async () => {
    const cases: [Response | Error, unknown][] = [
      [respond(500, {}), { kind: 'http', status: 500 }],
      [respond(429, {}), { kind: 'rate_limited' }],
      [respond(200, { error: { code: 'ratelimited' } }), { kind: 'rate_limited' }],
      [respond(200, { error: { code: 'badvalue' } }), { kind: 'bad_response' }],
      [respond(200, '<html>not json'), { kind: 'bad_response' }],
      [new TypeError('Failed to fetch'), { kind: 'network' }],
    ]
    for (const [reply, error] of cases) {
      vi.stubGlobal('fetch', vi.fn(async () => {
        if (reply instanceof Error) throw reply
        return reply
      }))
      expect(await getJson('https://en.wikipedia.org/w/api.php', {})).toEqual({ ok: false, error })
    }
  })

  const hang = () =>
    vi.fn(
      (_u: URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
        ),
    )

  it('gives up after the timeout', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', hang())
    const pending = getJson('https://en.wikipedia.org/w/api.php', {})
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS)
    expect(await pending).toEqual({ ok: false, error: { kind: 'timeout' } })
  })

  it('reports a cancelled request as aborted, not as an error to show', async () => {
    vi.stubGlobal('fetch', hang())
    const ctrl = new AbortController()
    const pending = getJson('https://en.wikipedia.org/w/api.php', {}, ctrl.signal)
    ctrl.abort()
    expect(await pending).toEqual({ ok: false, error: { kind: 'aborted' } })
  })
})

describe('geocode', () => {
  it('returns not_found when no search result has coordinates', async () => {
    stubFetch([{ query: { pages: [{ pageid: 1, title: 'Asdf', index: 1 }] } }, { query: { pages: [] } }])
    expect(await geocode('asdfgh')).toEqual({ ok: false, error: { kind: 'not_found' } })
  })

  it('passes a network failure through instead of saying not found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    expect(await geocode('Kyoto')).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('nearby', () => {
  const page = { pageid: 1, title: 'Gion', description: 'Geisha district', coordinates: [{ lat: 35, lon: 135.7 }], pageprops: { wikibase_item: 'Q1' } }

  it('still shows places in English when Wikidata fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: URL) =>
      String(u).includes('wikidata') ? respond(503, {}) : respond(200, { query: { pages: [page] } })))
    const res = await nearby(35, 135.7, { wide: false })
    expect(res.ok && res.value).toMatchObject({ zhMissing: true, partial: false })
    expect(res.ok && res.value.places[0].title).toBe('Gion')
  })

  it('marks results as partial when some of the wider area fails', async () => {
    let n = 0
    vi.stubGlobal('fetch', vi.fn(async (u: URL) => {
      if (String(u).includes('wikidata')) return respond(200, { entities: {} })
      return ++n === 2 ? respond(500, {}) : respond(200, { query: { pages: [page] } })
    }))
    const res = await nearby(35, 135.7, { wide: true })
    expect(res.ok && res.value.partial).toBe(true)
  })

  it('returns the error when every request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond(429, {})))
    expect(await nearby(35, 135.7, { wide: false })).toEqual({ ok: false, error: { kind: 'rate_limited' } })
  })
})
