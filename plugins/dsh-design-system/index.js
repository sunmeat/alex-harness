/**
 * Host half of @local/dsh-design-system.
 *
 * Provides one diagnostics endpoint. The client half measures the live layout
 * (window, shell, sidebar, conversation column, composer) after boot and posts
 * the numbers here; the Host persists the latest report so a regression like a
 * global `max-width` on `<html>` becomes visible as data instead of as a
 * screenshot nobody looks at.
 *
 * The endpoint is read/append-only and accepts no paths, so it cannot be used to
 * touch the filesystem outside the Harness home.
 *
 * @module @local/dsh-design-system
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** Cordis plugin name used by logs and the profile row. */
export const name = 'sanya-design-system'

/** Host services this plugin needs. */
export const inject = ['typert']

/** Service key and wire namespace of the diagnostics endpoint. */
const SERVICE = 'sanyaDiagnostics'
const NAMESPACE = 'sanyaDiagnostics'

/** Report shape version; a client sending another version is refused. */
const REPORT_VERSION = 1

/** Wire contract mirrored by `client.js`; the self-test compares both files. */
export const CONTRACT = [
  { id: '@local/dsh-design-system#sanyaDiagnostics/report', service: SERVICE, namespace: NAMESPACE, method: 'report', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-design-system#report:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-design-system#sanyaDiagnostics/last', service: SERVICE, namespace: NAMESPACE, method: 'last', invocation: { kind: 'direct' }, parameters: [], result: { mode: 'src-json' } },
]

/** Where the newest report is kept; inside the Harness home, never elsewhere. */
function reportPath(home) {
  return join(home, 'storages', 'sanya-layout.json')
}

/**
 * Resolve the Harness home without trusting a caller-supplied path. The
 * provided service wins, then the launch environment, then the default home;
 * every branch is a fixed location, so a client cannot redirect the write.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host context.
 * @returns {string} absolute Harness home.
 */
export function resolveHome(ctx) {
  try {
    const provided = ctx.get('dshHomePath')
    if (typeof provided === 'function') {
      const home = provided()
      if (typeof home === 'string' && home.length > 0) return home
    }
  } catch {
    // Fall through to the environment/default branches.
  }
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.length > 0) return env
  return join(homedir(), '.dsh')
}

/**
 * Keep only the fields the Host trusts: primitives with bounded sizes. The
 * client is the only writer, but the endpoint must not become a way to push an
 * arbitrary blob (or a path) into the Harness home.
 * @param {unknown} input - raw payload.
 * @returns {object|null} sanitized report, or null when unusable.
 */
export function sanitizeReport(input) {
  if (!input || typeof input !== 'object') return null
  const source = input
  if (source.version !== REPORT_VERSION) return null
  const numbers = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 100) / 100 : null)
  const text = (value) => (typeof value === 'string' ? value.slice(0, 200) : '')
  const boxes = Array.isArray(source.boxes) ? source.boxes.slice(0, 40) : []
  return {
    version: REPORT_VERSION,
    at: new Date().toISOString(),
    url: text(source.url),
    viewport: { width: numbers(source.viewport?.width), height: numbers(source.viewport?.height), dpr: numbers(source.viewport?.dpr) },
    cssHash: text(source.cssHash),
    theme: text(source.theme),
    boxes: boxes.map(box => ({
      id: text(box?.id),
      width: numbers(box?.width),
      height: numbers(box?.height),
      left: numbers(box?.left),
      top: numbers(box?.top),
      scrollWidth: numbers(box?.scrollWidth),
      maxWidth: text(box?.maxWidth),
      display: text(box?.display),
    })).filter(box => box.id !== ''),
    flags: Array.isArray(source.flags) ? source.flags.slice(0, 20).map(text).filter(Boolean) : [],
  }
}

/**
 * Decide whether a measured layout looks broken. Pure so the client can render
 * the same verdict it just sent, and so the rule set is unit-testable.
 * @param {object} report - sanitized report.
 * @returns {Array<{level: 'error'|'warn', message: string}>} findings.
 */
export function evaluateLayout(report) {
  const findings = []
  const width = report?.viewport?.width
  const boxes = new Map((report?.boxes ?? []).map(box => [box.id, box]))
  if (!width || width < 320) findings.push({ level: 'error', message: 'viewport width missing' })

  const root = boxes.get('html')
  const body = boxes.get('body')
  // The regression this endpoint exists for: <html> or <body> bounded to a
  // conversation measure leaves the shell floating in empty side gutters.
  for (const [id, box] of [['html', root], ['body', body]]) {
    if (!box || !box.width) continue
    if (box.width < width * 0.985) {
      findings.push({ level: 'error', message: `${id} width ${box.width} < viewport ${width} (global measure applied?)` })
    }
    if (box.maxWidth && box.maxWidth !== 'none') {
      findings.push({ level: 'error', message: `${id} has max-width ${box.maxWidth}` })
    }
  }

  const overflow = report?.boxes?.find(box => box.id === 'html')
  if (overflow && overflow.scrollWidth && overflow.scrollWidth > width + 2) {
    findings.push({ level: 'error', message: `horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${width}` })
  }

  const sidebar = boxes.get('sidebar')
  if (sidebar && sidebar.width !== null) {
    // The shell ships a 56px rail when the sidebar is collapsed, so a narrow
    // sidebar is a legitimate state, not a defect.
    if (sidebar.width <= 80) findings.push({ level: 'warn', message: `sidebar collapsed (${sidebar.width}px)` })
    else if (sidebar.width < 200 || sidebar.width > 360) findings.push({ level: 'warn', message: `sidebar width ${sidebar.width}px outside 200-360` })
    if (sidebar.left !== null && sidebar.left > 4) findings.push({ level: 'warn', message: `sidebar left offset ${sidebar.left}px` })
  }

  const main = boxes.get('main')
  if (main && sidebar && main.width !== null && sidebar.width !== null && width) {
    const expected = width - sidebar.width
    if (Math.abs(main.width - expected) > Math.max(24, expected * 0.05)) {
      findings.push({ level: 'warn', message: `main width ${main.width} vs expected ${expected}` })
    }
  }

  const conversation = boxes.get('conversation')
  if (conversation && conversation.width !== null && main && main.width !== null) {
    if (conversation.width > main.width + 2) {
      findings.push({ level: 'error', message: `conversation wider than main column` })
    }
  }

  return findings
}

/** Diagnostics service mounted as the `sanyaDiagnostics` RPC namespace. */
class SanyaDiagnosticsApi {
  /** @param {import('@deepseek-ai/cordis').Context} ctx - owning Host context. */
  constructor(ctx) {
    this.ctx = ctx
    this.name = SERVICE
    this.latest = null
    this.typertRemote = Object.freeze({ service: this, serviceKey: SERVICE, namespace: NAMESPACE })
  }

  /**
   * Store one layout report and return the verdict for it.
   * @param {unknown} input - client payload.
   * @returns {Promise<object>} `{ok, value}` with findings, or `{ok:false}`.
   */
  async report(input) {
    const report = sanitizeReport(input)
    if (report === null) return { ok: false, error: { code: 'invalid-report', message: 'unsupported report payload' } }
    report.findings = evaluateLayout(report)
    this.latest = report
    try {
      const home = resolveHome(this.ctx)
      const target = reportPath(home)
      await mkdir(join(home, 'storages'), { recursive: true })
      await writeFile(target, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
      report.savedTo = target
    } catch (error) {
      // A diagnostics write failure must never reach the UI as an error, but it
      // must be visible in the returned payload so the failure is diagnosable.
      report.writeError = error instanceof Error ? error.message : String(error)
    }
    return { ok: true, value: { findings: report.findings, savedAt: report.at, savedTo: report.savedTo ?? null, writeError: report.writeError ?? null } }
  }

  /** Newest stored report, for a settings-page refresh. */
  async last() {
    return { ok: true, value: this.latest }
  }
}

/**
 * Mount the Host half: one diagnostics namespace, nothing else.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 */
export function apply(ctx) {
  const api = new SanyaDiagnosticsApi(ctx)
  ctx.effect(() => ctx.provide(SERVICE, api), 'sanya-design: diagnostics service')
  ctx.effect(() => ctx.typert.register({
    package: '@local/dsh-design-system',
    face: 'host',
    schemas: [],
    invocations: CONTRACT,
    model: { services: [], events: [], objects: [] },
  }), 'sanya-design: diagnostics contract')
}
