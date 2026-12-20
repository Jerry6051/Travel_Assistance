import { describe, expect, it } from 'vitest'
import { distanceKm, isBlocked, rank } from './rank'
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
    place({ title: 'Battle of Toba–Fushimi', thumb: img, views: 3500 }),
    place({ title: 'Gion', thumb: img, views: 2000, description: 'Geisha district in Kyoto, Japan' }),
    place({ title: 'Nishiki Market', thumb: img, views: 1500, description: 'Marketplace in downtown Kyoto' }),
    place({ title: 'Goō Shrine', thumb: img, views: 150, description: 'Shinto Shrine in Kyoto city' }),
    place({ title: 'Gyōgan-ji', thumb: img, views: 40, description: 'Buddhist temple' }),
    place({ title: 'Chisō Gallery', thumb: img, views: 5, description: 'Museum in Kyoto' }),
    place({ title: 'Hōjō-ji', views: 30 }),
  ]

  it('puts popular sights first and skips the city itself', () => {
    const r = rank(list, { gemLevel: 0, exclude: 'Q34600', n: 2 })
    expect(r.hot.map(p => p.title)).toEqual(['Gion', 'Nishiki Market'])
  })

  it('hidden gems need a photo and some readers', () => {
    const r = rank(list, { gemLevel: 0, exclude: 'Q34600', n: 2, minViews: 15 })
    expect(r.gems.map(p => p.title)).toEqual(['Goō Shrine', 'Gyōgan-ji'])
    expect(r.gemCount).toBe(2)
  })

  it('slider moves the gem window toward less-viewed places', () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      place({ title: `Temple ${i}`, thumb: img, views: 1000 - i * 30, description: 'Buddhist temple' }),
    )
    const low = rank(many, { gemLevel: 0, n: 5 }).gems.map(p => p.title)
    const high = rank(many, { gemLevel: 100, n: 5 }).gems.map(p => p.title)
    expect(low[0]).toBe('Temple 5')
    expect(high.at(-1)).toBe('Temple 29')
  })
})

describe('distanceKm', () => {
  it('is about 1 degree of latitude = 111 km', () => {
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111.2, 0)
  })
})
