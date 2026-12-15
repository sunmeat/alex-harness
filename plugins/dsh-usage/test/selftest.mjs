/**
 * Self-test for @local/dsh-usage (Host ledger and pricing).
 *
 * The pricing and aggregation functions are pure, so the accounting rules that
 * are easy to get wrong — double-counting cached tokens, inventing a zero cost
 * for an unknown tariff, counting an attempt twice — are asserted directly.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { apply, priceOf, summarize, TARIFFS, CONTRACT } = await import('../index.js')

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/* ── pricing ─────────────────────────────────────────────────────────────── */

check('published Deploy tariffs are present with their source', () => {
  const tariff = TARIFFS['deepseek-ai/deepseek-v4.1-flash']
  assert.ok(tariff)
  assert.equal(tariff.input, 0.12)
  assert.equal(tariff.output, 0.48)
  assert.equal(tariff.cacheRead, 0.0024)
  assert.equal(tariff.source, 'deploy-docs')
  assert.ok(TARIFFS['zai-org/glm-5.3-flash'])
})

check('cost prices input, cache-read and output separately', () => {
  const usage = { inputTokens: 1_000_000, cacheReadTokens: 1_000_000, outputTokens: 1_000_000 }
  const cost = priceOf(usage, { input: 0.12, output: 0.48, cacheRead: 0.0024 })
  assert.equal(cost, Math.round((0.12 + 0.0024 + 0.48) * 1e8) / 1e8)
})

check('cached tokens are not added to the input count again', () => {
  // 1M cached tokens alone must cost the cache rate, not input + cache.
  const cost = priceOf({ inputTokens: 0, cacheReadTokens: 1_000_000, outputTokens: 0 }, { input: 0.12, output: 0.48, cacheRead: 0.0024 })
  assert.equal(cost, 0.0024)
})

check('an unknown tariff yields null, never zero', () => {
  assert.equal(priceOf({ inputTokens: 1000, outputTokens: 1000 }, null), null)
  assert.equal(priceOf({ inputTokens: 1000, outputTokens: 1000 }, undefined), null)
})

check('non-numeric usage yields null instead of NaN', () => {
  assert.equal(priceOf({ inputTokens: 'x', outputTokens: 1 }, { input: 1, output: 1, cacheRead: 0 }), null)
})

/* ── aggregation ─────────────────────────────────────────────────────────── */

const entries = [
  { at: '2026-12-10T10:00:00.000Z', sessionId: 's1', provider: 'deploy', model: 'm1', inputTokens: 1000, outputTokens: 100, cacheReadTokens: 500, reasoningTokens: 20, costUsd: 0.001, status: 'settled' },
  { at: '2026-12-10T12:00:00.000Z', sessionId: 's1', provider: 'deploy', model: 'm1', inputTokens: 2000, outputTokens: 200, cacheReadTokens: 0, reasoningTokens: 0, costUsd: 0.002, status: 'settled' },
  { at: '2026-12-11T09:00:00.000Z', sessionId: 's2', provider: 'deploy', model: 'm2', inputTokens: 500, outputTokens: 50, cacheReadTokens: 0, reasoningTokens: 0, costUsd: null, status: 'attempt' },
]

check('totals sum tokens and split priced from unpriced', () => {
  const result = summarize(entries)
  assert.equal(result.totals.requests, 3)
  assert.equal(result.totals.inputTokens, 3500)
  assert.equal(result.totals.outputTokens, 350)
  assert.equal(result.totals.cachedTokens, 500)
  assert.equal(result.totals.reasoningTokens, 20)
  assert.equal(result.totals.pricedRequests, 2)
  assert.equal(result.totals.unpricedRequests, 1)
  assert.equal(Math.round(result.totals.costUsd * 1000), 3)
})

check('per-day buckets are sorted and summed', () => {
  const result = summarize(entries)
  assert.equal(result.byDay.length, 2)
  assert.equal(result.byDay[0].day, '2026-12-10')
  assert.equal(result.byDay[0].requests, 2)
  assert.equal(result.byDay[1].day, '2026-12-11')
})

check('per-model breakdown separates providers', () => {
  const result = summarize(entries)
  const keys = result.byModel.map(row => row.model)
  assert.deepEqual(keys, ['deploy/m1', 'deploy/m2'])
})

check('date filters narrow the rows', () => {
  const result = summarize(entries, { from: '2026-12-11T00:00:00.000Z' })
  assert.equal(result.totals.requests, 1)
  assert.equal(result.totals.inputTokens, 500)
})

check('average cost is null when nothing is priced', () => {
  const result = summarize([entries[2]])
  assert.equal(result.averageCostPerRequest, null)
})

/* ── the live service ────────────────────────────────────────────────────── */

const home = await mkdtemp(join(tmpdir(), 'dsh-usage-'))
let api
const listeners = []
const ctx = {
  get(key) {
    if (key === 'dshHomePath') return () => home
    return undefined
  },
  provide(key, value) { if (key === 'usage') api = value },
  typert: { register() {} },
  effect(fn) { fn() },
  on(event, listener) { listeners.push([event, listener]) },
}

apply(ctx)

check('the service mounts and registers its event hook', () => {
  assert.ok(api, 'usage service provided')
  assert.ok(listeners.some(([event]) => event === 'session/event'))
})

check('an attempt without usage is skipped, not invented', async () => {
  const before = (await api.summary()).value.all.requests
  api.record('s-test', { type: 'assistant/message', data: {}, seq: 1, time: Date.now() })
  const after = (await api.summary()).value.all.requests
  assert.equal(after, before)
  assert.ok(api.ledger.counters.skipped >= 1)
})

check('a settled attempt with usage becomes one priced row', async () => {
  api.record('s-test', { type: 'request/header', data: { provider: 'deploy', model: 'deepseek-ai/deepseek-v4.1-flash' }, seq: 1, time: Date.now() })
  api.record('s-test', {
    type: 'assistant/message',
    seq: 2,
    time: Date.parse('2026-12-12T10:00:00.000Z'),
    data: { usage: { inputTokens: 1000000, outputTokens: 1000000, cacheReadTokens: 0 } },
  })
  const summary = (await api.summary()).value
  assert.equal(summary.all.requests, 1)
  assert.ok(summary.all.costUsd > 0)
  // 1M input at 0.12 + 1M output at 0.48
  assert.equal(Math.round(summary.all.costUsd * 100) / 100, 0.6)
})

check('the same durable event is one row per call, not per lookup', async () => {
  const first = (await api.summary()).value.all.requests
  const second = (await api.summary()).value.all.requests
  assert.equal(first, second)
})

check('an unknown model stores a null cost', async () => {
  api.record('s-unknown', { type: 'request/header', data: { provider: 'custom', model: 'no-such-model' }, seq: 3, time: Date.now() })
  api.record('s-unknown', { type: 'assistant/message', seq: 4, time: Date.now(), data: { usage: { inputTokens: 10, outputTokens: 10 } } })
  const rows = (await api.entries({ limit: 10 })).value.rows
  const row = rows.find(entry => entry.model === 'no-such-model')
  assert.ok(row)
  assert.equal(row.costUsd, null)
})

check('balance is unknown until a starting figure is set', async () => {
  const balance = (await api.summary()).value.balance
  assert.equal(balance.kind, 'unknown')
  assert.equal(balance.remainingUsd, null)
})

check('a confirmed starting balance yields a labelled estimate', async () => {
  const value = (await api.configure({ startingBalanceUsd: 10, provider: 'deploy' })).value
  assert.equal(value.balance.kind, 'estimated')
  assert.equal(value.balance.startingUsd, 10)
  assert.ok(value.balance.remainingUsd < 10)
  assert.match(value.balance.note, /estimate/)
})

check('a manual tariff prices new rows but never rewrites history', async () => {
  await api.configure({ tariff: { model: 'no-such-model', input: 1, output: 2, cacheRead: 0 } })
  const before = (await api.entries({ limit: 50 })).value.rows
  const historical = before.filter(entry => entry.model === 'no-such-model')
  assert.ok(historical.every(entry => entry.costUsd === null), 'past rows keep their recorded cost')

  api.record('s-unknown', { type: 'request/header', data: { provider: 'custom', model: 'no-such-model' }, seq: 5, time: Date.now() })
  api.record('s-unknown', { type: 'assistant/message', seq: 6, time: Date.now(), data: { usage: { inputTokens: 1000, outputTokens: 1000 } } })
  const after = (await api.entries({ limit: 50 })).value.rows
  const priced = after.find(entry => entry.model === 'no-such-model' && entry.costUsd !== null)
  assert.ok(priced, 'a new row is priced with the manual tariff')
  assert.equal(priced.costUsd, Math.round((1000 * 1 + 1000 * 2) / 1e6 * 1e8) / 1e8)
})

check('the ledger survives a flush to disk', async () => {
  await api.flush()
  const raw = await readFile(join(home, 'storages', 'sanya-usage.json'), 'utf8')
  const parsed = JSON.parse(raw)
  assert.equal(parsed.schema, 3)
  assert.ok(parsed.entries.length >= 1)
})

check('CSV export is a header plus rows', async () => {
  const result = (await api.exportData({ format: 'csv' })).value
  assert.equal(result.mime, 'text/csv')
  const lines = result.content.split('\n')
  assert.ok(lines[0].startsWith('at,sessionId,provider,model'))
  assert.ok(lines.length >= 2)
})

check('JSON export round-trips', async () => {
  const result = (await api.exportData({ format: 'json' })).value
  assert.equal(result.mime, 'application/json')
  const parsed = JSON.parse(result.content)
  assert.ok(Array.isArray(parsed))
})

check('the contract exposes the four methods the page calls', () => {
  assert.deepEqual(CONTRACT.map(entry => entry.method), ['summary', 'entries', 'configure', 'exportData'])
})

check('the ledger stores numbers, never prompt text', () => {
  const sample = api.ledger.entries[0]
  for (const key of Object.keys(sample)) {
    assert.ok(!/prompt|content|message|text/i.test(key), `ledger row must not carry ${key}`)
  }
})

await rm(home, { recursive: true, force: true })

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
