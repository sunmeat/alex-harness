/**
 * Render smoke test for @local/dsh-skills-manager with the REAL RPC shape.
 *
 * The earlier version stubbed `{ ok: true, value }` — what the Host method
 * returns — but the renderer receives the carrier's envelope around it:
 * `{ ok: true, value: { ok, value } }`. The page then read `.skills` off the
 * envelope and crashed with `Cannot read properties of undefined (reading
 * 'filter')`. This test feeds the doubled envelope and a minimal hook runtime
 * that actually settles state, so the post-response render is exercised too.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')

/**
 * Tiny hook runtime: keeps slot values, schedules effects, re-renders until the
 * tree stops requesting work. Enough for a page that only uses state+effects.
 */
function createRuntime() {
  const slots = []
  let cursor = 0
  let pending = []
  let rendered = 0

  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], (next) => {
        slots[index] = typeof next === 'function' ? next(slots[index]) : next
        rendered += 1
      }]
    },
    useEffect(fn) {
      const index = cursor++
      if (!(index in slots)) {
        slots[index] = true
        pending.push(fn)
      }
    },
    useMemo(fn) { cursor += 1; return fn() },
    useRef(value) {
      const index = cursor++
      if (!(index in slots)) slots[index] = { current: value }
      return slots[index]
    },
    useCallback(fn) { cursor += 1; return fn },
  }

  return {
    React,
    /** Render once, then flush effects and re-render while state changes. */
    async render(component, props, rounds = 6) {
      cursor = 0
      let tree = component(props)
      for (let round = 0; round < rounds; round += 1) {
        const effects = pending
        pending = []
        for (const effect of effects) {
          try { await effect() } catch { /* the component owns its error state */ }
        }
        await new Promise(resolve => setTimeout(resolve, 5))
        const before = rendered
        cursor = 0
        tree = component(props)
        if (before === rendered && effects.length === 0) break
      }
      return tree
    },
  }
}

const documentStub = {
  documentElement: { setAttribute() {}, removeAttribute() {} },
  head: { appendChild() {}, removeChild() {} },
  getElementById: () => null,
  createElement: () => ({ click() {} }),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {},
  visibilityState: 'visible',
}

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/** Load the plugin with a fresh React stub bound to one runtime. */
function loadPlugin() {
  const runtime = createRuntime()
  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { clipboard: { writeText: async () => {} } },
    confirm: () => true,
    prompt: () => 'copy',
    location: { pathname: '/' },
  }
  new Function('window', 'document', code)(windowStub, documentStub)
  const plugin = windowStub.module.factory((name) => {
    if (name === 'react') return runtime.React
    throw new Error(`unexpected import ${name}`)
  })
  return { plugin, runtime }
}

/** Build a context whose namespace returns one prepared answer. */
function buildContext(payload) {
  const registrations = []
  const namespace = {
    state: async () => {
      if (payload === 'throw') throw new Error('transport down')
      if (payload === 'hang') return new Promise(() => {})
      return payload
    },
    read: async () => ({ ok: true, value: { ok: true, value: { name: 'x', description: 'd', whenToUse: '', body: 'b', modelInvocable: true, userInvocable: true, extra: [] } } }),
  }
  const ctx = {
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    locale: { bind: () => key => key, register: () => () => {} },
    remote: { $mount: async () => {} },
    layout: { selectPanel() {} },
    slots: {
      inject(_key, callback) { callback(); return () => {} },
      register(declaration, component) { registrations.push({ declaration, component }); return () => {} },
    },
    inject(_deps, callback) { callback({ remote: { skillsAdmin: namespace } }); return () => {} },
  }
  return { ctx, registrations }
}

/** Apply, render and return the produced tree text. */
async function renderWith(payload) {
  const { plugin, runtime } = loadPlugin()
  const { ctx, registrations } = buildContext(payload)
  await plugin.apply(ctx)
  const page = registrations.find(entry => entry.declaration.name === 'main').component
  const tree = await runtime.render(page, {})
  return JSON.stringify(tree)
}

const HOST_SHAPE = { ok: true, value: { roots: [], skills: [], limits: {} } }
const DOUBLED = { ok: true, value: HOST_SHAPE }

check('the real doubled envelope renders a ready page', async () => {
  const text = await renderWith(DOUBLED)
  assert.ok(!/invalidResponse/.test(text), 'doubled envelope must be unwrapped, not rejected')
})

check('a malformed inner payload becomes an error state, not a crash', async () => {
  const text = await renderWith({ ok: true, value: { ok: true, value: { roots: 'nope' } } })
  assert.ok(/invalidResponse/.test(text), 'error state expected')
})

check('a transport rejection renders an error state', async () => {
  const text = await renderWith('throw')
  assert.ok(/error|Не вдалося|rpc/i.test(text), 'error state expected')
})

check('a plain (already-unwrapped) answer still works', async () => {
  const text = await renderWith(HOST_SHAPE)
  assert.ok(!/invalidResponse/.test(text))
})

check('an unresolved request keeps the loading state', async () => {
  const text = await renderWith('hang')
  assert.ok(/Завантаження|loading/i.test(text))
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
