/**
 * Self-test for @local/dsh-quick-links.
 *
 * The URL gate is the security boundary of this plugin: a stored or pasted link
 * must never be able to reach a privileged handler. `safeUrl` is pure, so it is
 * tested against the full shape list, then the seeding/normalization path is
 * checked with the real client module loaded in a stub browser.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')

const storage = new Map()
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: value => [typeof value === 'function' ? value() : value, () => {}],
  useEffect: () => {},
  useMemo: fn => fn(),
}
const documentStub = {
  documentElement: {}, head: { appendChild() {}, removeChild() {} },
  getElementById: () => null, createElement: () => ({ click() {} }),
  querySelector: () => null, querySelectorAll: () => [],
}
const windowStub = {
  __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
  localStorage: {
    getItem: key => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, value),
  },
}

new Function('window', 'document', code)(windowStub, documentStub)
const plugin = windowStub.module.factory(name => {
  if (name === 'react') return React
  throw new Error(`unexpected import ${name}`)
})
const { safeUrl, normalize, SEED, ICONS, readBoard, withLateSeeds, LATE_SEEDS } = plugin.__internals

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/* ── URL gate ────────────────────────────────────────────────────────────── */

check('ordinary http and https URLs are accepted', () => {
  assert.equal(safeUrl('https://github.com'), 'https://github.com/')
  assert.equal(safeUrl('http://example.com/a?b=1'), 'http://example.com/a?b=1')
  assert.equal(safeUrl('  https://developer.mozilla.org  '), 'https://developer.mozilla.org/')
})

check('dangerous schemes are refused', () => {
  for (const value of ['javascript:alert(1)', 'file:///C:/Windows', 'data:text/html,x', 'vbscript:x', 'chrome://settings', 'ftp://x']) {
    assert.equal(safeUrl(value), null, value)
  }
})

check('credentials inside the URL are refused', () => {
  assert.equal(safeUrl('https://user:pass@example.com'), null)
  assert.equal(safeUrl('https://user@example.com'), null)
})

check('empty and malformed values are refused', () => {
  assert.equal(safeUrl(''), null)
  assert.equal(safeUrl('   '), null)
  assert.equal(safeUrl('not a url'), null)
  assert.equal(safeUrl(null), null)
  assert.equal(safeUrl(undefined), null)
})

/* ── seed and normalization ──────────────────────────────────────────────── */

check('the seed contains eight public development links', () => {
  assert.equal(SEED.length, 8)
  const urls = SEED.map(link => link.url)
  for (const expected of [
    'https://github.com',
    'https://developer.mozilla.org',
    'https://web.dev',
    'https://stackoverflow.com',
    'https://deploy.com',
    'https://vercel.com/dashboard',
    'https://gist.github.com',
    'https://www.typescriptlang.org/docs/',
  ]) assert.ok(urls.includes(expected), expected)
})

check('every seed URL passes the gate', () => {
  for (const link of SEED) assert.notEqual(safeUrl(link.url), null, link.url)
})

check('the seed defines an icon for every entry', () => {
  for (const link of SEED) assert.ok(ICONS[link.icon], `${link.id} has icon ${link.icon}`)
})

check('an empty document falls back to the seed', () => {
  assert.equal(normalize({}).links.length, 8)
})

check('the late seed is merged into a stored board once', () => {
  const stored = { version: 1, links: [{ id: 'github', title: 'GH', url: 'https://github.com', icon: 'github', category: 'code', pinned: true }] }
  const merged = withLateSeeds(normalize(stored))
  const ids = merged.links.map(link => link.id)
  assert.ok(ids.includes('typescript-docs'), 'late seed added')
  assert.equal(ids.filter(id => id === 'typescript-docs').length, 1, 'no duplicate')
  assert.equal(withLateSeeds(merged), merged, 'second run is a no-op')
})

check('a deliberately deleted seed is not resurrected', () => {
  const stored = { version: 1, links: [{ id: 'github', title: 'GH', url: 'https://github.com', icon: 'github', category: 'code', pinned: true }], removedSeeds: ['typescript-docs'] }
  const merged = withLateSeeds(normalize(stored))
  assert.equal(merged.links.some(link => link.id === 'typescript-docs'), false)
})

check('unsafe stored links are dropped on read', () => {
  const board = normalize({ links: [
    { id: 'a', title: 'Ok', url: 'https://ok.example', icon: 'globe', category: 'code' },
    { id: 'b', title: 'Evil', url: 'javascript:alert(1)', icon: 'globe', category: 'code' },
    { id: 'c', title: 'Creds', url: 'https://u:p@x.example', icon: 'globe', category: 'code' },
  ] })
  assert.equal(board.links.length, 1)
  assert.equal(board.links[0].id, 'a')
})

check('unknown icon and category fall back safely', () => {
  const board = normalize({ links: [{ id: 'x', title: 'T', url: 'https://x.example', icon: 'nope', category: 'nope' }] })
  assert.equal(board.links[0].icon, 'link')
  assert.equal(board.links[0].category, 'other')
})

check('a stored board is read back through localStorage', () => {
  storage.set('dsh.sanya.links.v1', JSON.stringify({ version: 1, links: [{ id: 'one', title: 'One', url: 'https://one.example', icon: 'code', category: 'code', pinned: true }] }))
  const board = readBoard()
  // The stored entry survives, and the late seed is merged in once.
  assert.ok(board.links.some(link => link.id === 'one'), 'stored link preserved')
  assert.equal(board.links.filter(link => link.id === 'one')[0].pinned, true)
  assert.equal(board.links.filter(link => link.id === 'typescript-docs').length, 1)
})

check('a corrupt document does not throw', () => {
  storage.set('dsh.sanya.links.v1', '{not json')
  assert.equal(readBoard().links.length, 8)
})

check('the plugin registers a sidebar panel and a main page', () => {
  assert.ok(code.includes("name: 'sidebar.panellist', id: 'links'"))
  assert.ok(code.includes("{ name: 'main', key: 'links' }"))
})

check('links are opened through an anchor, never through a shell command', () => {
  assert.ok(code.includes("target: '_blank'"))
  assert.ok(code.includes("rel: 'noreferrer noopener'"))
  // Call shapes only: the header comment explains why `openExternal` is the
  // shell's job, and a prose mention must not be mistaken for a call.
  for (const forbidden of ['exec(', 'spawn(', '.openExternal(', 'ipcRenderer', 'require(\'electron\')']) {
    assert.ok(!code.includes(forbidden), `must not use ${forbidden}`)
  }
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
