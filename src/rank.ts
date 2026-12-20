import type { Place } from './types'

const NOT_A_SIGHT_EN = new RegExp(
  '\\b(' +
    [
      'station', 'school', 'university', 'college', 'academy', 'gymnasium', 'kindergarten', 'hospital', 'clinic',
      'hotel', 'hostel', 'company', 'corporation', 'manufacturer', 'retailer', 'brand', 'record label', 'publisher',
      'publishing house', 'broadcaster', 'newspaper', 'magazine', 'television', 'radio', 'airline', 'airport',
      '(?<!river |left |right |(?:west|east|north|south)(?:ern)? )bank', 'office building', 'exhibition cent(?:re|er)',
      'convention cent(?:re|er)', 'trade fair', 'ward', 'borough', 'archdiocese', 'diocese', 'ecclesiastical territory',
      'civil parish', 'constituency', 'electoral district', 'ministry', 'agency', 'embassy', 'consulate', 'courthouse',
      'police', 'fire department', 'prison', 'prefecture', 'county', 'municipality', 'subdistrict', 'city in', 'town in',
      'village in', 'capital of', 'list of', 'timeline', 'history of', 'foundation', 'association', 'political party',
      'football club', 'sports club', 'sports team', 'stadium', 'arena', 'expressway', 'highway', 'motorway', 'autobahn',
      'interchange', 'railway line', 'tram line', 'metro line', 'bus route', 'apartment', 'department store',
      'shopping (?:mall|centre|center)', 'retail', 'client state', 'republic', 'kingdom', 'empire', 'duchy',
      'principality', 'film', 'album', 'song', 'novel', 'video game', 'competition', 'contest', 'tournament',
      'championship', 'destroyed', 'demolished', 'defunct', 'dissolved',
    ].join('|') +
    ')\\b',
  'i',
)

const NOT_A_SIGHT_ZH =
  /(车站|車站|地铁|地鐵|铁路|鐵路|公路|高速|学校|學校|大学|大學|学院|學院|中学|中學|小学|小學|幼儿园|医院|醫院|诊所|酒店|饭店|飯店|宾馆|賓館|公司|集团|集團|银行|銀行|下辖|下轄|城市|市辖区|委员会|委員會|零售店|商场|商場|百货|百貨|体育中心|體育中心|体育场|體育場|教区|教區|俱乐部|俱樂部|球队|球隊|政党|政黨|报纸|報紙|电视台|電視台|机场|機場|唱片|已拆除|已毁|已毀)/

const EVENT_EN =
  /\b(bombings?|bomb attack|attacks?|terrorist|terrorism|shootings?|massacres?|explosions?|disasters?|crash|collision|derailment|riots?|protests?|demonstrations?|assassination|murders?|killings?|stabbing|hostage|sexual assaults?|uprising|revolt|rebellion|conflict|siege|battle|raid|bombardment|air raids?|pogrom|plague|epidemic|pandemic|great fire|fire of|fire in|wildfire|flood|earthquake|famine|incident|affair|scandal|trial|festival|carnival|parade|election|referendum|treaty|conference|summit)\b/i

const EVENT_ZH =
  /(爆炸|袭击|襲擊|恐怖|枪击|槍擊|屠杀|屠殺|惨案|慘案|血案|灾难|災難|空难|空難|火灾|火災|大火|地震|洪水|暴乱|暴亂|骚乱|騷亂|抗议|抗議|示威|游行|遊行|谋杀|謀殺|暗杀|暗殺|选举|選舉|公投|战役|戰役|战斗|戰鬥|事件|之乱|之亂|起义|起義|条约|條約|饥荒|饑荒|嘉年华|嘉年華|狂欢节|狂歡節)/

const YEAR_TITLE = /^(1[0-9]{3}|20[0-9]{2})(?:[–-]\d{2,4})?\s|\s(1[89][0-9]{2}|20[0-9]{2})$|^\d{4}年/

const STILL_A_SIGHT = /\b(museum|memorial|monument|ruins?|world heritage site)\b|博物|(纪念|紀念)(馆|館|碑|堂|公园|公園)|遗址|遺址/i

const ATTR_EN = new RegExp(
  '\\b(' +
    [
      'temple', 'shrine', 'museum', 'gallery', 'park', 'garden', 'castle', 'palace', 'market', 'bridge', 'tower',
      'church', 'cathedral', 'basilica', 'chapel', 'synagogue', 'mosque', 'monastery', 'abbey', 'convent', 'priory',
      'monument', 'memorial', 'statue', 'sculpture', 'fountain', 'tomb', 'mausoleum', 'cemetery', 'crypt', 'lake',
      'mount', 'mountain', 'hill', 'beach', 'waterfall', 'falls', 'island', 'cave', 'canyon', 'gorge', 'river', 'canal',
      'street', 'square', 'plaza', 'alley', 'lane', 'promenade', 'boulevard', 'district', 'neighbou?rhood', 'quarter',
      'old town', 'historic', 'heritage', 'landmark', 'ruins?', 'fort', 'fortress', 'citadel', 'wall', 'gate', 'zoo',
      'aquarium', 'theat(?:re|er)', 'opera', 'concert hall', 'cinema', 'library', 'pagoda', 'pavilion', 'villa',
      'mansion', 'manor', 'residence', 'house', 'building', 'structure', 'skyscraper', 'viewpoint', 'observatory',
      'lookout', 'trail', 'valley', 'harbou?r', 'pier', 'lighthouse', 'teahouse', 'ochaya', 'cafe', 'brewery', 'botanical',
      'arts? cent(?:re|er)', 'cultural cent(?:re|er)',
      'nature reserve', 'national park', 'city hall', 'town hall', 'arch', 'baths?', 'amphitheat(?:re|er)',
      'archaeological site',
    ].join('|') +
    ')\\b|-(ji|dera|in|gū)\\b|\\b(jinja|taisha)\\b',
  'i',
)

const ATTR_LOCAL =
  /(kirche|münster|kapelle|kloster|abtei|schloss|turm|brücke|platz|straße|strasse|gasse|markt|garten|hafen|museum)\b|\b(dom|burg|tor|galerie|église|chapelle|cathédrale|basilique|musée|château|palais|jardin|pont|place|rue|iglesia|catedral|museo|palacio|castillo|plaza|jardín|puente|chiesa|duomo|piazza|palazzo|castello|ponte|giardino|kerk|kasteel|plein|gracht)\b/i

const ATTR_ZH =
  /(寺|庙|廟|宫|宮|观|觀|祠|塔|阁|閣|亭|楼|樓|园|園|博物|美术馆|美術館|纪念|紀念|故居|旧居|舊居|旧址|舊址|遗址|遺址|墓|陵|山|湖|岛|島|洞|泉|瀑|桥|橋|街|巷|古镇|古鎮|城墙|城牆|门|門|教堂|景区|景區|文物|书院|書院|印社|古迹|古蹟|堤|峰|谷|溪|码头|碼頭|剧院|劇院|图书馆|圖書館)/

const descriptions = (p: Place) => [p.description, p.zhDescription].filter(Boolean).join(' ')
const titles = (p: Place) => [p.title, p.zhTitle].filter(Boolean).join(' ')

export function isBlocked(p: Place) {
  if (/站$/.test(p.zhTitle ?? '')) return true
  const desc = descriptions(p)
  const about = desc || titles(p)
  if (STILL_A_SIGHT.test(about)) return false
  if (NOT_A_SIGHT_EN.test(about) || NOT_A_SIGHT_ZH.test(about)) return true
  if (EVENT_EN.test(about) || EVENT_ZH.test(about)) return true
  return YEAR_TITLE.test(p.title) || YEAR_TITLE.test(p.zhTitle ?? '')
}

export function looksLikeAttraction(p: Place) {
  const text = `${titles(p)} ${descriptions(p)}`
  return ATTR_EN.test(text) || ATTR_ZH.test(text) || ATTR_LOCAL.test(titles(p))
}

export function isCandidate(p: Place) {
  if (isBlocked(p)) return false
  if (looksLikeAttraction(p)) return true
  return !descriptions(p) && Boolean(p.thumb)
}

function coreName(title: string) {
  return title.replace(/\s*\(.*\)$/, '').replace(/,.*$/, '').trim().toLowerCase()
}

export function partOfFamous(p: Place, famous: Place[]) {
  const text = `${p.title} ${p.description}`.toLowerCase()
  return famous.some(f => {
    if (f.key === p.key) return false
    const name = coreName(f.title)
    return name.split(/\s+/).length >= 2 && name.length >= 8 && text.includes(name)
  })
}

export type Tier = 'known' | 'niche' | 'secret'

export const FAMOUS_RATIO = 0.2

export const TIERS: { id: Tier; min: number; max: number }[] = [
  { id: 'known', min: 0.05, max: FAMOUS_RATIO },
  { id: 'niche', min: 0.01, max: 0.05 },
  { id: 'secret', min: 0, max: 0.01 },
]

export interface RankOptions {
  exclude?: string
  minViews?: number
}

export interface RankResult {
  pool: Place[]
  baseline?: Place
  famous: Place[]
  tiers: Record<Tier, Place[]>
}

export function tierOf(views: number, baselineViews: number): Tier | 'famous' {
  const ratio = baselineViews > 0 ? views / baselineViews : 0
  if (ratio >= FAMOUS_RATIO) return 'famous'
  return TIERS.find(t => ratio >= t.min && ratio < t.max)!.id
}

export function timesLess(views: number, baselineViews: number) {
  if (views <= 0) return Infinity
  const n = baselineViews / views
  if (n < 20) return Math.round(n)
  const step = 10 ** (Math.floor(Math.log10(n)) - 1)
  return Math.round(n / step) * step
}

export function rank(places: Place[], opt: RankOptions = {}): RankResult {
  const minViews = opt.minViews ?? 15
  const pool = places
    .filter(p => p.key !== opt.exclude && isCandidate(p))
    .sort((a, b) => b.views - a.views)
  const tiers: Record<Tier, Place[]> = { known: [], niche: [], secret: [] }
  const baseline = pool[0]
  const famous: Place[] = []
  if (!baseline || baseline.views <= 0) return { pool, baseline, famous, tiers }

  const rest: Place[] = []
  for (const p of pool) (tierOf(p.views, baseline.views) === 'famous' ? famous : rest).push(p)
  for (const p of rest) {
    if (!p.thumb || p.views < minViews || partOfFamous(p, famous)) continue
    tiers[tierOf(p.views, baseline.views) as Tier].push(p)
  }
  return { pool, baseline, famous, tiers }
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
