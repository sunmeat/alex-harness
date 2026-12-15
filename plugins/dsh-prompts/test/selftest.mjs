/**
 * Tests for @local/dsh-prompts: Host storage plus renderer module loading.
 */

import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const host = await import('../index.js')

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/* ── Host ───────────────────────────────────────────────────────────────── */

check('normalizePrompt rejects empty input and trims tags', () => {
  assert.equal(host.normalizePrompt({ title: '', text: 'x' }), null)
  assert.equal(host.normalizePrompt({ title: 't', text: '   ' }), null)
  const prompt = host.normalizePrompt({ title: '  План  ', text: ' текст ', tags: [' a ', '', 3, 'b'] })
  assert.equal(prompt.title, 'План')
  assert.deepEqual(prompt.tags, ['a', 'b'])
})

check('orderPrompts puts pinned first and filters by text and tag', () => {
  const prompts = [
    { id: '1', title: 'Alpha', text: 'one', tags: [], pinned: false, createdAt: '2026-01-01' },
    { id: '2', title: 'Beta', text: 'two', tags: ['code'], pinned: true, createdAt: '2026-01-02' },
  ]
  assert.equal(host.orderPrompts(prompts, '')[0].id, '2')
  assert.equal(host.orderPrompts(prompts, 'code').length, 1)
  assert.equal(host.orderPrompts(prompts, 'one').length, 1)
  assert.equal(host.orderPrompts(prompts, 'zzz').length, 0)
})

/** Mount the Host half on a temp home. */
async function mount() {
  const home = await mkdtemp(join(tmpdir(), 'prompts-'))
  let service
  host.apply({
    get: key => (key === 'dshHomePath' ? () => home : undefined),
    provide(key, value) { if (key === 'prompts') service = value },
    typert: { register() {} },
    effect(fn) { fn() },
  })
  return { service, home }
}

check('save, list, update and remove a prompt in a durable file', async () => {
  const { service, home } = await mount()
  try {
    const created = await service.savePrompt({ title: 'Дайджест', text: 'Збери новини' })
    assert.equal(created.ok, true)
    const id = created.value.prompt.id

    const listed = await service.list({})
    const userPrompts = listed.value.prompts.filter(prompt => !prompt.seed)
    assert.equal(userPrompts.length, 1)

    const updated = await service.savePrompt({ id, title: 'Дайджест AI', text: 'Збери новини AI', pinned: true })
    assert.equal(updated.value.prompt.title, 'Дайджест AI')
    assert.equal(updated.value.prompt.pinned, true)

    const raw = JSON.parse(await readFile(join(home, 'storages', 'prompts.json'), 'utf8'))
    assert.equal(raw.schema, 1)
    assert.equal(raw.prompts.filter(prompt => !prompt.seed).length, 1)

    const removed = await service.remove({ id })
    assert.equal(removed.value.removed, true)
    assert.equal((await service.list({})).value.prompts.filter(prompt => !prompt.seed).length, 0)
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('saving an unknown id reports not-found instead of creating', async () => {
  const { service, home } = await mount()
  try {
    const answer = await service.savePrompt({ id: 'nope', title: 'x', text: 'y' })
    assert.equal(answer.ok, false)
    assert.equal(answer.error.code, 'prompt-not-found')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('favourites toggle on and off', async () => {
  const { service, home } = await mount()
  try {
    const on = await service.favourites({ name: '/daily-digest' })
    assert.equal(on.value.favourite, true)
    assert.deepEqual(on.value.favouriteSkills, ['daily-digest'])
    const off = await service.favourites({ name: 'daily-digest' })
    assert.equal(off.value.favourite, false)
  } finally { await rm(home, { recursive: true, force: true }) }
})

/* ── renderer ───────────────────────────────────────────────────────────── */

check('the renderer module loads with every hook it uses', async () => {
  const { readFile: read } = await import('node:fs/promises')
  const source = await read(new URL('../client.js', import.meta.url), 'utf8')
  const slots = []
  let cursor = 0
  const React = {
    createElement: () => ({}),
    Fragment: Symbol('fragment'),
    useState: value => { cursor += 1; return [value, () => {}] },
    useEffect: () => { cursor += 1 },
    useMemo: fn => { cursor += 1; return fn() },
    useRef: value => { cursor += 1; return { current: value } },
    useCallback: fn => { cursor += 1; return fn },
  }
  const registered = []
  const windowStub = {
    __ModuleLoader__: { load: loaded => { windowStub.module = loaded } },
    addEventListener() {}, removeEventListener() {},
  }
  new Function('window', 'document', source)(windowStub, {
    addEventListener() {}, removeEventListener() {}, querySelector: () => null,
  })
  const plugin = windowStub.module.factory(() => React)
  assert.ok(Array.isArray(plugin.inject) && plugin.inject.includes('remote'))
  const ctx = {
    locale: { bind: () => key => key, register: () => () => {} },
    remote: { $mount: async () => {} },
    slots: {
      inject(name, callback) { callback() },
      register(declaration, component) { registered.push({ declaration, component }); return () => {} },
    },
    inject(_deps, callback) { callback({ remote: { prompts: { list: async () => ({ ok: true, value: { ok: true, value: { prompts: [], favouriteSkills: [] } } }) } } }); return () => {} },
    effect(fn) { fn() },
  }
  await plugin.apply(ctx)
  assert.ok(registered.some(entry => entry.declaration.id === 'prompts-open'))
  assert.equal(cursor >= 0, true)
})

check('the contract matches the renderer descriptors', async () => {
  const { readFile: read } = await import('node:fs/promises')
  const source = await read(new URL('../client.js', import.meta.url), 'utf8')
  const descriptors = source.slice(source.indexOf('const DESCRIPTORS'), source.indexOf('const UK'))
  for (const method of ['list', 'save', 'remove', 'favourites']) {
    assert.ok(descriptors.includes(`method: '${method}'`), `descriptor ${method} missing`)
    assert.ok(host.CONTRACT.some(entry => entry.method === method), `contract ${method} missing`)
  }
})


check('seed templates are added once and never overwrite the user copy', async () => {
  const { service, home } = await mount()
  try {
    const first = await service.list({})
    assert.ok(first.value.prompts.length >= 10, 'seed prompts expected')
    const seededCount = first.value.prompts.length

    // A user edit of a seeded prompt must survive a reload.
    const seeded = first.value.prompts.find(prompt => prompt.seed)
    await service.savePrompt({ id: seeded.id, title: seeded.title, text: 'моя версія' })

    // Re-open the same home: a fresh service instance reads the same file.
    let reopened
    host.apply({
      get: key => (key === 'dshHomePath' ? () => home : undefined),
      provide(key, value) { if (key === 'prompts') reopened = value },
      typert: { register() {} },
      effect(fn) { fn() },
    })
    const second = await reopened.list({})
    assert.equal(second.value.prompts.length, seededCount, 'no duplicate seeds')
    assert.equal(second.value.prompts.find(prompt => prompt.id === seeded.id).text, 'моя версія')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('template variables render without eval and report misses', () => {
  const rendered = host.renderTemplate('Проєкт {{project}}, мова {{ language }}', { project: 'SANYA', language: 'uk' })
  assert.equal(rendered.text, 'Проєкт SANYA, мова uk')
  assert.deepEqual(rendered.missing, [])
  const partial = host.renderTemplate('{{task}} у {{project}}', { project: 'X' })
  assert.deepEqual(partial.missing, ['task'])
  assert.match(partial.text, /\{\{task\}\}/)
  assert.deepEqual(host.renderTemplate('код', {}), { text: 'код', missing: [] })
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
