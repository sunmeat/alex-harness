/**
 * Host half of @local/dsh-skills-manager (SanyaGPT Skills).
 *
 * Owns the filesystem CRUD behind the `skillsAdmin` RPC namespace. It does not
 * implement a second skill registry: the files it writes are observed by the
 * shipped `dsh-skill-filesystem` provider (chokidar + `fs/observed`), so the
 * model-visible catalog, the `/name` gesture and this page always agree.
 *
 * Design rules:
 * - every path is resolved and containment-checked against an allowlisted root;
 * - every write is atomic (tmp + rename) so the watcher never sees a torn file;
 * - only the frontmatter keys this UI owns are rewritten, unknown keys survive;
 * - a body that looks like it carries a credential is refused unless the caller
 *   explicitly confirms, because skill bodies are injected into a model prompt.
 *
 * @module @local/dsh-skills-manager
 */

import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { duplicatesInBundle, isSafeName, parseSkillBundle, slugOf } from './bundle.js'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'

/** Cordis plugin name used by logs and the profile row. */
export const name = 'skills-manager'

/** Host services this plugin needs: only the Typert registry and tool catalog. */
export const inject = ['typert']

/** Kebab-case skill name accepted by the shipped registry. */
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Service key and wire namespace for the RPC contract. */
const SERVICE = 'skillsAdmin'
const NAMESPACE = 'skillsAdmin'

/** Frontmatter keys this UI owns; every other key is preserved verbatim. */
const MANAGED_KEYS = new Set([
  'name',
  'description',
  'whenToUse',
  'disable-model-invocation',
  'user-invocable',
])

/** Upper bounds that keep one skill from flooding the prompt budget. */
const LIMITS = Object.freeze({
  nameBytes: 64,
  descriptionChars: 500,
  whenToUseChars: 280,
  bodyBytes: 64 * 1024,
})

/**
 * Credential shapes that must never end up inside a skill body. The list is
 * intentionally conservative: a false positive only asks for a confirmation.
 */
const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{16,}/,
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AKIA[0-9A-Z]{16}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
]

/** Wire contract mirrored by `client.js`; `test/contract.mjs` compares both. */
/** Lowercased names of skills already present in a root. */
async function existingNames(rootPath) {
  const names = new Set()
  try {
    const entries = await readdir(rootPath, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory()) names.add(entry.name.toLowerCase())
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) names.add(entry.name.slice(0, -3).toLowerCase())
    }
  } catch { /* a missing root imports nothing to clash with */ }
  return names
}

export const CONTRACT = [
  { id: '@local/dsh-skills-manager#skillsAdmin/state', service: SERVICE, namespace: NAMESPACE, method: 'state', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#state:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/read', service: SERVICE, namespace: NAMESPACE, method: 'read', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#read:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/save', service: SERVICE, namespace: NAMESPACE, method: 'save', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#save:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/removeSkill', service: SERVICE, namespace: NAMESPACE, method: 'removeSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#remove:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/duplicate', service: SERVICE, namespace: NAMESPACE, method: 'duplicate', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#duplicate:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/importSkill', service: SERVICE, namespace: NAMESPACE, method: 'importSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#import:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/exportBundle', service: SERVICE, namespace: NAMESPACE, method: 'exportBundle', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'skills:exportBundle', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/importBundle', service: SERVICE, namespace: NAMESPACE, method: 'importBundle', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'skills:importBundle', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-skills-manager#skillsAdmin/exportSkill', service: SERVICE, namespace: NAMESPACE, method: 'exportSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: '@local/dsh-skills-manager#export:input', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
]

/**
 * Split a SKILL.md file into frontmatter lines and body.
 * The shipped provider requires `---` on the very first line; this mirrors it.
 * @param {string} raw - file contents.
 * @returns {{lines: string[], body: string, hasFrontmatter: boolean}} parsed parts.
 */
export function splitFrontmatter(raw) {
  const text = String(raw).replace(/\r\n/g, '\n')
  if (!text.startsWith('---\n')) return { lines: [], body: text, hasFrontmatter: false }
  const end = text.indexOf('\n---', 4)
  if (end === -1) return { lines: [], body: text, hasFrontmatter: false }
  const lines = text.slice(4, end).split('\n')
  const body = text.slice(text.indexOf('\n', end + 1) + 1)
  return { lines, body, hasFrontmatter: true }
}

/**
 * Read a scalar frontmatter value, accepting `key: value`, `key: "value"` and
 * boolean spellings used by the shipped parser.
 * @param {string} value - raw scalar text.
 * @returns {string|boolean} normalized value.
 */
function scalar(value) {
  const trimmed = value.trim()
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1)
  return trimmed
}

/**
 * Parse SKILL.md text into the fields this manager edits plus the unknown lines
 * it must preserve untouched.
 * @param {string} raw - file contents.
 * @returns {{name: string, description: string, whenToUse: string, modelInvocable: boolean, userInvocable: boolean, body: string, extra: string[]}} skill.
 */
export function parseSkill(raw) {
  const { lines, body } = splitFrontmatter(raw)
  const values = new Map()
  const extra = []
  let currentManaged = null
  for (const line of lines) {
    const match = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line)
    if (match) {
      const key = match[1]
      if (MANAGED_KEYS.has(key)) {
        values.set(key, scalar(match[2]))
        currentManaged = key
        continue
      }
      currentManaged = null
      extra.push(line)
      continue
    }
    // Indented continuation belongs to whichever key preceded it.
    if (currentManaged !== null) {
      values.set(currentManaged, `${values.get(currentManaged)}\n${line.trim()}`.trim())
    } else {
      extra.push(line)
    }
  }
  return {
    name: String(values.get('name') ?? '').trim(),
    description: String(values.get('description') ?? '').trim(),
    whenToUse: values.has('whenToUse') ? String(values.get('whenToUse')).trim() : '',
    modelInvocable: values.get('disable-model-invocation') !== true,
    userInvocable: values.get('user-invocable') !== false,
    body: body.replace(/^\n+/, '').trimEnd(),
    extra,
  }
}

/**
 * Serialize one skill back to SKILL.md text.
 * @param {object} skill - parsed skill with edits applied.
 * @returns {string} file contents ending with exactly one newline.
 */
export function renderSkill(skill) {
  const lines = [
    '---',
    `name: ${JSON.stringify(String(skill.name))}`,
    `description: ${JSON.stringify(String(skill.description))}`,
  ]
  if (skill.whenToUse) lines.push(`whenToUse: ${JSON.stringify(String(skill.whenToUse))}`)
  if (skill.modelInvocable === false) lines.push('disable-model-invocation: true')
  if (skill.userInvocable === false) lines.push('user-invocable: false')
  for (const line of skill.extra ?? []) lines.push(line)
  lines.push('---', '', String(skill.body ?? '').trimEnd(), '')
  return lines.join('\n')
}

/**
 * Detect credential-shaped text.
 * @param {string} text - candidate body or description.
 * @returns {boolean} true when a known credential shape matches.
 */
export function containsSecret(text) {
  const value = String(text ?? '')
  return SECRET_PATTERNS.some(pattern => pattern.test(value))
}

/**
 * Candidate skill roots, mirroring the shipped provider's ranking.
 * @param {string} cwd - project directory used for the project-scoped roots.
 * @returns {Array<{id: string, path: string, scope: string, writable: boolean}>} roots.
 */
export function skillRoots(cwd) {
  const home = homedir()
  const project = resolve(cwd || process.cwd())
  return [
    { id: 'project-dsh', path: join(project, '.dsh', 'skills'), scope: 'project', writable: true },
    { id: 'project-agents', path: join(project, '.agents', 'skills'), scope: 'project', writable: true },
    { id: 'user-dsh', path: join(home, '.dsh', 'skills'), scope: 'global', writable: true },
    { id: 'user-agents', path: join(home, '.agents', 'skills'), scope: 'global', writable: true },
  ]
}

/**
 * Resolve a skill directory inside one allowlisted root, refusing traversal.
 * @param {Array<object>} roots - result of {@link skillRoots}.
 * @param {string} rootId - requested root id.
 * @param {string} skillName - kebab-case skill name.
 * @returns {{root: object, dir: string}} resolved location.
 * @throws {Error} when the root is unknown or the name is unsafe.
 */
export function resolveTarget(roots, rootId, skillName) {
  const root = roots.find(entry => entry.id === rootId)
  if (!root) throw new Error(`unknown-root: ${String(rootId)}`)
  if (!root.writable) throw new Error(`read-only-root: ${root.id}`)
  const safe = String(skillName ?? '')
  if (!NAME_RE.test(safe) || safe.length > LIMITS.nameBytes) throw new Error(`invalid-name: ${safe}`)
  const dir = resolve(root.path, safe)
  if (dir !== join(root.path, safe) || !dir.startsWith(root.path + sep)) {
    throw new Error('path-escape')
  }
  return { root, dir }
}

/**
 * List the skills of one root without loading the shipped registry.
 * @param {object} root - one entry of {@link skillRoots}.
 * @returns {Promise<Array<object>>} skill summaries.
 */
async function listRoot(root) {
  let entries
  try {
    entries = await readdir(root.path, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    return []
  }
  const out = []
  for (const entry of entries) {
    try {
      if (entry.isDirectory()) {
        const file = join(root.path, entry.name, 'SKILL.md')
        const info = await stat(file)
        if (!info.isFile()) continue
        const parsed = parseSkill(await readFile(file, 'utf8'))
        out.push({
          root: root.id,
          scope: root.scope,
          writable: root.writable,
          dirName: entry.name,
          name: parsed.name || entry.name,
          description: parsed.description,
          whenToUse: parsed.whenToUse,
          modelInvocable: parsed.modelInvocable,
          userInvocable: parsed.userInvocable,
          bodyBytes: Buffer.byteLength(parsed.body, 'utf8'),
          path: file,
        })
      } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'SKILL.md') {
        const file = join(root.path, entry.name)
        const parsed = parseSkill(await readFile(file, 'utf8'))
        out.push({
          root: root.id,
          scope: root.scope,
          writable: root.writable,
          dirName: entry.name.slice(0, -3),
          name: parsed.name || entry.name.slice(0, -3),
          description: parsed.description,
          whenToUse: parsed.whenToUse,
          modelInvocable: parsed.modelInvocable,
          userInvocable: parsed.userInvocable,
          bodyBytes: Buffer.byteLength(parsed.body, 'utf8'),
          path: file,
          flat: true,
        })
      }
    } catch {
      // One unreadable entry must not hide the rest of the catalog.
    }
  }
  return out
}

/**
 * Validate the editable fields of a skill before it reaches disk.
 * @param {object} input - client payload.
 * @returns {{name: string, description: string, whenToUse: string, body: string}} normalized fields.
 * @throws {Error} with a stable `code:` prefix the UI localizes.
 */
export function validateSkill(input) {
  const name = String(input?.name ?? '').trim()
  const description = String(input?.description ?? '').trim()
  const whenToUse = String(input?.whenToUse ?? '').trim()
  const body = String(input?.body ?? '')
  if (!NAME_RE.test(name)) throw new Error('invalid-name')
  if (name.length > LIMITS.nameBytes) throw new Error('name-too-long')
  if (description === '') throw new Error('missing-description')
  if (description.length > LIMITS.descriptionChars) throw new Error('description-too-long')
  if (whenToUse.length > LIMITS.whenToUseChars) throw new Error('when-too-long')
  if (body.trim() === '') throw new Error('missing-body')
  if (Buffer.byteLength(body, 'utf8') > LIMITS.bodyBytes) throw new Error('body-too-large')
  return { name, description, whenToUse, body }
}

/** Host-side API surface mounted as the `skillsAdmin` RPC namespace. */
class SkillsAdminApi {
  /** @param {import('@deepseek-ai/cordis').Context} ctx - owning Host context. */
  constructor(ctx) {
    this.ctx = ctx
    this.name = SERVICE
    this.typertRemote = Object.freeze({ service: this, serviceKey: SERVICE, namespace: NAMESPACE })
  }

  /**
   * Full catalog plus the roots the UI may write into.
   * @param {{cwd?: string}} [input] - optional project directory override.
   * @returns {Promise<object>} state payload.
   */
  async state(input) {
    const roots = skillRoots(input?.cwd)
    const groups = await Promise.all(roots.map(async (root) => ({ root, skills: await listRoot(root) })))
    const skills = groups.flatMap(group => group.skills)
    return {
      ok: true,
      value: {
        cwd: resolve(input?.cwd || process.cwd()),
        roots: roots.map(root => ({ id: root.id, path: root.path, scope: root.scope, writable: root.writable })),
        skills: skills.sort((a, b) => a.name.localeCompare(b.name)),
        limits: LIMITS,
        generatedAt: new Date().toISOString(),
      },
    }
  }

  /**
   * Read one skill as raw markdown for the editor and the preview.
   * @param {{root: string, name: string}} input - location.
   * @returns {Promise<object>} `{ok, value}` or `{ok:false, error}`.
   */
  async read(input) {
    try {
      const roots = skillRoots(input?.cwd)
      const { dir } = resolveTarget(roots, input?.root, input?.name)
      const raw = await readFile(join(dir, 'SKILL.md'), 'utf8')
      return { ok: true, value: { ...parseSkill(raw), raw } }
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Create or update one skill file atomically.
   * @param {object} input - `{root,name,description,whenToUse,body,modelInvocable,userInvocable,allowSecrets,originalName}`.
   * @returns {Promise<object>} fresh state on success.
   */
  async save(input) {
    try {
      const roots = skillRoots(input?.cwd)
      const fields = validateSkill(input)
      if (!input?.allowSecrets && (containsSecret(fields.body) || containsSecret(fields.description))) {
        return { ok: false, error: { code: 'secret-detected', message: 'credential-shaped text' } }
      }
      if (input?.originalName && input.originalName !== fields.name) {
        // Rename: remove the previous directory only inside the same root.
        const previous = resolveTarget(roots, input.root, input.originalName)
        await rm(previous.dir, { recursive: true, force: true })
      }
      const { dir } = resolveTarget(roots, input?.root, fields.name)
      await mkdir(dir, { recursive: true })
      const target = join(dir, 'SKILL.md')
      const extra = await existingExtra(target)
      const text = renderSkill({
        ...fields,
        extra,
        modelInvocable: input?.modelInvocable !== false,
        userInvocable: input?.userInvocable !== false,
      })
      await atomicWrite(target, text)
      return this.state({ cwd: input?.cwd })
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Import one Markdown bundle (2…100+ skills) into a writable skill root.
   *
   * Preview (`dryRun`) never writes. A real import uses the same validated write
   * path as `save`, honours the duplicate policy, and reports per-item outcomes.
   * @param {{text: string, root?: string, category?: string, duplicatePolicy?: 'skip'|'rename'|'replace', cwd?: string, dryRun?: boolean, allowSecrets?: boolean}} input - bundle and policy.
   * @returns {Promise<object>} preview or import report.
   */
  async importBundle(input) {
    try {
      const text = String(input?.text ?? '')
      if (text.trim() === '') return { ok: false, error: { code: 'empty-bundle', message: 'empty bundle' } }
      if (text.length > 2_000_000) return { ok: false, error: { code: 'bundle-too-large', message: 'bundle is larger than 2 MB' } }
      const parsed = parseSkillBundle(text, { category: input?.category })
      if (parsed.skills.length === 0) {
        return { ok: false, error: { code: 'no-skills', message: parsed.errors[0]?.reason ?? 'no skills found' } }
      }

      const roots = skillRoots(input?.cwd)
      const targetRoot = roots.find(root => root.id === input?.root && root.writable) ?? roots.find(root => root.writable)
      if (!targetRoot) return { ok: false, error: { code: 'root-not-writable', message: 'no writable skill root' } }

      const existing = await existingNames(targetRoot.path)
      const duplicates = duplicatesInBundle(parsed.skills)
      const policy = ['skip', 'rename', 'replace'].includes(input?.duplicatePolicy) ? input.duplicatePolicy : 'skip'
      const preview = []
      const planned = new Set()

      parsed.skills.forEach((skill, index) => {
        const inBundle = (duplicates.get(skill.name.toLowerCase()) ?? []).length > 1
        const clash = existing.has(skill.name.toLowerCase())
        const taken = planned.has(skill.name.toLowerCase())
        let action = 'create'
        let finalName = skill.name
        if (clash || inBundle || taken) {
          if (policy === 'skip') action = 'skip'
          else if (policy === 'replace') action = clash || taken ? 'replace' : 'skip'
          else {
            let suffix = 2
            while (planned.has(`${skill.name}-${suffix}`) || existing.has(`${skill.name}-${suffix}`)) suffix += 1
            finalName = `${skill.name}-${suffix}`
            action = 'rename'
          }
        }
        planned.add(finalName.toLowerCase())
        const invalid = !isSafeName(finalName)
        preview.push({ index, name: skill.name, finalName, title: skill.title, description: skill.description, category: skill.category, action: invalid ? 'invalid' : action, format: parsed.format })
      })

      if (input?.dryRun === true) {
        return { ok: true, value: { preview, format: parsed.format, errors: parsed.errors, root: targetRoot.id } }
      }

      const report = { imported: 0, skipped: 0, failed: 0, items: [], errors: parsed.errors }
      for (const item of preview) {
        const skill = parsed.skills[item.index]
        if (item.action === 'skip') { report.skipped += 1; report.items.push({ ...item, status: 'skipped' }); continue }
        if (item.action === 'invalid') { report.failed += 1; report.items.push({ ...item, status: 'invalid' }); continue }
        try {
          const fields = validateSkill({ name: item.finalName, description: skill.description, body: skill.body })
          if (!input?.allowSecrets && (containsSecret(fields.body) || containsSecret(fields.description))) {
            report.failed += 1
            report.items.push({ ...item, status: 'secret' })
            continue
          }
          const { dir } = resolveTarget(roots, targetRoot.id, fields.name)
          await mkdir(dir, { recursive: true })
          await atomicWrite(join(dir, 'SKILL.md'), renderSkill({ ...fields, extra: [], modelInvocable: true, userInvocable: true }))
          report.imported += 1
          report.items.push({ ...item, status: 'imported' })
        } catch (error) {
          report.failed += 1
          report.items.push({ ...item, status: 'failed', message: messageOf(error) })
        }
      }
      const state = await this.state({ cwd: input?.cwd })
      return { ok: true, value: { report, state, root: targetRoot.id } }
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Export skills as one Markdown bundle (format B) that imports back losslessly.
   * @param {{cwd?: string, names?: string[], root?: string}} input - selection.
   * @returns {Promise<object>} `{ text, count, filename }`.
   */
  async exportBundle(input) {
    try {
      const state = await this.state({ cwd: input?.cwd })
      const all = state.value.skills ?? []
      const wanted = Array.isArray(input?.names) && input.names.length > 0
        ? all.filter(skill => input.names.includes(skill.name))
        : all.filter(skill => input?.root === undefined || skill.root === input.root)
      const chunks = [`<!-- Alex Harness skills bundle: ${wanted.length} -->`, '']
      for (const skill of wanted) {
        const read = await this.read({ root: skill.root, name: skill.name, cwd: input?.cwd })
        if (!read.ok) continue
        const value = read.value
        chunks.push(`<!-- SKILL: ${skill.name} -->`)
        chunks.push('---')
        chunks.push(`name: ${skill.name}`)
        chunks.push(`description: ${String(value.description ?? '').replace(/\r?\n/g, ' ')}`)
        if (skill.category) chunks.push(`category: ${skill.category}`)
        chunks.push('---')
        chunks.push(String(value.body ?? '').trim())
        chunks.push('')
      }
      return {
        ok: true,
        value: { text: chunks.join('\n'), count: wanted.length, filename: `alex-harness-skills-${new Date().toISOString().slice(0, 10)}.md` },
      }
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }
  /**
   * Delete one skill directory (or flat file) inside a writable root.
   * @param {{root: string, name: string, cwd?: string}} input - location.
   * @returns {Promise<object>} fresh state on success.
   */
  async removeSkill(input) {
    try {
      const roots = skillRoots(input?.cwd)
      const { dir } = resolveTarget(roots, input?.root, input?.name)
      await rm(dir, { recursive: true, force: true })
      await rm(`${dir}.md`, { force: true })
      return this.state({ cwd: input?.cwd })
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Copy one skill under a new name inside the same root.
   * @param {{root: string, name: string, newName: string, cwd?: string}} input - location and target name.
   * @returns {Promise<object>} fresh state on success.
   */
  async duplicate(input) {
    try {
      const roots = skillRoots(input?.cwd)
      const source = resolveTarget(roots, input?.root, input?.name)
      const target = resolveTarget(roots, input?.root, input?.newName)
      const raw = await readFile(join(source.dir, 'SKILL.md'), 'utf8')
      const parsed = parseSkill(raw)
      await mkdir(target.dir, { recursive: true })
      await atomicWrite(join(target.dir, 'SKILL.md'), renderSkill({ ...parsed, name: String(input.newName) }))
      return this.state({ cwd: input?.cwd })
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Import SKILL.md text (paste or file contents) into a writable root.
   * @param {{root: string, text: string, allowSecrets?: boolean, cwd?: string}} input - payload.
   * @returns {Promise<object>} fresh state on success.
   */
  async importSkill(input) {
    try {
      const raw = String(input?.text ?? '')
      if (raw.trim() === '') return { ok: false, error: { code: 'empty-import', message: 'no content' } }
      const parsed = parseSkill(raw)
      const fields = validateSkill({ ...parsed, body: parsed.body })
      if (!input?.allowSecrets && containsSecret(raw)) {
        return { ok: false, error: { code: 'secret-detected', message: 'credential-shaped text' } }
      }
      const roots = skillRoots(input?.cwd)
      const { dir } = resolveTarget(roots, input?.root, fields.name)
      await mkdir(dir, { recursive: true })
      await atomicWrite(join(dir, 'SKILL.md'), renderSkill({ ...parsed, ...fields }))
      return this.state({ cwd: input?.cwd })
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }

  /**
   * Export one skill as markdown text for download or copy.
   * @param {{root: string, name: string, cwd?: string}} input - location.
   * @returns {Promise<object>} `{ok, value:{text, filename}}`.
   */
  async exportSkill(input) {
    try {
      const roots = skillRoots(input?.cwd)
      const { dir } = resolveTarget(roots, input?.root, input?.name)
      const text = await readFile(join(dir, 'SKILL.md'), 'utf8')
      return { ok: true, value: { text, filename: `${String(input.name)}.SKILL.md` } }
    } catch (error) {
      return { ok: false, error: { code: codeOf(error), message: messageOf(error) } }
    }
  }
}

/** Preserve unknown frontmatter keys of an existing file on update. */
async function existingExtra(file) {
  try {
    return parseSkill(await readFile(file, 'utf8')).extra
  } catch {
    return []
  }
}

/** Atomic file replace so the filesystem watcher never observes a partial file. */
async function atomicWrite(file, text) {
  await mkdir(dirname(file), { recursive: true })
  const temporary = `${file}.tmp-${process.pid}`
  await writeFile(temporary, text, 'utf8')
  await rename(temporary, file)
}

/** Stable machine code for the client to localize. */
function codeOf(error) {
  const message = messageOf(error)
  const match = /^(invalid-name|missing-description|description-too-long|when-too-long|missing-body|body-too-large|name-too-long|unknown-root|read-only-root|path-escape|secret-detected|empty-import)/.exec(message)
  return match ? match[1] : 'internal'
}

/** Human-readable error message. */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Mount the Host half: one RPC namespace, no model-facing tool and no command.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 */
export function apply(ctx) {
  const api = new SkillsAdminApi(ctx)
  ctx.effect(() => ctx.provide(SERVICE, api), 'skills-manager: remote service')
  ctx.effect(() => ctx.typert.register({
    package: '@local/dsh-skills-manager',
    face: 'host',
    schemas: [],
    invocations: CONTRACT,
    model: { services: [], events: [], objects: [] },
  }), 'skills-manager: remote contract')
}
