/**
 * Bulk import tests: formats, duplicates, traversal, secrets, partial failure.
 *
 * Everything runs in a temporary skill root; the working profile is untouched.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const bundle = await import('../bundle.js')

let passed = 0
const queue = []
const check = (name, fn) => queue.push([name, fn])

const MARKERS = `<!-- SKILL: homework -->
---
name: homework
description: Оформлення домашніх завдань
category: Освіта
---
# Інструкції
Оформи завдання українською.

<!-- SKILL: code-review -->
---
name: code-review
description: Перевірка коду
category: Розробка
---
# Інструкції
Проаналізуй код.`

check('marker format parses two skills', () => {
  const parsed = bundle.parseSkillBundle(MARKERS)
  assert.equal(parsed.format, 'markers')
  assert.equal(parsed.skills.length, 2)
  assert.equal(parsed.skills[0].name, 'homework')
  assert.equal(parsed.skills[0].category, 'Освіта')
  assert.equal(parsed.skills[1].name, 'code-review')
})

check('heading format parses skills', () => {
  const text = `## Навичка: Дайджест
Опис: новини
Інструкції: збери 7 пунктів.

## Skill: review
Перевір код.`
  const parsed = bundle.parseSkillBundle(text)
  assert.equal(parsed.format, 'headings')
  assert.equal(parsed.skills.length, 2)
  assert.equal(parsed.skills[0].name, 'дайджест')
})

check('a single frontmatter document parses', () => {
  const parsed = bundle.parseSkillBundle('---\nname: one\ndescription: d\n---\n# Body\nText')
  assert.equal(parsed.format, 'frontmatter')
  assert.equal(parsed.skills.length, 1)
  assert.equal(parsed.skills[0].body.startsWith('# Body'), true)
})

check('three concatenated documents with frontmatter parse', () => {
  const doc = name => `---\nname: ${name}\ndescription: ${name} desc\n---\nBody of ${name}`
  const parsed = bundle.parseSkillBundle([doc('a'), doc('b'), doc('c')].join('\n\n'))
  assert.equal(parsed.format, 'multi-frontmatter')
  assert.deepEqual(parsed.skills.map(skill => skill.name), ['a', 'b', 'c'])
})

check('hyphens inside the body survive the split', () => {
  const parsed = bundle.parseSkillBundle('---\nname: x\n---\n# H\n---\nstill body\n---\nmore')
  assert.equal(parsed.skills.length, 1)
  assert.match(parsed.skills[0].body, /still body/)
})

check('fenced code blocks keep their dashes', () => {
  const text = '---\nname: y\n---\n```\n---\nnot a boundary\n---\n```\nend'
  const parsed = bundle.parseSkillBundle(text)
  assert.equal(parsed.skills.length, 1)
  assert.match(parsed.skills[0].body, /not a boundary/)
})

check('CRLF and BOM are accepted', () => {
  const text = '\uFEFF---\r\nname: crlf\r\ndescription: d\r\n---\r\n# Body\r\nText'
  const parsed = bundle.parseSkillBundle(text)
  assert.equal(parsed.skills.length, 1)
  assert.equal(parsed.skills[0].name, 'crlf')
})

check('a missing name is reported, not guessed', () => {
  const parsed = bundle.parseSkillBundle('---\ndescription: no name\n---\nBody')
  assert.equal(parsed.skills.length, 0)
  assert.equal(parsed.errors[0].reason, 'missing-or-invalid-name')
})

check('traversal and reserved names are rejected', () => {
  assert.equal(bundle.isSafeName('../evil'), false)
  assert.equal(bundle.isSafeName('a/b'), false)
  assert.equal(bundle.isSafeName('C:\\x'), false)
  assert.equal(bundle.isSafeName('con'), false)
  assert.equal(bundle.isSafeName('good-name'), true)
})

check('duplicates inside one bundle are detected case-insensitively', () => {
  const parsed = bundle.parseSkillBundle('<!-- SKILL: A -->\nBody A\n<!-- SKILL: a -->\nBody B')
  const map = bundle.duplicatesInBundle(parsed.skills)
  assert.equal(map.get('a').length, 2)
})

/* ── live import against a temporary root ───────────────────────────────── */

const { apply } = await import('../index.js')

async function mount() {
  const home = await mkdtemp(join(tmpdir(), 'skills-bulk-'))
  const cwd = join(home, 'project')
  await mkdir(join(cwd, '.dsh', 'skills'), { recursive: true })
  let service
  apply({
    get: key => (key === 'dshHomePath' ? () => home : undefined),
    provide(key, value) { if (key === 'skillsAdmin') service = value },
    typert: { register() {} },
    effect(fn) { fn() },
  })
  return { service, cwd, home }
}

check('dry run returns a preview and writes nothing', async () => {
  const { service, cwd, home } = await mount()
  try {
    const answer = await service.importBundle({ text: MARKERS, cwd, dryRun: true })
    assert.equal(answer.ok, true)
    assert.equal(answer.value.preview.length, 2)
    const state = await service.state({ cwd })
    const inProject = state.value.skills.filter(skill => skill.root === 'project-dsh')
    assert.equal(inProject.length, 0, 'preview must not write')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('a bundle imports both skills into the writable root', async () => {
  const { service, cwd, home } = await mount()
  try {
    const answer = await service.importBundle({ text: MARKERS, cwd })
    assert.equal(answer.ok, true)
    assert.equal(answer.value.report.imported, 2)
    const file = await readFile(join(cwd, '.dsh', 'skills', 'homework', 'SKILL.md'), 'utf8')
    assert.match(file, /Оформи завдання/)
    const again = await service.importBundle({ text: MARKERS, cwd })
    assert.equal(again.value.report.skipped, 2, 'second import skips duplicates')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('rename policy produces unique names', async () => {
  const { service, cwd, home } = await mount()
  try {
    await service.importBundle({ text: MARKERS, cwd })
    const answer = await service.importBundle({ text: MARKERS, cwd, duplicatePolicy: 'rename' })
    assert.equal(answer.value.report.imported, 2)
    assert.equal(answer.value.report.items[0].finalName, 'homework-2')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('secret-shaped text is blocked per item, others still import', async () => {
  const { service, cwd, home } = await mount()
  try {
    const text = `<!-- SKILL: clean -->\nClean body\n<!-- SKILL: dirty -->\napi_key = "sk-1234567890abcdef1234567890abcdef"`
    const answer = await service.importBundle({ text, cwd })
    assert.equal(answer.value.report.imported, 1)
    assert.equal(answer.value.report.failed, 1)
    assert.equal(answer.value.report.items[1].status, 'secret')
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('a 100-skill bundle imports completely', async () => {
  const { service, cwd, home } = await mount()
  try {
    const text = Array.from({ length: 100 }, (_, index) => `<!-- SKILL: s${index} -->\nBody ${index}`).join('\n')
    const answer = await service.importBundle({ text, cwd })
    assert.equal(answer.value.report.imported, 100)
    const state = await service.state({ cwd })
    assert.equal(state.value.skills.filter(skill => skill.root === 'project-dsh').length, 100)
  } finally { await rm(home, { recursive: true, force: true }) }
})

check('an empty bundle is refused', async () => {
  const { service, cwd, home } = await mount()
  try {
    const answer = await service.importBundle({ text: '   ', cwd })
    assert.equal(answer.ok, false)
    assert.equal(answer.error.code, 'empty-bundle')
  } finally { await rm(home, { recursive: true, force: true }) }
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
