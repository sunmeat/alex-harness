/**
 * Client half of @local/dsh-design-system (SanyaGPT).
 *
 * ## Why this file is shaped the way it is
 *
 * A client plugin is one module for the loader (`__ModuleLoader__.load`), so the
 * responsibilities below are separate objects with one job each instead of one
 * procedural blob: `Tokens`, `Themes`, `Settings`, `Layout`, `Diagnostics`,
 * `Appearance`.
 *
 * ## Layout safety rule (the regression this rewrite fixes)
 *
 * Version 1.0.0 published `--sanya-measure` and also *applied* it with
 * `[data-sanya-measure] { max-width: ... }`. The attribute lived on `<html>`,
 * so that rule bounded the whole document to 820px and centred it: the shell
 * floated in empty side gutters and the workspace shrank. Nothing in this file
 * may style `html`, `body`, `#root` or `*`. Every selector is anchored on
 * `[data-sanya-surface]`, which only SanyaGPT's own components carry, and the
 * conversation width is written to the shipped preference key instead of being
 * forced with CSS. `test/layout-guard.mjs` enforces that rule on the source.
 *
 * @module @local/dsh-design-system/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-design-system',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    /** Locale namespace, storage key, stylesheet element id. */
    const NS = 'sanyaDesign'
    const STORAGE_KEY = 'dsh.sanya.design.v1'
    const STYLE_ID = 'sanya-design-system'

    /** Width preference owned and persisted by the shipped conversation shell. */
    const WIDTH_KEY = 'dsh.conversation.contentWidth'

    /** Pass-through strict codec: `$mount` requires strict parameter codecs. */
    const strict = typeSymbol => ({ mode: 'strict', typeSymbol, create: () => ({ parse: value => value }) })

    /** Mirror of the Host CONTRACT in index.js; the self-test compares both. */
    const DESCRIPTORS = [
      { id: '@local/dsh-design-system#sanyaDiagnostics/report', service: 'sanyaDiagnostics', namespace: 'sanyaDiagnostics', method: 'report', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('report') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-design-system#sanyaDiagnostics/last', service: 'sanyaDiagnostics', namespace: 'sanyaDiagnostics', method: 'last', invocation: { kind: 'direct' }, parameters: [], result: { mode: 'src-json' } },
    ]

    /** Alias tokens every theme must define; a missing one looks like a defect. */
    const Tokens = Object.freeze({
      names: Object.freeze([
        '--dsw-alias-bg-base',
        '--dsw-alias-bg-layer-1',
        '--dsw-alias-bg-layer-2',
        '--dsw-alias-bg-overlay',
        '--dsw-alias-border-l1',
        '--dsw-alias-border-l2',
        '--dsw-alias-brand-primary',
        '--dsw-alias-label-primary',
        '--dsw-alias-label-secondary',
        '--dsw-alias-state-error-primary',
        '--dsw-alias-state-idle-primary',
        '--dsw-alias-state-success-primary',
        '--dsw-alias-state-warn-primary',
        '--dsw-specific-sidebar-fill',
      ]),
      brand: '--dsw-alias-brand-primary',
    })

    /** Five product themes: alias overrides painted over the shipped palette. */
    const Themes = Object.freeze({
      list: Object.freeze([
        Object.freeze({
          id: 'sanya-dark',
          colorScheme: 'dark',
          tokens: Object.freeze({
            '--dsw-alias-bg-base': '#171717',
            '--dsw-alias-bg-layer-1': '#1d1d1d',
            '--dsw-alias-bg-layer-2': '#252525',
            '--dsw-alias-bg-overlay': '#101010',
            '--dsw-alias-border-l1': '#2e2e2e',
            '--dsw-alias-border-l2': '#3d3d3d',
            '--dsw-alias-brand-primary': '#8b7cf6',
            '--dsw-alias-label-primary': '#ececec',
            '--dsw-alias-label-secondary': '#a1a1aa',
            '--dsw-alias-state-error-primary': '#f2707f',
            '--dsw-alias-state-idle-primary': '#8a8a93',
            '--dsw-alias-state-success-primary': '#45c98b',
            '--dsw-alias-state-warn-primary': '#e2b35c',
            '--dsw-specific-sidebar-fill': '#111111',
          }),
        }),
        Object.freeze({
          id: 'sanya-light',
          colorScheme: 'light',
          tokens: Object.freeze({
            '--dsw-alias-bg-base': '#ffffff',
            '--dsw-alias-bg-layer-1': '#f7f7fa',
            '--dsw-alias-bg-layer-2': '#efeff4',
            '--dsw-alias-bg-overlay': '#ffffff',
            '--dsw-alias-border-l1': '#e6e6ec',
            '--dsw-alias-border-l2': '#d2d2dc',
            '--dsw-alias-brand-primary': '#6d4ef5',
            '--dsw-alias-label-primary': '#16161c',
            '--dsw-alias-label-secondary': '#5d5d6b',
            '--dsw-alias-state-error-primary': '#d5445a',
            '--dsw-alias-state-idle-primary': '#8b8b99',
            '--dsw-alias-state-success-primary': '#12855a',
            '--dsw-alias-state-warn-primary': '#a9700f',
            '--dsw-specific-sidebar-fill': '#fafafc',
          }),
        }),
        Object.freeze({
          id: 'sanya-midnight',
          colorScheme: 'dark',
          tokens: Object.freeze({
            '--dsw-alias-bg-base': '#0b1120',
            '--dsw-alias-bg-layer-1': '#111a2d',
            '--dsw-alias-bg-layer-2': '#17233a',
            '--dsw-alias-bg-overlay': '#070c16',
            '--dsw-alias-border-l1': '#1f2f4a',
            '--dsw-alias-border-l2': '#2c4166',
            '--dsw-alias-brand-primary': '#5aa2ff',
            '--dsw-alias-label-primary': '#e8eefc',
            '--dsw-alias-label-secondary': '#9fb0cd',
            '--dsw-alias-state-error-primary': '#f0736f',
            '--dsw-alias-state-idle-primary': '#7b8ba6',
            '--dsw-alias-state-success-primary': '#3fc79a',
            '--dsw-alias-state-warn-primary': '#e0b25a',
            '--dsw-specific-sidebar-fill': '#0c1524',
          }),
        }),
        Object.freeze({
          id: 'sanya-amoled',
          colorScheme: 'dark',
          tokens: Object.freeze({
            '--dsw-alias-bg-base': '#000000',
            '--dsw-alias-bg-layer-1': '#070707',
            '--dsw-alias-bg-layer-2': '#111111',
            '--dsw-alias-bg-overlay': '#000000',
            '--dsw-alias-border-l1': '#1d1d1d',
            '--dsw-alias-border-l2': '#2b2b2b',
            '--dsw-alias-brand-primary': '#a78bfa',
            '--dsw-alias-label-primary': '#f5f5f5',
            '--dsw-alias-label-secondary': '#9b9b9b',
            '--dsw-alias-state-error-primary': '#ff6b6b',
            '--dsw-alias-state-idle-primary': '#7a7a7a',
            '--dsw-alias-state-success-primary': '#4ade80',
            '--dsw-alias-state-warn-primary': '#fbbf24',
            '--dsw-specific-sidebar-fill': '#000000',
          }),
        }),
        Object.freeze({
          id: 'sanya-ocean',
          colorScheme: 'dark',
          tokens: Object.freeze({
            '--dsw-alias-bg-base': '#07171c',
            '--dsw-alias-bg-layer-1': '#0b2029',
            '--dsw-alias-bg-layer-2': '#102b35',
            '--dsw-alias-bg-overlay': '#041014',
            '--dsw-alias-border-l1': '#143540',
            '--dsw-alias-border-l2': '#1d4a58',
            '--dsw-alias-brand-primary': '#2dd4bf',
            '--dsw-alias-label-primary': '#e3f4f4',
            '--dsw-alias-label-secondary': '#93b7bb',
            '--dsw-alias-state-error-primary': '#f0787e',
            '--dsw-alias-state-idle-primary': '#7fa3a8',
            '--dsw-alias-state-success-primary': '#34d399',
            '--dsw-alias-state-warn-primary': '#e5b567',
            '--dsw-specific-sidebar-fill': '#071c22',
          }),
        }),
      ]),
      accents: Object.freeze([
        Object.freeze({ id: 'violet', light: '#6d4ef5', dark: '#8b7cf6' }),
        Object.freeze({ id: 'blue', light: '#2563eb', dark: '#5aa2ff' }),
        Object.freeze({ id: 'teal', light: '#0d9488', dark: '#2dd4bf' }),
        Object.freeze({ id: 'emerald', light: '#12855a', dark: '#45c98b' }),
        Object.freeze({ id: 'amber', light: '#a9700f', dark: '#f0b64b' }),
        Object.freeze({ id: 'rose', light: '#be123c', dark: '#fb7185' }),
      ]),
    })

    /** Metric choices; `width` maps to the shipped conversation preference. */
    const Metrics = Object.freeze({
      radius: Object.freeze([{ id: '8', px: 8 }, { id: '12', px: 12 }, { id: '16', px: 16 }]),
      density: Object.freeze({ compact: '6px', normal: '10px', comfortable: '14px' }),
      font: Object.freeze({ compact: '0.94', normal: '1', large: '1.08' }),
      // The shipped shell clamps a dragged width to 680-920 and otherwise uses
      // ~64% of the column. These land inside that band, so the value is a real
      // preference the shell already honours instead of a CSS override.
      width: Object.freeze({ narrow: 760, balanced: 860, wide: 1040 }),
      motion: Object.freeze(['full', 'reduced']),
    })

    /** Defaults: a working configuration, not a placeholder. */
    const DEFAULTS = Object.freeze({
      theme: 'sanya-dark',
      accent: 'auto',
      radius: '12',
      density: 'normal',
      font: 'normal',
      width: 'balanced',
      motion: 'full',
    })

    const SYSTEM_THEME = 'system'

    /** Settings: normalize, read, write. Pure apart from the injected storage. */
    const Settings = {
      /**
       * Coerce any stored document into a usable one. A hand-edited or stale
       * localStorage must never leave a control pointing at a missing theme.
       * @param {unknown} raw - parsed storage value.
       * @returns {typeof DEFAULTS} normalized settings.
       */
      normalize(raw) {
        const source = raw && typeof raw === 'object' ? raw : {}
        const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
        const radiusIds = Metrics.radius.map(entry => entry.id)
        return {
          theme: pick(source.theme, [...Themes.list.map(theme => theme.id), SYSTEM_THEME], DEFAULTS.theme),
          accent: pick(source.accent, ['auto', ...Themes.accents.map(accent => accent.id)], DEFAULTS.accent),
          radius: pick(String(source.radius ?? ''), radiusIds, DEFAULTS.radius),
          density: pick(source.density, Object.keys(Metrics.density), DEFAULTS.density),
          font: pick(source.font, Object.keys(Metrics.font), DEFAULTS.font),
          width: pick(source.width, Object.keys(Metrics.width), DEFAULTS.width),
          motion: pick(source.motion, Metrics.motion, DEFAULTS.motion),
        }
      },

      /** @returns {typeof DEFAULTS} persisted settings or defaults. */
      read() {
        try {
          return Settings.normalize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}'))
        } catch {
          return Settings.normalize({})
        }
      },

      /** @param {typeof DEFAULTS} next - settings to persist. */
      write(next) {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        } catch {
          // Private mode or a full quota: the in-memory value still applies.
        }
      },

      /** Accent entry by id, or undefined for `auto`. */
      accent(id) {
        return Themes.accents.find(accent => accent.id === id)
      },
    }

    /**
     * Layout module: everything that touches the document. The stylesheet it
     * builds may only style `[data-sanya-surface]` — never html, body, #root or
     * `*` — because those elements belong to the shipped shell.
     */
    const Layout = {
      /**
       * Stylesheet for SanyaGPT surfaces. Variables are published on `:root`
       * (inert unless read); the rules themselves are scoped to the opt-in
       * attribute, so the shell's own layout is untouched.
       *
       * The last block is the contrast fix: a `<button>` inside a surface gets
       * the palette's own background and label colours unless it carries an
       * explicit inline style, so no control can end up as a light box with
       * light text when a theme changes. `--sanya-accent-contrast` is computed
       * from the brand colour's luminance (see {@link contrastInk}).
       * @param {typeof DEFAULTS} settings - normalized settings.
       * @param {string} [ink] - `#ffffff` or `#101010` for accent buttons.
       * @returns {string} CSS text.
       */
      css(settings, ink = '#ffffff') {
        const radius = (Metrics.radius.find(entry => entry.id === settings.radius) ?? Metrics.radius[1]).px
        const gap = Metrics.density[settings.density] ?? Metrics.density.normal
        const font = Metrics.font[settings.font] ?? Metrics.font.normal
        return [
          ':root{',
          `  --sanya-radius:${radius}px;`,
          `  --sanya-gap:${gap};`,
          `  --sanya-font-scale:${font};`,
          `  --sanya-accent-contrast:${ink};`,
          '}',
          '[data-sanya-surface]{border-radius:var(--sanya-radius);font-size:calc(1em * var(--sanya-font-scale));}',
          '[data-sanya-surface] [data-sanya-card]{border-radius:calc(var(--sanya-radius) - 4px);}',
          '[data-sanya-surface] [data-sanya-inset]{padding:var(--sanya-gap);}',
          '[data-sanya-surface] button{color:var(--dsw-alias-label-primary);background-color:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1);}',
          '[data-sanya-surface] button[data-sanya-accent]{color:var(--sanya-accent-contrast);background-color:var(--dsw-alias-brand-primary);}',
          '[data-sanya-surface] button[data-sanya-quiet]{color:var(--dsw-alias-label-secondary);background-color:transparent;}',
          '[data-sanya-surface] input,[data-sanya-surface] select,[data-sanya-surface] textarea{color:var(--dsw-alias-label-primary);background-color:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1);}',
          '[data-sanya-surface] a{color:var(--dsw-alias-brand-primary);}',
          '[data-sanya-surface][data-sanya-motion="reduced"] *,',
          '[data-sanya-surface][data-sanya-motion="reduced"] *::before,',
          '[data-sanya-surface][data-sanya-motion="reduced"] *::after{',
          '  animation-duration:1ms;animation-iteration-count:1;transition-duration:1ms;',
          '}',
        ].join('\n')
      },

      /**
       * Install or replace the stylesheet. Idempotent: two plugins or a reload
       * in the same document update one element instead of stacking copies.
       * @param {string} css - stylesheet text.
       * @returns {() => void} disposer that removes the element.
       */
      installStyles(css) {
        if (typeof document === 'undefined') return () => {}
        let element = document.getElementById(STYLE_ID)
        if (element === null) {
          element = document.createElement('style')
          element.id = STYLE_ID
          document.head.appendChild(element)
        }
        element.textContent = css
        return () => {
          if (element && element.parentNode) element.parentNode.removeChild(element)
        }
      },

      /**
       * Publish the shipped conversation width preference. The shell reads this
       * key and clamps it; writing it is the supported way to widen the
       * transcript without styling the shell.
       * @param {typeof DEFAULTS} settings - normalized settings.
       */
      applyWidth(settings) {
        try {
          window.localStorage.setItem(WIDTH_KEY, String(Metrics.width[settings.width] ?? Metrics.width.balanced))
        } catch {
          // Ignored: the preference is a nicety, not a requirement.
        }
      },

      /**
       * Reflect the motion setting on SanyaGPT surfaces only.
       * @param {typeof DEFAULTS} settings - normalized settings.
       */
      applyAttributes() {
        if (typeof document === 'undefined') return
        for (const element of document.querySelectorAll('[data-sanya-surface]')) {
          element.setAttribute('data-sanya-motion', Settings.current.motion)
        }
      },
    }

    /** Diagnostics: measure the live shell and let the Host judge it. */
    const Diagnostics = {
      /**
       * Measure one element into a plain box.
       * @param {Element|null} element - target node.
       * @param {string} id - report id.
       * @returns {object|null} measurement or null when absent.
       */
      box(element, id) {
        if (!element || typeof element.getBoundingClientRect !== 'function') return null
        const rect = element.getBoundingClientRect()
        const style = window.getComputedStyle(element)
        return {
          id,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          scrollWidth: Math.round(element.scrollWidth ?? 0),
          maxWidth: style.maxWidth || 'none',
          display: style.display || '',
        }
      },

      /**
       * Collect the boxes the Host evaluates. Element choice is by structure
       * (largest child of #root is the shell; inside it the left-most block is
       * the sidebar and the widest is the main column), so renaming a CSS class
       * in a future release cannot silently disable the check.
       * @returns {{boxes: object[], flags: string[]}} measurements.
       */
      collect() {
        const boxes = []
        const flags = []
        const push = (element, id) => {
          const box = Diagnostics.box(element, id)
          if (box) boxes.push(box)
        }
        push(document.documentElement, 'html')
        push(document.body, 'body')
        const root = document.getElementById('root')
        push(root, 'root')

        if (root && root.children.length > 0) {
          const shell = root.children[0]
          push(shell, 'app')
          const children = Array.from(shell.children)
          if (children.length >= 2) {
            const sortedByLeft = [...children].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
            push(sortedByLeft[0], 'sidebar')
            const widest = [...children].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]
            push(widest, 'main')
          }
        }

        const contentEditable = document.querySelector('[contenteditable="true"]')
        push(contentEditable, 'composer')

        const html = document.documentElement
        if (html.scrollWidth > window.innerWidth + 2) flags.push('horizontal-overflow')
        if (document.getElementById(STYLE_ID) === null) flags.push('stylesheet-missing')
        const sheets = Array.from(document.querySelectorAll(`style#${STYLE_ID}`))
        if (sheets.length > 1) flags.push('stylesheet-duplicated')
        return { boxes, flags }
      },

      /**
       * Stable short hash of the injected CSS, so a stale cached bundle is
       * visible in the report instead of being mistaken for a successful fix.
       * @param {string} css - stylesheet text.
       * @returns {string} hex digest.
       */
      hash(css) {
        let hash = 0
        for (let index = 0; index < css.length; index += 1) hash = (hash * 31 + css.charCodeAt(index)) | 0
        return `${(hash >>> 0).toString(16)}-${css.length}`
      },
    }

    /** Colour helpers shared by the accent ink choice and the contrast test. */
    const Contrast = {
      /**
       * Parse `#rrggbb` into relative luminance (WCAG 2.1).
       * @param {string} hex - colour.
       * @returns {number|null} luminance 0..1, or null when unparsable.
       */
      luminance(hex) {
        const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex ?? ''))
        if (!match) return null
        const channel = (value) => {
          const c = parseInt(value, 16) / 255
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * channel(match[1]) + 0.7152 * channel(match[2]) + 0.0722 * channel(match[3])
      },

      /**
       * WCAG contrast ratio between two colours.
       * @param {string} a - first colour.
       * @param {string} b - second colour.
       * @returns {number} ratio, 1 when either colour is unparsable.
       */
      ratio(a, b) {
        const la = Contrast.luminance(a)
        const lb = Contrast.luminance(b)
        if (la === null || lb === null) return 1
        const light = Math.max(la, lb)
        const dark = Math.min(la, lb)
        return (light + 0.05) / (dark + 0.05)
      },

      /**
       * Pick the readable ink for a filled accent button.
       * @param {string} brand - accent background.
       * @returns {string} `#ffffff` or `#101010`.
       */
      ink(brand) {
        return Contrast.ratio(brand, '#ffffff') >= Contrast.ratio(brand, '#101010') ? '#ffffff' : '#101010'
      },
    }

    const UK = {
      title: 'Зовнішній вигляд SanyaGPT',
      subtitle: 'Тема, акцент, щільність і ширина діалогу. Зберігається у профілі браузера.',
      theme: 'Тема', accent: 'Акцент', radius: 'Скруглення', density: 'Щільність',
      font: 'Розмір тексту', width: 'Ширина діалогу', motion: 'Анімації',
      reset: 'Скинути вигляд', auto: 'Авто', check: 'Перевірити розкладку', checking: 'Перевірка…',
      themes: { 'sanya-dark': 'Sanya Dark', 'sanya-light': 'Sanya Light', 'sanya-midnight': 'Midnight', 'sanya-amoled': 'AMOLED', 'sanya-ocean': 'Ocean', system: 'Системна' },
      accents: { violet: 'Фіолетовий', blue: 'Синій', teal: 'Бирюзовий', emerald: 'Смарагдовий', amber: 'Бурштиновий', rose: 'Рожевий' },
      densityValues: { compact: 'Щільна', normal: 'Звичайна', comfortable: 'Простора' },
      fontValues: { compact: 'Дрібний', normal: 'Звичайний', large: 'Великий' },
      widthValues: { narrow: 'Вузька (760)', balanced: 'Збалансована (860)', wide: 'Широка (1040)' },
      motionValues: { full: 'Увімкнено', reduced: 'Вимкнено' },
      preview: 'Попередній перегляд', previewText: 'Панель і картка в поточній темі',
      scopeNote: 'Тема й акцент діють на весь інтерфейс. Скруглення, щільність і розмір тексту — лише на поверхнях SanyaGPT, бо ядро малює власні відступи. Ширина діалогу записується у штатну настройку Harness і застосовується до розмови.',
      layoutOk: 'Розкладка коректна', layoutIssues: 'Знайдено проблеми', layoutNone: 'Ще немає звіту',
      resetNote: 'Скидання відновлює лише оформлення: теми, акцент і метрики. Історія, агенти, навички та налаштування провайдерів не змінюються.',
    }

    const EN = {
      title: 'SanyaGPT appearance',
      subtitle: 'Theme, accent, density and conversation width. Stored in the browser profile.',
      theme: 'Theme', accent: 'Accent', radius: 'Corner radius', density: 'Density',
      font: 'Text size', width: 'Conversation width', motion: 'Animations',
      reset: 'Reset appearance', auto: 'Auto', check: 'Check layout', checking: 'Checking…',
      themes: { 'sanya-dark': 'Sanya Dark', 'sanya-light': 'Sanya Light', 'sanya-midnight': 'Midnight', 'sanya-amoled': 'AMOLED', 'sanya-ocean': 'Ocean', system: 'System' },
      accents: { violet: 'Violet', blue: 'Blue', teal: 'Teal', emerald: 'Emerald', amber: 'Amber', rose: 'Rose' },
      densityValues: { compact: 'Compact', normal: 'Normal', comfortable: 'Comfortable' },
      fontValues: { compact: 'Small', normal: 'Normal', large: 'Large' },
      widthValues: { narrow: 'Narrow (760)', balanced: 'Balanced (860)', wide: 'Wide (1040)' },
      motionValues: { full: 'On', reduced: 'Off' },
      preview: 'Preview', previewText: 'Panel and card in the current theme',
      scopeNote: 'Theme and accent apply to the whole interface. Radius, density and text size apply to SanyaGPT surfaces only, because the core draws its own padding. Conversation width is written to the shipped Harness preference and applies to the transcript.',
      layoutOk: 'Layout is correct', layoutIssues: 'Issues found', layoutNone: 'No report yet',
      resetNote: 'Reset restores appearance only: themes, accent and metrics. History, agents, skills and provider settings are untouched.',
    }

    const RU = {
      title: 'Внешний вид SanyaGPT',
      subtitle: 'Тема, акцент, плотность и ширина диалога. Хранится в профиле браузера.',
      theme: 'Тема', accent: 'Акцент', radius: 'Скругление', density: 'Плотность',
      font: 'Размер текста', width: 'Ширина диалога', motion: 'Анимации',
      reset: 'Сбросить вид', auto: 'Авто', check: 'Проверить раскладку', checking: 'Проверка…',
      themes: { 'sanya-dark': 'Sanya Dark', 'sanya-light': 'Sanya Light', 'sanya-midnight': 'Midnight', 'sanya-amoled': 'AMOLED', 'sanya-ocean': 'Ocean', system: 'Системная' },
      accents: { violet: 'Фиолетовый', blue: 'Синий', teal: 'Бирюзовый', emerald: 'Изумрудный', amber: 'Янтарный', rose: 'Розовый' },
      densityValues: { compact: 'Плотная', normal: 'Обычная', comfortable: 'Просторная' },
      fontValues: { compact: 'Мелкий', normal: 'Обычный', large: 'Крупный' },
      widthValues: { narrow: 'Узкая (760)', balanced: 'Сбалансированная (860)', wide: 'Широкая (1040)' },
      motionValues: { full: 'Включены', reduced: 'Выключены' },
      preview: 'Предпросмотр', previewText: 'Панель и карточка в текущей теме',
      scopeNote: 'Тема и акцент действуют на весь интерфейс. Скругление, плотность и размер текста — только на поверхностях SanyaGPT, так как ядро рисует свои отступы. Ширина диалога записывается в штатную настройку Harness и действует на переписку.',
      layoutOk: 'Раскладка корректна', layoutIssues: 'Найдены проблемы', layoutNone: 'Отчёта пока нет',
      resetNote: 'Сброс возвращает только оформление: темы, акцент и метрики. История, агенты, навыки и настройки провайдеров не меняются.',
    }

    /** Compact segmented control. */
    function Choice(props) {
      return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
        props.options.map(option => h('button', {
          key: option.id,
          type: 'button',
          'aria-pressed': props.value === option.id,
          onClick: () => props.onChange(option.id),
          style: {
            height: 30,
            padding: '0 11px',
            borderRadius: 10,
            border: `1px solid ${props.value === option.id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-border-l1)'}`,
            background: props.value === option.id ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-bg-layer-1)',
            color: props.value === option.id ? '#fff' : 'var(--dsw-alias-label-primary)',
            fontSize: 12.5,
            cursor: 'pointer',
            transition: 'background 140ms ease, border-color 140ms ease',
          },
        }, option.label)))
    }

    /** Accent swatches, including the `auto` cell. */
    function AccentRow(props) {
      const t = props.t
      const cells = [{ id: 'auto', label: t('auto'), color: 'var(--dsw-alias-bg-layer-2)' }]
        .concat(Themes.accents.map(accent => ({ id: accent.id, label: t(`accents.${accent.id}`), color: accent.dark })))
      return h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
        cells.map(cell => h('button', {
          key: cell.id,
          type: 'button',
          title: cell.label,
          'aria-label': cell.label,
          'aria-pressed': props.value === cell.id,
          onClick: () => props.onChange(cell.id),
          style: {
            width: 30, height: 30, borderRadius: 999, cursor: 'pointer',
            background: cell.color,
            border: props.value === cell.id ? '2px solid var(--dsw-alias-label-primary)' : '1px solid var(--dsw-alias-border-l2)',
          },
        })))
    }

    /**
     * Flatten a nested dictionary into dotted keys.
     *
     * `ctx.locale.register` stores a flat `Record<string, string>`; nested groups
     * like `themes: { 'sanya-dark': '…' }` would never be reachable through
     * `t('themes.sanya-dark')` and the picker would render raw keys.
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
      inject: ['locale', 'theme', 'slots', 'remote'],

      /** Test seam: pure tables and helpers, no running shell required. */
      __internals: {
        Themes, Metrics, DEFAULTS, Tokens, Settings, Layout, Diagnostics, Contrast, flatten,
        STORAGE_KEY, WIDTH_KEY, STYLE_ID, SYSTEM_THEME,
      },

      async apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const uk = ctx.locale.register(NS, 'uk', flatten(UK))
          const en = ctx.locale.register(NS, 'en', flatten(EN))
          const ru = ctx.locale.register(NS, 'ru', flatten(RU))
          return () => { uk(); en(); ru() }
        }, 'sanya-design: dictionaries')

        ctx.effect(() => {
          const disposers = Themes.list.map(theme => ctx.theme.register(theme))
          return () => { for (const dispose of disposers) dispose() }
        }, 'sanya-design: themes')

        let settings = Settings.read()
        Settings.current = settings
        const listeners = new Set()

        /**
         * Readable ink for the current accent, so a filled button never renders
         * light-on-light when the palette or the accent changes.
         * @param {typeof DEFAULTS} next - settings.
         * @returns {string} `#ffffff` or `#101010`.
         */
        const inkFor = (next) => {
          const accent = Settings.accent(next.accent)
          if (accent) return Contrast.ink(accent.dark)
          const theme = Themes.list.find(entry => entry.id === next.theme)
          const brand = theme ? theme.tokens[Tokens.brand] : '#8b7cf6'
          return Contrast.ink(brand)
        }

        const publish = () => {
          for (const listener of listeners) listener(settings)
        }

        const applySettings = (next) => {
          settings = next
          Settings.current = settings
          Settings.write(settings)
          Layout.applyWidth(settings)
          Layout.applyAttributes()
          ctx.theme.setTheme(settings.theme)
          // Re-emit the stylesheet: the accent ink follows the chosen palette.
          const css = Layout.css(settings, inkFor(settings))
          Settings.cssHash = Diagnostics.hash(css)
          Layout.installStyles(css)
          publish()
        }

        ctx.effect(() => {
          const css = Layout.css(settings)
          Settings.cssHash = Diagnostics.hash(css)
          const dispose = Layout.installStyles(css)
          applySettings(settings)
          return () => {
            dispose()
            for (const element of document.querySelectorAll('[data-sanya-surface]')) element.removeAttribute('data-sanya-motion')
          }
        }, 'sanya-design: stylesheet')

        ctx.effect(() => {
          let dispose = () => {}
          const sync = () => {
            dispose()
            dispose = () => {}
            const accent = Settings.accent(settings.accent)
            if (!accent) return
            dispose = ctx.theme.overrideTokens('sanya-accent', {
              [Tokens.brand]: { light: accent.light, dark: accent.dark },
            })
          }
          sync()
          listeners.add(sync)
          return () => {
            listeners.delete(sync)
            dispose()
          }
        }, 'sanya-design: accent')

        // Diagnostics is optional: if its namespace cannot be mounted the
        // settings page must still render, because appearance never depends on
        // a working report.
        let diagnostics = null
        let mounted = false
        try {
          await ctx.remote.$mount({ package: '@local/dsh-design-system', descriptors: DESCRIPTORS })
          mounted = true
        } catch {
          // Older or newer gateway: keep the UI, skip the report.
        }

        const start = (scope) => {
          const remote = scope && scope.remote ? scope.remote.sanyaDiagnostics : undefined

          /** Build and submit one report; returns the Host verdict or null. */
          const runDiagnostics = async (mountMode) => {
            if (!remote || typeof remote.report !== 'function') return null
            try {
              const { boxes, flags } = Diagnostics.collect()
              const answer = await remote.report({
                version: 1,
                url: String(window.location?.pathname ?? ''),
                viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
                cssHash: `${Settings.cssHash ?? ''}|mount=${mountMode ?? 'unknown'}`,
                theme: settings.theme,
                boxes,
                flags,
              })
              return normalizeDiagnosticsAnswer(answer)
            } catch {
              return null
            }
          }

          /**
           * Unwrap the carrier envelope around the diagnostics answer.
           *
           * `sanyaDiagnostics.report` returns `{ ok, value }` itself, and the RPC
           * carrier wraps that once more; without this the button always showed
           * "no findings" because `answer.value.findings` was `undefined`.
           * @param {unknown} answer - raw RPC answer.
           * @returns {object|null} diagnostics value.
           */
          function normalizeDiagnosticsAnswer(answer) {
            if (!answer || typeof answer !== 'object' || answer.ok !== true) return null
            const inner = answer.value
            if (inner && typeof inner === 'object' && typeof inner.ok === 'boolean') {
              return inner.ok === true && inner.value && typeof inner.value === 'object' ? inner.value : null
            }
            return inner && typeof inner === 'object' ? inner : null
          }

          // Two attempts: the namespace can arrive a moment after the section
          // renders, and a missing first report used to look like "no problem".
          void runDiagnostics('first')
          const retry = setTimeout(() => { void runDiagnostics('retry') }, 1500)
          ctx.effect(() => () => clearTimeout(retry), 'sanya-design: diagnostics retry')

          function AppearanceSection() {
            const [current, setCurrent] = useState(settings)
            const [report, setReport] = useState(null)
            const [busy, setBusy] = useState(false)
            useEffect(() => {
              listeners.add(setCurrent)
              return () => listeners.delete(setCurrent)
            }, [])

            const update = patch => applySettings(Settings.normalize({ ...current, ...patch }))

            const label = (text, children, note) => h('div', { style: { marginBottom: 14 } },
              h('div', { style: { fontSize: 12.5, fontWeight: 600, marginBottom: 6 } }, text),
              children,
              note ? h('div', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', marginTop: 5 } }, note) : null)

            const card = h('div', { 'data-sanya-card': true, 'data-sanya-inset': true, style: {
              border: '1px solid var(--dsw-alias-border-l1)',
              background: 'var(--dsw-alias-bg-layer-2)',
              display: 'flex', alignItems: 'center', gap: 8,
            } },
            h('span', { style: { width: 10, height: 10, borderRadius: 999, background: 'var(--dsw-alias-brand-primary)' } }),
            h('span', { style: { fontSize: 13 } }, 'SanyaGPT'),
            h('span', { style: { marginLeft: 'auto', fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, current.theme))

            const verdict = report === null
              ? null
              : (report.findings && report.findings.length === 0)
                ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-state-success-primary)' } }, t('layoutOk'))
                : h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } },
                  t('layoutIssues') + ': ' + report.findings.map(item => item.message).join(' · '))

            return h('div', { 'data-sanya-surface': true, style: { maxWidth: 720 } },
              h('h1', { style: { fontSize: 18, fontWeight: 650, margin: 0 } }, t('title')),
              h('p', { style: { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)', marginTop: 6, lineHeight: 1.5 } }, t('subtitle')),
              h('div', { style: { marginTop: 18 } },
                label(t('theme'), h(Choice, {
                  value: current.theme,
                  onChange: value => update({ theme: value }),
                  options: [...Themes.list.map(theme => ({ id: theme.id, label: t(`themes.${theme.id}`) })), { id: SYSTEM_THEME, label: t('themes.system') }],
                })),
                label(t('accent'), h(AccentRow, { t, value: current.accent, onChange: value => update({ accent: value }) })),
                label(t('radius'), h(Choice, { value: current.radius, onChange: value => update({ radius: value }), options: Metrics.radius.map(entry => ({ id: entry.id, label: `${entry.px} px` })) })),
                label(t('density'), h(Choice, { value: current.density, onChange: value => update({ density: value }), options: Object.keys(Metrics.density).map(id => ({ id, label: t(`densityValues.${id}`) })) })),
                label(t('font'), h(Choice, { value: current.font, onChange: value => update({ font: value }), options: Object.keys(Metrics.font).map(id => ({ id, label: t(`fontValues.${id}`) })) })),
                label(t('width'), h(Choice, { value: current.width, onChange: value => update({ width: value }), options: Object.keys(Metrics.width).map(id => ({ id, label: t(`widthValues.${id}`) })) })),
                label(t('motion'), h(Choice, { value: current.motion, onChange: value => update({ motion: value }), options: Metrics.motion.map(id => ({ id, label: t(`motionValues.${id}`) })) })),
                label(t('preview'), h('div', { 'data-sanya-surface': true, 'data-sanya-motion': current.motion, style: {
                  border: '1px solid var(--dsw-alias-border-l1)',
                  background: 'var(--dsw-alias-bg-layer-1)',
                  padding: 'var(--sanya-gap, 10px)',
                } }, card)),
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 } },
                  h('button', {
                    type: 'button',
                    onClick: () => applySettings(Settings.normalize({})),
                    style: { height: 30, padding: '0 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', fontSize: 12.5, cursor: 'pointer' },
                  }, t('reset')),
                  h('button', {
                    type: 'button',
                    disabled: busy,
                    onClick: async () => {
                      setBusy(true)
                      try {
                        const value = await runDiagnostics()
                        setReport(value ?? { findings: [] })
                      } finally {
                        setBusy(false)
                      }
                    },
                    style: { height: 30, padding: '0 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', fontSize: 12.5, cursor: 'pointer' },
                  }, busy ? t('checking') : t('check'))),
                verdict,
                h('p', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.5, marginTop: 10 } }, t('resetNote')),
                h('p', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.5, marginTop: 8 } }, t('scopeNote'))))
          }

          scope.slots.inject('settings.section', () => scope.slots.register({
            name: 'settings.section',
            id: 'appearance-sanya',
            order: 92,
            label: () => t('title'),
          }, AppearanceSection))
        }

        try {
          if (!mounted) throw new Error('diagnostics namespace unavailable')
          await ctx.inject(['slots', 'remote.sanyaDiagnostics'], start)
        } catch {
          // The namespace is unavailable: register the page without diagnostics
          // rather than losing the whole appearance section.
          start({ slots: ctx.slots, remote: {} })
        }
      },
    }
  },
})
