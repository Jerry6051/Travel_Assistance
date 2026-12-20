import { describe, expect, it } from 'vitest'
import { distanceKm, isBlocked, rank, tierOf, timesLess } from './rank'
import type { Place } from './types'

const place = (o: Partial<Place> & { title: string }): Place => ({
  key: o.title,
  description: '',
  lat: 35,
  lon: 135.7,
  views: 0,
  links: { en: '' },
  ...o,
  text: o.text ?? `${o.title} ${o.description ?? ''}`,
})

const img = 'https://example.org/a.jpg'

describe('isBlocked', () => {
  it('drops stations, schools and events', () => {
    expect(isBlocked(place({ title: 'Gion-Shijō Station', description: 'Railway station in Kyoto' }))).toBe(true)
    expect(isBlocked(place({ title: 'Ikedaya incident' }))).toBe(true)
    expect(isBlocked(place({ title: '龙翔桥站', description: '杭州地铁车站' }))).toBe(true)
    expect(isBlocked(place({ title: '武林街道', description: '杭州市拱墅区的一个下辖街道' }))).toBe(true)
    expect(isBlocked(place({ title: '杭州市第一人民医院', description: '中国医院' }))).toBe(true)
  })

  it('keeps real sights', () => {
    expect(isBlocked(place({ title: 'Gion', description: 'Geisha district in Kyoto, Japan' }))).toBe(false)
    expect(isBlocked(place({ title: '保俶塔', description: '杭州建筑' }))).toBe(false)
    expect(isBlocked(place({ title: '平湖秋月' }))).toBe(false)
  })
})

describe('rank', () => {
  const list = [
    place({ title: 'Kyoto', key: 'Q34600', thumb: img, views: 90000, description: 'City in the Kansai region of Japan' }),
    place({ title: 'Battle of Toba–Fushimi', thumb: img, views: 50000 }),
    place({ title: 'Kiyomizu-dera', thumb: img, views: 30000, description: 'Buddhist temple' }),
    place({ title: 'Gion', thumb: img, views: 9000, description: 'Geisha district in Kyoto, Japan' }),
    place({ title: 'Nishiki Market', thumb: img, views: 3000, description: 'Marketplace in downtown Kyoto' }),
    place({ title: 'Rokkaku-dō', thumb: img, views: 900, description: 'Buddhist temple' }),
    place({ title: 'Goō Shrine', thumb: img, views: 150, description: 'Shinto Shrine in Kyoto city' }),
    place({ title: 'Gyōgan-ji', thumb: img, views: 40, description: 'Buddhist temple' }),
    place({ title: 'Chisō Gallery', thumb: img, views: 5, description: 'Museum in Kyoto' }),
    place({ title: 'Hōjō-ji', views: 100 }),
  ]
  const r = rank(list, { exclude: 'Q34600', minViews: 15 })

  it('uses the most viewed sight as the baseline, not the city or a battle', () => {
    expect(r.baseline?.title).toBe('Kiyomizu-dera')
  })

  it('treats anything at 20% of the baseline or more as famous', () => {
    expect(r.famous.map(p => p.title)).toEqual(['Kiyomizu-dera', 'Gion'])
  })

  it('sorts the rest into tiers by share of the baseline', () => {
    expect(r.tiers.known.map(p => p.title)).toEqual(['Nishiki Market'])
    expect(r.tiers.niche.map(p => p.title)).toEqual(['Rokkaku-dō'])
    expect(r.tiers.secret.map(p => p.title)).toEqual(['Goō Shrine', 'Gyōgan-ji'])
  })

  it('returns empty tiers when nothing qualifies', () => {
    expect(rank([], {}).tiers).toEqual({ known: [], niche: [], secret: [] })
  })
})

describe('tierOf and timesLess', () => {
  it('maps ratios to tiers at the edges', () => {
    expect(tierOf(2000, 10000)).toBe('famous')
    expect(tierOf(1999, 10000)).toBe('known')
    expect(tierOf(500, 10000)).toBe('known')
    expect(tierOf(499, 10000)).toBe('niche')
    expect(tierOf(100, 10000)).toBe('niche')
    expect(tierOf(99, 10000)).toBe('secret')
  })

  it('rounds “x times less” to a readable number', () => {
    expect(timesLess(3000, 30000)).toBe(10)
    expect(timesLess(2000, 30000)).toBe(15)
    expect(timesLess(900, 30000)).toBe(33)
    expect(timesLess(30, 30000)).toBe(1000)
    expect(timesLess(150, 30000)).toBe(200)
    expect(timesLess(7000, 30000)).toBe(4)
  })
})

describe('distanceKm', () => {
  it('is about 1 degree of latitude = 111 km', () => {
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111.2, 0)
  })
})
