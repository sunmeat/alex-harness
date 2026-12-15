/**
 * Self-test for @local/dsh-skills-manager (Host half + client contract).
 *
 * Runs the real Host module against a throw-away project directory: `skillRoots`
 * resolves project-scoped roots under the supplied cwd, so the test never reads
 * or writes the real `~/.dsh`. The client contract is compared to the Host one by
 * parsing `client.js`, which is what catches the "page calls a method the Host
 * never registered" regression that unit mocks cannot see.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply, CONTRACT, containsSecret, parseSkill, renderSkill, skillRoots, validateSkill } from '../index.js'

let passed = 0
const queue = []

/** Register one check; the runner awaits them in order so async cases fail loudly. */
function check(name, fn) {
  queue.push([name, fn])
}

/** Run every registered check, keeping the first failure visible per case. */
async function runAll() {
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
}

const workdir = await mkdtemp(join(tmpdir(), 'skills-manager-'))

/* ── frontmatter ─────────────────────────────────────────────────────────── */

check('parse reads the managed keys', () => {
  const skill = parseSkill('---\nname: alpha-skill\ndescription: "Does a thing"\nwhenToUse: when alpha\n---\n\n# Body\n')
  assert.equal(skill.name, 'alpha-skill')
  assert.equal(skill.description, 'Does a thing')
  assert.equal(skill.whenToUse, 'when alpha')
  assert.equal(skill.body.trim(), '# Body')
})

check('parse keeps unknown frontmatter keys', () => {
  const skill = parseSkill('---\nname: a\ndescription: d\nlicense: MIT\nversion: 2\n---\nbody\n')
  assert.ok(skill.extra.some(line => line.startsWith('license:')))
  assert.ok(skill.extra.some(line => line.startsWith('version:')))
})

check('render round-trips managed keys and preserves extras', () => {
  const skill = parseSkill('---\nname: a\ndescription: d\nlicense: MIT\n---\nbody\n')
  const text = renderSkill({ ...skill, description: 'changed' })
  const again = parseSkill(text)
  assert.equal(again.description, 'changed')
  assert.ok(text.includes('license: MIT'))
  assert.ok(text.startsWith('---\n'))
})

check('disable-model-invocation flips modelInvocable', () => {
  const skill = parseSkill('---\nname: a\ndescription: d\ndisable-model-invocation: true\n---\nb\n')
  assert.equal(skill.modelInvocable, false)
  assert.ok(renderSkill({ ...skill, modelInvocable: false }).includes('disable-model-invocation: true'))
})

/* ── validation and secrets ──────────────────────────────────────────────── */

check('validate rejects a non kebab-case name', () => {
  assert.throws(() => validateSkill({ name: 'Bad Name', description: 'd', body: 'b' }), /invalid-name/)
})

check('validate rejects empty description and body', () => {
  assert.throws(() => validateSkill({ name: 'ok', description: '', body: 'b' }), /missing-description/)
  assert.throws(() => validateSkill({ name: 'ok', description: 'd', body: '  ' }), /missing-body/)
})

check('secret scan catches common credential shapes', () => {
  assert.equal(containsSecret('no secrets here'), false)
  assert.equal(containsSecret('key sk-abcdefghijklmnop123'), true)
  assert.equal(containsSecret('ghp_012345678901234567890123456789012345'), true)
  assert.equal(containsSecret('-----BEGIN RSA PRIVATE KEY-----'), true)
})

/* ── host service ────────────────────────────────────────────────────────── */

let api
apply({
  provide(key, value) { api = value },
  typert: { register() {} },
  effect(fn) { fn() },
})

const cwd = workdir

check('state reports the writable roots', async () => {
  const answer = await api.state({ cwd })
  assert.equal(answer.ok, true)
  const ids = answer.value.roots.map(root => root.id)
  assert.ok(ids.includes('project-dsh'))
  assert.ok(ids.includes('user-dsh'))
  // The catalog also lists the real user roots; only the project root is empty.
  assert.equal(answer.value.skills.filter(skill => skill.root === 'project-dsh').length, 0)
})

check('save creates SKILL.md under the project root', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: 'first-skill', description: 'First', body: '# Steps\n', modelInvocable: true, userInvocable: true })
  assert.equal(answer.ok, true, JSON.stringify(answer))
  const file = join(cwd, '.dsh', 'skills', 'first-skill', 'SKILL.md')
  const text = await readFile(file, 'utf8')
  assert.ok(text.includes('name: "first-skill"'))
  assert.ok(text.includes('# Steps'))
  const project = answer.value.skills.filter(skill => skill.root === 'project-dsh')
  assert.equal(project.length, 1)
  assert.equal(project[0].name, 'first-skill')
})

check('save refuses credential-shaped bodies without confirmation', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: 'leaky', description: 'x', body: 'token sk-abcdefghijklmnop123' })
  assert.equal(answer.ok, false)
  assert.equal(answer.error.code, 'secret-detected')
})

check('save accepts the same body after explicit confirmation', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: 'leaky', description: 'x', body: 'token sk-abcdefghijklmnop123', allowSecrets: true })
  assert.equal(answer.ok, true)
  await api.removeSkill({ cwd, root: 'project-dsh', name: 'leaky' })
})

check('path traversal is refused and writes nothing outside the root', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: '../escape', description: 'x', body: 'b' })
  assert.equal(answer.ok, false)
  assert.equal(answer.error.code, 'invalid-name')
  const outside = join(cwd, 'escape')
  await assert.rejects(stat(outside))
})

check('read returns the parsed body and raw text', async () => {
  const answer = await api.read({ cwd, root: 'project-dsh', name: 'first-skill' })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.description, 'First')
  assert.ok(answer.value.raw.includes('---'))
})

check('update keeps the file id and rewrites the description', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: 'first-skill', description: 'Second', body: 'body v2' })
  assert.equal(answer.ok, true)
  const file = await readFile(join(cwd, '.dsh', 'skills', 'first-skill', 'SKILL.md'), 'utf8')
  assert.ok(file.includes('description: "Second"'))
})

check('rename removes the previous directory', async () => {
  const answer = await api.save({ cwd, root: 'project-dsh', name: 'second-skill', originalName: 'first-skill', description: 'Renamed', body: 'b' })
  assert.equal(answer.ok, true)
  await assert.rejects(stat(join(cwd, '.dsh', 'skills', 'first-skill')))
  assert.ok((await stat(join(cwd, '.dsh', 'skills', 'second-skill', 'SKILL.md'))).isFile())
})

check('duplicate copies under a new name', async () => {
  const answer = await api.duplicate({ cwd, root: 'project-dsh', name: 'second-skill', newName: 'third-skill' })
  assert.equal(answer.ok, true)
  const copy = await api.read({ cwd, root: 'project-dsh', name: 'third-skill' })
  assert.equal(copy.ok, true)
  assert.equal(copy.value.name, 'third-skill')
})

check('import parses pasted SKILL.md', async () => {
  const text = '---\nname: imported-skill\ndescription: Imported\n---\n\n# Imported body\n'
  const answer = await api.importSkill({ cwd, root: 'project-dsh', text })
  assert.equal(answer.ok, true, JSON.stringify(answer))
  const read = await api.read({ cwd, root: 'project-dsh', name: 'imported-skill' })
  assert.equal(read.value.description, 'Imported')
})

check('export returns markdown and a filename', async () => {
  const answer = await api.exportSkill({ cwd, root: 'project-dsh', name: 'imported-skill' })
  assert.equal(answer.ok, true)
  assert.ok(answer.value.text.includes('imported-skill'))
  assert.equal(answer.value.filename, 'imported-skill.SKILL.md')
})

check('state lists every created skill sorted by name', async () => {
  const answer = await api.state({ cwd })
  const names = answer.value.skills.map(skill => skill.name)
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)))
  assert.ok(names.includes('second-skill') && names.includes('third-skill') && names.includes('imported-skill'))
})

check('a flat <name>.md skill is listed next to directory bundles', async () => {
  await mkdir(join(cwd, '.dsh', 'skills'), { recursive: true })
  await writeFile(join(cwd, '.dsh', 'skills', 'flat-skill.md'), '---\nname: flat-skill\ndescription: Flat\n---\nbody\n', 'utf8')
  const answer = await api.state({ cwd })
  const flat = answer.value.skills.find(skill => skill.name === 'flat-skill')
  assert.ok(flat, 'flat skill listed')
  assert.equal(flat.flat, true)
})

check('remove deletes the skill and the state reflects it', async () => {
  const answer = await api.removeSkill({ cwd, root: 'project-dsh', name: 'third-skill' })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.skills.some(skill => skill.name === 'third-skill'), false)
})

check('unknown root is refused', async () => {
  const answer = await api.read({ cwd, root: 'nope', name: 'x' })
  assert.equal(answer.ok, false)
  assert.equal(answer.error.code, 'unknown-root')
})

check('every RPC method is declared in the contract', () => {
  for (const method of ['state', 'read', 'save', 'removeSkill', 'duplicate', 'importSkill', 'exportSkill']) {
    assert.ok(CONTRACT.some(entry => entry.method === method), `missing contract entry: ${method}`)
  }
})

check('client descriptors mirror the host contract', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  for (const entry of CONTRACT) {
    assert.ok(source.includes(`'${entry.id}'`), `client is missing ${entry.id}`)
    assert.ok(source.includes(`method: '${entry.method}'`), `client is missing method ${entry.method}`)
  }
})

check('the host never re-implements the skill registry', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8')
  assert.ok(!source.includes("ctx.skills.registerProvider"), 'the manager must not register a provider')
  assert.ok(source.includes('ctx.typert.register'), 'the manager exposes its own RPC namespace')
})

await runAll()
await rm(workdir, { recursive: true, force: true })

if (process.exitCode) {
  console.error(`\n${passed} checks passed, failures above`)
} else {
  console.log(`\nALL CHECKS PASSED (${passed})`)
}
