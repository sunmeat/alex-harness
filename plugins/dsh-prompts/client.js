/**
 * SANYA AI — prompt library, favourite skills and the Ctrl+K palette (renderer).
 *
 * The palette is an overlay owned by this plugin: no global CSS, no body
 * mutation, no text replacement. It reads prompts from `remote.prompts` (its own
 * namespace) and skill names from the existing `remote.skillsAdmin` (read-only),
 * copies the chosen text to the clipboard and, when a composer textarea is
 * present, inserts it through the native value setter so React sees the change.
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-prompts',
  factory(require) {
    const React = require('react')
    const { createElement: h, useCallback, useEffect, useMemo, useRef, useState } = React

const NS = 'prompts'

/** Host/RPC descriptors; must mirror `index.js` CONTRACT. */
const DESCRIPTORS = [
  { namespace: 'prompts', method: 'list', parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:list', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { namespace: 'prompts', method: 'save', parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:save', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { namespace: 'prompts', method: 'remove', parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:remove', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
  { namespace: 'prompts', method: 'favourites', parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'strict', typeSymbol: 'prompts:favourites', create: () => ({ parse: value => value }) } }], result: { mode: 'src-json' } },
]

const UK = {
  button: 'Промпти',
  title: 'Бібліотека промптів',
  paletteTitle: 'Швидка вставка',
  hint: 'Ctrl+K — відкрити · Esc — закрити · Enter — вставити',
  search: 'Пошук промпту або навички…',
  empty: 'Ще немає збережених промптів. Створіть перший.',
  emptySearch: 'Нічого не знайдено.',
  promptsSection: 'Промпти',
  skillsSection: 'Обрані навички',
  noSkills: 'Навичок не знайдено',
  newPrompt: 'Новий промпт',
  editPrompt: 'Редагувати промпт',
  titleField: 'Назва',
  textField: 'Текст',
  tagsField: 'Теги через кому',
  save: 'Зберегти',
  cancel: 'Скасувати',
  remove: 'Видалити',
  pin: 'Закріпити',
  unpin: 'Відкріпити',
  copy: 'Копіювати',
  inserted: 'Вставлено в поле введення',
  copied: 'Скопійовано в буфер',
  insertFailed: 'Не вдалося вставити — текст скопійовано',
  unavailable: 'Бібліотека недоступна: сервіс не відповідає.',
  retry: 'Повторити',
  favHint: 'Натисніть зірочку, щоб додати навичку в обрані',
}

const EN = {
  button: 'Prompts',
  title: 'Prompt library',
  paletteTitle: 'Quick insert',
  hint: 'Ctrl+K opens · Esc closes · Enter inserts',
  search: 'Search a prompt or skill…',
  empty: 'No saved prompts yet. Create the first one.',
  emptySearch: 'Nothing found.',
  promptsSection: 'Prompts',
  skillsSection: 'Favourite skills',
  noSkills: 'No skills found',
  newPrompt: 'New prompt',
  editPrompt: 'Edit prompt',
  titleField: 'Title',
  textField: 'Text',
  tagsField: 'Tags, comma separated',
  save: 'Save',
  cancel: 'Cancel',
  remove: 'Delete',
  pin: 'Pin',
  unpin: 'Unpin',
  copy: 'Copy',
  inserted: 'Inserted into the composer',
  copied: 'Copied to the clipboard',
  insertFailed: 'Could not insert — text copied instead',
  unavailable: 'The library is unavailable: the service did not answer.',
  retry: 'Retry',
  favHint: 'Press the star to favourite a skill',
}

const RU = {
  button: 'Промпты',
  title: 'Библиотека промптов',
  paletteTitle: 'Быстрая вставка',
  hint: 'Ctrl+K — открыть · Esc — закрыть · Enter — вставить',
  search: 'Поиск промпта или навыка…',
  empty: 'Сохранённых промптов пока нет. Создайте первый.',
  emptySearch: 'Ничего не найдено.',
  promptsSection: 'Промпты',
  skillsSection: 'Избранные навыки',
  noSkills: 'Навыки не найдены',
  newPrompt: 'Новый промпт',
  editPrompt: 'Редактировать промпт',
  titleField: 'Название',
  textField: 'Текст',
  tagsField: 'Теги через запятую',
  save: 'Сохранить',
  cancel: 'Отмена',
  remove: 'Удалить',
  pin: 'Закрепить',
  unpin: 'Открепить',
  copy: 'Копировать',
  inserted: 'Вставлено в поле ввода',
  copied: 'Скопировано в буфер',
  insertFailed: 'Не удалось вставить — текст скопирован',
  unavailable: 'Библиотека недоступна: сервис не отвечает.',
  retry: 'Повторить',
  favHint: 'Нажмите звёздочку, чтобы добавить навык в избранное',
}

/** Theme tokens used by the palette. */
const T = {
  text: 'var(--dsw-alias-label-primary)',
  muted: 'var(--dsw-alias-label-secondary)',
  border: 'var(--dsw-alias-border-l1)',
  borderStrong: 'var(--dsw-alias-border-l2)',
  card: 'var(--dsw-alias-bg-layer-1)',
  card2: 'var(--dsw-alias-bg-layer-2)',
  overlay: 'var(--dsw-alias-bg-overlay)',
  accent: 'var(--dsw-alias-brand-primary)',
}

/**
 * Insert text into the focused composer textarea the way React observes.
 * Falls back to the clipboard when no composer is present.
 * @param {string} text - text to insert.
 * @returns {Promise<'inserted'|'copied'>} what actually happened.
 */
async function insertIntoComposer(text) {
  const area = typeof document !== 'undefined' ? document.querySelector('textarea, [contenteditable="true"]') : null
  try {
    if (area) {
      if (area.tagName === 'TEXTAREA') {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
        const next = area.value === '' ? text : `${area.value}\n${text}`
        setter ? setter.call(area, next) : (area.value = next)
        area.dispatchEvent(new Event('input', { bubbles: true }))
        area.focus()
        return 'inserted'
      }
      area.textContent = `${area.textContent ?? ''}${text}`
      area.dispatchEvent(new Event('input', { bubbles: true }))
      area.focus()
      return 'inserted'
    }
  } catch { /* fall through to the clipboard */ }
  try {
    if (navigator?.clipboard?.writeText) await navigator.clipboard.writeText(text)
  } catch { /* clipboard may be denied */ }
  return 'copied'
}

const plugin = {
  name: 'prompts',
  inject: ['locale', 'remote', 'slots'],

  apply(ctx) {
    const t = ctx.locale.bind(NS)

    ctx.effect(() => {
      const uk = ctx.locale.register(NS, 'uk', UK)
      const en = ctx.locale.register(NS, 'en', EN)
      const ru = ctx.locale.register(NS, 'ru', RU)
      return () => { uk(); en(); ru() }
    }, 'prompts: dictionaries')

    let mounting = null
    const api = () => {
      if (mounting === null) {
        mounting = (async () => {
          try {
            await ctx.remote.$mount({ package: '@local/dsh-prompts', descriptors: DESCRIPTORS })
            return await new Promise((resolve) => {
              let settled = false
              const dispose = ctx.inject(['remote.prompts'], (child) => {
                if (!settled) { settled = true; resolve(child.remote.prompts) }
                return () => {}
              })
              setTimeout(() => { if (!settled) { settled = true; resolve(null) } }, 4000)
              void dispose
            })
          } catch { return null }
        })()
      }
      return mounting
    }

    /** Unwrap the carrier envelope (`{ok,value}` nested once by the transport). */
    const unwrap = (answer) => {
      if (!answer || typeof answer !== 'object' || answer.ok !== true) return null
      const inner = answer.value
      if (inner && typeof inner === 'object' && typeof inner.ok === 'boolean') return inner.ok === true ? inner.value : null
      return inner ?? null
    }

    const call = async (method, input = {}) => {
      const namespace = await api()
      if (!namespace || typeof namespace[method] !== 'function') return null
      try { return unwrap(await namespace[method](input)) } catch { return null }
    }

    /** The palette overlay. */
    function Palette(props) {
      const { open, onClose } = props
      const [query, setQuery] = useState('')
      const [prompts, setPrompts] = useState([])
      const [skills, setSkills] = useState([])
      const [favourites, setFavourites] = useState([])
      const [status, setStatus] = useState('loading')
      const [notice, setNotice] = useState(null)
      const [editor, setEditor] = useState(null)
      const [active, setActive] = useState(0)
      const inputRef = useRef(null)

      const load = useCallback(async () => {
        setStatus('loading')
        const answer = await call('list', {})
        if (answer === null) { setStatus('error'); return }
        setPrompts(Array.isArray(answer.prompts) ? answer.prompts : [])
        setFavourites(Array.isArray(answer.favouriteSkills) ? answer.favouriteSkills : [])
        setStatus('ready')
      }, [])

      useEffect(() => { if (open) void load() }, [open, load])

      useEffect(() => {
        if (!open) return undefined
        const namespace = ctx.remote
        void (async () => {
          try {
            const answer = await namespace.skillsAdmin?.state?.({})
            const payload = unwrap(answer)
            const list = payload && Array.isArray(payload.skills) ? payload.skills : []
            setSkills(list.map(skill => skill.name).filter(Boolean))
          } catch { setSkills([]) }
        })()
        return undefined
      }, [open])

      useEffect(() => {
        if (open && inputRef.current) inputRef.current.focus()
      }, [open])

      const visible = useMemo(() => {
        const needle = query.trim().toLowerCase()
        return prompts.filter(prompt => needle === ''
          || prompt.title.toLowerCase().includes(needle)
          || prompt.text.toLowerCase().includes(needle)
          || (prompt.tags ?? []).some(tag => tag.toLowerCase().includes(needle)))
      }, [prompts, query])

      const visibleSkills = useMemo(() => {
        const needle = query.trim().toLowerCase()
        return skills.filter(name => needle === '' || name.toLowerCase().includes(needle)).slice(0, 12)
      }, [skills, query])

      /** Apply one entry: insert into the composer or copy. */
      const use = async (text) => {
        const value = String(text ?? '').trim()
        if (value === '') return
        const outcome = await insertIntoComposer(value)
        setNotice(outcome === 'inserted' ? t('inserted') : t('copied'))
        setTimeout(() => { setNotice(null); onClose() }, 700)
      }

      const onKeyDown = (event) => {
        if (event.key === 'Escape') { event.preventDefault(); editor ? setEditor(null) : onClose(); return }
        if (editor) return
        const count = visible.length + visibleSkills.length
        if (event.key === 'ArrowDown') { event.preventDefault(); setActive(index => Math.min(index + 1, Math.max(0, count - 1))) }
        if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(index - 1, 0)) }
        if (event.key === 'Enter' && count > 0) {
          event.preventDefault()
          if (active < visible.length) {
            const prompt = visible[active]
            if (event.ctrlKey || event.metaKey) void use(prompt.text)
            else { setEditor({ id: prompt.id, title: prompt.title, text: prompt.text, tags: (prompt.tags ?? []).join(', ') }) }
          } else {
            const name = visibleSkills[active - visible.length]
            if (name) void use(`/${name}`)
          }
        }
      }

      const savePrompt = async () => {
        if (!editor) return
        const answer = await call('save', {
          id: editor.id ?? undefined,
          title: editor.title,
          text: editor.text,
          tags: editor.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        })
        if (answer === null) { setNotice(t('unavailable')); return }
        setEditor(null)
        await load()
      }

      const removePrompt = async (id) => {
        await call('remove', { id })
        setEditor(null)
        await load()
      }

      if (!open) return null

      const row = (key, label, meta, onClick, extra) => h('div', {
        key,
        role: 'option',
        'aria-selected': false,
        onClick,
        style: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, cursor: 'pointer', background: 'transparent' },
        onMouseEnter: event => { event.currentTarget.style.background = T.card2 },
        onMouseLeave: event => { event.currentTarget.style.background = 'transparent' },
      },
      h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
        h('div', { style: { fontSize: 13, color: T.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, label),
        meta ? h('div', { style: { fontSize: 11.5, color: T.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, meta) : null),
      extra ?? null)

      return h('div', {
        style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.42)', display: 'grid', placeItems: 'start center', paddingTop: '12vh', zIndex: 60 },
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
        onKeyDown,
        role: 'presentation',
      },
      h('div', {
        role: 'dialog', 'aria-modal': 'true', 'aria-label': t('paletteTitle'),
        style: { width: 'min(620px, 92vw)', maxHeight: '68vh', display: 'flex', flexDirection: 'column', background: T.overlay, color: T.text, border: `1px solid ${T.borderStrong}`, borderRadius: 12, boxShadow: '0 18px 48px rgba(0,0,0,0.35)', overflow: 'hidden' },
      },
      h('div', { style: { padding: '12px 14px', borderBottom: `1px solid ${T.border}` } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          h('input', {
            ref: inputRef,
            value: query,
            onChange: event => setQuery(event.target.value),
            placeholder: t('search'),
            'aria-label': t('search'),
            style: { flex: '1 1 auto', font: 'inherit', fontSize: 14, padding: '8px 10px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.card, color: T.text },
          }),
          h('button', { type: 'button', onClick: () => setEditor({ title: '', text: '', tags: '' }), style: { font: 'inherit', fontSize: 12.5, padding: '7px 10px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.card2, color: T.text, cursor: 'pointer' } }, t('newPrompt'))),
        h('div', { style: { fontSize: 11.5, color: T.muted, marginTop: 6 } }, notice ?? t('hint'))),

      h('div', { style: { overflowY: 'auto', padding: 8 } },
        status === 'loading' ? h('div', { style: { padding: 12, color: T.muted } }, '…') : null,
        status === 'error' ? h('div', { style: { padding: 12, color: T.muted } },
          h('div', null, t('unavailable')),
          h('button', { type: 'button', onClick: () => { void load() }, style: { marginTop: 8, font: 'inherit', fontSize: 12.5, padding: '6px 10px', borderRadius: 7, border: `1px solid ${T.borderStrong}`, background: T.card2, color: T.text, cursor: 'pointer' } }, t('retry'))) : null,
        status === 'ready' && visible.length === 0 && visibleSkills.length === 0
          ? h('div', { style: { padding: 14, color: T.muted } }, prompts.length === 0 ? t('empty') : t('emptySearch'))
          : null,
        status === 'ready' && visible.length > 0 ? h('div', { style: { fontSize: 11, letterSpacing: '0.04em', textTransform: 'uppercase', color: T.muted, padding: '6px 10px' } }, t('promptsSection')) : null,
        ...visible.map((prompt, index) => row(
          prompt.id,
          prompt.title,
          (prompt.text ?? '').slice(0, 90),
          () => { setActive(index); setEditor({ id: prompt.id, title: prompt.title, text: prompt.text, tags: (prompt.tags ?? []).join(', ') }) },
          h('button', {
            type: 'button',
            title: t('copy'),
            onClick: event => { event.stopPropagation(); void use(prompt.text) },
            style: { font: 'inherit', fontSize: 11.5, padding: '4px 8px', borderRadius: 7, border: `1px solid ${T.borderStrong}`, background: T.card, color: T.text, cursor: 'pointer' },
          }, '⏎'))),
        status === 'ready' && visibleSkills.length > 0 ? h('div', { style: { fontSize: 11, letterSpacing: '0.04em', textTransform: 'uppercase', color: T.muted, padding: '10px 10px 6px' } }, t('skillsSection')) : null,
        ...visibleSkills.map((name, index) => row(
          `skill-${name}`,
          `/${name}`,
          favourites.includes(name) ? t('skillsSection') : t('favHint'),
          () => { void use(`/${name}`) },
          h('button', {
            type: 'button',
            title: favourites.includes(name) ? t('unpin') : t('pin'),
            onClick: async event => {
              event.stopPropagation()
              const answer = await call('favourites', { name })
              if (answer) setFavourites(Array.isArray(answer.favouriteSkills) ? answer.favouriteSkills : [])
            },
            style: { font: 'inherit', fontSize: 12, padding: '3px 7px', borderRadius: 7, border: `1px solid ${T.borderStrong}`, background: T.card, color: favourites.includes(name) ? T.accent : T.muted, cursor: 'pointer' },
          }, favourites.includes(name) ? '★' : '☆')))),

      editor ? h('div', { style: { borderTop: `1px solid ${T.border}`, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, background: T.card } },
        h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, editor.id ? t('editPrompt') : t('newPrompt')),
        h('input', { value: editor.title, onChange: event => setEditor({ ...editor, title: event.target.value }), placeholder: t('titleField'), 'aria-label': t('titleField'), style: { font: 'inherit', fontSize: 13, padding: '7px 9px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.card, color: T.text } }),
        h('textarea', { value: editor.text, onChange: event => setEditor({ ...editor, text: event.target.value }), placeholder: t('textField'), 'aria-label': t('textField'), rows: 4, style: { font: 'inherit', fontSize: 13, padding: '7px 9px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.card, color: T.text, resize: 'vertical' } }),
        h('input', { value: editor.tags, onChange: event => setEditor({ ...editor, tags: event.target.value }), placeholder: t('tagsField'), 'aria-label': t('tagsField'), style: { font: 'inherit', fontSize: 12.5, padding: '7px 9px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.card, color: T.text } }),
        h('div', { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' } },
          editor.id ? h('button', { type: 'button', onClick: () => { void removePrompt(editor.id) }, style: { font: 'inherit', fontSize: 12.5, padding: '6px 10px', borderRadius: 7, border: `1px solid ${T.borderStrong}`, background: 'transparent', color: 'var(--dsw-alias-state-error-primary)', cursor: 'pointer' } }, t('remove')) : null,
          h('button', { type: 'button', onClick: () => setEditor(null), style: { font: 'inherit', fontSize: 12.5, padding: '6px 10px', borderRadius: 7, border: `1px solid ${T.borderStrong}`, background: T.card2, color: T.text, cursor: 'pointer' } }, t('cancel')),
          h('button', { type: 'button', onClick: () => { void savePrompt() }, style: { font: 'inherit', fontSize: 12.5, padding: '6px 12px', borderRadius: 7, border: `1px solid ${T.accent}`, background: T.accent, color: 'var(--dsw-alias-bg-base)', fontWeight: 600, cursor: 'pointer' } }, t('save')))) : null))
    }

    /** The composer button that opens the palette. */
    function PaletteButton() {
      const [open, setOpen] = useState(false)
      useEffect(() => {
        const onKey = (event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault()
            setOpen(value => !value)
          }
        }
        if (typeof document !== 'undefined') document.addEventListener('keydown', onKey)
        return () => { if (typeof document !== 'undefined') document.removeEventListener('keydown', onKey) }
      }, [])
      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          onClick: () => setOpen(true),
          title: `${t('title')} (Ctrl+K)`,
          'aria-label': t('button'),
          style: { font: 'inherit', fontSize: 12, padding: '4px 9px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: 'transparent', color: T.muted, cursor: 'pointer' },
        }, '⌘ ' + t('button')),
        h(Palette, { open, onClose: () => setOpen(false) }))
    }

    ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
      name: 'conversation.input.left', id: 'prompts-open', order: 20, locale: NS,
    }, PaletteButton))

    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action', id: 'prompts-open', order: 10, locale: NS,
    }, PaletteButton))
  },

  __internals: { insertIntoComposer, DESCRIPTORS, UK, EN, RU },
}

    return plugin
  },
})
