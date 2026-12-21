import type { Place } from './types'

export type UiLang = 'zh' | 'en'

const zh = {
  appTitle: '小众景点雷达',
  skip: '跳到搜索结果',
  searchLabel: '要找的地方',
  tierGroup: '冷门程度',
  mapLabel: '景点地图',
  onMap: '（在地图上显示）',
  placeholder: '输入国外城市或地点：京都、巴黎、Lisbon…',
  search: '搜索',
  wide: '扩大范围（大城市用）',
  gems: '小众景点',
  tierNames: { known: '小有名气', niche: '小众', secret: '秘境' },
  switchTo: 'English',
  footer: '数据：维基百科（CC BY-SA）、Wikidata（CC0）· 地图：© OpenStreetMap 贡献者',
  intro: '输入一个地方，找出游客不多但值得去的小众景点。景点来自英文维基百科，中文名和简介来自 Wikidata，冷热按近 30 天浏览量判断。',
  locating: '正在定位…',
  offline: '连不上维基百科。请检查网络；在中国大陆需要先开代理。',
  timeout: '维基百科超过 15 秒没有响应，请再试一次。',
  rateLimited: '请求太频繁，维基百科暂时限制了访问，等一分钟再试。',
  badResponse: '维基百科返回的数据无法识别，请稍后再试。',
  zhMissing: '中文名和简介暂时取不到，先显示英文。',
  partial: '扩大范围时有部分区域没查到，结果可能不全。',
  emptyTier: '这一档没有景点，换一档或勾选“扩大范围”试试。',
  pickHint: '搜索后按冷门程度分成三档，点按钮切换。',
  noImage: '暂无图片',
  zhWiki: '中文维基',
  enWiki: 'English Wiki',
  searching: (place: string) => `正在查 ${place} 附近的词条…`,
  notFound: (query: string) => `维基百科上找不到“${query}”的位置，换个写法试试。`,
  httpError: (status: number) => `维基百科返回了错误（HTTP ${status}），请稍后再试。`,
  wikiLink: (label: string, name: string) => `${label}：${name}`,
  summary: (place: string, pool: number, famous: number) =>
    `${place}：附近有 ${pool} 个景点，其中 ${famous} 个太热门，已经去掉。`,
  rule: (min: number, max: number) => (min === 0 ? `浏览量不到它的 ${max}%` : `浏览量是它的 ${min}%–${max}%`),
  explain: (name: string, views: string, rule: string) => `以附近最热门的“${name}”（月浏览 ${views}）为基准，这一档：${rule}。`,
  ratio: (name: string, n: string) => `关注度约为${name}的 1/${n}`,
  meta: (views: string, km: string) => `月浏览 ${views} · 距中心 ${km} km`,
}

export type Strings = typeof zh

const en: Strings = {
  appTitle: 'Hidden Gem Radar',
  skip: 'Skip to results',
  searchLabel: 'Place to search',
  tierGroup: 'How little known',
  mapLabel: 'Map of the sights',
  onMap: ' (show on map)',
  placeholder: 'Enter a city or place abroad: Kyoto, Paris, Lisbon…',
  search: 'Search',
  wide: 'Wider area (for big cities)',
  gems: 'Hidden gems',
  tierNames: { known: 'Somewhat known', niche: 'Off the beaten path', secret: 'Hidden' },
  switchTo: '中文',
  footer: 'Data: Wikipedia (CC BY-SA), Wikidata (CC0) · Map: © OpenStreetMap contributors',
  intro:
    'Enter a place to find sights worth visiting that few tourists know. Sights come from English Wikipedia, Chinese names from Wikidata, and how well known a place is from page views over the last 30 days.',
  locating: 'Finding the place…',
  offline: "Can't reach Wikipedia. Check your connection; in mainland China you need a VPN.",
  timeout: 'Wikipedia did not answer within 15 seconds. Please try again.',
  rateLimited: 'Wikipedia is limiting requests right now. Wait a minute and try again.',
  badResponse: 'Wikipedia sent data this app could not read. Please try again later.',
  zhMissing: 'Chinese names could not be loaded, so English is shown.',
  partial: 'Part of the wider area could not be loaded, so results may be incomplete.',
  emptyTier: 'Nothing in this tier. Try another one or turn on “Wider area”.',
  pickHint: 'After a search, places are split into three tiers by how little known they are.',
  noImage: 'No image',
  zhWiki: '中文维基',
  enWiki: 'English Wiki',
  searching: place => `Looking for articles near ${place}…`,
  notFound: query => `Couldn't find “${query}” on Wikipedia. Try another spelling.`,
  httpError: status => `Wikipedia returned an error (HTTP ${status}). Please try again later.`,
  wikiLink: (label, name) => `${label}: ${name}`,
  summary: (place, pool, famous) => `${place}: ${pool} sights nearby. The ${famous} most famous have been left out.`,
  rule: (min, max) => (min === 0 ? `under ${max}% of its views` : `${min}–${max}% of its views`),
  explain: (name, views, rule) => `Compared with the most viewed sight nearby, “${name}” (${views} views/month), this tier has ${rule}.`,
  ratio: (name, n) => `About 1/${n} the attention of ${name}`,
  meta: (views, km) => `${views} views/month · ${km} km from center`,
}

export const STRINGS: Record<UiLang, Strings> = { zh, en }

export type StaticKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings]

export function placeName(p: Place, lang: UiLang) {
  return lang === 'zh' ? (p.zhTitle ?? p.title) : p.title
}

export function placeAltName(p: Place, lang: UiLang) {
  const alt = lang === 'zh' ? (p.zhTitle ? p.title : undefined) : p.zhTitle
  return alt && alt !== placeName(p, lang) ? alt : undefined
}

export function placeDescription(p: Place, lang: UiLang) {
  return lang === 'zh' ? (p.zhDescription ?? p.description) : p.description
}

export function formatViews(v: number, lang: UiLang) {
  if (lang === 'zh') return v >= 10000 ? `${(v / 10000).toFixed(1)}万` : String(v)
  return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)
}

export function initialLang(saved: string | null, browser: string): UiLang {
  if (saved === 'zh' || saved === 'en') return saved
  return browser.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}
