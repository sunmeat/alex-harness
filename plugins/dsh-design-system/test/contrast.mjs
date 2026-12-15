/**
 * Contrast guard for @local/dsh-design-system.
 *
 * The white-on-white buttons shipped because nothing checked the palette, so
 * this test computes WCAG 2.1 contrast ratios from the real theme tokens and
 * fails below the thresholds the product promises: 4.5:1 for body text and
 * 3:1 for large text and UI borders.
 *
 * It also pins the accent-ink rule: a filled button must always pick the darker
 * of white/black ink, which is what keeps a light accent readable.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')

/** Load the client factory with a stub browser; only pure helpers are used. */
function load() {
  const React = {
    createElement: () => ({}),
    useState: value => [value, () => {}],
    useEffect: () => {},
  }
  const documentStub = {
    documentElement: { setAttribute() {}, removeAttribute() {}, getAttribute() { return null }, scrollWidth: 1920 },
    body: {}, head: { appendChild() {}, removeChild() {} },
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    createElement: () => ({ id: '', textContent: '', parentNode: null }),
  }
  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    localStorage: { getItem: () => null, setItem() {} },
    innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1,
    getComputedStyle: () => ({ maxWidth: 'none', display: 'block' }),
  }
  new Function('window', 'document', code)(windowStub, documentStub)
  return windowStub.module.factory(name => {
    if (name === 'react') return React
    throw new Error(`unexpected import ${name}`)
  })
}

const { Themes, Contrast, Layout, DEFAULTS, Tokens } = load().__internals

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/** Text pairs that must stay readable in every theme. */
const TEXT_PAIRS = [
  ['--dsw-alias-label-primary', '--dsw-alias-bg-base', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-layer-1', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-layer-2', 4.5],
  ['--dsw-alias-label-secondary', '--dsw-alias-bg-base', 4.5],
  ['--dsw-alias-label-secondary', '--dsw-alias-bg-layer-1', 4.5],
  ['--dsw-alias-brand-primary', '--dsw-alias-bg-base', 3],
  ['--dsw-alias-label-primary', '--dsw-specific-sidebar-fill', 4.5],
]

check('luminance and ratio are computed correctly', () => {
  assert.equal(Contrast.luminance('#ffffff').toFixed(2), '1.00')
  assert.equal(Contrast.luminance('#000000').toFixed(2), '0.00')
  assert.equal(Math.round(Contrast.ratio('#000000', '#ffffff')), 21)
  assert.equal(Contrast.ratio('#777777', '#777777'), 1)
  assert.equal(Contrast.luminance('not-a-colour'), null)
})

check('every theme keeps body text at 4.5:1 and UI accents at 3:1', () => {
  for (const theme of Themes.list) {
    for (const [fg, bg, minimum] of TEXT_PAIRS) {
      const ratio = Contrast.ratio(theme.tokens[fg], theme.tokens[bg])
      assert.ok(
        ratio >= minimum,
        `${theme.id}: ${fg} on ${bg} = ${ratio.toFixed(2)} < ${minimum}`,
      )
    }
  }
})

check('every accent keeps a readable ink at 4.5:1', () => {
  for (const accent of Themes.accents) {
    for (const mode of ['dark', 'light']) {
      const ink = Contrast.ink(accent[mode])
      const ratio = Contrast.ratio(ink, accent[mode])
      assert.ok(ratio >= 4.5, `${accent.id}/${mode}: ink ${ink} = ${ratio.toFixed(2)}`)
    }
  }
})

check('the accent ink picks black for very light accents', () => {
  assert.equal(Contrast.ink('#f5f5f5'), '#101010')
  assert.equal(Contrast.ink('#111111'), '#ffffff')
})

check('the stylesheet declares the accent contrast variable', () => {
  const css = Layout.css(DEFAULTS, '#101010')
  assert.ok(css.includes('--sanya-accent-contrast:#101010'))
  const withWhite = Layout.css(DEFAULTS, '#ffffff')
  assert.ok(withWhite.includes('--sanya-accent-contrast:#ffffff'))
})

check('surfaces give buttons and inputs palette colours by default', () => {
  const css = Layout.css(DEFAULTS, '#ffffff')
  assert.ok(css.includes('[data-sanya-surface] button{color:var(--dsw-alias-label-primary)'))
  assert.ok(css.includes('[data-sanya-surface] button[data-sanya-accent]{color:var(--sanya-accent-contrast)'))
  assert.ok(css.includes('[data-sanya-surface] input,'))
})

check('no hard-coded white text remains in surface rules', () => {
  const css = Layout.css(DEFAULTS, '#ffffff')
  assert.ok(!/color:#fff/.test(css), 'surface rules must use tokens, not literal white')
})

for (const [name, fn] of queue) {
  try {
    await fn()
    passed += 1
    console.log(`PASS ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}\n  ${error && error.message ? error.message : error}`)
    process.exitCode = 1
  }
}

if (!process.exitCode) console.log(`\nALL CHECKS PASSED (${passed})`)
