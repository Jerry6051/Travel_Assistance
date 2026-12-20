import { describe, expect, it } from 'vitest'
import { STRINGS, formatViews, initialLang, placeAltName, placeDescription, placeName } from './i18n'
import type { Place } from './types'

const base: Place = {
  key: 'Q1', title: 'Gion', description: 'Geisha district in Kyoto', text: '', lat: 35, lon: 135.7, views: 0, links: { en: '' },
}
const withZh: Place = { ...base, zhTitle: '祇园', zhDescription: '京都的花街' }

describe('place text by language', () => {
  it('Chinese mode shows the Chinese name with English underneath', () => {
    expect(placeName(withZh, 'zh')).toBe('祇园')
    expect(placeAltName(withZh, 'zh')).toBe('Gion')
    expect(placeDescription(withZh, 'zh')).toBe('京都的花街')
  })

  it('English mode shows the English name with Chinese underneath', () => {
    expect(placeName(withZh, 'en')).toBe('Gion')
    expect(placeAltName(withZh, 'en')).toBe('祇园')
    expect(placeDescription(withZh, 'en')).toBe('Geisha district in Kyoto')
  })

  it('falls back to English when there is no Chinese', () => {
    expect(placeName(base, 'zh')).toBe('Gion')
    expect(placeAltName(base, 'zh')).toBeUndefined()
    expect(placeAltName(base, 'en')).toBeUndefined()
    expect(placeDescription(base, 'zh')).toBe('Geisha district in Kyoto')
  })
})

describe('formatViews', () => {
  it('uses 万 in Chinese and k in English', () => {
    expect(formatViews(12345, 'zh')).toBe('1.2万')
    expect(formatViews(12345, 'en')).toBe('12.3k')
    expect(formatViews(950, 'en')).toBe('950')
  })
})

describe('initialLang', () => {
  it('prefers the saved choice, then the browser language', () => {
    expect(initialLang('en', 'zh-CN')).toBe('en')
    expect(initialLang(null, 'zh-TW')).toBe('zh')
    expect(initialLang(null, 'en-US')).toBe('en')
    expect(initialLang('fr', 'ja')).toBe('en')
  })
})

describe('STRINGS', () => {
  it('has every key in both languages', () => {
    expect(Object.keys(STRINGS.en).sort()).toEqual(Object.keys(STRINGS.zh).sort())
  })
})
