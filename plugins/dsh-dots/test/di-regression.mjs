/**
 * Regression test for the Client dependency-injection contract of `remote.dots`.
 *
 * Background: `ctx.remote.$mount()` installs the namespace as a traced child
 * Cordis Service named `remote.dots`. `ctx.remote` is a traceable proxy, so the
 * property read `ctx.remote.dots` is redirected to the service `remote.dots`.
 * Cordis resolves a service only on a fiber that declares it in `inject`;
 * reading it from the mounting fiber throws
 *
 *     cannot get property "remote.dots" without inject
 *
 * even though `$mount()` succeeded. The shipped production failure had exactly
 * that shape. This test therefore runs the real lazily loaded `client.js`
 * against the real Cordis runtime (same version as the Desktop build):
 * it proves the guard still fires for a fiber without the declaration, and it
 * proves the page can call `state()` through the child fiber that declares it.
 *
 * It needs the dev-only `@deepseek-ai/cordis` dependency installed in this
 * package (`npm install`). It performs no Host or network calls.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Context, Service } from '@deepseek-ai/cordis'

const root = dirname(fileURLToPath(import.meta.url))
const results = []
const check = (name, fn) => {
  try {
    fn()
    results.push(`ok   ${name}`)
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`)
    throw error
  }
}

/** Load the real client module through the same `window.__ModuleLoader__` hook. */
const captured = []
const windowStub = { __ModuleLoader__: { load: (module) => captured.push(module) } }
new Function('window', readFileSync(join(root, '..', 'client.js'), 'utf8'))(windowStub)
assert.equal(captured.length, 1, 'client.js registers exactly one module')
assert.equal(captured[0].id, '@local/dsh-dots')

/* ── The React stub: only the hooks the page uses at render time. ─────────── */
const effects = []
const cleanups = []
const React = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: (body) => {
    effects.push(body())
    const cleanup = effects[effects.length - 1]
    if (typeof cleanup === 'function') cleanups.push(cleanup)
  },
}

/* ── Fake Client services. Only `remote` must be a real Service: Cordis' ──── */
/*    traceable proxy redirects `ctx.remote.dots` to the `remote.dots`       */
/*    service, which is the exact behaviour under test.                       */
class FakeDotsNamespace extends Service {
  constructor(ctx) {
    super(ctx, 'remote.dots')
    this.calls = []
  }

  state() {
    this.calls.push('state')
    return Promise.resolve({ ok: true, value: { dots: [{ id: 'test-dot', name: 'Тест', memoryCount: 0, runCount: 0 }], scheduler: { tasks: 0, nextRunAt: null } } })
  }

  action(input) {
    this.calls.push(`action:${input.action}`)
    return Promise.resolve({ ok: true, value: { state: { dots: [], scheduler: { tasks: 0, nextRunAt: null } }, message: input.action } })
  }

  memory(id) {
    this.calls.push(`memory:${id}`)
    return Promise.resolve({ ok: true, value: { items: [] } })
  }

  runs(id) {
    this.calls.push(`runs:${id}`)
    return Promise.resolve({ ok: true, value: { items: [] } })
  }
}

class FakeRemote extends Service {
  constructor(ctx) {
    super(ctx, 'remote')
    this.mounts = 0
  }

  async $mount(contribution) {
    this.mounts += 1
    assert.equal(contribution.package, '@local/dsh-dots')
    assert.equal(contribution.descriptors.length, 4, 'state/action/memory/runs descriptors')
    const fiber = this.ctx.plugin({
      name: 'remote.dots',
      apply: (ctx) => { this.namespace = new FakeDotsNamespace(ctx) },
    })
    await fiber
    return async () => { await fiber.dispose() }
  }
}

const ctx = new Context()
const dictionaries = new Map()
const slotRegistrations = []

ctx.provide('locale', {
  addLanguage: () => () => {},
  register(ns, locale, dict) {
    dictionaries.set(`${ns}:${locale}`, dict)
    return () => { dictionaries.delete(`${ns}:${locale}`) }
  },
  bind(ns) {
    return (key) => dictionaries.get(`${ns}:uk`)?.[key] ?? dictionaries.get(`${ns}:en`)?.[key] ?? key
  },
})

/** A Service so the traced proxy swaps `this.ctx` to the calling fiber and the
 * registration is owned by that fiber, matching the real slot service. */
class FakeSlots extends Service {
  constructor(ctx) {
    super(ctx, 'slots')
  }

  inject(key, callback) {
    return this.ctx.effect(() => callback(), `slots: ${key}`)
  }

  register(declaration, Component) {
    slotRegistrations.push({ declaration, Component })
    return () => {
      const index = slotRegistrations.findIndex(entry => entry.declaration === declaration)
      if (index !== -1) slotRegistrations.splice(index, 1)
    }
  }
}
const slots = new FakeSlots(ctx)
const remote = new FakeRemote(ctx)
assert.equal(remote.name, 'remote')

const module = captured[0].factory((id) => {
  if (id === 'react') return React
  throw new Error(`unexpected module request: ${id}`)
})

check('the mounting plugin does not declare the namespace it mounts', () => {
  assert.ok(module.inject.includes('remote'))
  assert.ok(!module.inject.includes('remote.dots'), 'mounting fiber must not wait on its own namespace')
})

const plugin = await ctx.plugin(module)

check('client plugin loads and registers both slots', () => {
  assert.equal(remote.mounts, 1, '$mount called once')
  assert.equal(slotRegistrations.length, 2, 'sidebar panel + main page')
  const side = slotRegistrations.find(entry => entry.declaration.name === 'sidebar.panellist')
  const main = slotRegistrations.find(entry => entry.declaration.name === 'main')
  assert.equal(side.declaration.id, 'dots')
  assert.equal(main.declaration.key, 'dots')
  assert.equal(side.declaration.label(), 'Мої агенти')
})

const probe = ctx.plugin({
  inject: ['remote'],
  apply: (inner) => inner.remote.dots.state(),
})
let probeError
try {
  await probe
} catch (error) {
  probeError = error
}
check('a sibling fiber without `remote.dots` fails with the production error', () => {
  assert.match(String(probeError?.message), /cannot get property "remote\.dots" without inject/)
})

/* Render the real page component. Its effect starts the controller, whose
 * first job is `scope.remote.dots.state()` through the injected child fiber. */
const page = slotRegistrations.find(entry => entry.declaration.name === 'main').Component
const tree = page({})
await new Promise(resolve => setTimeout(resolve, 20))

check('the page reaches Host state through the injected namespace', () => {
  assert.ok(tree && typeof tree === 'object', 'page renders an element tree')
  assert.ok(remote.namespace.calls.includes('state'), `expected state(), got ${remote.namespace.calls.join(',')}`)
})

check('page text is Ukrainian', () => {
  const text = JSON.stringify(tree)
  assert.match(text, /Мої агенти/)
  assert.match(text, /Створити агента/)
})

await plugin.dispose()
check('plugin disposal removes the page and its panel', () => {
  assert.equal(slotRegistrations.length, 0)
})

// Unmount the rendered page (the stub collects effect cleanups) so its 5 s
// polling interval stops and Node can exit. No Host call is made here.
for (const cleanup of cleanups) cleanup()

for (const line of results) console.log(line)
console.log(`di-regression: ${results.length}/${results.length} passed`)
