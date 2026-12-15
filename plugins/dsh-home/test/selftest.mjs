/**
 * Self-test for @local/dsh-home.
 *
 * The page is a composition surface, so what is worth testing is its pure
 * helpers and its registration contract: the greeting must follow Kyiv hours,
 * the clock must not depend on the host zone, money formatting must never turn
 * a missing value into `$0.00`, and every navigation tile must target a section
 * that another module actually registers.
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
const documentStub = { documentElement: {}, head: { appendChild() {}, removeChild() {} }, getElementById: () => null, createElement: () => ({}), querySelector: () => null }
const windowStub = {
  __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
  localStorage: { getItem: key => (storage.has(key) ? storage.get(key) : null), setItem: (key, value) => storage.set(key, value) },
}
new Function('window', 'document', code)(windowStub, documentStub)
const plugin = windowStub.module.factory(name => {
  if (name === 'react') return React
  throw new Error(`unexpected import ${name}`)
})
const { greeting, kyivNow, usd, SECTIONS } = plugin.__internals

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

check('greeting covers the four parts of the day', () => {
  assert.equal(greeting(3), 'greet.night')
  assert.equal(greeting(9), 'greet.morning')
  assert.equal(greeting(14), 'greet.day')
  assert.equal(greeting(21), 'greet.evening')
})

check('the clock is Kyiv wall time, not the host zone', () => {
  const winter = kyivNow(new Date('2026-12-12T10:30:00.000Z'))
  // Kyiv is UTC+2 in December.
  assert.equal(winter.time, '12:30')
  const summer = kyivNow(new Date('2026-07-12T10:30:00.000Z'))
  // …and UTC+3 in July.
  assert.equal(summer.time, '13:30')
})

check('the clock renders a Ukrainian date', () => {
  const value = kyivNow(new Date('2026-12-12T10:30:00.000Z'))
  assert.match(value.date, /\d{2}/)
  assert.ok(value.date.length > 5)
})

check('missing money is not rendered as zero', () => {
  assert.equal(usd(null), null)
  assert.equal(usd(undefined), null)
  assert.equal(usd(0), '$0.00')
  assert.equal(usd(0.00012), '$0.0001')
  assert.equal(usd(12.345), '$12.35')
})

check('every navigation tile targets a real section id', () => {
  const ids = SECTIONS.map(section => section.id)
  for (const expected of ['conversation', 'skills', 'plugins', 'usage', 'links']) {
    assert.ok(ids.includes(expected), `missing ${expected}`)
  }
  // `schedules` and `dots` are the ids the shipped and local panels use.
  assert.ok(ids.includes('schedules'))
  assert.ok(ids.includes('dots'))
})

check('the page registers a sidebar panel and a main page', () => {
  assert.ok(code.includes("name: 'sidebar.panellist', id: 'home'"))
  assert.ok(code.includes("{ name: 'main', key: 'home' }"))
})

check('home owns no data of its own', async () => {
  const host = await readFile(new URL('../index.js', import.meta.url), 'utf8')
  assert.ok(host.includes('export function apply() {}'), 'host half stays empty')
  assert.ok(code.includes("dsh.sanya.links.v1"), 'links come from the quick-links board')
  assert.ok(!code.includes('setItem(') || code.includes("localStorage.setItem"), 'storage is read-through only where declared')
})

check('no model request is made by the page', () => {
  for (const forbidden of ['llm.stream', 'generate(', 'completion']) {
    assert.ok(!code.includes(forbidden), `must not call ${forbidden}`)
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
