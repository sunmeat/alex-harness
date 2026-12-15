/**
 * DI lifecycle regression for the Home → Usage consumer.
 *
 * Home must never mount the `usage` namespace (the owner is @local/dsh-usage) and
 * must survive every ordering Cordis can produce: a synchronous callback, a
 * callback that arrives late, no provider at all, and a rejected injection. The
 * earlier implementation created its timeout *after* `ctx.inject`, so a
 * synchronous callback left a live 4 s timer behind on every mount — this test
 * counts timers and subscriptions to catch exactly that.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/** Instrumented timers: every created timeout is tracked until cleared. */
function createTimerProbe() {
  const live = new Set()
  const realSet = globalThis.setTimeout
  const realClear = globalThis.clearTimeout
  globalThis.setTimeout = (fn, ms, ...rest) => {
    const handle = realSet(() => { live.delete(handle); fn() }, ms, ...rest)
    if (ms >= 1000) live.add(handle)
    return handle
  }
  globalThis.clearTimeout = (handle) => { live.delete(handle); realClear(handle) }
  return { live, restore() { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear } }
}

/**
 * Load the plugin and return a function that renders the Home page once with a
 * controlled `ctx.inject` behaviour.
 * @param {{mode: 'sync'|'late'|'missing'|'throw'}} options - injection behaviour.
 */
async function loadHome(options) {
  const slots = []
  let cursor = 0
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], (next) => { slots[index] = typeof next === 'function' ? next(slots[index]) : next }]
    },
    useEffect(fn) {
      const index = cursor++
      if (!(index in slots)) { slots[index] = true; pending.push(fn) }
    },
    useMemo(fn) { cursor += 1; return fn() },
    useRef(value) { const index = cursor++; if (!(index in slots)) slots[index] = { current: value }; return slots[index] },
    useCallback(fn) { cursor += 1; return fn },
  }
  const pending = []
  const registrations = []
  const namespace = { summary: async () => ({ ok: true, value: { ok: true, value: { today: { requests: 1, costUsd: 0.01, inputTokens: 10, outputTokens: 5 }, balance: { kind: 'estimated', remainingUsd: 5 }, settings: { provider: 'deploy' } } } }) }

  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    localStorage: { getItem: () => null, setItem() {} },
    location: { pathname: '/' },
    innerWidth: 1920,
    innerHeight: 1080,
    devicePixelRatio: 1,
    getComputedStyle: () => ({ maxWidth: 'none', display: 'block' }),
  }
  const documentStub = {
    documentElement: { setAttribute() {}, removeAttribute() {}, getAttribute() { return null }, scrollWidth: 1920 },
    head: { appendChild() {}, removeChild() {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ id: '', textContent: '', parentNode: null }),
  }
  new Function('window', 'document', code)(windowStub, documentStub)
  const plugin = windowStub.module.factory(name => {
    if (name === 'react') return React
    throw new Error(`unexpected import ${name}`)
  })

  const ctx = {
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    locale: { bind: () => key => key, register: () => () => {} },
    theme: { setTheme() {}, register: () => () => {}, overrideTokens: () => () => {} },
    layout: { selectPanel() {} },
    remote: {},
    slots: { inject: (_k, cb) => { cb(); return () => {} }, register(d, c) { registrations.push({ declaration: d, component: c }); return () => {} } },
    inject(_deps, callback) {
      if (options.mode === 'throw') throw new Error('inject failed')
      if (options.mode === 'sync') { callback({ remote: { usage: namespace } }); return () => {} }
      if (options.mode === 'late') { setTimeout(() => callback({ remote: { usage: namespace } }), 20); return () => {} }
      return () => {}
    },
  }
  await plugin.apply(ctx)
  globalThis.__homePluginForTest = plugin
  const page = registrations.find(entry => entry.declaration.name === 'main').component

  return async function render() {
    cursor = 0
    let tree = page({})
    for (let round = 0; round < 20; round += 1) {
      const effects = pending
      pending.length = 0
      for (const effect of effects) { try { await effect() } catch { /* page owns its state */ } }
      await new Promise(resolve => setTimeout(resolve, 60))
      cursor = 0
      tree = page({})
    }
    return tree
  }
}

/** Load the plugin and return it for pure-helper tests. */
async function loadHomeWithPlugin() {
  const render = await loadHome({ mode: 'sync' })
  void render
  return { plugin: globalThis.__homePluginForTest }
}

check('a synchronous provider leaves no pending timer', async () => {
  const probe = createTimerProbe()
  try {
    const render = await loadHome({ mode: 'sync' })
    await render()
    assert.equal(probe.live.size, 0, `leaked timers: ${probe.live.size}`)
  } finally { probe.restore() }
})

check('a late provider resolves and still clears its timer', async () => {
  const probe = createTimerProbe()
  try {
    const render = await loadHome({ mode: 'late' })
    await render()
    assert.equal(probe.live.size, 0, `leaked timers: ${probe.live.size}`)
  } finally { probe.restore() }
})

check('a missing provider degrades without throwing', async () => {
  const render = await loadHome({ mode: 'missing' })
  const tree = await render()
  assert.ok(tree, 'no tree')
})

check('a throwing inject degrades without throwing', async () => {
  const render = await loadHome({ mode: 'throw' })
  const tree = await render()
  assert.ok(tree, 'no tree')
})

check('twenty mounts do not accumulate timers', async () => {
  const probe = createTimerProbe()
  try {
    const render = await loadHome({ mode: 'sync' })
    for (let index = 0; index < 20; index += 1) await render()
    assert.equal(probe.live.size, 0, `leaked timers after 20 mounts: ${probe.live.size}`)
  } finally { probe.restore() }
})

check('the doubled summary envelope is unwrapped by the pure helper', async () => {
  const { plugin } = await loadHomeWithPlugin()
  const { unwrapSummary } = plugin.__internals
  const summary = { today: { requests: 1, costUsd: 0.01 }, balance: { kind: 'estimated', remainingUsd: 5 }, settings: { provider: 'deploy' } }
  assert.equal(unwrapSummary({ ok: true, value: { ok: true, value: summary } })?.settings?.provider, 'deploy', 'doubled envelope')
  assert.equal(unwrapSummary({ ok: true, value: summary })?.settings?.provider, 'deploy', 'single envelope')
  assert.equal(unwrapSummary({ ok: false, error: { code: 'x' } }), null, 'failure answer')
  assert.equal(unwrapSummary({ ok: true, value: { ok: false, error: { code: 'y' } } }), null, 'inner failure')
  assert.equal(unwrapSummary(null), null)
})
check('home never mounts the usage namespace itself', async () => {
  assert.ok(!code.includes('$mount'), 'home must not mount a namespace')
  assert.ok(!code.includes("namespace: 'usage'"), 'home must not declare usage descriptors')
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
