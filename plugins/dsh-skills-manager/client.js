/**
 * Client half of @local/dsh-skills-manager (SanyaGPT Skills).
 *
 * Renders the Skills page in `main[key=skills]` with a sidebar entry, and edits
 * skills through the Host `skillsAdmin` namespace. The page never touches the
 * filesystem: every mutation goes to the Host, which validates and writes the
 * SKILL.md the shipped filesystem provider then indexes.
 *
 * Visual language: the page uses the shell's design tokens
 * (`--dsw-alias-*`) so it follows every theme (dark, light, OLED, ocean)
 * without shipping its own colors.
 *
 * @module @local/dsh-skills-manager/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-skills-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React

    /** Pass-through strict codec: `$mount` requires strict parameter codecs. */
    const strict = typeSymbol => ({ mode: 'strict', typeSymbol, create: () => ({ parse: value => value }) })

    /** Mirror of the Host CONTRACT in index.js; shared test verifies the pair. */
    const DESCRIPTORS = [
      { id: '@local/dsh-skills-manager#skillsAdmin/state', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'state', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('state') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/read', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'read', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('read') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/save', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'save', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('save') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/removeSkill', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'removeSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('remove') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/duplicate', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'duplicate', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('duplicate') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/importSkill', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'importSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('import') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/exportBundle', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'exportBundle', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('exportBundle') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/importBundle', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'importBundle', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('importBundle') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-skills-manager#skillsAdmin/exportSkill', service: 'skillsAdmin', namespace: 'skillsAdmin', method: 'exportSkill', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('export') }], result: { mode: 'src-json' } },
    ]

    const UK = {
      panel: 'Навички',
      title: 'Навички',
      subtitle: 'Процедури, які агент завантажує за потреби: SKILL.md у вашому профілі або проєкті',
      search: 'Пошук навичок',
      create: 'Створити навичку',
      importBtn: 'Імпортувати',
      refresh: 'Оновити',
      all: 'Усі',
      global: 'Глобальні',
      project: 'Проєктні',
      mine: 'Мої',
      empty: 'Навичок ще немає',
      emptyHint: 'Створіть навичку або імпортуйте готовий SKILL.md.',
      loading: 'Завантаження…',
      error: 'Не вдалося завантажити навички',
      invalidResponse: 'Некоректна відповідь сервера',
      importBundle: 'Імпортувати навички',
      bulkTitle: 'Масовий імпорт навичок',
      exportBundle: 'Експортувати навички',
      exported: 'Експортовано',
      bulkHint: 'Один файл .md може містити від 2 до 100+ навичок. Підтримуються маркери <!-- SKILL: name -->, кілька frontmatter-блоків і секції «## Навичка: …».',
      chooseFile: 'Вибрати файл .md',
      fileLimits: 'Локальна обробка, без відправки моделі. Ліміт 2 МБ. Перед записом показується таблиця.',
      bundleTooLarge: 'Файл завеликий (максимум 2 МБ).',
      importHint: 'Виберіть один .md файл із кількома навичками (маркери <!-- SKILL: name --> або кілька frontmatter-блоків).',
      importPreview: 'Попередній перегляд',
      importConfirm: 'Імпортувати',
      imported: 'Імпортовано',
      skipped: 'Пропущено',
      failed: 'Помилок',
      retry: 'Повторити',
      name: 'Назва (kebab-case)',
      description: 'Опис',
      whenToUse: 'Коли використовувати',
      body: 'Інструкції (Markdown)',
      scopeLabel: 'Область',
      modelInvocable: 'Доступна моделі',
      userInvocable: 'Доступна вручну через /назва',
      save: 'Зберегти',
      cancel: 'Скасувати',
      edit: 'Редагувати',
      remove: 'Видалити',
      duplicate: 'Дублювати',
      exportBtn: 'Експорт',
      preview: 'Попередній перегляд',
      editor: 'Редактор навички',
      newSkill: 'Нова навичка',
      importTitle: 'Імпорт SKILL.md',
      importHint: 'Вставте вміст SKILL.md. Назва та опис беруться з frontmatter.',
      importConfirm: 'Імпортувати',
      copied: 'Скопійовано в буфер',
      saved: 'Збережено',
      removed: 'Видалено',
      unsaved: 'Є незбережені зміни',
      invalidName: 'Назва має бути kebab-case: малі латинські літери, цифри, дефіси',
      missingDescription: 'Додайте опис',
      missingBody: 'Додайте інструкції',
      secretDetected: 'Схоже, текст містить ключ або токен. Приберіть його з навички.',
      secretConfirm: 'Усе одно зберегти',
      deleteConfirm: 'Видалити навичку назавжди?',
      file: 'Файл',
      size: 'Розмір',
      usesModel: 'модель',
      usesUser: 'вручну',
      readonly: 'лише читання',
      duplicatePrompt: 'Нова назва навички',
      copyMd: 'Копіювати SKILL.md',
      close: 'Закрити',
      count: 'навичок',
    }

    const EN = {
      panel: 'Skills',
      title: 'Skills',
      subtitle: 'Procedures the agent loads on demand: SKILL.md in your profile or project',
      search: 'Search skills',
      create: 'New skill',
      importBtn: 'Import',
      refresh: 'Refresh',
      all: 'All',
      global: 'Global',
      project: 'Project',
      mine: 'Mine',
      empty: 'No skills yet',
      emptyHint: 'Create a skill or import an existing SKILL.md.',
      loading: 'Loading…',
      error: 'Could not load skills',
      invalidResponse: 'The server returned a malformed response',
      importBundle: 'Import skills',
      bulkTitle: 'Bulk skill import',
      exportBundle: 'Export skills',
      exported: 'Exported',
      bulkHint: 'One .md file may hold 2…100+ skills: <!-- SKILL: name --> markers, several frontmatter blocks, or «## Skill: …» sections.',
      chooseFile: 'Choose a .md file',
      fileLimits: 'Processed locally, never sent to a model. Limit 2 MB. A table is shown before writing.',
      bundleTooLarge: 'The file is too large (2 MB maximum).',
      importHint: 'Pick one .md file with several skills (markers <!-- SKILL: name --> or several frontmatter blocks).',
      importPreview: 'Preview',
      importConfirm: 'Import',
      imported: 'Imported',
      skipped: 'Skipped',
      failed: 'Failed',
      retry: 'Retry',
      name: 'Name (kebab-case)',
      description: 'Description',
      whenToUse: 'When to use',
      body: 'Instructions (Markdown)',
      scopeLabel: 'Scope',
      modelInvocable: 'Model-invocable',
      userInvocable: 'User-invocable via /name',
      save: 'Save',
      cancel: 'Cancel',
      edit: 'Edit',
      remove: 'Delete',
      duplicate: 'Duplicate',
      exportBtn: 'Export',
      preview: 'Preview',
      editor: 'Skill editor',
      newSkill: 'New skill',
      importTitle: 'Import SKILL.md',
      importHint: 'Paste SKILL.md content. Name and description come from the frontmatter.',
      importConfirm: 'Import',
      copied: 'Copied to clipboard',
      saved: 'Saved',
      removed: 'Deleted',
      unsaved: 'Unsaved changes',
      invalidName: 'Name must be kebab-case: lowercase letters, digits, dashes',
      missingDescription: 'Add a description',
      missingBody: 'Add instructions',
      secretDetected: 'The text looks like it contains a key or token. Remove it from the skill.',
      secretConfirm: 'Save anyway',
      deleteConfirm: 'Delete this skill permanently?',
      file: 'File',
      size: 'Size',
      usesModel: 'model',
      usesUser: 'manual',
      readonly: 'read-only',
      duplicatePrompt: 'New skill name',
      copyMd: 'Copy SKILL.md',
      close: 'Close',
      count: 'skills',
    }

    const RU = {
      panel: 'Навыки',
      title: 'Навыки',
      subtitle: 'Процедуры, которые агент загружает по необходимости: SKILL.md в профиле или проекте',
      search: 'Поиск навыков',
      create: 'Создать навык',
      importBtn: 'Импортировать',
      refresh: 'Обновить',
      all: 'Все',
      global: 'Глобальные',
      project: 'Проектные',
      mine: 'Мои',
      empty: 'Навыков пока нет',
      emptyHint: 'Создайте навык или импортируйте готовый SKILL.md.',
      loading: 'Загрузка…',
      error: 'Не удалось загрузить навыки',
      invalidResponse: 'Некорректный ответ сервера',
      importBundle: 'Импортировать навыки',
      bulkTitle: 'Массовый импорт навыков',
      exportBundle: 'Экспортировать навыки',
      exported: 'Экспортировано',
      bulkHint: 'Один .md файл может содержать 2…100+ навыков.',
      chooseFile: 'Выбрать файл .md',
      fileLimits: 'Локальная обработка, без отправки модели. Лимит 2 МБ.',
      bundleTooLarge: 'Файл слишком большой (максимум 2 МБ).',
      importHint: 'Выберите один .md файл с несколькими навыками.',
      importPreview: 'Предпросмотр',
      importConfirm: 'Импортировать',
      imported: 'Импортировано',
      skipped: 'Пропущено',
      failed: 'Ошибок',
      retry: 'Повторить',
      name: 'Название (kebab-case)',
      description: 'Описание',
      whenToUse: 'Когда использовать',
      body: 'Инструкции (Markdown)',
      scopeLabel: 'Область',
      modelInvocable: 'Доступен модели',
      userInvocable: 'Доступен вручную через /название',
      save: 'Сохранить',
      cancel: 'Отмена',
      edit: 'Редактировать',
      remove: 'Удалить',
      duplicate: 'Дублировать',
      exportBtn: 'Экспорт',
      preview: 'Предпросмотр',
      editor: 'Редактор навыка',
      newSkill: 'Новый навык',
      importTitle: 'Импорт SKILL.md',
      importHint: 'Вставьте содержимое SKILL.md. Название и описание берутся из frontmatter.',
      importConfirm: 'Импортировать',
      copied: 'Скопировано в буфер',
      saved: 'Сохранено',
      removed: 'Удалено',
      unsaved: 'Есть несохранённые изменения',
      invalidName: 'Название должно быть kebab-case: строчные латинские буквы, цифры, дефисы',
      missingDescription: 'Добавьте описание',
      missingBody: 'Добавьте инструкции',
      secretDetected: 'Похоже, текст содержит ключ или токен. Уберите его из навыка.',
      secretConfirm: 'Всё равно сохранить',
      deleteConfirm: 'Удалить навык навсегда?',
      file: 'Файл',
      size: 'Размер',
      usesModel: 'модель',
      usesUser: 'вручную',
      readonly: 'только чтение',
      duplicatePrompt: 'Новое название навыка',
      copyMd: 'Копировать SKILL.md',
      close: 'Закрыть',
      count: 'навыков',
    }

    /** Error codes the Host returns, mapped to dictionary keys. */
    const ERROR_KEYS = {
      'invalid-name': 'invalidName',
      'name-too-long': 'invalidName',
      'missing-description': 'missingDescription',
      'description-too-long': 'missingDescription',
      'missing-body': 'missingBody',
      'body-too-large': 'missingBody',
      'secret-detected': 'secretDetected',
    }

    /** Design-token palette shared by every element of the page. */
    const T = {
      bg: 'var(--dsw-alias-bg-base)',
      layer1: 'var(--dsw-alias-bg-layer-1)',
      layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)',
      border2: 'var(--dsw-alias-border-l2)',
      text: 'var(--dsw-alias-label-primary)',
      muted: 'var(--dsw-alias-label-secondary)',
      accent: 'var(--dsw-alias-brand-primary)',
      danger: 'var(--dsw-alias-state-error-primary)',
      ok: 'var(--dsw-alias-state-success-primary)',
    }

    const c = {
      page: { height: '100%', overflowY: 'auto', background: T.bg, color: T.text, padding: '28px 32px 48px' },
      inner: { maxWidth: 1120, margin: '0 auto' },
      head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 18 },
      title: { fontSize: 24, fontWeight: 650, letterSpacing: '-0.01em', margin: 0 },
      sub: { fontSize: 13, color: T.muted, marginTop: 6, lineHeight: 1.5, maxWidth: 620 },
      toolbar: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 16 },
      input: { flex: '1 1 220px', minWidth: 180, height: 34, padding: '0 10px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 13, outline: 'none' },
      select: { height: 34, padding: '0 8px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 13 },
      btn: { height: 34, padding: '0 12px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, transition: 'background 140ms ease, border-color 140ms ease' },
      primary: { background: T.accent, borderColor: T.accent, color: 'var(--sanya-accent-contrast, #fff)', fontWeight: 600 },
      dangerBtn: { color: T.danger, borderColor: T.border },
      tabs: { display: 'flex', gap: 4, marginBottom: 14, borderBottom: `1px solid ${T.border}`, paddingBottom: 8 },
      tab: { padding: '6px 10px', borderRadius: 8, border: 'none', background: 'transparent', color: T.muted, fontSize: 13, cursor: 'pointer' },
      tabActive: { background: T.layer2, color: T.text, fontWeight: 600 },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 },
      card: { border: `1px solid ${T.border}`, borderRadius: 12, background: T.layer1, padding: 14, display: 'flex', flexDirection: 'column', gap: 8, transition: 'border-color 160ms ease, transform 160ms ease' },
      cardTop: { display: 'flex', alignItems: 'center', gap: 8 },
      cardName: { fontSize: 14, fontWeight: 650, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      desc: { fontSize: 12.5, color: T.muted, lineHeight: 1.45, minHeight: 34, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
      badge: { fontSize: 11, padding: '2px 7px', borderRadius: 999, background: T.layer2, color: T.muted, border: `1px solid ${T.border}` },
      row: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' },
      smallBtn: { height: 28, padding: '0 9px', fontSize: 12, borderRadius: 7, border: `1px solid ${T.border}`, background: T.layer2, color: T.text, cursor: 'pointer' },
      empty: { border: `1px dashed ${T.border2}`, borderRadius: 14, padding: '40px 20px', textAlign: 'center', color: T.muted, background: T.layer1 },
      overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 90, padding: 20 },
      dialog: { width: 'min(760px, 96vw)', maxHeight: '88vh', overflowY: 'auto', background: T.bg, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20, boxShadow: '0 24px 64px rgba(0,0,0,0.35)' },
      label: { display: 'block', fontSize: 12, fontWeight: 600, color: T.muted, marginBottom: 5, marginTop: 12 },
      field: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 13, fontFamily: 'inherit', outline: 'none' },
      textarea: { width: '100%', boxSizing: 'border-box', minHeight: 220, padding: '10px 12px', borderRadius: 10, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 12.5, lineHeight: 1.55, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', resize: 'vertical', outline: 'none' },
      check: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: T.text, marginTop: 8 },
      footer: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 },
      toast: { position: 'fixed', bottom: 18, left: '50%', transform: 'translateX(-50%)', padding: '9px 14px', borderRadius: 10, background: T.layer2, border: `1px solid ${T.border}`, color: T.text, fontSize: 12.5, zIndex: 120, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' },
      code: { whiteSpace: 'pre-wrap', fontSize: 12, lineHeight: 1.55, background: T.layer1, border: `1px solid ${T.border}`, borderRadius: 10, padding: 12, overflowX: 'auto' },
      hint: { fontSize: 11.5, color: T.muted, marginTop: 6 },
    }

    /** One inline SVG glyph for the sidebar entry and the page header. */
    function SkillsIcon(props) {
      const size = props && props.size ? props.size : 18
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }),
        h('path', { d: 'M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z', fill: 'currentColor', opacity: 0.55 }))
    }

    /** Primary button element. */
    function Btn(props) {
      const [hover, setHover] = useState(false)
      const base = { ...c.btn, ...(props.tone === 'primary' ? c.primary : {}), ...(props.tone === 'danger' ? c.dangerBtn : {}) }
      const style = { ...base, ...(props.small ? c.smallBtn : {}), ...(hover && !props.disabled ? { borderColor: T.border2 } : {}), ...(props.disabled ? { opacity: 0.55, cursor: 'default' } : {}) }
      return h('button', {
        type: 'button',
        style,
        disabled: props.disabled,
        title: props.title,
        onClick: props.disabled ? undefined : props.onClick,
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
      }, props.children)
    }

    /** Labelled text input. */
    function TextField(props) {
      return h('div', null,
        h('label', { style: c.label }, props.label),
        h('input', { style: c.field, value: props.value, placeholder: props.placeholder, onChange: event => props.onChange(event.target.value), spellCheck: false }))
    }

    return {
      inject: ['locale', 'remote', 'slots', 'layout'],

      async apply(ctx) {
        const t = ctx.locale.bind('skillsAdmin')
        ctx.effect(() => {
          const uk = ctx.locale.register('skillsAdmin', 'uk', UK)
          const en = ctx.locale.register('skillsAdmin', 'en', EN)
          const ru = ctx.locale.register('skillsAdmin', 'ru', RU)
          return () => { uk(); en(); ru() }
        }, 'skills-manager: dictionaries')

        /**
         * Lazily mount the Host namespace. Registration of the UI below must not
         * depend on this: an unavailable RPC used to leave the whole plugin
         * unactivated, so the "Навички" entry silently disappeared from the
         * sidebar. The page now renders either way and reports the failure.
         * @returns {Promise<object|null>} namespace API or null.
         */
        let mounting = null
        const api = () => {
          if (mounting === null) {
            mounting = (async () => {
              try {
                await ctx.remote.$mount({ package: '@local/dsh-skills-manager', descriptors: DESCRIPTORS })
                const scope = await new Promise((resolve) => {
                  const dispose = ctx.inject(['remote.skillsAdmin'], (child) => {
                    resolve(child.remote.skillsAdmin)
                    return () => dispose()
                  })
                  setTimeout(() => resolve(null), 4000)
                })
                return scope
              } catch (error) {
                return { __error: String(error && error.message ? error.message : error) }
              }
            })()
          }
          return mounting
        }

        const start = () => {
          const EMPTY_FORM = { name: '', description: '', whenToUse: '', body: '', modelInvocable: true, userInvocable: true, root: 'user-dsh', originalName: '', allowSecrets: false, extra: [] }

          /** Page component: catalog, filters, editor and import dialog. */
          function SkillsPage() {
            const [view, setView] = useState({ status: 'loading', data: null, error: null })
            const [query, setQuery] = useState('')
            const [tab, setTab] = useState('all')
            const [form, setForm] = useState(null)
            const [showPreview, setShowPreview] = useState(false)
            const [importText, setImportText] = useState(null)
            const [busy, setBusy] = useState(null)
            const [toast, setToast] = useState(null)
            const [dirty, setDirty] = useState(false)
            const toastTimer = useRef(null)

            const notify = useCallback((message) => {
              setToast(message)
              if (toastTimer.current) clearTimeout(toastTimer.current)
              toastTimer.current = setTimeout(() => setToast(null), 2600)
            }, [])

            useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])

            /**
             * Validate the Host payload at the RPC boundary.
             *
             * The page crashed with `Cannot read properties of undefined
             * (reading 'filter')` because `answer.value` reached the renderer
             * without the `roots`/`skills` arrays the reducer assumed. Optional
             * chaining would hide a lost payload behind an empty list, so a
             * malformed answer is reported as an inspectable error instead.
             * @param {unknown} value - `answer.value` from the Host.
             * @returns {{ok: true, data: object} | {ok: false, reason: string}} outcome.
             */
            const normalizeState = (value) => {
              if (value === null || typeof value !== 'object') return { ok: false, reason: 'response is not an object' }
              if (!Array.isArray(value.skills)) return { ok: false, reason: 'response.skills is not an array' }
              if (value.roots !== undefined && !Array.isArray(value.roots)) return { ok: false, reason: 'response.roots is not an array' }
              return {
                ok: true,
                data: {
                  roots: value.roots ?? [],
                  skills: value.skills,
                  limits: value.limits && typeof value.limits === 'object' ? value.limits : {},
                  cwd: typeof value.cwd === 'string' ? value.cwd : '',
                },
              }
            }

            /**
             * Unwrap the Host answer.
             *
             * Host methods return `{ ok, value }` themselves, and the RPC carrier
             * wraps every successful call in its own `{ ok, value }` envelope.
             * The renderer therefore received `{ ok: true, value: { ok, value } }`
             * and read `.skills` off the envelope — `undefined`, then
             * `Cannot read properties of undefined (reading 'filter')`.
             * Both shapes are accepted so an older or newer Host half keeps
             * working, and anything else becomes a diagnosable error.
             * @param {unknown} answer - raw RPC answer.
             * @returns {{ok: true, value: unknown} | {ok: false, error: {code: string, message: string}}} normalized answer.
             */
            const unwrap = (answer) => {
              if (!answer || typeof answer !== 'object') {
                return { ok: false, error: { code: 'invalid-response', message: 'empty RPC answer' } }
              }
              if (answer.ok !== true) {
                return { ok: false, error: answer.error && typeof answer.error === 'object' ? answer.error : { code: 'internal', message: 'request failed' } }
              }
              const inner = answer.value
              if (inner && typeof inner === 'object' && typeof inner.ok === 'boolean') {
                return inner.ok === true
                  ? { ok: true, value: inner.value }
                  : { ok: false, error: inner.error && typeof inner.error === 'object' ? inner.error : { code: 'internal', message: 'request failed' } }
              }
              return { ok: true, value: inner }
            }

            const applyResponse = useCallback((rawAnswer) => {
              const answer = unwrap(rawAnswer)
              if (answer.ok !== true) {
                const code = answer.error.code
                const key = ERROR_KEYS[code]
                setView(previous => ({ ...previous, status: previous.data ? 'ready' : 'error', error: key ? t(key) : answer.error.message }))
                return false
              }
              const normalized = normalizeState(answer.value)
              if (!normalized.ok) {
                setView({ status: 'error', data: null, error: `${t('invalidResponse')}: ${normalized.reason}` })
                return false
              }
              setView({ status: 'ready', data: normalized.data, error: null })
              return true
            }, [t])

            const refresh = useCallback(async () => {
              try {
                const answer = await call('state', {})
                if (!applyResponse(answer)) return
              } catch (error) {
                setView({ status: 'error', data: null, error: String(error && error.message ? error.message : error) })
              }
            }, [applyResponse])

            useEffect(() => { void refresh() }, [refresh])

            const roots = view.data && Array.isArray(view.data.roots) ? view.data.roots.filter(root => root.writable) : []
            const skills = view.data && Array.isArray(view.data.skills) ? view.data.skills : []

            const filtered = useMemo(() => {
              const needle = query.trim().toLowerCase()
              return skills.filter((skill) => {
                if (tab === 'global' && skill.scope !== 'global') return false
                if (tab === 'project' && skill.scope !== 'project') return false
                if (tab === 'mine' && skill.scope === 'builtin') return false
                if (!needle) return true
                return `${skill.name} ${skill.description} ${skill.whenToUse}`.toLowerCase().includes(needle)
              })
            }, [skills, query, tab])

            const openCreate = () => {
              setForm({ ...EMPTY_FORM, root: roots[0] ? roots[0].id : 'user-dsh' })
              setShowPreview(false)
              setDirty(false)
            }

            const openEdit = async (skill) => {
              setBusy(`read:${skill.root}:${skill.name}`)
              try {
                const answer = unwrap(await call('read', { root: skill.root, name: skill.name }))
                if (!answer.ok) { notify(t(ERROR_KEYS[answer.error.code] || 'error')); return }
                setForm({
                  name: answer.value.name,
                  description: answer.value.description,
                  whenToUse: answer.value.whenToUse,
                  body: answer.value.body,
                  modelInvocable: answer.value.modelInvocable,
                  userInvocable: answer.value.userInvocable,
                  root: skill.root,
                  originalName: answer.value.name,
                  allowSecrets: false,
                  extra: answer.value.extra || [],
                })
                setShowPreview(false)
                setDirty(false)
              } catch (error) {
                notify(String(error && error.message ? error.message : error))
              } finally {
                setBusy(null)
              }
            }

            const save = async (allowSecrets) => {
              if (!form) return
              setBusy('save')
              try {
                const answer = await call('save', {
                  root: form.root,
                  name: form.name,
                  description: form.description,
                  whenToUse: form.whenToUse,
                  body: form.body,
                  modelInvocable: form.modelInvocable,
                  userInvocable: form.userInvocable,
                  originalName: form.originalName || undefined,
                  allowSecrets: allowSecrets === true,
                })
                if (!answer.ok) {
                  const key = ERROR_KEYS[answer.error.code]
                  notify(key ? t(key) : answer.error.message)
                  if (answer.error.code === 'secret-detected') setForm({ ...form, allowSecrets: true })
                  return
                }
                applyResponse(answer)
                setForm(null)
                setDirty(false)
                notify(t('saved'))
              } finally {
                setBusy(null)
              }
            }

            const removeSkill = async (skill) => {
              if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('deleteConfirm'))) return
              setBusy(`remove:${skill.name}`)
              try {
                const answer = await call('removeSkill', { root: skill.root, name: skill.name })
                if (!answer.ok) { notify(t(ERROR_KEYS[answer.error.code] || 'error')); return }
                applyResponse(answer)
                notify(t('removed'))
              } finally {
                setBusy(null)
              }
            }

            const duplicate = async (skill) => {
              const next = typeof window !== 'undefined' && typeof window.prompt === 'function'
                ? window.prompt(t('duplicatePrompt'), `${skill.name}-copy`)
                : undefined
              if (!next) return
              setBusy(`dup:${skill.name}`)
              try {
                const answer = await call('duplicate', { root: skill.root, name: skill.name, newName: String(next).trim() })
                if (!answer.ok) { notify(t(ERROR_KEYS[answer.error.code] || 'error')); return }
                applyResponse(answer)
                notify(t('saved'))
              } finally {
                setBusy(null)
              }
            }

            const exportSkill = async (skill) => {
              try {
                const answer = unwrap(await call('exportSkill', { root: skill.root, name: skill.name }))
                if (!answer.ok) { notify(t(ERROR_KEYS[answer.error.code] || 'error')); return }
                if (typeof navigator !== 'undefined' && navigator.clipboard) await navigator.clipboard.writeText(answer.value.text)
                if (typeof document !== 'undefined') {
                  const blob = new Blob([answer.value.text], { type: 'text/markdown;charset=utf-8' })
                  const url = URL.createObjectURL(blob)
                  const link = document.createElement('a')
                  link.href = url
                  link.download = answer.value.filename
                  link.click()
                  setTimeout(() => URL.revokeObjectURL(url), 1000)
                }
                notify(t('copied'))
              } catch (error) {
                notify(String(error && error.message ? error.message : error))
              }
            }

            const doImport = async () => {
              if (importText === null) return
              setBusy('import')
              try {
                const answer = await call('importSkill', {
                  root: roots[0] ? roots[0].id : 'user-dsh',
                  text: importText,
                  allowSecrets: false,
                })
                if (!answer.ok) {
                  const key = ERROR_KEYS[answer.error.code]
                  notify(key ? t(key) : answer.error.message)
                  return
                }
                applyResponse(answer)
                setImportText(null)
                notify(t('saved'))
              } finally {
                setBusy(null)
              }
            }

            useEffect(() => {
              if (form === null || typeof document === 'undefined') return undefined
              const onKey = (event) => {
                if (event.key === 'Escape') setForm(null)
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); void save(false) }
              }
              document.addEventListener('keydown', onKey)
              return () => document.removeEventListener('keydown', onKey)
            }, [form])

            const header = h('div', { style: c.head },
              h('div', null,
                h('h1', { style: c.title }, t('title')),
                h('p', { style: c.sub }, t('subtitle'))),
              h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                h(Btn, { tone: 'primary', onClick: openCreate }, `+ ${t('create')}`),
                h(Btn, { disabled: true }, t('exportBundle')),
                h(Btn, { onClick: () => setImportText('') }, t('importBtn'))))

            const toolbar = h('div', { style: c.toolbar },
              h('input', {
                style: c.input,
                value: query,
                placeholder: t('search'),
                'aria-label': t('search'),
                onChange: event => setQuery(event.target.value),
              }),
              h(Btn, { onClick: () => { void refresh() }, disabled: busy !== null }, t('refresh')),
              h('span', { style: { ...c.badge, marginLeft: 'auto' } }, `${filtered.length} ${t('count')}`))

            const tabs = h('div', { style: c.tabs, role: 'tablist' },
              [['all', 'all'], ['global', 'global'], ['project', 'project'], ['mine', 'mine']].map(([id, key]) =>
                h('button', {
                  key: id,
                  type: 'button',
                  role: 'tab',
                  'aria-selected': tab === id,
                  style: { ...c.tab, ...(tab === id ? c.tabActive : {}) },
                  onClick: () => setTab(id),
                }, t(key))))

            const card = skill => h('article', {
              key: `${skill.root}:${skill.name}`,
              style: c.card,
              onMouseEnter: event => { event.currentTarget.style.borderColor = T.border2 },
              onMouseLeave: event => { event.currentTarget.style.borderColor = T.border },
            },
            h('div', { style: c.cardTop },
              h('span', { style: { color: T.accent, display: 'inline-flex' } }, h(SkillsIcon, { size: 16 })),
              h('h3', { style: c.cardName, title: skill.name }, skill.name)),
            h('p', { style: c.desc }, skill.description || '—'),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('span', { style: c.badge }, skill.scope === 'project' ? t('project') : t('global')),
              h('span', { style: c.badge }, skill.modelInvocable ? t('usesModel') : t('usesUser')),
              skill.userInvocable ? h('span', { style: c.badge }, `/${skill.name}`) : null,
              skill.writable ? null : h('span', { style: c.badge }, t('readonly'))),
            h('div', { style: c.row },
              h(Btn, { small: true, onClick: () => { void openEdit(skill) }, disabled: busy !== null || !skill.writable }, t('edit')),
              h(Btn, { small: true, onClick: () => { void duplicate(skill) }, disabled: busy !== null || !skill.writable }, t('duplicate')),
              h(Btn, { small: true, onClick: () => { void exportSkill(skill) } }, t('exportBtn')),
              h(Btn, { small: true, tone: 'danger', onClick: () => { void removeSkill(skill) }, disabled: busy !== null || !skill.writable }, t('remove'))))

            const body = view.status === 'loading'
              ? h('div', { style: c.empty }, t('loading'))
              : view.status === 'error'
                ? h('div', { style: c.empty },
                  h('div', null, t('error')),
                  h('div', { style: c.hint }, view.error || ''),
                  h('div', { style: { marginTop: 12 } }, h(Btn, { onClick: () => { void refresh() } }, t('retry'))))
                : filtered.length === 0
                  ? h('div', { style: c.empty },
                    h('div', { style: { fontWeight: 600, color: T.text, marginBottom: 6 } }, t('empty')),
                    h('div', null, t('emptyHint')))
                  : h('div', { style: c.grid }, filtered.map(card))

            const preview = form ? [
              '---',
              `name: ${JSON.stringify(form.name)}`,
              `description: ${JSON.stringify(form.description)}`,
              form.whenToUse ? `whenToUse: ${JSON.stringify(form.whenToUse)}` : null,
              form.modelInvocable === false ? 'disable-model-invocation: true' : null,
              form.userInvocable === false ? 'user-invocable: false' : null,
              '---',
              '',
              form.body,
            ].filter(line => line !== null).join('\n') : ''

            const editor = form === null ? null : h('div', { style: c.overlay, role: 'dialog', 'aria-modal': 'true', onMouseDown: event => { if (event.target === event.currentTarget) setForm(null) } },
              h('div', { style: c.dialog },
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                  h('h2', { style: { ...c.title, fontSize: 18 } }, form.originalName ? t('editor') : t('newSkill')),
                  h(Btn, { small: true, onClick: () => setForm(null) }, t('close'))),
                dirty ? h('div', { style: { ...c.hint, color: T.accent } }, t('unsaved')) : null,
                h(TextField, { label: t('name'), value: form.name, placeholder: 'my-skill', onChange: (value) => { setForm({ ...form, name: value }); setDirty(true) } }),
                h(TextField, { label: t('description'), value: form.description, placeholder: '…', onChange: (value) => { setForm({ ...form, description: value }); setDirty(true) } }),
                h(TextField, { label: t('whenToUse'), value: form.whenToUse, placeholder: '…', onChange: (value) => { setForm({ ...form, whenToUse: value }); setDirty(true) } }),
                h('label', { style: c.label }, t('scopeLabel')),
                h('select', {
                  style: { ...c.field, height: 34 },
                  value: form.root,
                  onChange: event => { setForm({ ...form, root: event.target.value }); setDirty(true) },
                  disabled: Boolean(form.originalName),
                }, roots.map(root => h('option', { key: root.id, value: root.id }, `${root.scope === 'project' ? t('project') : t('global')} · ${root.path}`))),
                h('label', { style: c.label }, t('body')),
                h('textarea', {
                  style: c.textarea,
                  value: form.body,
                  placeholder: '# …',
                  onChange: event => { setForm({ ...form, body: event.target.value }); setDirty(true) },
                  spellCheck: false,
                }),
                h('label', { style: c.check },
                  h('input', { type: 'checkbox', checked: form.modelInvocable, onChange: event => setForm({ ...form, modelInvocable: event.target.checked }) }),
                  t('modelInvocable')),
                h('label', { style: c.check },
                  h('input', { type: 'checkbox', checked: form.userInvocable, onChange: event => setForm({ ...form, userInvocable: event.target.checked }) }),
                  t('userInvocable')),
                h('div', { style: { ...c.row, marginTop: 12 } },
                  h(Btn, { small: true, onClick: () => setShowPreview(!showPreview) }, t('preview')),
                  h(Btn, { small: true, onClick: () => { setForm({ ...form, allowSecrets: true }) }, disabled: !form.allowSecrets }, t('secretConfirm'))),
                showPreview ? h('pre', { style: { ...c.code, marginTop: 12 } }, preview) : null,
                h('div', { style: c.footer },
                  h(Btn, { onClick: () => setForm(null) }, t('cancel')),
                  h(Btn, { tone: 'primary', onClick: () => { void save(form.allowSecrets) }, disabled: busy !== null }, t('save')))))

            const importDialog = importText === null ? null : h('div', { style: c.overlay, role: 'dialog', 'aria-modal': 'true', onMouseDown: event => { if (event.target === event.currentTarget) setImportText(null) } },
              h('div', { style: c.dialog },
                h('h2', { style: { ...c.title, fontSize: 18 } }, t('importTitle')),
                h('p', { style: c.sub }, t('importHint')),
                h('textarea', {
                  style: { ...c.textarea, minHeight: 260, marginTop: 12 },
                  value: importText,
                  placeholder: '---\nname: my-skill\ndescription: …\n---\n\n# …',
                  onChange: event => setImportText(event.target.value),
                  spellCheck: false,
                }),
                h('div', { style: c.footer },
                  h(Btn, { onClick: () => setImportText(null) }, t('cancel')),
                  h(Btn, { tone: 'primary', onClick: () => { void doImport() }, disabled: busy !== null }, t('importConfirm')))))

            return h('div', { 'data-sanya-surface': true, style: c.page },
              h('div', { style: c.inner },
                header, toolbar, tabs, body,
                editor, importDialog,
                toast ? h('div', { style: c.toast, role: 'status' }, toast) : null))
          }

          /**
           * One indirection for every Host call: the namespace may still be
           * mounting, may have failed, or may reject. A failed call returns a
           * stable `rpc-unavailable` error the page renders instead of throwing
           * away the whole page.
           * @param {string} method - Host method name.
           * @param {object} payload - argument object.
           * @returns {Promise<object>} Host answer or a synthetic error answer.
           */
          const call = async (method, payload) => {
            const namespace = await api()
            if (!namespace || typeof namespace[method] !== 'function') {
              const reason = namespace && namespace.__error ? namespace.__error : 'namespace not mounted'
              return { ok: false, error: { code: 'rpc-unavailable', message: reason } }
            }
            try {
              return await namespace[method](payload)
            } catch (error) {
              return { ok: false, error: { code: 'rpc-failed', message: String(error && error.message ? error.message : error) } }
            }
          }

          /** Composer shortcut: one click opens the skills library panel. */
          function SkillsComposerButton() {
            const [hover, setHover] = useState(false)
            return h('button', {
              type: 'button',
              title: t('panel'),
              'aria-label': t('panel'),
              onClick: () => {
                try {
                  ctx.layout.selectPanel('skills')
                } catch {
                  // A shell without the layout service simply ignores the click.
                }
              },
              onMouseEnter: () => setHover(true),
              onMouseLeave: () => setHover(false),
              style: {
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 28,
                padding: '0 9px',
                borderRadius: 8,
                border: '1px solid var(--dsw-alias-border-l1)',
                background: hover ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                color: 'var(--dsw-alias-label-secondary)',
                fontSize: 12,
                cursor: 'pointer',
                transition: 'background 120ms ease',
              },
            }, h(SkillsIcon, { size: 14 }), h('span', null, t('panel')))
          }

          ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist', id: 'skills', order: 11, label: () => t('panel'),
          }, SkillsIcon))
          ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'skills' }, SkillsPage))

          // A composer shortcut next to the input opens the same library, and a
          // second entry keeps the button reachable while a chat is open.
          ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
            name: 'conversation.input.left',
            id: 'skills-open',
            order: 30,
            locale: 'skillsAdmin',
          }, SkillsComposerButton))
        }

        // Registration is unconditional: the sidebar entry must exist even when
        // the RPC namespace is unavailable, otherwise the feature vanishes
        // silently instead of reporting its failure.
        start()
      },
    }
  },
})
