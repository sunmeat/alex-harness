/**
 * Client half of @local/dsh-sanya-branding.
 *
 * Personal visual layer over the shipped DeepSeek Harness UI:
 *  - sidebar brand mark + name (`sidebar.brand.mark|name`, single slots),
 *  - document/window title guard that rewrites the product name,
 *  - Settings → Personalization and Settings → About sections.
 *
 * Everything here is an established Client extension point: Slot
 * registrations, the locale registry, and the settings section list. No ASAR
 * file, package identifier, config key, RPC namespace or internal service name
 * is touched, so updates and Standard/Creator modes keep working.
 *
 * Settings persist in `localStorage` (per browser profile, shared by every
 * workspace) because the Host has no personalization schema to attach to.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-sanya-branding',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    /** Original product name written by the shipped DocumentTitle component. */
    const ORIGINAL_NAME = 'DeepSeek Harness'
    /**
     * Harness version read from the running shell. A hard-coded literal here went
     * stale on every update and made the About page state a false version, so the
     * value now comes from the boot payload when the surface exposes one.
     * @returns {string|undefined} version string, or undefined when unknown.
     */
    function harnessVersion() {
      const boot = window.__DSH_BOOT__
      const candidates = [
        boot && boot.version,
        boot && boot.build && boot.build.version,
        boot && boot.product && boot.product.version,
      ]
      for (const value of candidates) {
        if (typeof value === 'string' && value.trim() !== '') return value.trim()
      }
      return undefined
    }
    const PERSONALIZATION_VERSION = '1.1.0'
    const PERSONALIZATION_ROUND = '5'
    const STORAGE_KEY = 'dsh.sanya.branding.v1'

/** Previous default brand names replaced by the migration below. */
const LEGACY_NAMES = new Set(['Саня Харнес', 'Sanya Harness', 'Саня Харнесс', 'SanyaGPT'])
    const DEFAULTS = Object.freeze({
      enabled: true,
      appName: 'Alex Harness',
      subtitle: 'Персональне AI-середовище',
      userName: '',
    })

    const EXTENSIONS = Object.freeze([
      { package: '@local/dsh-uk-locale', version: '1.0.0', purpose: 'Українська локалізація інтерфейсу' },
      { package: '@local/dsh-dots', version: '1.1.0', purpose: 'Автономні агенти, розклади, пам\'ять та історія' },
      { package: '@local/dsh-sanya-branding', version: '1.0.0', purpose: 'Персональний брендинг і налаштування' },
    ])

    const UK = {
      'nav.personalization': 'Персоналізація',
      'nav.about': 'Про застосунок',
      'p.title': 'Персоналізація',
      'p.lead': 'Назва, підзаголовок і мова зберігаються локально та діють у всіх робочих просторах.',
      'p.appName': 'Назва застосунку',
      'p.appNameHint': 'Відображається в боковому меню, заголовку вікна та розділі «Про застосунок».',
      'p.userName': 'Ім\'я користувача',
      'p.userNameHint': 'Використовується у вітанні та підказці до назви.',
      'p.greeting': 'Вітаю, {name}!',
      'p.subtitle': 'Підзаголовок',
      'p.subtitleHint': 'Показується підказкою до назви та в розділі «Про застосунок».',
      'p.language': 'Мова інтерфейсу',
      'p.languageHint': 'Змінює мову всього інтерфейсу; мова відповідей моделі задається інструкціями агента.',
      'p.enabled': 'Увімкнути персональний брендинг',
      'p.enabledHint': 'Вимкнення повертає стандартну назву DeepSeek Harness без втрати налаштувань.',
      'p.reset': 'Скинути до стандартних',
      'p.saved': 'Збережено локально.',
      'p.greetingNotice': 'Вітання на стартовому екрані змінюється разом із мовою інтерфейсу (переклад «hero.headline»).',
      'a.title': 'Про застосунок',
      'a.app': 'Застосунок',
      'a.edition': 'Видання',
      'a.editionValue': 'Personal Edition',
      'a.basedOn': 'Створено на основі',
      'a.dshVersion': 'Версія оригінального DSH',
      'a.unknown': 'невідомо',
      'a.personalization': 'Версія персоналізації',
      'a.round': 'Раунд персоналізації',
      'a.extensions': 'Встановлені локальні розширення',
      'a.license': 'Ліцензія оригінального проєкту',
      'a.licenseValue': 'MIT',
      'a.original': 'DeepSeek Harness — відкритий проєкт DeepSeek. Назви пакетів, моделей, провайдерів і внутрішні ідентифікатори не змінювалися.',
      'a.storage': 'Персональні параметри зберігаються локально в цьому браузерному профілі.',
    }

    const EN = {
      'nav.personalization': 'Personalization',
      'nav.about': 'About',
      'p.title': 'Personalization',
      'p.lead': 'The name, subtitle and language are stored locally and apply to every workspace.',
      'p.appName': 'Application name',
      'p.appNameHint': 'Shown in the sidebar, the window title and the About section.',
      'p.userName': 'User name',
      'p.userNameHint': 'Used in the greeting and in the name tooltip.',
      'p.greeting': 'Hello, {name}!',
      'p.subtitle': 'Subtitle',
      'p.subtitleHint': 'Shown as a tooltip on the name and in the About section.',
      'p.language': 'Interface language',
      'p.languageHint': 'Changes the whole interface; the model reply language is set by the agent instructions.',
      'p.enabled': 'Enable personal branding',
      'p.enabledHint': 'Turning it off restores the standard DeepSeek Harness name without losing settings.',
      'p.reset': 'Reset to defaults',
      'p.saved': 'Saved locally.',
      'p.greetingNotice': 'The start-screen greeting follows the interface language (the "hero.headline" translation).',
      'a.title': 'About',
      'a.app': 'Application',
      'a.edition': 'Edition',
      'a.editionValue': 'Personal Edition',
      'a.basedOn': 'Built on',
      'a.dshVersion': 'Original DSH version',
      'a.unknown': 'unknown',
      'a.personalization': 'Personalization version',
      'a.round': 'Personalization round',
      'a.extensions': 'Installed local extensions',
      'a.license': 'Original project license',
      'a.licenseValue': 'MIT',
      'a.original': 'DeepSeek Harness is an open project by DeepSeek. Package, model, provider and internal identifier names are unchanged.',
      'a.storage': 'Personal settings are stored locally in this browser profile.',
    }

    /* ── Store ────────────────────────────────────────────────────────────── */

    function readSettings() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return { ...DEFAULTS }
        const parsed = JSON.parse(raw)
        const merged = { ...DEFAULTS, ...(parsed && typeof parsed === 'object' ? parsed : {}) }
        // Migration: the old default brand string is replaced once; any other
        // user-chosen name is preserved verbatim.
        if (LEGACY_NAMES.has(merged.appName)) merged.appName = DEFAULTS.appName
        return merged
      } catch (error) {
        return { ...DEFAULTS }
      }
    }

    let settings = readSettings()
    const listeners = new Set()

    function persist() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
      } catch (error) {
        // A private-mode denial must not break the interface.
      }
    }

    function update(patch) {
      settings = { ...settings, ...patch }
      persist()
      rewriteTitle()
      for (const listener of listeners) listener(settings)
    }

    function useSettings() {
      const [snapshot, setSnapshot] = useState(settings)
      useEffect(() => {
        const listener = (next) => setSnapshot({ ...next })
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }, [])
      return snapshot
    }

    /* ── Document / window title ──────────────────────────────────────────── */

    let lastAppliedName = null

    const effectiveName = () => (settings.appName && settings.appName.trim()) || DEFAULTS.appName

    function rewriteTitle() {
      if (typeof document === 'undefined') return
      if (!settings.enabled) {
        if (lastAppliedName && document.title.includes(lastAppliedName)) {
          document.title = document.title.split(lastAppliedName).join(ORIGINAL_NAME)
        }
        lastAppliedName = null
        return
      }
      const name = effectiveName()
      const current = document.title
      let next = current
      if (lastAppliedName && lastAppliedName !== name) {
        next = next.split(lastAppliedName).join(name)
      }
      if (next.includes(ORIGINAL_NAME)) next = next.split(ORIGINAL_NAME).join(name)
      if (next !== current) {
        document.title = next
        lastAppliedName = name
      } else if (!next.includes(name)) {
        // An empty or fully custom title (for example a session title without
        // the product suffix): keep the personal name visible.
        if (next === '' || next === 'undefined') {
          document.title = name
          lastAppliedName = name
        }
      }
    }

    function startTitleGuard() {
      rewriteTitle()
      if (typeof MutationObserver === 'undefined' || !document.head) return () => {}
      const observer = new MutationObserver(() => { rewriteTitle() })
      observer.observe(document.head, { childList: true, subtree: true, characterData: true })
      return () => { observer.disconnect() }
    }

    /* ── Visual primitives ────────────────────────────────────────────────── */

    const c = {
      section: { display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 2px 32px', color: 'var(--dsw-alias-label-primary)' },
      h1: { margin: 0, fontSize: 18, fontWeight: 650, letterSpacing: '-0.01em' },
      lead: { margin: 0, fontSize: 12.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)' },
      group: { display: 'flex', flexDirection: 'column', gap: 12, padding: 16, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, background: 'var(--dsw-alias-bg-layer-1)' },
      field: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 },
      label: { fontWeight: 600 },
      hint: { fontSize: 11.5, lineHeight: 1.45, color: 'var(--dsw-alias-label-secondary)' },
      input: { font: 'inherit', fontSize: 13, padding: '7px 9px', borderRadius: 7, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', width: '100%', boxSizing: 'border-box' },
      row: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' },
      checkRow: { display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 12.5 },
      btn: { font: 'inherit', fontSize: 12.5, padding: '6px 12px', borderRadius: 7, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer' },
      btnPrimary: { borderColor: 'var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-bg-base)', fontWeight: 600 },
      table: { display: 'grid', gridTemplateColumns: 'minmax(150px, 220px) 1fr', gap: '8px 16px', fontSize: 12.5 },
      key: { color: 'var(--dsw-alias-label-secondary)' },
      value: { color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      badge: { fontSize: 10.5, padding: '1px 7px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)' },
      list: { display: 'flex', flexDirection: 'column', gap: 8 },
      item: { display: 'flex', flexDirection: 'column', gap: 2, padding: '8px 10px', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2)' },
      mono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11.5 },
    }

    /** Sidebar mark: a personal monogram instead of the shipped whale. */
    function BrandMark(props) {
      const size = typeof props.size === 'number' ? props.size : 24
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 1.5, y: 1.5, width: 21, height: 21, rx: 6.5, fill: 'var(--dsw-alias-brand-primary)', opacity: 0.14 }),
        h('rect', { x: 1.5, y: 1.5, width: 21, height: 21, rx: 6.5, stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.4 }),
        h('path', {
          d: 'M15.6 9.1c-.9-.7-2-1.1-3.1-1.1-1.9 0-3.2.9-3.2 2.2 0 1.1.8 1.8 2.4 2.2l1.2.3c.9.2 1.3.5 1.3 1 0 .6-.7 1.1-1.7 1.1-1 0-1.8-.3-2.5-.9',
          stroke: 'var(--dsw-alias-brand-primary)', strokeWidth: 1.9, strokeLinecap: 'round', fill: 'none',
        }),
        h('circle', { cx: 18.6, cy: 6.4, r: 1.5, fill: 'var(--dsw-alias-brand-primary)' }))
    }

    /** Sidebar name: the personal app name, with the subtitle as a tooltip. */
    function BrandName() {
      const snapshot = useSettings()
      const name = snapshot.enabled ? ((snapshot.appName || '').trim() || DEFAULTS.appName) : 'DeepSeek Harness'
      return h('span', {
        title: snapshot.enabled
          ? [snapshot.subtitle, snapshot.userName].filter(Boolean).join(' · ')
          : undefined,
        'data-sanya-brand-name': snapshot.enabled ? '' : undefined,
        style: { fontSize: 16, fontWeight: 650, letterSpacing: '0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 },
      }, name)
    }

    /* ── Settings pages ───────────────────────────────────────────────────── */

    function Field(props) {
      return h('label', { style: c.field },
        h('span', { style: c.label }, props.label),
        h('input', {
          style: c.input,
          value: props.value,
          spellCheck: false,
          placeholder: props.placeholder,
          onChange: (event) => props.onChange(event.target.value),
        }),
        props.hint ? h('span', { style: c.hint }, props.hint) : null)
    }

    function InfoRow(props) {
      return h('div', { style: c.row },
        h('span', { style: { minWidth: 0 } },
          h('div', { style: { fontSize: 12.5 } }, props.label),
          props.hint ? h('div', { style: c.hint }, props.hint) : null),
        props.children)
    }

    function PersonalizationSection() {
      const snapshot = useSettings()
      const [saved, setSaved] = useState(false)
      const [locale, setLocale] = useState(null)
      const [languages, setLanguages] = useState([])

      useEffect(() => {
        setLocale(ctxLocale.getSnapshot().active)
        setLanguages(ctxLocale.getSnapshot().locales)
        const unsubscribe = ctxLocale.subscribe(() => {
          const next = ctxLocale.getSnapshot()
          setLocale(next.active)
          setLanguages(next.locales)
        })
        return unsubscribe
      }, [])

      const commit = (patch) => {
        update(patch)
        setSaved(true)
      }

      return h('div', { style: c.section },
        h('div', null,
          h('h1', { style: c.h1 }, t('p.title')),
          h('p', { style: c.lead }, t('p.greeting').replace('{name}', snapshot.userName)),
          h('p', { style: c.lead }, t('p.lead'))),
        h('div', { style: c.group },
          h(Field, {
            label: t('p.appName'),
            hint: t('p.appNameHint'),
            value: snapshot.appName,
            onChange: (value) => commit({ appName: value }),
          }),
          h(Field, {
            label: t('p.subtitle'),
            hint: t('p.subtitleHint'),
            value: snapshot.subtitle,
            onChange: (value) => commit({ subtitle: value }),
          }),
          h(Field, {
            label: t('p.userName'),
            hint: t('p.userNameHint'),
            value: snapshot.userName,
            onChange: (value) => commit({ userName: value }),
          })),
        h('div', { style: c.group },
          h(InfoRow, { label: t('p.language'), hint: t('p.languageHint') },
            h('select', {
              style: { ...c.input, width: 'auto', minWidth: 180 },
              value: locale ?? 'uk',
              onChange: (event) => { ctxLocale.setLocale(event.target.value); setSaved(true) },
            }, languages.map(entry => h('option', { key: entry.id, value: entry.id }, entry.label))))),
        h('div', { style: c.group },
          h('label', { style: c.checkRow },
            h('input', {
              type: 'checkbox',
              checked: Boolean(snapshot.enabled),
              onChange: (event) => commit({ enabled: event.target.checked }),
            }),
            h('span', null,
              h('div', { style: { fontWeight: 600 } }, t('p.enabled')),
              h('div', { style: c.hint }, t('p.enabledHint')))),
          h('div', { style: c.row },
            h('span', { style: c.hint }, saved ? t('p.saved') : t('p.greetingNotice')),
            h('button', {
              type: 'button',
              style: c.btn,
              onClick: () => { update({ ...DEFAULTS }); setSaved(true) },
            }, t('p.reset')))))
    }

    function AboutSection() {
      return h('div', { style: c.section },
        h('div', null,
          h('h1', { style: c.h1 }, t('a.title')),
          h('p', { style: c.lead }, t('a.original'))),
        h('div', { style: c.group },
          h('div', { style: c.table },
            h('span', { style: c.key }, t('a.app')),
            h('span', { style: c.value }, h('strong', null, 'Alex Harness'), ' ', h('span', { style: c.badge }, 'Sanya Harness')),
            h('span', { style: c.key }, t('a.edition')),
            h('span', { style: c.value }, t('a.editionValue')),
            h('span', { style: c.key }, t('a.basedOn')),
            h('span', { style: c.value }, 'DeepSeek Harness'),
            h('span', { style: c.key }, t('a.dshVersion')),
            h('span', { style: { ...c.value, ...c.mono } }, harnessVersion() ?? t('a.unknown')),
            h('span', { style: c.key }, t('a.personalization')),
            h('span', { style: { ...c.value, ...c.mono } }, PERSONALIZATION_VERSION),
            h('span', { style: c.key }, t('a.round')),
            h('span', { style: c.value }, PERSONALIZATION_ROUND),
            h('span', { style: c.key }, t('a.license')),
            h('span', { style: c.value }, t('a.licenseValue')))),
        h('div', { style: c.group },
          h('div', { style: { fontWeight: 600, fontSize: 12.5 } }, t('a.extensions')),
          h('div', { style: c.list }, EXTENSIONS.map(entry => h('div', { style: c.item, key: entry.package },
            h('div', { style: c.row },
              h('span', { style: c.mono }, entry.package),
              h('span', { style: c.badge }, entry.version)),
            h('div', { style: c.hint }, entry.purpose)))),
          h('div', { style: c.hint }, t('a.storage'))))
    }

    /* ── Plugin ───────────────────────────────────────────────────────────── */

    let ctxLocale
    let t = (key) => key

    return {
      inject: ['locale', 'slots'],
      apply(ctx) {
        ctxLocale = ctx.locale
        t = ctx.locale.bind('sanya')

        ctx.effect(() => ctx.locale.register('sanya', { uk: UK, en: EN }), 'sanya: dictionaries')
        ctx.effect(() => startTitleGuard(), 'sanya: document title')

        ctx.slots.inject('sidebar.brand.mark', () =>
          ctx.slots.register({ name: 'sidebar.brand.mark', priority: -100 }, BrandMark))
        ctx.slots.inject('sidebar.brand.name', () =>
          ctx.slots.register({ name: 'sidebar.brand.name', priority: -100 }, BrandName))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'personalization',
          order: 90,
          label: () => t('nav.personalization'),
        }, PersonalizationSection))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'about',
          order: 100,
          label: () => t('nav.about'),
        }, AboutSection))
      },
    }
  },
})
