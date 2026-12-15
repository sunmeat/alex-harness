/**
 * Render smoke test for @local/dsh-usage with the REAL RPC shape.
 *
 * The live window crashed with `Cannot read properties of undefined (reading
 * 'length')` inside `useMemo`: the page read `data.byDay` from the carrier
 * envelope instead of the Host payload, so `byDay` was `undefined`. This test
 * feeds the doubled envelope and asserts both the ready page and the explicit
 * error state for a malformed summary.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')

/** Minimal hook runtime that settles asynchronous effects. */
function createRuntime() {
  const slots = []
  let cursor = 0
  let pending = []
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], (next) => {
        slots[index] = typeof next === 'function' ? next(slots[index]) : next
      }]
    },
    useEffect(fn) {
      const index = cursor++
      if (!(index in slots)) { slots[index] = true; pending.push(fn) }
    },
    useMemo(fn) { cursor += 1; return fn() },
    useRef(value) { const index = cursor++; if (!(index in slots)) slots[index] = { current: value }; return slots[index] },
    useCallback(fn) { cursor += 1; return fn },
  }
  return {
    React,
    async render(component, props, rounds = 8) {
      cursor = 0
      let tree
      try { tree = component(props) } catch (error) { throw error }
      for (let round = 0; round < rounds; round += 1) {
        const effects = pending
        pending = []
        for (const effect of effects) {
          try { await effect() } catch { /* the component owns its error state */ }
        }
        await new Promise(resolve => setTimeout(resolve, 5))
        cursor = 0
        tree = component(props)
      }
      return tree
    },
  }
}

const documentStub = {
  documentElement: {}, head: { appendChild() {}, removeChild() {} },
  getElementById: () => null, createElement: () => ({ click() {} }),
  querySelector: () => null, querySelectorAll: () => [],
}
let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/** Totals object as the Host produces it. */
const totals = (costUsd = 0) => ({ requests: 1, inputTokens: 100, outputTokens: 50, cachedTokens: 0, reasoningTokens: 0, costUsd, pricedRequests: 1, unpricedRequests: 0, failedRequests: 0 })

/** A complete Host summary payload. */
const HOST_SUMMARY = {
  ok: true,
  value: {
    schema: 3,
    settings: { provider: 'deploy', startingBalanceUsd: 10 },
    today: totals(0.001), week: totals(0.002), month: totals(0.003), all: totals(0.004),
    balance: { kind: 'estimated', startingUsd: 10, spentUsd: 0.004, remainingUsd: 9.996, forecastDays: null, averagePerActiveDay: 0.001, note: 'estimate' },
    byDay: [{ day: '2026-12-14', requests: 1, costUsd: 0.001, tokens: 150 }],
    byModel: [{ model: 'deploy/m', requests: 1, costUsd: 0.001, tokens: 150 }],
    bySession: [{ sessionId: 's', requests: 1, costUsd: 0.001 }],
    coverage: { from: '2026-12-14T00:00:00.000Z', to: '2026-12-14T01:00:00.000Z' },
    counters: { total: 1, skipped: 0, lastAt: null },
    tariffs: {},
  },
}

/** Load the plugin with a namespace answering one prepared payload. */
async function renderWith(summaryPayload, entriesPayload) {
  const runtime = createRuntime()
  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    localStorage: { getItem: () => null, setItem() {} },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { pathname: '/' },
  }
  new Function('window', 'document', code)(windowStub, documentStub)
  const plugin = windowStub.module.factory(name => {
    if (name === 'react') return runtime.React
    throw new Error(`unexpected import ${name}`)
  })
  const registrations = []
  const namespace = {
    summary: async () => {
      if (summaryPayload === 'throw') throw new Error('transport down')
      return summaryPayload
    },
    entries: async () => entriesPayload ?? { ok: true, value: { ok: true, value: { total: 0, offset: 0, limit: 50, rows: [] } } },
    configure: async () => summaryPayload,
    exportData: async () => ({ ok: true, value: { ok: true, value: { mime: 'text/csv', filename: 'x.csv', content: 'a\n1' } } }),
  }
  const ctx = {
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    locale: { bind: () => key => key, register: () => () => {} },
    remote: { $mount: async () => {} },
    slots: { inject: (_k, cb) => { cb(); return () => {} }, register(d, c) { registrations.push({ declaration: d, component: c }); return () => {} } },
    inject(_deps, callback) { callback({ remote: { usage: namespace } }); return () => {} },
  }
  await plugin.apply(ctx)
  const page = registrations.find(entry => entry.declaration.name === 'main').component
  return JSON.stringify(await runtime.render(page, {}))
}

check('the real doubled envelope renders ready data', async () => {
  const text = await renderWith({ ok: true, value: HOST_SUMMARY })
  assert.ok(!/invalidResponse/.test(text), 'doubled envelope must be unwrapped')
  // The stub locale returns the key itself, so the label appears as 	oday.\n  assert.ok(/today/i.test(text), 'period label expected')
})

check('a summary without arrays becomes an error state, not a crash', async () => {
  const text = await renderWith({ ok: true, value: { ok: true, value: { settings: {} } } })
  assert.ok(/invalidResponse/.test(text), 'error state expected')
})

check('a transport rejection renders an error state', async () => {
  const text = await renderWith('throw')
  assert.ok(/error|retry|Не вдалося/i.test(text))
})

check('an empty ledger renders the empty table state', async () => {
  const empty = { ok: true, value: { ...HOST_SUMMARY.value, byDay: [], byModel: [], bySession: [], today: totals(0), week: totals(0), month: totals(0), all: totals(0), balance: { kind: 'unknown', remainingUsd: null } } }
  const text = await renderWith({ ok: true, value: empty })
  assert.ok(/noData|Немає даних/.test(text), 'explicit empty state expected')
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
