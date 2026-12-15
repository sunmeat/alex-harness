/**
 * Client half of @local/dsh-quick-links (SanyaGPT).
 *
 * A personal link board: the seeded links are the user's own sites, and the
 * page lets them add, rename, reorder, recolour, categorise and delete any
 * entry. Everything is a local preference stored under one versioned key.
 *
 * ## Safety
 *
 * A link can only be `http:` or `https:` with no embedded credentials. The
 * plugin never builds a shell command and never calls a privileged IPC bridge:
 * an `<a target="_blank">` reaches the shell's `setWindowOpenHandler`, which the
 * Electron main process already routes to `shell.openExternal` for exactly that
 * shape of URL (`lib/main.js:12196-12198`). Anything else is refused in the UI
 * before a click can happen.
 *
 * @module @local/dsh-quick-links/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-quick-links',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo } = React

    const NS = 'sanyaLinks'
    const STORAGE_KEY = 'dsh.sanya.links.v1'

    /** Seed board: the owner's sites and dashboards. */
    const SEED = Object.freeze([
      { id: 'github', title: 'GitHub', url: 'https://github.com', icon: 'github', category: 'code', pinned: true },
      { id: 'mdn', title: 'MDN Web Docs', url: 'https://developer.mozilla.org', icon: 'globe', category: 'personal', pinned: true },
      { id: 'web-dev', title: 'web.dev', url: 'https://web.dev', icon: 'book', category: 'teaching', pinned: true },
      { id: 'typescript-docs', title: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/', icon: 'bars', category: 'teaching', pinned: false },
      { id: 'stackoverflow', title: 'Stack Overflow', url: 'https://stackoverflow.com', icon: 'map', category: 'personal', pinned: false },
      { id: 'deploy', title: 'Deploy.com', url: 'https://deploy.com', icon: 'spark', category: 'ai', pinned: true },
      { id: 'vercel', title: 'Vercel', url: 'https://vercel.com/dashboard', icon: 'cloud', category: 'code', pinned: false },
      { id: 'gists', title: 'GitHub Gists', url: 'https://gist.github.com', icon: 'code', category: 'code', pinned: false },
    ])

    /** Seed links added after the first release; merged once into stored boards. */
    const LATE_SEEDS = Object.freeze(['typescript-docs'])

    /** Category ids and their labels live in the dictionaries. */
    const CATEGORIES = Object.freeze(['all', 'code', 'teaching', 'personal', 'ai', 'other'])

    /** Icon ids and their SVG path data (24×24, stroke). */
    const ICONS = Object.freeze({
      github: 'M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.3 3.3 5.2 3.6 5.2 3.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 3.8 10c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V20',
      globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0 0c2.5-2.4 4-5.6 4-9s-1.5-6.6-4-9c-2.5 2.4-4 5.6-4 9s1.5 6.6 4 9zM3.5 9h17M3.5 15h17',
      book: 'M4 5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5zm11-2v5h5',
      map: 'M9 4 3 6v15l6-2 6 2 6-2V4l-6 2-6-2zm0 0v15m6-13v15',
      spark: 'M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z',
      cloud: 'M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5-1.5A3.5 3.5 0 0 1 18 18H7z',
      code: 'M8 6l-5 6 5 6m8-12 5 6-5 6',
      bars: 'M4 19V9m5 10V5m5 14v-7m5 7V7',
      link: 'M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1m-1 8a5 5 0 0 1-7 0 5 5 0 0 1 0-7l2-2a5 5 0 0 1 7 0',
    })

    /**
     * Accept only an absolute http(s) URL without credentials. Everything else
     * (javascript:, file:, data:, user:pass@) is refused, so a stored or pasted
     * link can never reach a privileged handler.
     * @param {unknown} value - candidate URL.
     * @returns {string|null} normalized href, or null when unsafe.
     */
    function safeUrl(value) {
      const text = String(value ?? '').trim()
      if (text === '') return null
      let parsed
      try {
        parsed = new URL(text)
      } catch {
        return null
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
      if (parsed.username !== '' || parsed.password !== '') return null
      return parsed.toString()
    }

    /** New link id. */
    function newId() {
      return `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    }

    /**
     * Normalize a stored document: drop unsafe URLs, fill defaults, keep order.
     * @param {unknown} raw - parsed storage.
     * @returns {{version: number, links: object[]}} usable document.
     */
    function normalize(raw) {
      const links = Array.isArray(raw?.links) ? raw.links : null
      const source = links ?? SEED
      const out = []
      for (const entry of source) {
        const url = safeUrl(entry && entry.url)
        if (url === null) continue
        out.push({
          id: typeof entry.id === 'string' && entry.id !== '' ? entry.id : newId(),
          title: String(entry.title ?? url).slice(0, 120),
          url,
          icon: ICONS[entry.icon] ? entry.icon : 'link',
          category: CATEGORIES.includes(entry.category) && entry.category !== 'all' ? entry.category : 'other',
          pinned: entry.pinned === true,
        })
      }
      const removedSeeds = Array.isArray(raw?.removedSeeds) ? raw.removedSeeds.filter(id => typeof id === 'string').slice(0, 50) : []
      return { version: 1, links: out, removedSeeds }
    }

    /** Read the board; a corrupt or private-mode storage yields the seed. */
    function readBoard() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY)
        const base = normalize(stored === null ? {} : JSON.parse(stored))
        const merged = withLateSeeds(base)
        if (merged !== base) writeBoard(merged)
        return merged
      } catch {
        return normalize({})
      }
    }

    /**
     * Merge seed links added in a later release into an existing board.
     *
     * A stored board is the user's own document: entries they edited or deleted
     * must not come back, so a late seed is added only when the board has never
     * contained that id and the user has not recorded a deletion. The merged
     * document is written back once, which keeps the operation idempotent.
     * @param {object} board - normalized board.
     * @returns {object} the same board, possibly with the late seeds appended.
     */
    function withLateSeeds(board) {
      const present = new Set(board.links.map(link => link.id))
      const removed = Array.isArray(board.removedSeeds) ? new Set(board.removedSeeds) : new Set()
      const missing = SEED.filter(entry => LATE_SEEDS.includes(entry.id) && !present.has(entry.id) && !removed.has(entry.id))
      if (missing.length === 0) return board
      return { ...board, links: [...board.links, ...missing.map(entry => ({ ...entry }))] }
    }

    /** Persist the board. */
    function writeBoard(board) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(board))
      } catch {
        // Private mode: the in-memory board still works for this page.
      }
    }

    const UK = {
      panel: 'Швидкий доступ', title: 'Швидкий доступ', subtitle: 'Особисті посилання: сайти, дашборди, репозиторії. Відкриваються у системному браузері.',
      search: 'Пошук посилань', add: 'Додати посилання', edit: 'Редагувати', remove: 'Видалити', pin: 'Закріпити', unpin: 'Відкріпити',
      save: 'Зберегти', cancel: 'Скасувати', titleField: 'Назва', urlField: 'Адреса (https://…)', iconField: 'Іконка', categoryField: 'Категорія',
      invalidUrl: 'Дозволені лише адреси http:// або https:// без логіну й пароля',
      empty: 'Посилань немає', emptyHint: 'Додайте перше посилання кнопкою вище.',
      categories: { all: 'Усі', code: 'Код', teaching: 'Викладання', personal: 'Особисте', ai: 'AI', other: 'Інше' },
      icons: { github: 'GitHub', globe: 'Сайт', book: 'Навчання', map: 'Карта', spark: 'AI', cloud: 'Хмара', code: 'Код', link: 'Посилання' },
      pinned: 'Закріплені', others: 'Інші', count: 'посилань', open: 'Відкрити', menu: 'Дії',
      'menu.edit': 'Редагувати', 'menu.pin': 'Закріпити', 'menu.unpin': 'Відкріпити', 'menu.copy': 'Копіювати посилання', 'menu.remove': 'Видалити',
    }

    const EN = {
      panel: 'Quick access', title: 'Quick access', subtitle: 'Personal links: sites, dashboards, repositories. Opened in the system browser.',
      search: 'Search links', add: 'Add link', edit: 'Edit', remove: 'Delete', pin: 'Pin', unpin: 'Unpin',
      save: 'Save', cancel: 'Cancel', titleField: 'Title', urlField: 'Address (https://…)', iconField: 'Icon', categoryField: 'Category',
      invalidUrl: 'Only http:// or https:// addresses without credentials are allowed',
      empty: 'No links yet', emptyHint: 'Add the first link with the button above.',
      categories: { all: 'All', code: 'Code', teaching: 'Teaching', personal: 'Personal', ai: 'AI', other: 'Other' },
      icons: { github: 'GitHub', globe: 'Site', book: 'Learning', map: 'Map', spark: 'AI', cloud: 'Cloud', code: 'Code', link: 'Link' },
      pinned: 'Pinned', others: 'Others', count: 'links', open: 'Open', menu: 'Actions',
      'menu.edit': 'Edit', 'menu.pin': 'Pin', 'menu.unpin': 'Unpin', 'menu.copy': 'Copy link', 'menu.remove': 'Delete',
    }

    const RU = {
      panel: 'Быстрый доступ', title: 'Быстрый доступ', subtitle: 'Личные ссылки: сайты, дашборды, репозитории. Открываются в системном браузере.',
      search: 'Поиск ссылок', add: 'Добавить ссылку', edit: 'Редактировать', remove: 'Удалить', pin: 'Закрепить', unpin: 'Открепить',
      save: 'Сохранить', cancel: 'Отмена', titleField: 'Название', urlField: 'Адрес (https://…)', iconField: 'Иконка', categoryField: 'Категория',
      invalidUrl: 'Разрешены только адреса http:// или https:// без логина и пароля',
      empty: 'Ссылок нет', emptyHint: 'Добавьте первую ссылку кнопкой выше.',
      categories: { all: 'Все', code: 'Код', teaching: 'Преподавание', personal: 'Личное', ai: 'AI', other: 'Другое' },
      icons: { github: 'GitHub', globe: 'Сайт', book: 'Обучение', map: 'Карта', spark: 'AI', cloud: 'Облако', code: 'Код', link: 'Ссылка' },
      pinned: 'Закреплённые', others: 'Другие', count: 'ссылок', open: 'Открыть', menu: 'Действия',
      'menu.edit': 'Редактировать', 'menu.pin': 'Закрепить', 'menu.unpin': 'Открепить', 'menu.copy': 'Копировать ссылку', 'menu.remove': 'Удалить',
    }

    const T = {
      bg: 'var(--dsw-alias-bg-base)', layer1: 'var(--dsw-alias-bg-layer-1)', layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)', border2: 'var(--dsw-alias-border-l2)',
      text: 'var(--dsw-alias-label-primary)', muted: 'var(--dsw-alias-label-secondary)',
      accent: 'var(--dsw-alias-brand-primary)',
    }

    /** One link glyph. */
    function Icon(props) {
      const size = props.size ?? 18
      const path = ICONS[props.name] ?? ICONS.link
      const filled = props.name === 'github' || props.name === 'spark'
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', style: { flex: 'none' } },
        h('path', {
          d: path,
          fill: filled && props.name === 'spark' ? 'currentColor' : 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }))
    }

    /**
     * Flatten a nested dictionary into dotted keys.
     *
     * `ctx.locale.register` takes a flat `Record<string, string>`; a nested
     * object such as `categorories: { all: '…' }` is stored as one value and
     * `t('categories.all')` then misses, which is exactly why the UI showed the
     * raw key `categories.all`. Flattening at the registration boundary keeps the
     * dictionaries readable and the lookups correct.
     * @param {object} source - nested dictionary.
     * @param {string} [prefix] - key prefix.
     * @returns {Record<string,string>} flat dictionary.
     */
    function flatten(source, prefix = '') {
      const out = {}
      for (const [key, value] of Object.entries(source)) {
        const path = prefix === '' ? key : `${prefix}.${key}`
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) Object.assign(out, flatten(value, path))
        else out[path] = String(value)
      }
      return out
    }

    return {
      inject: ['locale', 'slots'],
      __internals: { SEED, LATE_SEEDS, ICONS, CATEGORIES, safeUrl, normalize, readBoard, withLateSeeds, flatten },

      async apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const uk = ctx.locale.register(NS, 'uk', flatten(UK))
          const en = ctx.locale.register(NS, 'en', flatten(EN))
          const ru = ctx.locale.register(NS, 'ru', flatten(RU))
          return () => { uk(); en(); ru() }
        }, 'quick-links: dictionaries')

        function LinksPage() {
          const [board, setBoard] = useState(() => readBoard())
          const [query, setQuery] = useState('')
          const [category, setCategory] = useState('all')
          const [draft, setDraft] = useState(null)
          const [error, setError] = useState(null)
          const [menuFor, setMenuFor] = useState(null)
          const [dragId, setDragId] = useState(null)

          /** Compact address shown under the title. */
          const shortUrl = (value) => {
            try {
              const parsed = new URL(value)
              const path = parsed.pathname === '/' ? '' : parsed.pathname
              return `${parsed.host}${path}`.replace(/\/$/, '')
            } catch {
              return value
            }
          }

          /** Copy one link to the clipboard. */
          const copyLink = async (link) => {
            try {
              await navigator.clipboard.writeText(link.url)
            } catch {
              // Clipboard may be unavailable; the link stays visible for manual copy.
            }
          }

          const commit = (next) => {
            setBoard(next)
            writeBoard(next)
          }

          const filtered = useMemo(() => {
            const needle = query.trim().toLowerCase()
            return board.links.filter((link) => {
              if (category !== 'all' && link.category !== category) return false
              if (needle === '') return true
              return `${link.title} ${link.url}`.toLowerCase().includes(needle)
            })
          }, [board, query, category])

          const pinned = filtered.filter(link => link.pinned)
          const rest = filtered.filter(link => !link.pinned)

          const startAdd = () => {
            setError(null)
            setDraft({ id: '', title: '', url: '', icon: 'link', category: 'code', pinned: false })
          }

          const startEdit = (link) => {
            setError(null)
            setDraft({ ...link })
          }

          const save = () => {
            const url = safeUrl(draft.url)
            if (url === null) {
              setError(t('invalidUrl'))
              return
            }
            const entry = {
              id: draft.id === '' ? newId() : draft.id,
              title: (draft.title.trim() === '' ? url : draft.title.trim()).slice(0, 120),
              url,
              icon: ICONS[draft.icon] ? draft.icon : 'link',
              category: draft.category,
              pinned: draft.pinned === true,
            }
            const exists = board.links.some(link => link.id === entry.id)
            commit({
              version: 1,
              removedSeeds: board.removedSeeds ?? [],
              links: exists ? board.links.map(link => (link.id === entry.id ? entry : link)) : [...board.links, entry],
            })
            setDraft(null)
          }

          const remove = (link) => {
            const removedSeeds = Array.isArray(board.removedSeeds) ? board.removedSeeds : []
            commit({
              version: 1,
              links: board.links.filter(entry => entry.id !== link.id),
              removedSeeds: SEED.some(seed => seed.id === link.id) && !removedSeeds.includes(link.id) ? [...removedSeeds, link.id] : removedSeeds,
            })
          }

          const togglePin = (link) => {
            commit({ version: 1, links: board.links.map(entry => (entry.id === link.id ? { ...entry, pinned: !entry.pinned } : entry)) })
          }

          const move = (link, delta) => {
            const list = [...board.links]
            const index = list.findIndex(entry => entry.id === link.id)
            const target = index + delta
            if (index < 0 || target < 0 || target >= list.length) return
            const [moved] = list.splice(index, 1)
            list.splice(target, 0, moved)
            commit({ version: 1, links: list })
          }

          /** Drop handler: move the dragged link in front of the target one. */
          const moveBefore = (sourceId, targetId) => {
            const list = [...board.links]
            const from = list.findIndex(entry => entry.id === sourceId)
            const to = list.findIndex(entry => entry.id === targetId)
            if (from < 0 || to < 0 || from === to) return
            const [moved] = list.splice(from, 1)
            list.splice(to, 0, moved)
            commit({ version: 1, links: list })
          }

          const card = link => h('article', {
            key: link.id,
            draggable: true,
            onDragStart: () => setDragId(link.id),
            onDragOver: event => event.preventDefault(),
            onDrop: event => {
              event.preventDefault()
              if (dragId !== null && dragId !== link.id) moveBefore(dragId, link.id)
              setDragId(null)
            },
            onContextMenu: event => { event.preventDefault(); setMenuFor(menuFor === link.id ? null : link.id) },
            style: {
              position: 'relative',
              border: `1px solid ${dragId === link.id ? T.accent : T.border}`,
              borderRadius: 12, background: T.layer1,
              padding: 12, display: 'flex', flexDirection: 'column', gap: 6,
              cursor: 'pointer', transition: 'border-color 140ms ease, background 140ms ease',
            },
            onMouseEnter: event => { event.currentTarget.style.background = T.layer2 },
            onMouseLeave: event => { event.currentTarget.style.background = T.layer1 },
          },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
            h('span', { style: { color: T.accent, display: 'inline-flex', flex: 'none' } }, h(Icon, { name: link.icon })),
            h('a', {
              href: link.url,
              target: '_blank',
              rel: 'noreferrer noopener',
              title: link.url,
              onClick: event => event.stopPropagation(),
              style: { fontSize: 13.5, fontWeight: 600, color: T.text, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 auto' },
            }, link.title),
            link.pinned ? h('span', { title: t('pinned'), style: { width: 6, height: 6, borderRadius: 999, background: T.accent, flex: 'none' } }) : null,
            h('button', {
              type: 'button',
              'aria-label': t('menu'),
              'data-sanya-quiet': true,
              onClick: event => { event.stopPropagation(); setMenuFor(menuFor === link.id ? null : link.id) },
              style: { width: 22, height: 22, borderRadius: 6, border: 'none', background: 'transparent', color: T.muted, cursor: 'pointer', flex: 'none', lineHeight: 1 },
            }, '⋯')),
          h('div', { style: { fontSize: 11.5, color: T.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, shortUrl(link.url)),
          menuFor === link.id ? h('div', {
            role: 'menu',
            style: {
              position: 'absolute', right: 8, top: 34, zIndex: 40, minWidth: 168,
              background: T.layer2, border: `1px solid ${T.border2}`, borderRadius: 10,
              padding: 4, boxShadow: '0 12px 32px rgba(0,0,0,0.28)',
            },
          },
          [
            ['edit', () => { setMenuFor(null); startEdit(link) }],
            [link.pinned ? 'unpin' : 'pin', () => { setMenuFor(null); togglePin(link) }],
            ['copy', () => { setMenuFor(null); copyLink(link) }],
            ['remove', () => { setMenuFor(null); remove(link) }],
          ].map(([action, run]) => h('button', {
            key: action,
            type: 'button',
            role: 'menuitem',
            'data-sanya-quiet': true,
            onClick: event => { event.stopPropagation(); run() },
            style: {
              display: 'block', width: '100%', textAlign: 'left', padding: '6px 9px',
              borderRadius: 7, border: 'none', background: 'transparent',
              color: action === 'remove' ? 'var(--dsw-alias-state-error-primary)' : T.text,
              fontSize: 12.5, cursor: 'pointer',
            },
          }, t(`menu.${action}`)))) : null)

          const field = (labelText, element) => h('label', { style: { display: 'block', marginTop: 10 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, marginBottom: 4 } }, labelText),
            element)

          const inputStyle = { width: '100%', boxSizing: 'border-box', height: 32, padding: '0 9px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 12.5, outline: 'none' }

          const dialog = draft === null ? null : h('div', {
            style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 90, padding: 20 },
            onMouseDown: event => { if (event.target === event.currentTarget) setDraft(null) },
          },
          h('div', { style: { width: 'min(520px, 96vw)', background: T.bg, border: `1px solid ${T.border}`, borderRadius: 14, padding: 18 } },
            h('h2', { style: { margin: 0, fontSize: 16, fontWeight: 650, color: T.text } }, t('add')),
            field(t('titleField'), h('input', { style: inputStyle, value: draft.title, onChange: event => setDraft({ ...draft, title: event.target.value }) })),
            field(t('urlField'), h('input', { style: inputStyle, value: draft.url, placeholder: 'https://example.com', onChange: event => setDraft({ ...draft, url: event.target.value }) })),
            field(t('iconField'), h('select', {
              style: { ...inputStyle, height: 32 },
              value: draft.icon,
              onChange: event => setDraft({ ...draft, icon: event.target.value }),
            }, Object.keys(ICONS).map(id => h('option', { key: id, value: id }, t(`icons.${id}`))))),
            field(t('categoryField'), h('select', {
              style: { ...inputStyle, height: 32 },
              value: draft.category,
              onChange: event => setDraft({ ...draft, category: event.target.value }),
            }, CATEGORIES.filter(id => id !== 'all').map(id => h('option', { key: id, value: id }, t(`categories.${id}`))))),
            error === null ? null : h('div', { style: { marginTop: 10, fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } }, error),
            h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 } },
              h('button', { type: 'button', onClick: () => setDraft(null), style: { height: 30, padding: '0 12px', borderRadius: 8, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, fontSize: 12.5, cursor: 'pointer' } }, t('cancel')),
              h('button', { type: 'button', onClick: save, style: { height: 30, padding: '0 12px', borderRadius: 8, border: 'none', background: T.accent, color: 'var(--sanya-accent-contrast, #fff)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' } }, t('save')))))

          return h('div', { 'data-sanya-surface': true, style: { height: '100%', overflowY: 'auto', background: T.bg, color: T.text, padding: '28px 32px 48px' } },
            h('div', { style: { maxWidth: 1080, margin: '0 auto' } },
              h('div', { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 16 } },
                h('div', null,
                  h('h1', { style: { margin: 0, fontSize: 24, fontWeight: 650 } }, t('title')),
                  h('p', { style: { margin: '6px 0 0', fontSize: 13, color: T.muted, maxWidth: 620, lineHeight: 1.5 } }, t('subtitle'))),
                h('button', { type: 'button', onClick: startAdd, style: { height: 32, padding: '0 12px', borderRadius: 8, border: 'none', background: T.accent, color: 'var(--sanya-accent-contrast, #fff)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' } }, `+ ${t('add')}`)),
              h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 } },
                h('input', { style: { ...inputStyle, flex: '1 1 220px', height: 32 }, value: query, placeholder: t('search'), onChange: event => setQuery(event.target.value) }),
                h('select', { style: { ...inputStyle, width: 160, height: 32 }, value: category, onChange: event => setCategory(event.target.value) },
                  CATEGORIES.map(id => h('option', { key: id, value: id }, t(`categories.${id}`)))),
                h('span', { style: { fontSize: 11.5, color: T.muted, alignSelf: 'center' } }, `${filtered.length} ${t('count')}`)),
              pinned.length > 0 ? h('div', { style: { marginBottom: 18 } },
                h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' } }, t('pinned')),
                h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 } }, pinned.map(card))) : null,
              rest.length > 0 ? h('div', null,
                h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' } }, t('others')),
                h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 } }, rest.map(card))) : null,
              filtered.length === 0 ? h('div', { style: { border: `1px dashed ${T.border2}`, borderRadius: 14, padding: '40px 20px', textAlign: 'center', color: T.muted } },
                h('div', { style: { fontWeight: 600, color: T.text, marginBottom: 6 } }, t('empty')),
                h('div', null, t('emptyHint'))) : null,
              dialog))
        }

        /** Sidebar glyph for the panel launcher. */
        function LinksIcon(props) {
          return h('span', { style: { display: 'inline-flex' } }, h(Icon, { name: 'link', size: props.size ?? 18 }))
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'links', order: 40, label: () => t('panel'),
        }, LinksIcon))
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'links' }, LinksPage))
      },
    }
  },
})
