/**
 * Self-test for @local/dsh-design-system.
 *
 * Two halves:
 * 1. **Pure tables and helpers** — themes, accents, settings normalization,
 *    stylesheet shape, diagnostics aggregation.
 * 2. **Host detector** — `evaluateLayout` must actually fail the layout that
 *    shipped in 1.0.0 (`html` bounded to a conversation measure), because that
 *    detector is what turns "the UI looks broken" into a red check.
 */

import assert from 'node:assert/strict'

const module = await import('../index.js')
const { evaluateLayout, sanitizeReport, CONTRACT } = module

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/* The client tables are read from the shipped source so the test cannot drift
 * from what the browser actually loads (the client half has no Node entry). */
import { readFile } from 'node:fs/promises'
const client = await readFile(new URL('../client.js', import.meta.url), 'utf8')

/** Evaluate the factory with a stub React and no browser. */
function loadClient() {
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: value => [value, () => {}],
    useEffect: () => {},
  }
  const documentStub = {
    documentElement: { setAttribute() {}, removeAttribute() {}, getAttribute() { return null }, scrollWidth: 1920 },
    body: {},
    head: { appendChild() {}, removeChild() {} },
    getElementById() { return null },
    querySelector() { return null },
    querySelectorAll() { return [] },
    createElement() { return { id: '', textContent: '', parentNode: null } },
  }
  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    innerWidth: 1920,
    innerHeight: 1080,
    devicePixelRatio: 1,
    getComputedStyle: () => ({ maxWidth: 'none', display: 'block' }),
  }
  new Function('window', 'document', client)(windowStub, documentStub)
  return windowStub.module.factory(name => {
    if (name === 'react') return React
    throw new Error(`unexpected import ${name}`)
  })
}

const internals = loadClient().__internals
const { Themes, Metrics, DEFAULTS, Tokens, Settings, Layout, Diagnostics } = internals

/* ── themes ──────────────────────────────────────────────────────────────── */

check('five product themes are registered', () => {
  assert.equal(Themes.list.length, 5)
  assert.deepEqual(Themes.list.map(theme => theme.id), ['sanya-dark', 'sanya-light', 'sanya-midnight', 'sanya-amoled', 'sanya-ocean'])
})

check('every theme defines every required alias token', () => {
  for (const theme of Themes.list) {
    for (const token of Tokens.names) {
      const value = theme.tokens[token]
      assert.ok(typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value), `${theme.id} misses a valid ${token}`)
    }
  }
})

check('the Sanya Dark palette matches the target design values', () => {
  const dark = Themes.list.find(theme => theme.id === 'sanya-dark')
  assert.equal(dark.tokens['--dsw-alias-bg-base'], '#171717')
  assert.equal(dark.tokens['--dsw-specific-sidebar-fill'], '#111111')
  assert.equal(dark.tokens['--dsw-alias-label-primary'], '#ececec')
  assert.equal(dark.tokens['--dsw-alias-label-secondary'], '#a1a1aa')
})

check('accents ship both palette modes', () => {
  assert.equal(Themes.accents.length, 6)
  for (const accent of Themes.accents) {
    assert.match(accent.light, /^#[0-9a-f]{6}$/)
    assert.match(accent.dark, /^#[0-9a-f]{6}$/)
    assert.notEqual(accent.light, accent.dark)
  }
})

/* ── settings ────────────────────────────────────────────────────────────── */

check('normalize keeps valid values and rejects junk', () => {
  const valid = { theme: 'sanya-ocean', accent: 'teal', radius: '16', density: 'compact', font: 'large', width: 'wide', motion: 'reduced' }
  assert.deepEqual(Settings.normalize(valid), valid)
  assert.deepEqual(Settings.normalize({ theme: 'nope', accent: 'nope', radius: '999', width: 'x' }), DEFAULTS)
  assert.deepEqual(Settings.normalize(null), DEFAULTS)
})

check('normalize still accepts a stale 1.0.0 document', () => {
  // 1.0.0 persisted `measure` instead of `width`; upgrading must not throw.
  const migrated = Settings.normalize({ theme: 'sanya-amoled', accent: 'blue', radius: '8', density: 'normal', font: 'normal', measure: 'wide', motion: 'full' })
  assert.equal(migrated.theme, 'sanya-amoled')
  assert.equal(migrated.width, DEFAULTS.width)
})

/* ── stylesheet ──────────────────────────────────────────────────────────── */

check('stylesheet publishes variables and styles only SanyaGPT surfaces', () => {
  const css = Layout.css(Settings.normalize({ radius: '16', density: 'comfortable', font: 'large' }))
  assert.ok(css.includes('--sanya-radius:16px'))
  assert.ok(css.includes('--sanya-gap:14px'))
  assert.ok(css.includes('--sanya-font-scale:1.08'))
  for (const line of css.split('\n').filter(entry => entry.includes('{'))) {
    assert.ok(line.includes('[data-sanya-surface]') || line.includes(':root{'), `unanchored: ${line}`)
  }
})

check('stylesheet contains no document-level bound', () => {
  const css = Layout.css(DEFAULTS)
  for (const property of ['max-width', 'min-width', 'margin-inline', 'overflow', 'zoom']) {
    assert.ok(!css.includes(property), `stylesheet must not set ${property}`)
  }
})

/* ── diagnostics ─────────────────────────────────────────────────────────── */

check('diagnostics hash is stable and length-tagged', () => {
  const a = Diagnostics.hash('abc')
  const b = Diagnostics.hash('abc')
  const c = Diagnostics.hash('abd')
  assert.equal(a, b)
  assert.notEqual(a, c)
  assert.ok(a.endsWith('-3'))
})

const healthyBoxes = [
  { id: 'html', width: 1920, height: 1080, left: 0, top: 0, scrollWidth: 1920, maxWidth: 'none', display: 'block' },
  { id: 'body', width: 1920, height: 1080, left: 0, top: 0, scrollWidth: 1920, maxWidth: 'none', display: 'block' },
  { id: 'root', width: 1920, height: 1080, left: 0, top: 0, scrollWidth: 1920, maxWidth: 'none', display: 'block' },
  { id: 'app', width: 1920, height: 1080, left: 0, top: 0, scrollWidth: 1920, maxWidth: 'none', display: 'flex' },
  { id: 'sidebar', width: 268, height: 1080, left: 0, top: 0, scrollWidth: 268, maxWidth: 'none', display: 'flex' },
  { id: 'main', width: 1652, height: 1080, left: 268, top: 0, scrollWidth: 1652, maxWidth: 'none', display: 'block' },
  { id: 'conversation', width: 860, height: 1080, left: 864, top: 0, scrollWidth: 860, maxWidth: 'none', display: 'block' },
  { id: 'composer', width: 820, height: 120, left: 884, top: 900, scrollWidth: 820, maxWidth: 'none', display: 'block' },
]

const report = (boxes, viewport = { width: 1920, height: 1080, dpr: 1 }) => sanitizeReport({
  version: 1, url: '/', viewport, cssHash: 'x-1', theme: 'sanya-dark', boxes, flags: [],
})

check('a healthy layout produces no findings', () => {
  assert.deepEqual(evaluateLayout(report(healthyBoxes)), [])
})

check('the 1.0.0 regression (html bounded to 820px) is reported as an error', () => {
  const broken = healthyBoxes.map(box => box.id === 'html'
    ? { ...box, width: 820, left: 550, maxWidth: '820px', scrollWidth: 820 }
    : box)
  const findings = evaluateLayout(report(broken))
  assert.ok(findings.some(item => item.level === 'error' && /html/.test(item.message)), JSON.stringify(findings))
})

check('a centred <body> with side gutters is reported', () => {
  const broken = healthyBoxes.map(box => box.id === 'body' ? { ...box, width: 820, left: 550 } : box)
  const findings = evaluateLayout(report(broken))
  assert.ok(findings.some(item => item.level === 'error' && /body/.test(item.message)))
})

check('horizontal overflow is reported', () => {
  const broken = healthyBoxes.map(box => box.id === 'html' ? { ...box, scrollWidth: 2400 } : box)
  const findings = evaluateLayout(report(broken))
  assert.ok(findings.some(item => item.message.includes('horizontal overflow')))
})

check('a collapsed sidebar is only a warning', () => {
  const collapsed = healthyBoxes.map(box => box.id === 'sidebar' ? { ...box, width: 56 } : box)
  const findings = evaluateLayout(report(collapsed))
  assert.ok(findings.every(item => item.level === 'warn'))
  assert.ok(findings.some(item => item.message.includes('collapsed')))
})

check('sanitize drops unknown fields and caps the box list', () => {
  const raw = {
    version: 1,
    viewport: { width: 100, height: 100, dpr: 1 },
    boxes: Array.from({ length: 60 }, (_, index) => ({ id: `b${index}`, width: index, evil: 'x' })),
    flags: ['a', 'b'],
    extra: { nested: true },
  }
  const clean = sanitizeReport(raw)
  assert.equal(clean.boxes.length, 40)
  assert.equal(clean.boxes[0].evil, undefined)
  assert.equal(clean.extra, undefined)
})

check('sanitize refuses an unknown report version', () => {
  assert.equal(sanitizeReport({ version: 99 }), null)
  assert.equal(sanitizeReport(null), null)
})

check('the contract exposes report and last', () => {
  assert.deepEqual(CONTRACT.map(entry => entry.method), ['report', 'last'])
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
