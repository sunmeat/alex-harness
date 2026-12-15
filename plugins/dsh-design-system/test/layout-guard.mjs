/**
 * Layout guard for @local/dsh-design-system.
 *
 * This file exists because a passing unit test did not stop a real regression:
 * version 1.0.0 shipped `[data-sanya-measure]{max-width:…}` while the attribute
 * lived on `<html>`, which shrank the whole application to 820px and left empty
 * gutters. Syntax checks and even the plugin's own tests passed.
 *
 * So the guard reads the real sources and enforces the rule that would have
 * caught it: a SanyaGPT stylesheet may only publish variables on `:root` and
 * may only draw rules anchored on `[data-sanya-surface]`. Nothing else in the
 * document belongs to the plugin.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const clientSource = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const hostSource = await readFile(new URL('../index.js', import.meta.url), 'utf8')

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

/**
 * Extract the CSS the plugin builds. The builder returns an array of lines
 * joined by `\n`; reading them back from the source keeps the guard honest
 * (it lints the shipped text, not a re-declaration of it).
 * @returns {string[]} CSS lines without selectors stripped.
 */
function cssLines() {
  const match = /css\(settings[^)]*\)\s*\{([\s\S]*?)\n      \},/.exec(clientSource)
  assert.ok(match, 'Layout.css not found in client.js')
  return [...match[1].matchAll(/'([^']*)'/g)].map(entry => entry[1])
}

/** Lines that declare a selector block (contain `{`). */
function selectorLines() {
  return cssLines().filter(line => line.includes('{')).map(line => line.trim())
}

check('the stylesheet never bounds html, body or the root element', () => {
  const forbidden = [
    /(^|[\s,>])html\s*[{, ]/,
    /(^|[\s,>])body\s*[{, ]/,
    /#root/,
    /^\*\s*\{/,
  ]
  for (const line of selectorLines()) {
    for (const pattern of forbidden) {
      assert.ok(!pattern.test(line), `selector styles the shell: ${line}`)
    }
  }
})

check('no rule sets max-width, min-width, zoom or position on the shell', () => {
  const text = cssLines().join('\n')
  for (const property of ['max-width', 'min-width', 'zoom', 'position:', 'overflow']) {
    assert.ok(!text.includes(property), `stylesheet must not set ${property}`)
  }
})

check('margin-inline is never used to centre the document', () => {
  assert.ok(!cssLines().join('\n').includes('margin-inline'), 'margin-inline on any document element is the bug that shipped')
})

check('every rule is anchored on a SanyaGPT surface, except :root variables', () => {
  for (const line of selectorLines()) {
    const anchored = line.includes('[data-sanya-surface]') || line.startsWith(':root{') || line.includes(':root{')
    assert.ok(anchored, `unanchored selector: ${line}`)
  }
})

check('global !important is not used', () => {
  assert.ok(!clientSource.includes('!important'), 'no !important anywhere: it hides specificity bugs')
})

check('the width setting writes the shipped preference key', () => {
  assert.ok(clientSource.includes("'dsh.conversation.contentWidth'"), 'must use the shipped preference')
  const match = /width: Object\.freeze\(\{([^}]*)\}\)/.exec(clientSource)
  assert.ok(match, 'width metrics table present')
  for (const value of [...match[1].matchAll(/(\d{3,4})/g)].map(entry => Number(entry[1]))) {
    assert.ok(value >= 680 && value <= 1040, `width ${value} must stay inside the shell's 680-920 clamp band or its wide allowance`)
  }
})

check('the stylesheet is injected through one idempotent element', () => {
  assert.ok(clientSource.includes('STYLE_ID'))
  assert.ok(clientSource.includes('document.getElementById(STYLE_ID)'), 'idempotent install')
})

check('the plugin never writes data-sanya-measure attributes', () => {
  // The prose above explains the regression, so only executable positions count:
  // a CSS selector or an attribute write, not a comment.
  assert.ok(!selectorLines().some(line => line.includes('data-sanya-measure')), 'no measure selector')
  assert.ok(!/setAttribute\(\s*['"]data-sanya-measure/.test(clientSource), 'no measure attribute write')
})

check('diagnostics refuses anything but its own version', () => {
  assert.ok(hostSource.includes('REPORT_VERSION = 1'))
  assert.ok(hostSource.includes('sanitizeReport'))
})

check('the host sanitizes and evaluates a report without touching paths', () => {
  assert.ok(hostSource.includes('evaluateLayout'))
  assert.ok(!hostSource.includes('resolve('), 'diagnostics must not build arbitrary paths')
  assert.ok(hostSource.includes("join(home, 'storages', 'sanya-layout.json')"), 'fixed report path')
})

check('the client falls back to a UI without diagnostics', () => {
  assert.ok(clientSource.includes("start({ slots: ctx.slots, remote: {} })"), 'appearance section survives a missing namespace')
})

check('client descriptors mirror the host contract', async () => {
  const { CONTRACT } = await import('../index.js')
  for (const entry of CONTRACT) {
    assert.ok(clientSource.includes(`'${entry.id}'`), `client is missing ${entry.id}`)
    assert.ok(clientSource.includes(`method: '${entry.method}'`), `client is missing ${entry.method}`)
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
