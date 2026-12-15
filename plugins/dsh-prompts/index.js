/**
 * SANYA AI — prompt library, favourite skills and the Ctrl+K palette (Host half).
 *
 * Stores prompts locally, validates input, and exposes four direct RPC methods.
 * The renderer half is `client.js`; the palette is a plugin-owned overlay, not a
 * global DOM translator or a shell mutation.
 *
 * @module @local/dsh-prompts
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

/** Cordis plugin name. */
export const name = 'prompts'

/** Host services: the Typert registry is required for RPC. */
export const inject = ['typert']

const SERVICE = 'prompts'
const NAMESPACE = 'prompts'
const SCHEMA = 1
const MAX_PROMPTS = 500

/** Wire contract; the self-test compares it with the client descriptors. */
export const CONTRACT = [
  {
    id: '@local/dsh-prompts#prompts/list',
    service: SERVICE, namespace: NAMESPACE, method: 'list',
    invocation: { kind: 'direct' },
    parameters: [],
    result: { mode: 'src-json' },
  },
  {
    id: '@local/dsh-prompts#prompts/save',
    service: SERVICE, namespace: NAMESPACE, method: 'save',
    invocation: { kind: 'direct' },
    parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:save', create: () => ({ parse: value => value }) } }],
    result: { mode: 'src-json' },
  },
  {
    id: '@local/dsh-prompts#prompts/remove',
    service: SERVICE, namespace: NAMESPACE, method: 'remove',
    invocation: { kind: 'direct' },
    parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:remove', create: () => ({ parse: value => value }) } }],
    result: { mode: 'src-json' },
  },
  {
    id: '@local/dsh-prompts#prompts/favourites',
    service: SERVICE, namespace: NAMESPACE, method: 'favourites',
    invocation: { kind: 'direct' },
    parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:favourites', create: () => ({ parse: value => value }) } }],
    result: { mode: 'src-json' },
  },
]

/** Built-in templates (SYSTEM seed, never personal data). */
export const SEED_PROMPTS = [
  { id: 'seed-architecture', title: 'Clean Architecture', tags: ['код'], text: 'Design clear domain, application and adapter boundaries for {{project}}. Explain dependencies, trade-offs and tests.' },
  { id: 'seed-api-contract', title: 'API contract', tags: ['код'], text: 'Define API resources, validation, authorization, error formats and contract tests for {{project}}.' },
  { id: 'seed-regression', title: 'Regression tests', tags: ['тестування'], text: 'Reproduce the reported defect, add a minimal regression test, fix the cause and run relevant checks.' },
  { id: 'seed-white-room', title: 'White Room MVP', tags: ['код'], text: 'Зпроєктуй MVP для «{{task}}» за один вечір: 5 екранів, стек, схема даних, ризики, план на 4 години.' },
  { id: 'seed-site-check', title: 'Чек-ліст перевірки сайту', tags: ['тестування'], text: 'Склади чек-ліст перевірки сайту {{project}}: доступність, адаптивність, форми, SEO, продуктивність, помилки консолі.' },
  { id: 'seed-code-analysis', title: 'Code review', tags: ['код'], text: 'Зроби code review зміни в {{project}}: що змінилось, ризики, сумісність, тести, рекомендації. Мова — українська.' },
  { id: 'seed-build-errors', title: 'Аналіз помилок збірки', tags: ['код'], text: 'Поясни помилку збірки та запропонуй виправлення. Не змінюй конфігурацію без пояснення ризику.' },
  { id: 'seed-docs', title: 'Документація', tags: ['код'], text: 'Згенеруй документацію для {{project}}: призначення, запуск, структура, API, обмеження.' },
  { id: 'seed-master-prompt', title: 'Покращення мастер-промпту', tags: ['промпти'], text: 'Покращ мастер-промпт: прибери двозначність, додай критерії готовності, формат відповіді та обмеження.' },
  { id: 'seed-project-prompt', title: 'Промпт для проєкту', tags: ['промпти'], text: 'Створи промпт для проєкту {{project}} мовою {{language}}: роль, контекст, задача, обмеження, формат результату.' },
]

/**
 * Fill `{{variable}}` placeholders without eval.
 * @param {string} text - template.
 * @param {Record<string, string>} values - substitutions.
 * @returns {{text: string, missing: string[]}} rendered text and unfilled names.
 */
export function renderTemplate(text, values = {}) {
  const missing = []
  const rendered = String(text ?? '').replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name) => {
    const value = values?.[name]
    if (value === undefined || value === null || String(value).trim() === '') { missing.push(name); return whole }
    return String(value)
  })
  return { text: rendered, missing: [...new Set(missing)] }
}
/** Empty store. */
export function emptyStore() {
  return { schema: SCHEMA, prompts: [], favouriteSkills: [] }
}

/** Resolve the Harness home. */
function resolveHome(ctx) {
  try {
    const provided = ctx?.get?.('dshHomePath')
    if (typeof provided === 'function') {
      const home = provided()
      if (typeof home === 'string' && home.length > 0) return home
    }
  } catch { /* fall through */ }
  return process.env.DSH_HOME && process.env.DSH_HOME.length > 0 ? process.env.DSH_HOME : join(homedir(), '.dsh')
}

/** Normalize one prompt; returns null for unusable input. */
export function normalizePrompt(input) {
  const title = String(input?.title ?? '').trim()
  const text = String(input?.text ?? '').trim()
  if (title === '' || text === '') return null
  return {
    title: title.slice(0, 120),
    text: text.slice(0, 8000),
    tags: Array.isArray(input?.tags) ? input.tags.filter(tag => typeof tag === 'string').map(tag => tag.trim()).filter(Boolean).slice(0, 10) : [],
    pinned: input?.pinned === true,
  }
}

/** Filter and order the list for the palette. */
export function orderPrompts(prompts, query = '') {
  const needle = String(query ?? '').trim().toLowerCase()
  return (Array.isArray(prompts) ? prompts : [])
    .filter(prompt => needle === ''
      || prompt.title.toLowerCase().includes(needle)
      || prompt.text.toLowerCase().includes(needle)
      || (prompt.tags ?? []).some(tag => tag.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt ?? b.createdAt).localeCompare(String(a.updatedAt ?? a.createdAt)))
}

/** Host service. */
class PromptLibrary {
  /** @param {import('@deepseek-ai/cordis').Context} ctx - Host context. */
  constructor(ctx) {
    this.ctx = ctx
    this.name = SERVICE
    this.typertRemote = Object.freeze({ service: this, serviceKey: SERVICE, namespace: NAMESPACE })
    this.store = emptyStore()
    this.file = null
    this.loaded = null
  }

  async ensureLoaded() {
    if (this.loaded !== null) return this.loaded
    this.loaded = (async () => {
      this.file = join(resolveHome(this.ctx), 'storages', 'prompts.json')
      try {
        const parsed = JSON.parse(await readFile(this.file, 'utf8'))
        const base = emptyStore()
        this.store = {
          ...base,
          ...parsed,
          prompts: Array.isArray(parsed.prompts) ? parsed.prompts.slice(-MAX_PROMPTS) : [],
          favouriteSkills: Array.isArray(parsed.favouriteSkills) ? parsed.favouriteSkills.filter(item => typeof item === 'string') : [],
        }
      } catch {
        this.store = emptyStore()
      }
      // Seed templates are merged once and never overwrite a user entry with the
      // same id or title.
      let seeded = false
      for (const seed of SEED_PROMPTS) {
        if (this.store.prompts.some(prompt => prompt.id === seed.id || prompt.title === seed.title)) continue
        this.store.prompts.push({ ...seed, pinned: false, seed: true, createdAt: new Date().toISOString(), updatedAt: null })
        seeded = true
      }
      if (seeded) await this.save()
      return this.store
    })()
    return this.loaded
  }

  async save() {
    if (this.file === null) return
    await mkdir(join(this.file, '..'), { recursive: true })
    const temporary = `${this.file}.tmp`
    await writeFile(temporary, `${JSON.stringify(this.store, null, 2)}\n`, 'utf8')
    await rename(temporary, this.file)
  }

  /** List prompts (optionally filtered) plus favourites. */
  async list(input) {
    await this.ensureLoaded()
    return { ok: true, value: { prompts: orderPrompts(this.store.prompts, input?.query), favouriteSkills: this.store.favouriteSkills, total: this.store.prompts.length } }
  }

  /** Create or update one prompt. */
  async save_(input) { return this.savePrompt(input) }

  /** Create or update one prompt. */
  async savePrompt(input) {
    await this.ensureLoaded()
    const normalized = normalizePrompt(input)
    if (normalized === null) return { ok: false, error: { code: 'invalid-prompt', message: 'title and text are required' } }
    const id = typeof input?.id === 'string' && input.id !== '' ? input.id : null
    if (id !== null) {
      const existing = this.store.prompts.find(prompt => prompt.id === id)
      if (!existing) return { ok: false, error: { code: 'prompt-not-found', message: 'prompt-not-found' } }
      Object.assign(existing, normalized, { updatedAt: new Date().toISOString() })
      await this.save()
      return { ok: true, value: { prompt: existing } }
    }
    const prompt = { id: randomUUID(), ...normalized, createdAt: new Date().toISOString(), updatedAt: null }
    this.store.prompts.push(prompt)
    if (this.store.prompts.length > MAX_PROMPTS) this.store.prompts.splice(0, this.store.prompts.length - MAX_PROMPTS)
    await this.save()
    return { ok: true, value: { prompt } }
  }

  /** Delete one prompt. */
  async remove(input) {
    await this.ensureLoaded()
    const before = this.store.prompts.length
    this.store.prompts = this.store.prompts.filter(prompt => prompt.id !== input?.id)
    if (this.store.prompts.length === before) return { ok: false, error: { code: 'prompt-not-found', message: 'prompt-not-found' } }
    await this.save()
    return { ok: true, value: { removed: true } }
  }

  /** Toggle a favourite skill (by its `/name` handle). */
  async favourites(input) {
    await this.ensureLoaded()
    const handle = String(input?.name ?? '').trim().replace(/^\//, '')
    if (handle === '') return { ok: false, error: { code: 'invalid-skill', message: 'name is required' } }
    const index = this.store.favouriteSkills.indexOf(handle)
    if (index === -1) this.store.favouriteSkills.push(handle)
    else this.store.favouriteSkills.splice(index, 1)
    await this.save()
    return { ok: true, value: { favourite: index === -1, favouriteSkills: this.store.favouriteSkills } }
  }
}

/** Mount the Host half. */
export function apply(ctx) {
  const library = new PromptLibrary(ctx)
  ctx.effect(() => ctx.provide(SERVICE, library), 'prompts: library service')
  ctx.effect(() => ctx.typert.register({
    package: '@local/dsh-prompts',
    face: 'host',
    schemas: [],
    invocations: CONTRACT,
    model: { services: [], events: [], objects: [] },
  }), 'prompts: contract')
}
