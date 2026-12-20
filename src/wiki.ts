import type { Center, Place, RawPlace, ZhInfo } from './types'

const RADIUS = 10000
const MAX_CONTINUE = 20
const WIKIDATA_BATCH = 50

export const hasCJK = (s: string) => /[\u3400-\u9fff]/.test(s)

async function getJson(base: string, params: Record<string, string | number>): Promise<any> {
  const url = new URL(base)
  const all = { format: 'json', formatversion: 2, origin: '*', ...params }
  for (const [k, v] of Object.entries(all)) url.searchParams.set(k, String(v))
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url.host} ${res.status}`)
  return res.json()
}

const wiki = (lang: 'en' | 'zh', params: Record<string, string | number>) =>
  getJson(`https://${lang}.wikipedia.org/w/api.php`, { action: 'query', ...params })

export async function geocode(query: string): Promise<Center | null> {
  const order: ('en' | 'zh')[] = hasCJK(query) ? ['zh', 'en'] : ['en', 'zh']
  for (const lang of order) {
    const data = await wiki(lang, {
      generator: 'search',
      gsrsearch: query,
      gsrlimit: 5,
      prop: 'coordinates|pageprops|info',
      colimit: 'max',
      ppprop: 'wikibase_item',
      inprop: 'varianttitles',
    })
    const pages: any[] = (data.query?.pages ?? []).sort((a: any, b: any) => a.index - b.index)
    const hit = pages.find(p => p.coordinates?.length)
    if (hit) {
      return {
        key: hit.pageprops?.wikibase_item ?? `${lang}:${hit.pageid}`,
        title: hit.varianttitles?.['zh-cn'] ?? hit.title,
        lat: hit.coordinates[0].lat,
        lon: hit.coordinates[0].lon,
      }
    }
  }
  return null
}

function sumViews(pv: Record<string, number | null> | undefined) {
  if (!pv) return 0
  return Object.values(pv).reduce<number>((s, v) => s + (v ?? 0), 0)
}

export async function nearbyOnce(lat: number, lon: number): Promise<RawPlace[]> {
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
    const data = await wiki('en', { ...base, ...cont })
    for (const p of data.query?.pages ?? []) {
      pages.set(p.pageid, Object.assign(pages.get(p.pageid) ?? {}, p))
    }
    if (!data.continue) break
    cont = data.continue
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
  return out
}

const isZh = (v: any) => typeof v?.language === 'string' && v.language.startsWith('zh')

export async function fetchChinese(qids: string[]): Promise<Map<string, ZhInfo>> {
  const out = new Map<string, ZhInfo>()
  const ids = [...new Set(qids)]
  const batches = Array.from({ length: Math.ceil(ids.length / WIKIDATA_BATCH) }, (_, i) =>
    ids.slice(i * WIKIDATA_BATCH, (i + 1) * WIKIDATA_BATCH),
  )
  const results = await Promise.allSettled(
    batches.map(b =>
      getJson('https://www.wikidata.org/w/api.php', {
        action: 'wbgetentities',
        ids: b.join('|'),
        props: 'labels|descriptions|sitelinks/urls',
        sitefilter: 'zhwiki',
        languages: 'zh-cn',
        languagefallback: 1,
      }),
    ),
  )
  for (const r of results) {
    if (r.status !== 'fulfilled') continue
    for (const [id, e] of Object.entries<any>(r.value.entities ?? {})) {
      const label = e.labels?.['zh-cn']
      const desc = e.descriptions?.['zh-cn']
      out.set(id, {
        label: isZh(label) ? label.value : undefined,
        description: isZh(desc) ? desc.value : undefined,
        url: e.sitelinks?.zhwiki?.url,
      })
    }
  }
  return out
}

export function toPlace(r: RawPlace, zh?: ZhInfo): Place {
  return {
    key: r.qid ?? `en:${r.pageid}`,
    title: zh?.label ?? r.title,
    altTitle: zh?.label ? r.title : undefined,
    description: zh?.description ?? r.description,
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

export async function nearby(lat: number, lon: number, opt: { wide: boolean }): Promise<Place[]> {
  const results = await Promise.allSettled(gridPoints(lat, lon, opt.wide).map(p => nearbyOnce(p.lat, p.lon)))
  const ok = results.filter(r => r.status === 'fulfilled')
  if (!ok.length) throw (results[0] as PromiseRejectedResult).reason

  const unique = new Map<number, RawPlace>()
  for (const r of ok.flatMap(r => r.value)) unique.set(r.pageid, r)
  const raws = [...unique.values()]

  const zh = await fetchChinese(raws.flatMap(r => (r.qid ? [r.qid] : [])))
  return raws.map(r => toPlace(r, r.qid ? zh.get(r.qid) : undefined))
}
