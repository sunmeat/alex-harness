/**
 * Host half of @local/dsh-usage (SanyaGPT).
 *
 * ## What it is
 *
 * A local usage ledger. It listens to the durable session events the shipped
 * token meter already folds — `assistant/message` and `assistant/attempt` carry
 * `data.usage` — and prices each settled attempt with a per-model tariff. No
 * model request is made, and no prompt or completion text is stored: only
 * numbers, identifiers and timestamps.
 *
 * ## Why a ledger instead of a second meter
 *
 * `dsh-token-meter` owns live pressure and per-turn reporting. It deliberately
 * does not persist a history and does not price anything (`pi-ai` states that
 * "no consumer reports spend"). This plugin adds exactly those two things and
 * leaves the meter alone.
 *
 * ## Honesty rules
 *
 * - A record with no provider-reported usage is not invented; it is skipped.
 * - A model with no tariff stores `cost: null` (the UI shows "Немає даних"),
 *   never a zero that would read as "free".
 * - The balance is *estimated* from a user-confirmed starting figure minus the
 *   local ledger. It is labelled as such everywhere; the Deploy documentation
 *   ships no billing endpoint, so there is nothing authoritative to read.
 *
 * @module @local/dsh-usage
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** Cordis plugin name. */
export const name = 'usage'

/** Host services: only the event bus and the Typert registry. */
export const inject = ['typert']

const SERVICE = 'usage'
const NAMESPACE = 'usage'

/** Ledger schema version; bump only with a migration. */
const SCHEMA = 3

/** Hard cap so one heavy month cannot grow the file without bound. */
const MAX_ENTRIES = 8000

/** Flush cadence: durable enough, without a write per token. */
const FLUSH_MS = 4000

/**
 * Published tariffs, USD per 1M tokens.
 * Source: https://deployai.readme.io/docs/models-and-pricing (read 2026-12-12).
 * Cache-read is billed instead of the input rate for cached prompt tokens.
 */
export const TARIFFS = Object.freeze({
  'deepseek-ai/deepseek-v4.1-flash': Object.freeze({ input: 0.12, output: 0.48, cacheRead: 0.0024, source: 'deploy-docs', updatedAt: '2026-12-12', note: 'DeepSeek-4.1-Flash' }),
  'deepseek-ai/deepseek-v4.1-flash-1017': Object.freeze({ input: 0.12, output: 0.48, cacheRead: 0.0024, source: 'deploy-docs', updatedAt: '2026-12-12', note: 'DeepSeek-4.1-Flash (deployment tag)' }),
  'zai-org/glm-5.3-flash': Object.freeze({ input: 0.05, output: 0.17, cacheRead: 0.01, source: 'deploy-docs', updatedAt: '2026-12-12', note: 'GLM-5.3-Flash' }),
})

/** Wire contract mirrored by `client.js`; the self-test compares both. */
export const CONTRACT = [
  { id: '@local/dsh-usage#usage/summary', service: SERVICE, namespace: NAMESPACE, method: 'summary', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-usage#summary:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-usage#usage/entries', service: SERVICE, namespace: NAMESPACE, method: 'entries', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-usage#entries:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-usage#usage/configure', service: SERVICE, namespace: NAMESPACE, method: 'configure', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-usage#configure:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-usage#usage/export', service: SERVICE, namespace: NAMESPACE, method: 'exportData', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-usage#export:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
]

/** Resolve the Harness home from the provided service, the env, then the default. */
function resolveHome(ctx) {
  try {
    const provided = ctx.get('dshHomePath')
    if (typeof provided === 'function') {
      const home = provided()
      if (typeof home === 'string' && home.length > 0) return home
    }
  } catch {
    // Fall through.
  }
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.length > 0) return env
  return join(homedir(), '.dsh')
}

/** Empty ledger document. */
function emptyLedger() {
  return {
    schema: SCHEMA,
    createdAt: new Date().toISOString(),
    entries: [],
    settings: { startingBalanceUsd: null, balanceCurrency: 'USD', dailySoftLimitUsd: null, lowBalanceUsd: null, provider: 'deploy' },
    tariffs: {},
    counters: { total: 0, skipped: 0, lastAt: null },
  }
}

/**
 * Price one attempt. Cached prompt tokens are billed at the cache-read rate and
 * are *not* added to the input count again: the meter's `inputTokens` is already
 * the uncached count, so summing both would double-charge.
 * @param {{inputTokens:number, outputTokens:number, cacheReadTokens?:number}} usage - provider usage.
 * @param {{input:number, output:number, cacheRead:number}|undefined} tariff - USD per 1M.
 * @returns {number|null} cost in USD, or null when the tariff is unknown.
 */
export function priceOf(usage, tariff) {
  if (!tariff) return null
  const input = Number(usage?.inputTokens ?? 0)
  const output = Number(usage?.outputTokens ?? 0)
  const cached = Number(usage?.cacheReadTokens ?? 0)
  if (!Number.isFinite(input) || !Number.isFinite(output) || !Number.isFinite(cached)) return null
  const cost = (input * tariff.input + cached * tariff.cacheRead + output * tariff.output) / 1_000_000
  return Math.round(cost * 1e8) / 1e8
}

/**
 * Aggregate ledger entries. Pure, so the numbers on the page are testable.
 * @param {object[]} entries - ledger records.
 * @param {object} options - `{from, to, provider, model}` filters (ISO strings).
 * @returns {object} totals and breakdowns.
 */
export function summarize(entries, options = {}) {
  const from = options.from ?? null
  const to = options.to ?? null
  const rows = entries.filter((entry) => {
    if (from !== null && entry.at < from) return false
    if (to !== null && entry.at > to) return false
    if (options.provider && entry.provider !== options.provider) return false
    if (options.model && entry.model !== options.model) return false
    return true
  })

  const totals = {
    requests: rows.length,
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
    reasoningTokens: 0,
    costUsd: 0,
    pricedRequests: 0,
    unpricedRequests: 0,
    failedRequests: 0,
  }
  const byDay = new Map()
  const byModel = new Map()
  const bySession = new Map()

  for (const row of rows) {
    totals.inputTokens += row.inputTokens ?? 0
    totals.outputTokens += row.outputTokens ?? 0
    totals.cachedTokens += row.cacheReadTokens ?? 0
    totals.reasoningTokens += row.reasoningTokens ?? 0
    if (row.costUsd === null) totals.unpricedRequests += 1
    else {
      totals.costUsd += row.costUsd
      totals.pricedRequests += 1
    }
    if (row.status === 'failed') totals.failedRequests += 1

    const day = String(row.at).slice(0, 10)
    const dayBucket = byDay.get(day) ?? { day, requests: 0, costUsd: 0, tokens: 0 }
    dayBucket.requests += 1
    dayBucket.costUsd += row.costUsd ?? 0
    dayBucket.tokens += (row.inputTokens ?? 0) + (row.outputTokens ?? 0)
    byDay.set(day, dayBucket)

    const modelKey = `${row.provider ?? '?'}/${row.model ?? '?'}`
    const modelBucket = byModel.get(modelKey) ?? { model: modelKey, requests: 0, costUsd: 0, tokens: 0 }
    modelBucket.requests += 1
    modelBucket.costUsd += row.costUsd ?? 0
    modelBucket.tokens += (row.inputTokens ?? 0) + (row.outputTokens ?? 0)
    byModel.set(modelKey, modelBucket)

    const sessionBucket = bySession.get(row.sessionId) ?? { sessionId: row.sessionId, requests: 0, costUsd: 0 }
    sessionBucket.requests += 1
    sessionBucket.costUsd += row.costUsd ?? 0
    bySession.set(row.sessionId, sessionBucket)
  }

  const sortedDays = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
  const activeDays = sortedDays.filter(day => day.costUsd > 0)
  const averagePerActiveDay = activeDays.length === 0 ? null : activeDays.reduce((sum, day) => sum + day.costUsd, 0) / activeDays.length

  return {
    totals,
    byDay: sortedDays,
    byModel: [...byModel.values()].sort((a, b) => b.costUsd - a.costUsd),
    bySession: [...bySession.values()].sort((a, b) => b.costUsd - a.costUsd).slice(0, 20),
    averageCostPerRequest: totals.pricedRequests === 0 ? null : totals.costUsd / totals.pricedRequests,
    averagePerActiveDay,
    coverage: rows.length === 0 ? null : { from: rows[0].at, to: rows[rows.length - 1].at },
  }
}

/** Usage ledger service, mounted as the `usage` RPC namespace. */
class UsageApi {
  /** @param {import('@deepseek-ai/cordis').Context} ctx - Host context. */
  constructor(ctx) {
    this.ctx = ctx
    this.name = SERVICE
    this.typertRemote = Object.freeze({ service: this, serviceKey: SERVICE, namespace: NAMESPACE })
    this.ledger = emptyLedger()
    this.file = null
    this.dirty = false
    this.flushTimer = null
    this.models = new Map()
    this.loaded = null
  }

  /** Load once, lazily. */
  async ensureLoaded() {
    if (this.loaded !== null) return this.loaded
    this.loaded = (async () => {
      const home = resolveHome(this.ctx)
      this.file = join(home, 'storages', 'sanya-usage.json')
      try {
        const parsed = JSON.parse(await readFile(this.file, 'utf8'))
        const base = emptyLedger()
        this.ledger = {
          ...base,
          ...parsed,
          entries: Array.isArray(parsed.entries) ? parsed.entries.slice(-MAX_ENTRIES) : [],
          settings: { ...base.settings, ...(parsed.settings ?? {}) },
          tariffs: { ...(parsed.tariffs ?? {}) },
          counters: { ...base.counters, ...(parsed.counters ?? {}) },
        }
      } catch {
        this.ledger = emptyLedger()
      }
      return this.ledger
    })()
    return this.loaded
  }

  /** Schedule one durable write; the ledger is small and rewritten whole. */
  scheduleFlush() {
    this.dirty = true
    if (this.flushTimer !== null) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      void this.flush()
    }, FLUSH_MS)
    if (typeof this.flushTimer.unref === 'function') this.flushTimer.unref()
  }

  /** Write the ledger atomically (tmp + rename). */
  async flush() {
    if (!this.dirty || this.file === null) return
    this.dirty = false
    try {
      await mkdir(join(this.file, '..'), { recursive: true })
      const temporary = `${this.file}.tmp`
      await writeFile(temporary, `${JSON.stringify(this.ledger, null, 2)}\n`, 'utf8')
      await rename(temporary, this.file)
    } catch {
      // A failed write keeps the in-memory ledger and retries on the next event.
      this.dirty = true
    }
  }

  /** Tariff for one model: published table, then a user override. */
  tariffFor(model) {
    const overrides = this.ledger.tariffs ?? {}
    return overrides[model] ?? TARIFFS[model] ?? null
  }

  /**
   * Record one settled attempt. Called from the session-event listener.
   * @param {string} sessionId - owning session.
   * @param {object} event - durable session event.
   */
  record(sessionId, event) {
    const selection = this.models.get(sessionId) ?? { provider: null, model: null }
    if (event.type === 'request/header' || event.type === 'request/context') {
      // A header carries the call configuration under `config`; a context event
      // carries the resolved route metadata. Both are optional, so each shape is
      // probed instead of assuming one.
      const data = event.data ?? {}
      const config = data.config ?? {}
      const route = data.route ?? {}
      const routeInfo = data.modelInfo ?? {}
      const provider = data.provider ?? config.provider ?? route.provider ?? routeInfo.provider ?? selection.provider
      const model = data.model ?? config.model ?? route.model ?? routeInfo.model ?? selection.model
      if (typeof provider === 'string' || typeof model === 'string') {
        this.models.set(sessionId, { provider: provider ?? null, model: model ?? null })
      }
      return
    }
    if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return

    const usage = event.type === 'assistant/message'
      ? event.data?.usage
      : event.data?.usage
    if (!usage || typeof usage !== 'object') {
      this.ledger.counters.skipped += 1
      return
    }
    const inputTokens = Number(usage.inputTokens ?? 0)
    const outputTokens = Number(usage.outputTokens ?? 0)
    if (inputTokens === 0 && outputTokens === 0) {
      this.ledger.counters.skipped += 1
      return
    }

    const provider = selection.provider ?? event.data?.route?.provider ?? null
    let model = selection.model ?? event.data?.route?.model ?? null
    if (model === null || model === undefined) {
      // A session that started before this plugin loaded has no recorded header,
      // so fall back to the composition's default selection. It is the model the
      // next request would use, and it keeps pricing available for live rows.
      try {
        const defaultModel = this.ctx.get('agentDefaultModel')
        const current = defaultModel?.currentSelection?.()
        if (current && typeof current === 'object' && typeof current.model === 'string') {
          model = current.model
        }
      } catch {
        // No default model service: the row stays unpriced.
      }
    }
    const tariff = this.tariffFor(model)
    const entry = {
      id: `${sessionId}-${event.seq ?? Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date(event.time ?? Date.now()).toISOString(),
      sessionId,
      provider,
      model,
      inputTokens,
      outputTokens,
      cacheReadTokens: Number(usage.cacheReadTokens ?? 0),
      cacheWriteTokens: Number(usage.cacheWriteTokens ?? 0),
      reasoningTokens: Number(usage.reasoningTokens ?? 0),
      costUsd: priceOf(usage, tariff),
      status: event.type === 'assistant/attempt' ? 'attempt' : 'settled',
    }
    this.ledger.entries.push(entry)
    if (this.ledger.entries.length > MAX_ENTRIES) this.ledger.entries.splice(0, this.ledger.entries.length - MAX_ENTRIES)
    this.ledger.counters.total += 1
    this.ledger.counters.lastAt = entry.at
    this.scheduleFlush()
  }

  /**
   * Dashboard payload.
   * @param {{from?: string, to?: string, provider?: string, model?: string}} [input] - filters.
   * @returns {Promise<object>} `{ok, value}`.
   */
  async summary(input) {
    await this.ensureLoaded()
    const today = new Date().toISOString().slice(0, 10)
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
    const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString()

    const all = summarize(this.ledger.entries, input ?? {})
    const todaySummary = summarize(this.ledger.entries, { from: `${today}T00:00:00.000Z` })
    const weekSummary = summarize(this.ledger.entries, { from: weekAgo })
    const monthSummary = summarize(this.ledger.entries, { from: monthAgo })

    const settings = this.ledger.settings ?? {}
    const starting = typeof settings.startingBalanceUsd === 'number' ? settings.startingBalanceUsd : null
    const spentAll = all.totals.costUsd
    const remaining = starting === null ? null : Math.round((starting - spentAll) * 100) / 100
    const burn = monthSummary.averagePerActiveDay
    const forecastDays = remaining === null || burn === null || burn <= 0 ? null : Math.round(remaining / burn)

    return {
      ok: true,
      value: {
        schema: this.ledger.schema,
        settings,
        today: todaySummary.totals,
        week: weekSummary.totals,
        month: monthSummary.totals,
        all: all.totals,
        balance: {
          kind: starting === null ? 'unknown' : 'estimated',
          source: 'local-ledger',
          startingUsd: starting,
          spentUsd: Math.round(spentAll * 100) / 100,
          remainingUsd: remaining,
          forecastDays,
          averagePerActiveDay: burn === null ? null : Math.round(burn * 10000) / 10000,
          note: 'Deploy documentation publishes no billing endpoint; this figure is a local estimate, not a server-confirmed balance.',
        },
        byDay: all.byDay,
        byModel: all.byModel,
        bySession: all.bySession,
        coverage: all.coverage,
        counters: this.ledger.counters,
        tariffs: { ...TARIFFS, ...(this.ledger.tariffs ?? {}) },
      },
    }
  }

  /**
   * Page of raw entries, newest first.
   * @param {{limit?: number, offset?: number, from?: string, to?: string}} [input] - paging.
   * @returns {Promise<object>} `{ok, value}`.
   */
  async entries(input) {
    await this.ensureLoaded()
    const limit = Math.min(Math.max(Number(input?.limit ?? 100), 1), 500)
    const offset = Math.max(Number(input?.offset ?? 0), 0)
    const from = input?.from ?? null
    const to = input?.to ?? null
    const rows = this.ledger.entries
      .filter(entry => (from === null || entry.at >= from) && (to === null || entry.at <= to))
      .slice()
      .reverse()
    return { ok: true, value: { total: rows.length, offset, limit, rows: rows.slice(offset, offset + limit) } }
  }

  /**
   * Persist user settings: starting balance, limits, provider label, tariffs.
   * @param {object} input - partial settings.
   * @returns {Promise<object>} fresh summary.
   */
  async configure(input) {
    await this.ensureLoaded()
    const settings = this.ledger.settings
    const number = value => (typeof value === 'number' && Number.isFinite(value) ? value : null)
    if (input && Object.prototype.hasOwnProperty.call(input, 'startingBalanceUsd')) {
      settings.startingBalanceUsd = number(input.startingBalanceUsd)
    }
    if (input && Object.prototype.hasOwnProperty.call(input, 'dailySoftLimitUsd')) {
      settings.dailySoftLimitUsd = number(input.dailySoftLimitUsd)
    }
    if (input && Object.prototype.hasOwnProperty.call(input, 'lowBalanceUsd')) {
      settings.lowBalanceUsd = number(input.lowBalanceUsd)
    }
    if (input && typeof input.provider === 'string' && input.provider.length > 0) {
      settings.provider = input.provider.slice(0, 40)
    }
    if (input && input.tariff && typeof input.tariff.model === 'string') {
      const model = input.tariff.model
      const read = field => number(input.tariff[field])
      const tariff = { input: read('input'), output: read('output'), cacheRead: read('cacheRead') ?? 0, source: 'manual', updatedAt: new Date().toISOString() }
      if (tariff.input !== null && tariff.output !== null) this.ledger.tariffs[model] = tariff
    }
    this.scheduleFlush()
    return this.summary()
  }

  /**
   * Export rows as CSV or JSON for a date range.
   * @param {{format?: 'csv'|'json', from?: string, to?: string}} [input] - export options.
   * @returns {Promise<object>} `{ok, value:{mime, filename, content}}`.
   */
  async exportData(input) {
    await this.ensureLoaded()
    const format = input?.format === 'json' ? 'json' : 'csv'
    const rows = await this.entries({ limit: 500, from: input?.from, to: input?.to })
    const data = rows.value.rows
    if (format === 'json') {
      return { ok: true, value: { mime: 'application/json', filename: 'sanya-usage.json', content: JSON.stringify(data, null, 2) } }
    }
    const columns = ['at', 'sessionId', 'provider', 'model', 'inputTokens', 'outputTokens', 'cacheReadTokens', 'reasoningTokens', 'costUsd', 'status']
    const csv = [columns.join(','), ...data.map(row => columns.map(column => {
      const value = row[column]
      if (value === null || value === undefined) return ''
      const text = String(value)
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
    }).join(','))].join('\n')
    return { ok: true, value: { mime: 'text/csv', filename: 'sanya-usage.csv', content: csv } }
  }
}

/**
 * Mount the Host half: the ledger service, its RPC contract and the event hook.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 */
export function apply(ctx) {
  const api = new UsageApi(ctx)
  ctx.effect(() => ctx.provide(SERVICE, api), 'usage: service')
  ctx.effect(() => ctx.typert.register({
    package: '@local/dsh-usage',
    face: 'host',
    schemas: [],
    invocations: CONTRACT,
    model: { services: [], events: [], objects: [] },
  }), 'usage: contract')

  // Durable events only: a settled attempt is the unit that carries usage, and
  // it is logged exactly once, so the ledger cannot double-count a call.
  // Signature is `(session, event)` — the session arrives as the header object
  // (or its id), not inside the event payload.
  ctx.on('session/event', (session, event) => {
    try {
      const sessionId = typeof session === 'string'
        ? session
        : session?.id ?? session?.header?.id ?? session?.sessionId
      if (typeof sessionId !== 'string' || !event || typeof event.type !== 'string') return
      void api.ensureLoaded().then(() => api.record(sessionId, event))
    } catch {
      // Usage accounting must never break a session.
    }
  })

  ctx.effect(() => () => {
    if (api.flushTimer !== null) clearTimeout(api.flushTimer)
    void api.flush()
  }, 'usage: flush on dispose')
}
