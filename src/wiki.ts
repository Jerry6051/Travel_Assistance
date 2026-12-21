import type { Center, Place, RawPlace, ZhInfo } from './types'
import { Err, Ok, type FetchError, type Result, type SearchError } from './result'

const RADIUS = 10000
const MAX_CONTINUE = 20
const WIKIDATA_BATCH = 50
export const TIMEOUT_MS = 15000

export const hasCJK = (s: string) => /[\u3400-\u9fff]/.test(s)

export async function getJson(
  base: string,
  params: Record<string, string | number>,
  signal?: AbortSignal,
): Promise<Result<any, FetchError>> {
  if (signal?.aborted) return Err({ kind: 'aborted' })
  const url = new URL(base)
  const all = { format: 'json', formatversion: 2, origin: '*', ...params }
  for (const [k, v] of Object.entries(all)) url.searchParams.set(k, String(v))

  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort()
  }, TIMEOUT_MS)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (res.status === 429) return Err({ kind: 'rate_limited' })
    if (!res.ok) return Err({ kind: 'http', status: res.status })
    const data = await res.json()
    if (!data || typeof data !== 'object') return Err({ kind: 'bad_response' })
    if (data.error) {
      return Err(data.error.code === 'ratelimited' || data.error.code === 'maxlag' ? { kind: 'rate_limited' } : { kind: 'bad_response' })
    }
    return Ok(data)
  } catch (e) {
    if (timedOut) return Err({ kind: 'timeout' })
    if (signal?.aborted) return Err({ kind: 'aborted' })
    if (e instanceof SyntaxError) return Err({ kind: 'bad_response' })
    return Err({ kind: 'network' })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

const wiki = (lang: 'en' | 'zh', params: Record<string, string | number>, signal?: AbortSignal) =>
  getJson(`https://${lang}.wikipedia.org/w/api.php`, { action: 'query', ...params }, signal)

export async function geocode(query: string, signal?: AbortSignal): Promise<Result<Center, SearchError>> {
  const order: ('en' | 'zh')[] = hasCJK(query) ? ['zh', 'en'] : ['en', 'zh']
  for (const lang of order) {
    const res = await wiki(
      lang,
      {
        generator: 'search',
        gsrsearch: query,
        gsrlimit: 5,
        prop: 'coordinates|pageprops|info',
        colimit: 'max',
        ppprop: 'wikibase_item',
        inprop: 'varianttitles',
      },
      signal,
    )
    if (!res.ok) return res
    const pages: any[] = (res.value.query?.pages ?? []).sort((a: any, b: any) => a.index - b.index)
    const hit = pages.find(p => p.coordinates?.length)
    if (hit) {
      return Ok({
        key: hit.pageprops?.wikibase_item ?? `${lang}:${hit.pageid}`,
        title: hit.varianttitles?.['zh-cn'] ?? hit.title,
        lat: hit.coordinates[0].lat,
        lon: hit.coordinates[0].lon,
      })
    }
  }
  return Err({ kind: 'not_found' })
}

function sumViews(pv: Record<string, number | null> | undefined) {
  if (!pv) return 0
  return Object.values(pv).reduce<number>((s, v) => s + (v ?? 0), 0)
}

export async function nearbyOnce(lat: number, lon: number, signal?: AbortSignal): Promise<Result<RawPlace[], FetchError>> {
  const base = {
    generator: 'geosearch',
    ggscoord: `${lat}|${lon}`,
    ggsradius: RADIUS,
    ggslimit: 100,
    prop: 'coordinates|pageimages|description|pageviews|pageprops|info',
    colimit: 'max',
    piprop: 'thumbnail',
    pithumbsize: 400,
    pilimit: 'max',
    pvipdays: 30,
    ppprop: 'wikibase_item',
    inprop: 'url',
  }
  const pages = new Map<number, any>()
  let cont: Record<string, string> = {}
  for (let i = 0; i < MAX_CONTINUE; i++) {
    const res = await wiki('en', { ...base, ...cont }, signal)
    if (!res.ok) return res
    for (const p of res.value.query?.pages ?? []) {
      pages.set(p.pageid, Object.assign(pages.get(p.pageid) ?? {}, p))
    }
    if (!res.value.continue) break
    cont = res.value.continue
  }
  const out: RawPlace[] = []
  for (const p of pages.values()) {
    const c = p.coordinates?.[0]
    if (!c) continue
    out.push({
      pageid: p.pageid,
      title: p.title,
      description: p.description ?? '',
      thumb: p.thumbnail?.source,
      lat: c.lat,
      lon: c.lon,
      views: sumViews(p.pageviews),
      qid: p.pageprops?.wikibase_item,
      url: p.fullurl ?? `https://en.wikipedia.org/?curid=${p.pageid}`,
    })
  }
  return Ok(out)
}

const isZh = (v: any) => typeof v?.language === 'string' && v.language.startsWith('zh')

export async function fetchChinese(
  qids: string[],
  signal?: AbortSignal,
): Promise<{ info: Map<string, ZhInfo>; failed: boolean }> {
  const info = new Map<string, ZhInfo>()
  const ids = [...new Set(qids)]
  const batches = Array.from({ length: Math.ceil(ids.length / WIKIDATA_BATCH) }, (_, i) =>
    ids.slice(i * WIKIDATA_BATCH, (i + 1) * WIKIDATA_BATCH),
  )
  const results = await Promise.all(
    batches.map(b =>
      getJson(
        'https://www.wikidata.org/w/api.php',
        {
          action: 'wbgetentities',
          ids: b.join('|'),
          props: 'labels|descriptions|sitelinks/urls',
          sitefilter: 'zhwiki',
          languages: 'zh-cn',
          languagefallback: 1,
        },
        signal,
      ),
    ),
  )
  let failed = false
  for (const r of results) {
    if (!r.ok) {
      failed = true
      continue
    }
    for (const [id, e] of Object.entries<any>(r.value.entities ?? {})) {
      const label = e.labels?.['zh-cn']
      const desc = e.descriptions?.['zh-cn']
      info.set(id, {
        label: isZh(label) ? label.value : undefined,
        description: isZh(desc) ? desc.value : undefined,
        url: e.sitelinks?.zhwiki?.url,
      })
    }
  }
  return { info, failed }
}

export function toPlace(r: RawPlace, zh?: ZhInfo): Place {
  return {
    key: r.qid ?? `en:${r.pageid}`,
    title: r.title,
    description: r.description,
    zhTitle: zh?.label,
    zhDescription: zh?.description,
    text: [r.title, r.description, zh?.label, zh?.description].filter(Boolean).join(' '),
    thumb: r.thumb,
    lat: r.lat,
    lon: r.lon,
    views: r.views,
    links: { en: r.url, zh: zh?.url },
  }
}

export function gridPoints(lat: number, lon: number, wide: boolean) {
  if (!wide) return [{ lat, lon }]
  const dLat = 0.08
  const dLon = 0.08 / Math.max(0.2, Math.cos((lat * Math.PI) / 180))
  return [
    { lat, lon },
    { lat: lat + dLat, lon },
    { lat: lat - dLat, lon },
    { lat, lon: lon + dLon },
    { lat, lon: lon - dLon },
  ]
}

export interface NearbyResult {
  places: Place[]
  partial: boolean
  zhMissing: boolean
}

export async function nearby(
  lat: number,
  lon: number,
  opt: { wide: boolean; signal?: AbortSignal },
): Promise<Result<NearbyResult, FetchError>> {
  const results = await Promise.all(gridPoints(lat, lon, opt.wide).map(p => nearbyOnce(p.lat, p.lon, opt.signal)))
  if (opt.signal?.aborted) return Err({ kind: 'aborted' })
  const ok = results.flatMap(r => (r.ok ? [r.value] : []))
  if (!ok.length) return results.find(r => !r.ok) as { ok: false; error: FetchError }

  const unique = new Map<number, RawPlace>()
  for (const r of ok.flat()) unique.set(r.pageid, r)
  const raws = [...unique.values()]

  const zh = await fetchChinese(
    raws.flatMap(r => (r.qid ? [r.qid] : [])),
    opt.signal,
  )
  if (opt.signal?.aborted) return Err({ kind: 'aborted' })
  return Ok({
    places: raws.map(r => toPlace(r, r.qid ? zh.info.get(r.qid) : undefined)),
    partial: ok.length < results.length,
    zhMissing: zh.failed,
  })
}
