/**
 * Load test for the client half: registers the two sidebar brand occupants and
 * the two settings sections, and rewrites the document title from the stored
 * personalization. Uses plain stubs (no Cordis, no browser): the module only
 * touches `slots`, `locale`, `document` and `localStorage`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const code = readFileSync(join(root, '..', 'client.js'), 'utf8')

/* `window` and `document` are read at module load and in apply. */
const storage = new Map()
const windowStub = {
  __ModuleLoader__: { load: (module) => { windowStub.module = module } },
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => { storage.set(key, String(value)) },
  },
}
globalThis.window = windowStub
globalThis.document = { title: 'DeepSeek Harness', head: null, documentElement: { lang: 'en' } }

new Function('window', 'document', code)(windowStub, globalThis.document)
assert.equal(windowStub.module.id, '@local/dsh-sanya-branding')

const registrations = []
const dictionaries = new Map()
const effects = []
const localeListeners = new Set()
const ctx = {
  effect: (body) => { effects.push(body()) },
  slots: {
    inject(key, callback) { return callback() },
    register(declaration, Component) {
      registrations.push({ declaration, Component })
      return () => {}
    },
  },
  locale: {
    register(ns, dicts) {
      for (const [locale, dict] of Object.entries(dicts)) dictionaries.set(`${ns}:${locale}`, dict)
      return () => {}
    },
    bind(ns) {
      return (key) => dictionaries.get(`${ns}:uk`)?.[key] ?? dictionaries.get(`${ns}:en`)?.[key] ?? key
    },
    getSnapshot: () => ({ active: 'uk', locales: [{ id: 'uk', label: 'Українська' }, { id: 'en', label: 'English' }] }),
    subscribe: (listener) => { localeListeners.add(listener); return () => { localeListeners.delete(listener) } },
    setLocale: () => {},
  },
}

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: (body) => { body() },
}

const plugin = windowStub.module.factory(() => React)
assert.deepEqual(plugin.inject, ['locale', 'slots'])

await plugin.apply(ctx)

const sidebar = registrations.filter(entry => entry.declaration.name.startsWith('sidebar.brand'))
const sections = registrations.filter(entry => entry.declaration.name === 'settings.section')

assert.equal(sidebar.length, 2, 'brand mark + brand name')
assert.equal(sections.length, 2, 'Personalization + About')
assert.deepEqual(sections.map(entry => entry.declaration.id), ['personalization', 'about'])
assert.equal(sections[0].declaration.label(), 'Персоналізація')
assert.equal(sections[1].declaration.label(), 'Про застосунок')

/* The document title guard rewrites the shipped product name. */
assert.equal(globalThis.document.title, 'Alex Harness')

/* The sidebar name occupant renders the personal name by default... */
const nameTree = sidebar.find(entry => entry.declaration.name === 'sidebar.brand.name').Component({})
const textOf = (node) => typeof node === 'string' ? node : (node?.children || []).map(textOf).join('')
assert.ok(textOf(nameTree).includes('Alex Harness'))

/* ...and the About page keeps the original project facts. */
const about = sections.find(entry => entry.declaration.id === 'about').Component({})
const aboutText = JSON.stringify(about)
assert.ok(aboutText.includes('DeepSeek Harness'))
assert.ok(aboutText.includes('Personal Edition'))
/* The DSH version is read from the running shell, never hard-coded: the test
 * harness exposes no boot payload, so the page must render the fallback label
 * instead of a literal that goes stale after every update. */
assert.ok(aboutText.includes('0.2.2-rc.5') === false, 'no hard-coded Harness version')
assert.ok(aboutText.includes('a.unknown') || aboutText.includes('unknown') || aboutText.includes('невідомо'), 'unknown version falls back to a label')
assert.ok(aboutText.includes('20261211') === false, 'no backup stamp leaks into the page')

/* Turning personalization off restores the original title. A fresh module
 * evaluation is the honest simulation: the setting is read at load time. */
storage.set('dsh.sanya.branding.v1', JSON.stringify({ enabled: false }))
globalThis.document.title = 'DeepSeek Harness'
const windowOff = {
  __ModuleLoader__: { load: (module) => { windowOff.module = module } },
  localStorage: windowStub.localStorage,
}
new Function('window', 'document', code)(windowOff, globalThis.document)
const pluginOff = windowOff.module.factory(() => React)
await pluginOff.apply(ctx)
assert.equal(globalThis.document.title, 'DeepSeek Harness')

console.log(`branding load: ${registrations.length} registrations, title guard ok`)
