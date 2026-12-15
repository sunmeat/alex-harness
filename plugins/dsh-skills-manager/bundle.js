/**
 * Markdown skill bundle parser.
 *
 * Accepts four shapes and never guesses across code fences or arbitrary `---`:
 *
 * A/C. one or more `---` YAML frontmatter blocks (single SKILL.md, or several
 *      documents concatenated);
 * B.   `<!-- SKILL: name -->` section markers;
 * D.   `## Навичка: name` / `## Skill: name` headings.
 *
 * The parser is pure: it never touches the filesystem and never executes
 * anything from the input.
 *
 * @module @local/dsh-skills-manager/bundle
 */

/** Fence-aware line splitter state. */
function* linesWithFence(text) {
  let fence = null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
    const match = /^\s*(```+|~~~+)/.exec(line)
    if (match) {
      if (fence === null) fence = match[1][0]
      else if (match[1][0] === fence) fence = null
    }
    yield { line, inFence: fence !== null }
  }
}

/** Parse a minimal YAML frontmatter block into flat fields. */
function parseFrontmatter(lines) {
  const fields = {}
  for (const line of lines) {
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line.trim())
    if (!match) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    fields[match[1].toLowerCase()] = value
  }
  return fields
}

/** First markdown heading as a fallback title. */
function headingOf(body) {
  const match = /^#{1,3}\s+(.+)$/m.exec(body)
  return match ? match[1].trim() : ''
}

/** First meaningful line of the body, used when frontmatter omits a description. */
function firstLineOf(body) {
  for (const line of String(body ?? '').split(/\r?\n/)) {
    const text = line.replace(/^#+\s*/, '').trim()
    if (text !== '') return text.slice(0, 160)
  }
  return ''
}

/** Slug safe for a directory inside a skill root. */
export function slugOf(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

/** Windows reserved device names cannot be directory names. */
export function isReservedName(name) {
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)
}

/** Reject path traversal and absolute paths before any write. */
export function isSafeName(name) {
  const value = String(name ?? '').trim()
  if (value === '' || value === '.' || value === '..') return false
  if (value.includes('/') || value.includes('\\') || value.includes(':')) return false
  if (/^[a-z]:/i.test(value)) return false
  if (isReservedName(value)) return false
  return true
}

/**
 * Split a bundle into raw sections.
 * @param {string} text - file contents.
 * @returns {{format: string, sections: Array<{name?: string, frontmatter: object, body: string}>}} raw split.
 */
export function splitBundle(text) {
  const source = String(text ?? '')
  const sections = []

  // B: explicit markers take precedence — they are unambiguous.
  if (/<!--\s*SKILL:\s*[^>]+-->/i.test(source)) {
    const parts = source.split(/<!--\s*SKILL:\s*([^>]+?)\s*-->/i)
    for (let index = 1; index < parts.length; index += 2) {
      const name = parts[index].trim()
      let chunk = parts[index + 1] ?? ''
      let frontmatter = {}
      const match = /^\s*---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(chunk)
      if (match) {
        frontmatter = parseFrontmatter(match[1].split(/\r?\n/))
        chunk = chunk.slice(match[0].length)
      }
      sections.push({ name: frontmatter.name || name, frontmatter, body: chunk.trim() })
    }
    return { format: 'markers', sections }
  }

  // D: level-two headings.
  if (/^##\s+(Навичка|Skill)\s*:/im.test(source)) {
    const regex = /^##\s+(?:Навичка|Skill)\s*:\s*(.+)$/gim
    const matches = [...source.matchAll(regex)]
    for (let index = 0; index < matches.length; index += 1) {
      const match = matches[index]
      const start = match.index + match[0].length
      const end = index + 1 < matches.length ? matches[index + 1].index : source.length
      const chunk = source.slice(start, end)
      let frontmatter = {}
      let body = chunk
      const fm = /^\s*---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(chunk)
      if (fm) {
        frontmatter = parseFrontmatter(fm[1].split(/\r?\n/))
        body = chunk.slice(fm[0].length)
      }
      sections.push({ name: match[1].trim(), frontmatter, body: body.trim() })
    }
    return { format: 'headings', sections }
  }

  // A/C: frontmatter documents; only outside code fences.
  const documents = []
  let current = null
  let collectingFrontmatter = false
  let frontmatterLines = []
  let bodyLines = []

  const all = [...linesWithFence(source)]
  for (let index = 0; index < all.length; index += 1) {
    const { line, inFence } = all[index]
    if (!inFence && /^---\s*$/.test(line)) {
      if (current === null && !collectingFrontmatter) {
        collectingFrontmatter = true
        frontmatterLines = []
        continue
      }
      if (collectingFrontmatter) {
        collectingFrontmatter = false
        current = { frontmatter: parseFrontmatter(frontmatterLines), lines: [] }
        continue
      }
      // A new document starts only when the next line looks like YAML and a
      // closing fence follows; otherwise this dash line is a horizontal rule
      // inside the body and must stay there.
      const after = all[index + 1]
      const looksLikeFrontmatter = Boolean(after) && !after.inFence && /^[A-Za-z_][\w-]*\s*:/.test(after.line)
      const hasClosing = looksLikeFrontmatter && all.slice(index + 1).some(entry => !entry.inFence && /^---\s*$/.test(entry.line))
      if (hasClosing && current.lines.some(entry => entry.trim() !== '')) {
        documents.push(current)
        current = null
        collectingFrontmatter = true
        frontmatterLines = []
        continue
      }
    }
    if (collectingFrontmatter) {
      frontmatterLines.push(line)
      continue
    }
    if (current !== null) current.lines.push(line)
    else if (line.trim() !== '') bodyLines.push(line)
  }
  if (current !== null) documents.push(current)
  if (documents.length === 0) {
    return { format: 'plain', sections: [{ frontmatter: {}, body: bodyLines.join('\n').trim() }] }
  }
  for (const document of documents) {
    sections.push({
      name: document.frontmatter.name || '',
      frontmatter: document.frontmatter,
      body: document.lines.join('\n').trim(),
    })
  }
  return { format: documents.length > 1 ? 'multi-frontmatter' : 'frontmatter', sections }
}

/**
 * Parse and normalize a bundle into importable skills.
 * @param {string} text - file contents (BOM allowed).
 * @param {{category?: string}} [options] - defaults.
 * @returns {{format: string, skills: Array<object>, errors: Array<{index: number, reason: string}>}} parsed bundle.
 */
export function parseSkillBundle(text, options = {}) {
  const source = String(text ?? '').replace(/^\uFEFF/, '')
  const { format, sections } = splitBundle(source)
  const skills = []
  const errors = []

  sections.forEach((section, index) => {
    const name = String(section.name || headingOf(section.body) || '').trim()
    const slug = slugOf(name)
    if (slug === '' || !isSafeName(slug)) {
      errors.push({ index, reason: 'missing-or-invalid-name' })
      return
    }
    const body = String(section.body ?? '').trim()
    if (body === '') {
      errors.push({ index, reason: 'empty-body' })
      return
    }
    skills.push({
      name: slug,
      title: name,
      description: String(section.frontmatter.description ?? '').trim() || firstLineOf(body),
      category: String(section.frontmatter.category ?? options.category ?? '').trim(),
      body,
      format,
    })
  })

  return { format, skills, errors }
}

/**
 * Detect duplicate names inside one bundle (case-insensitive, Windows-safe).
 * @param {Array<{name: string}>} skills - parsed skills.
 * @returns {Map<string, number[]>} lowercased name to positions.
 */
export function duplicatesInBundle(skills) {
  const seen = new Map()
  skills.forEach((skill, index) => {
    const key = skill.name.toLowerCase()
    const list = seen.get(key) ?? []
    list.push(index)
    seen.set(key, list)
  })
  return seen
}
