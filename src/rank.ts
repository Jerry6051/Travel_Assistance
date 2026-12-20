import type { Place } from './types'

const BLOCK_EN =
  /\b(station|school|university|college|academy|hospital|clinic|hotel|company|corporation|bank|ward|diocese|battle|rebellion|siege|incident|famine|timeline|foundation|ministry|prefecture|county|municipality|city in|town in|village in|capital of|list of|election|earthquake|fire department|police|courthouse|embassy|consulate|apartment|retail|department store|shopping (?:mall|centre|center)|airline|newspaper|television|radio|stadium|arena|expressway|highway|interchange|subdistrict)\b/i

const BLOCK_ZH =
  /(车站|車站|地铁|地鐵|铁路|鐵路|公路|高速|学校|學校|大学|大學|学院|學院|中学|中學|小学|小學|幼儿园|医院|醫院|诊所|酒店|饭店|飯店|宾馆|賓館|公司|集团|集團|银行|銀行|下辖|下轄|城市|市辖区|战役|戰役|事件|之乱|之亂|起义|起義|条约|條約|饥荒|饑荒|委员会|委員會|零售店|商场|商場|百货|百貨|体育中心|體育中心|体育场|體育場|教区|教區)/

const ATTR_EN =
  /(\b(temple|shrine|museum|gallery|park|garden|castle|palace|market|bridge|tower|church|cathedral|mosque|basilica|monastery|abbey|monument|memorial|tomb|mausoleum|lake|mount|mountain|hill|beach|waterfall|falls|island|cave|canyon|gorge|street|square|plaza|district|neighbou?rhood|old town|historic|heritage|landmark|ruins?|fort|fortress|zoo|aquarium|theat(?:re|er)|library|pagoda|pavilion|villa|residence|viewpoint|observatory|trail|valley|harbou?r|pier|lighthouse|teahouse|gate|wall|cemetery|botanical)\b|-(ji|dera|in|gū)\b|\b(jinja|taisha)\b)/i

const ATTR_ZH =
  /(寺|庙|廟|宫|宮|观|觀|祠|塔|阁|閣|亭|楼|樓|园|園|博物|美术馆|美術館|纪念|紀念|故居|旧居|舊居|旧址|舊址|遗址|遺址|墓|陵|山|湖|岛|島|洞|泉|瀑|桥|橋|街|巷|古镇|古鎮|城墙|城牆|门|門|教堂|景区|景區|文物|书院|書院|印社|古迹|古蹟|堤|峰|谷|溪|码头|碼頭|剧院|劇院|图书馆|圖書館)/

export function isBlocked(p: Place) {
  if (BLOCK_EN.test(p.text) || BLOCK_ZH.test(p.text)) return true
  return /站$/.test(p.title) || (p.altTitle ? /站$/.test(p.altTitle) : false)
}

export function looksLikeAttraction(p: Place) {
  return ATTR_EN.test(p.text) || ATTR_ZH.test(p.text)
}

export interface RankOptions {
  gemLevel: number
  exclude?: string
  n?: number
  minViews?: number
}

export interface RankResult {
  pool: Place[]
  hot: Place[]
  gems: Place[]
  gemCount: number
}

export function rank(places: Place[], opt: RankOptions): RankResult {
  const n = opt.n ?? 10
  const minViews = opt.minViews ?? 15
  const pool = places
    .filter(p => p.key !== opt.exclude && !isBlocked(p) && (p.thumb || looksLikeAttraction(p)))
    .sort((a, b) => b.views - a.views)
  const hot = pool.slice(0, n)
  const gemPool = pool
    .slice(n)
    .filter(p => p.thumb && (p.description || looksLikeAttraction(p)) && p.views >= minViews)
  const level = Math.min(100, Math.max(0, opt.gemLevel)) / 100
  const start = Math.round(Math.max(0, gemPool.length - n) * level)
  return { pool, hot, gems: gemPool.slice(start, start + n), gemCount: gemPool.length }
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
