import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(__dirname, 'style.css'), 'utf8')

function token(name: string, theme: 'light' | 'dark') {
  const m = css.match(new RegExp(`--${name}:\\s*([^;]+);`))
  if (!m) throw new Error(`--${name} not found in style.css`)
  const value = m[1].trim()
  const pair = value.match(/light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/i)
  if (pair) return theme === 'light' ? pair[1] : pair[2]
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  throw new Error(`--${name} is not a hex color: ${value}`)
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const WHITE = '#ffffff'

describe('color contrast (WCAG AA, 4.5:1 for text)', () => {
  for (const theme of ['light', 'dark'] as const) {
    const pairs: [string, string, string][] = [
      ['body text on page', token('ink', theme), token('bg', theme)],
      ['muted text on page', token('muted', theme), token('bg', theme)],
      ['muted text on card', token('muted', theme), token('panel', theme)],
      ['niche ratio and links on card', token('gem', theme), token('panel', theme)],
      ['known ratio on card', token('known', theme), token('panel', theme)],
      ['secret ratio on card', token('secret', theme), token('panel', theme)],
      ['pressed niche button', token('panel', theme), token('gem', theme)],
      ['pressed known button', token('panel', theme), token('known', theme)],
      ['pressed secret button', token('panel', theme), token('secret', theme)],
      ['error message', token('danger-ink', theme), token('danger-bg', theme)],
      ['header text', WHITE, token('brand', theme)],
      ['search button', WHITE, token('accent', theme)],
    ]
    it.each(pairs)(`${theme}: %s`, (_name, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    })
  }
})
