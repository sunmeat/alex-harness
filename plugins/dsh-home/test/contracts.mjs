/**
 * Contract test across every local plugin.
 *
 * Three classes of defect are checked, each of which actually shipped:
 *
 * 1. **Duplicate RPC ownership.** `@local/dsh-home` once mounted `usage/summary`
 *    while `@local/dsh-usage` already owned it; the gateway rejects the second
 *    contribution (`api-gateway/src/client/index.ts:300`). Any two plugins that
 *    declare the same `(namespace, method)` fail this test.
 * 2. **Reserved member names.** A namespace method may not collide with the
 *    members the client namespace service already has, or `$mount` throws
 *    `... conflicts with its namespace service`.
 * 3. **Host/client contract drift.** Every descriptor a client declares must
 *    exist in the owning Host contract with the same method name.
 */

import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

import { fileURLToPath } from 'node:url'
const ROOT = fileURLToPath(new URL('../../', import.meta.url))

/** Members the client namespace service reserves (0.2.2: has/install/remove/dispose). */
const RESERVED = new Set(['has', 'install', 'remove', 'dispose', 'ctx', 'empty', 'invokeRemote', 'methods', 'name', 'namespace'])

const plugins = (await readdir(ROOT, { withFileTypes: true }))
  .filter(entry => entry.isDirectory() && entry.name.startsWith('dsh-'))
  .map(entry => entry.name)

/**
 * Extract `(namespace, method)` pairs from descriptor literals in a source file.
 * @param {string} source - file contents.
 * @returns {Array<{namespace: string, method: string, id: string}>} descriptors.
 */
function descriptorsOf(source) {
  const out = []
  const pattern = /id:\s*'([^']+)'[\s\S]{0,220}?namespace:\s*'([^']+)'[\s\S]{0,120}?method:\s*'([^']+)'/g
  for (const match of source.matchAll(pattern)) {
    out.push({ id: match[1], namespace: match[2], method: match[3] })
  }
  return out
}

const clientFiles = []
const hostFiles = []
for (const plugin of plugins) {
  for (const file of ['client.js', 'index.js']) {
    const path = join(ROOT, plugin, file)
    let source
    try {
      source = await readFile(path, 'utf8')
    } catch {
      continue
    }
    const entry = { plugin, path, source, descriptors: descriptorsOf(source) }
    if (file === 'client.js') clientFiles.push(entry)
    else hostFiles.push(entry)
  }
}

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/** Plugins that are deliberately Host-only (no renderer half). */
const HOST_ONLY = new Set(['dsh-loki-runtime'])

check('every local plugin has both halves on disk', () => {
  const withClient = new Set(clientFiles.map(entry => entry.plugin))
  for (const plugin of plugins) {
    if (HOST_ONLY.has(plugin)) {
      assert.ok(withClient.has(plugin) === false, `${plugin} is declared host-only but ships a client.js`)
      continue
    }
    assert.ok(withClient.has(plugin), `${plugin} has no client.js`)
  }
})

check('no (namespace, method) is claimed by two plugins', () => {
  const owners = new Map()
  for (const entry of clientFiles) {
    for (const descriptor of entry.descriptors) {
      const key = `${descriptor.namespace}/${descriptor.method}`
      const previous = owners.get(key)
      assert.equal(
        previous,
        undefined,
        `${key} is declared by both ${previous} and ${entry.plugin}`,
      )
      owners.set(key, entry.plugin)
    }
  }
  assert.ok(owners.size > 0, 'no client descriptors found at all')
})

check('no method name collides with the namespace service members', () => {
  for (const entry of clientFiles) {
    for (const descriptor of entry.descriptors) {
      assert.ok(!RESERVED.has(descriptor.method), `${entry.plugin} declares reserved method ${descriptor.method}`)
    }
  }
})

check('each client descriptor exists in its own Host contract', () => {
  // A Host contract may pass `namespace: NAMESPACE` (a constant) instead of a
  // literal, so the match is by method name inside the same package.
  const hostMethods = new Map()
  for (const entry of hostFiles) {
    const methods = new Set([...entry.source.matchAll(/method:\s*'([^']+)'/g)].map(match => match[1]))
    hostMethods.set(entry.plugin, methods)
  }
  for (const entry of clientFiles) {
    const methods = hostMethods.get(entry.plugin)
    assert.ok(methods, `${entry.plugin} has no Host half`)
    for (const descriptor of entry.descriptors) {
      assert.ok(methods.has(descriptor.method), `${entry.plugin}: client sends ${descriptor.method}, Host does not declare it`)
    }
  }
})

check('home is a consumer of usage, not a second owner', async () => {
  const source = await readFile(join(ROOT, 'dsh-home', 'client.js'), 'utf8')
  assert.ok(!source.includes('$mount'), 'home must not mount any namespace')
  assert.ok(source.includes("ctx.inject(['remote.usage']"), 'home asks DI for the existing namespace')
  assert.ok(!source.includes("namespace: 'usage'"), 'home must not declare usage descriptors')
})

check('home degrades when the usage provider is missing', async () => {
  const source = await readFile(join(ROOT, 'dsh-home', 'client.js'), 'utf8')
  assert.ok(/setTimeout\(\(\) => finish\(null\)/.test(source), 'a missing provider resolves to null instead of hanging')
})

check('skill pages never render a silent empty state', async () => {
  const source = await readFile(join(ROOT, 'dsh-skills-manager', 'client.js'), 'utf8')
  for (const state of ["status: 'loading'", 'status: \'error\'', 'rpc-unavailable']) {
    assert.ok(source.includes(state), `missing state: ${state}`)
  }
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
