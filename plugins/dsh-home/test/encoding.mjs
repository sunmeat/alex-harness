/**
 * Encoding guard for every local plugin asset.
 *
 * The plugin page crashed with `Unexpected token '﻿'` because six `locale/*.json`
 * files carried a UTF-8 BOM, and the loader parses them with a plain
 * `JSON.parse(readFileSync(file, 'utf8'))` (`dsh-app-boot/src/package-meta.ts:113`),
 * which refuses a leading BOM. Windows PowerShell 5.1 `Set-Content -Encoding UTF8`
 * writes that BOM, so this is a recurring hazard, not a one-off.
 *
 * The check is deliberately identical to the loader: no BOM stripping.
 */

import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { fileURLToPath } from 'node:url'
const ROOT = fileURLToPath(new URL('../../', import.meta.url))

/** Collect every JSON file outside node_modules. */
async function collect(dir) {
  const out = []
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name === 'node_modules') continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await collect(path))
    else if (entry.name.endsWith('.json')) out.push(path)
  }
  return out
}

const files = await collect(ROOT)

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

check('the scan found the plugin JSON files', () => {
  assert.ok(files.length >= 15, `only ${files.length} JSON files found`)
})

check('no JSON file starts with a UTF-8 BOM', async () => {
  const bad = []
  for (const file of files) {
    const bytes = await readFile(file)
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      bad.push(file.replace(ROOT, ''))
    }
  }
  assert.deepEqual(bad, [], `BOM found in: ${bad.join(', ')}`)
})

check('every JSON file parses the way the loader parses it', async () => {
  const bad = []
  for (const file of files) {
    const text = await readFile(file, 'utf8')
    try {
      JSON.parse(text)
    } catch (error) {
      bad.push(`${file.replace(ROOT, '')}: ${error.message.slice(0, 60)}`)
    }
  }
  assert.deepEqual(bad, [], bad.join(' | '))
})

check('locale dictionaries keep Ukrainian letters intact', async () => {
  const files = await collect(join(ROOT, 'dsh-uk-locale', 'src', 'uk'))
  let letters = 0
  for (const file of files) {
    const text = await readFile(file, 'utf8')
    if (/[іїєґІЇЄҐ]/.test(text)) letters += 1
  }
  assert.ok(letters > 0, 'no Ukrainian-specific letters found after the rewrite')
})

check('no source file carries a BOM either', async () => {
  const bad = []
  for (const dir of await readdir(ROOT, { withFileTypes: true })) {
    if (!dir.isDirectory() || !dir.name.startsWith('dsh-')) continue
    for (const file of await readdir(join(ROOT, dir.name), { withFileTypes: true })) {
      if (!/\.(js|mjs)$/.test(file.name)) continue
      const bytes = await readFile(join(ROOT, dir.name, file.name))
      if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        bad.push(`${dir.name}/${file.name}`)
      }
    }
  }
  assert.deepEqual(bad, [], `BOM in sources: ${bad.join(', ')}`)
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
