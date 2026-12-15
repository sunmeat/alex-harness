/**
 * Client half of @local/dsh-home (SANYA AI).
 *
 * One composition page, no new data of its own:
 * - greeting and Kyiv clock are computed locally, once a minute;
 * - the model/provider line and balance come from the existing `usage`
 *   namespace when it is mounted (plain RPC, no model request);
 * - the link strip reuses the board written by `@local/dsh-quick-links`;
 * - every tile navigates through `ctx.layout.selectPanel`, so a tile can only
 *   open a section that actually exists.
 *
 * Missing data is rendered as "Немає даних" — never as a zero or a guess.
 *
 * @module @local/dsh-home/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-home',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo } = React

    const NS = 'sanyaHome'
    const LINKS_KEY = 'dsh.sanya.links.v1'
    const BRANDING_KEY = 'dsh.sanya.branding.v1'

    const T = {
      bg: 'var(--dsw-alias-bg-base)', layer1: 'var(--dsw-alias-bg-layer-1)', layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)', border2: 'var(--dsw-alias-border-l2)',
      text: 'var(--dsw-alias-label-primary)', muted: 'var(--dsw-alias-label-secondary)',
      accent: 'var(--dsw-alias-brand-primary)',
    }

    /** Sections this page can navigate to; ids are the live `main` keys. */
    const SECTIONS = Object.freeze([
      Object.freeze({ id: 'conversation', label: 'Новий чат', key: 'nav.chat', icon: 'chat' }),
      Object.freeze({ id: 'skills', label: 'Навички', key: 'nav.skills', icon: 'spark' }),
      Object.freeze({ id: 'plugins', label: 'Плагіни', key: 'nav.plugins', icon: 'grid' }),
      Object.freeze({ id: 'schedules', label: 'Автоматизації', key: 'nav.automations', icon: 'clock' }),
      Object.freeze({ id: 'dots', label: 'Мої агенти', key: 'nav.agents', icon: 'robot' }),
      Object.freeze({ id: 'usage', label: 'Токени та витрати', key: 'nav.usage', icon: 'bars' }),
      Object.freeze({ id: 'links', label: 'Швидкий доступ', key: 'nav.links', icon: 'link' }),
    ])

    /** Secondary tools moved off the sidebar; each opens an existing section. */
    const TOOLS = Object.freeze([
      Object.freeze({ id: 'usage', key: 'tools.usage' }),
      Object.freeze({ id: 'skills', key: 'tools.skills' }),
      Object.freeze({ id: 'links', key: 'tools.links' }),
      Object.freeze({ id: 'plugins', key: 'tools.plugins' }),
      Object.freeze({ id: 'schedules', key: 'tools.automations' }),
      Object.freeze({ id: 'dots', key: 'tools.agents' }),
    ])

    const ICONS = {
      chat: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 4V5z',
      spark: 'M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z',
      grid: 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z',
      clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v5l3 2',
      robot: 'M9 3h6v3H9V3zM5 9h14v10H5V9zm3 4h2m4 0h2',
      bars: 'M4 19V9m5 10V5m5 14v-7m5 7V7',
      link: 'M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1',
    }

    /** Greeting for the current hour (Kyiv). */
    function greeting(hour) {
      if (hour < 5) return 'greet.night'
      if (hour < 12) return 'greet.morning'
      if (hour < 18) return 'greet.day'
      return 'greet.evening'
    }

    /** Kyiv wall-clock parts, independent of the host zone. */
    function kyivNow(date) {
      const parts = new Intl.DateTimeFormat('uk-UA', {
        timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit',
        day: '2-digit', month: 'long', weekday: 'long', hour12: false,
      }).formatToParts(date)
      const get = type => parts.find(entry => entry.type === type)?.value ?? ''
      return {
        hour: Number(get('hour')),
        time: `${get('hour')}:${get('minute')}`,
        date: `${get('weekday')}, ${get('day')} ${get('month')}`,
      }
    }

    /** Read a stored JSON document without throwing. */
    function readJson(key) {
      try {
        return JSON.parse(window.localStorage.getItem(key) || 'null')
      } catch {
        return null
      }
    }

    /**
     * Unwrap the carrier envelope around a `usage.summary` answer.
     *
     * The Host method returns `{ ok, value }` and the RPC carrier wraps that once
     * more, so `answer.value` is the envelope, not the summary. Reading
     * `summary.balance` off it left every tile empty while the page reported no
     * error — a silent loss. Pure, so it is unit-tested directly.
     * @param {unknown} answer - raw RPC answer.
     * @returns {object|null} summary payload, or null when unusable.
     */
    function unwrapSummary(answer) {
      if (!answer || typeof answer !== 'object' || answer.ok !== true) return null
      const inner = answer.value
      if (inner && typeof inner === 'object' && typeof inner.ok === 'boolean') {
        return inner.ok === true && inner.value && typeof inner.value === 'object' ? inner.value : null
      }
      return inner && typeof inner === 'object' ? inner : null
    }

    const UK = {
      panel: 'Головна', title: 'Головна',
      greet: { night: 'Доброї ночі', morning: 'Доброго ранку', day: 'Добрий день', evening: 'Добрий вечір' },
      subtitle: 'Ваш персональний AI-простір. Усе важливе — за один клік.',
      nav: { chat: 'Новий чат', skills: 'Навички', plugins: 'Плагіни', automations: 'Автоматизації', agents: 'Мої агенти', usage: 'Токени та витрати', links: 'Швидкий доступ' },
      tools: { title: 'Інструменти', usage: 'Токени та витрати', skills: 'Бібліотека навичок', links: 'Швидкий доступ', plugins: 'Плагіни', automations: 'Автоматизації', agents: 'Мої агенти' },
      balance: 'Орієнтовний баланс', spentToday: 'Витрати сьогодні', tokensToday: 'Токенів сьогодні',
      model: 'Модель', provider: 'Провайдер', noData: 'Немає даних', refresh: 'Оновити',
      links: 'Обрані посилання', allLinks: 'Усі посилання', empty: 'Порожньо',
      balanceNote: 'Розрахунок за локальним журналом; офіційного billing API у провайдера немає.',
      retryStats: 'Повторити', statsHint: 'Статистику витрат не вдалося отримати. Натисніть, щоб спробувати ще раз.',
    }

    const EN = {
      panel: 'Home', title: 'Home',
      greet: { night: 'Good night', morning: 'Good morning', day: 'Good afternoon', evening: 'Good evening' },
      subtitle: 'Your personal AI workspace. Everything important in one click.',
      nav: { chat: 'New chat', skills: 'Skills', plugins: 'Plugins', automations: 'Automations', agents: 'My agents', usage: 'Tokens & spend', links: 'Quick access' },
      tools: { title: 'Tools', usage: 'Tokens & spend', skills: 'Skill library', links: 'Quick access', plugins: 'Plugins', automations: 'Automations', agents: 'My agents' },
      balance: 'Estimated balance', spentToday: 'Spent today', tokensToday: 'Tokens today',
      model: 'Model', provider: 'Provider', noData: 'No data', refresh: 'Refresh',
      links: 'Favourite links', allLinks: 'All links', empty: 'Empty',
      balanceNote: 'Computed from the local ledger; the provider exposes no billing API.',
      retryStats: 'Retry', statsHint: 'Usage statistics are unavailable. Click to try again.',
    }

    const RU = {
      panel: 'Главная', title: 'Главная',
      greet: { night: 'Доброй ночи', morning: 'Доброе утро', day: 'Добрый день', evening: 'Добрый вечер' },
      subtitle: 'Ваше персональное AI-пространство. Всё важное в один клик.',
      nav: { chat: 'Новый чат', skills: 'Навыки', plugins: 'Плагины', automations: 'Автоматизации', agents: 'Мои агенты', usage: 'Токены и расходы', links: 'Быстрый доступ' },
      tools: { title: 'Инструменты', usage: 'Токены и расходы', skills: 'Библиотека навыков', links: 'Быстрый доступ', plugins: 'Плагины', automations: 'Автоматизации', agents: 'Мои агенты' },
      balance: 'Ориентировочный баланс', spentToday: 'Расходы сегодня', tokensToday: 'Токенов сегодня',
      model: 'Модель', provider: 'Провайдер', noData: 'Нет данных', refresh: 'Обновить',
      links: 'Избранные ссылки', allLinks: 'Все ссылки', empty: 'Пусто',
      balanceNote: 'Расчёт по локальному журналу; официального billing API у провайдера нет.',
      retryStats: 'Повторить', statsHint: 'Статистику расходов получить не удалось. Нажмите, чтобы попробовать снова.',
    }

    /** Flatten nested dictionaries into dotted keys (locale contract). */
    function flatten(source, prefix = '') {
      const out = {}
      for (const [key, value] of Object.entries(source)) {
        const path = prefix === '' ? key : `${prefix}.${key}`
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) Object.assign(out, flatten(value, path))
        else out[path] = String(value)
      }
      return out
    }

    /** Compact money format. */
    function usd(value) {
      if (value === null || value === undefined) return null
      if (value === 0) return '$0.00'
      if (Math.abs(value) < 0.01) return `$${value.toFixed(4)}`
      return `$${value.toFixed(2)}`
    }

    return {
      inject: ['locale', 'slots', 'layout'],
      __internals: { greeting, kyivNow, usd, SECTIONS, flatten, unwrapSummary },

      async apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const uk = ctx.locale.register(NS, 'uk', flatten(UK))
          const en = ctx.locale.register(NS, 'en', flatten(EN))
          const ru = ctx.locale.register(NS, 'ru', flatten(RU))
          return () => { uk(); en(); ru() }
        }, 'home: dictionaries')

        // `usage` is OWNED by @local/dsh-usage, which mounts the namespace.
        // Mounting descriptors for it here made two contributions claim
        // `usage/summary`, and the gateway rejects the second one with
        // `direct method usage/summary is already mounted`
        // (api-gateway/src/client/index.ts:300). Home is a consumer: it asks DI
        // for the existing `remote.usage` and degrades to empty tiles when the
        // provider is absent, slow or broken.
        //
        // A previous version cached the first outcome forever, so one slow boot
        // left the page without statistics until a reload. Each attempt is now
        // independent: no cached `null`, the timer is always cleared, and the
        // disposer is stored outside the callback so cleanup cannot recurse.
        const tryUsage = () => new Promise((resolve) => {
          let settled = false
          let timer = null
          const finish = (value) => {
            if (settled) return
            settled = true
            if (timer !== null) clearTimeout(timer)
            resolve(value)
          }
          // The timer exists BEFORE `ctx.inject`, because Cordis may call the
          // callback synchronously; creating it afterwards leaked a 4 s timer on
          // every successful mount.
          timer = setTimeout(() => finish(null), 4000)
          if (typeof timer.unref === 'function') timer.unref()
          try {
            ctx.inject(['remote.usage'], (child) => {
              finish(child.remote.usage)
              // The injected fiber is owned by the surrounding effect; this
              // callback must not try to dispose it, or a late service would be
              // torn down while Home still uses it.
              return () => {}
            })
          } catch {
            finish(null)
          }
        })

        function HomePage() {
          const [now, setNow] = useState(() => new Date())
          const [summary, setSummary] = useState(null)
          const [stats, setStats] = useState('loading')
          const [links, setLinks] = useState(() => readJson(LINKS_KEY)?.links ?? null)
          const names = useMemo(() => readJson(BRANDING_KEY) ?? [], [])

          useEffect(() => {
            const timer = setInterval(() => setNow(new Date()), 60000)
            return () => clearInterval(timer)
          }, [])

          const loadStats = useMemo(() => async () => {
            setStats(previous => (previous === 'ready' ? 'ready' : 'loading'))
            // The usage namespace may mount a moment after Home; retry briefly
            // instead of leaving the tiles empty until a manual reload.
            let namespace = null
            for (let attempt = 0; attempt < 3 && namespace === null; attempt += 1) {
              namespace = await tryUsage()
              if (namespace === null) await new Promise(resolve => setTimeout(resolve, 1200))
            }
            if (!namespace || typeof namespace.summary !== 'function') {
              setStats('unavailable')
              return
            }
            try {
              const answer = await namespace.summary({})
              const summaryPayload = unwrapSummary(answer)
              if (summaryPayload !== null) {
                setSummary(summaryPayload)
                setStats('ready')
              } else {
                setStats('error')
              }
            } catch {
              setStats('error')
            }
          }, [])

          useEffect(() => {
            let alive = true
            void (async () => {
              if (!alive) return
              await loadStats()
            })()
            return () => { alive = false }
          }, [loadStats])

          const clock = kyivNow(now)
          const name = typeof names.userName === 'string' && names.userName.trim() !== '' ? names.userName.trim() : ''
          const balance = summary?.balance ?? null
          const today = summary?.today ?? null

          const open = (panelId) => {
            try {
              ctx.layout.selectPanel(panelId)
            } catch {
              // A missing panel simply does nothing instead of throwing.
            }
          }

          const tile = (key, value, hint, tone) => h('div', {
            style: {
              border: `1px solid ${T.border}`, borderRadius: 12, background: T.layer1,
              padding: 12, minWidth: 150, flex: '1 1 150px',
            },
          },
          h('div', { style: { fontSize: 11, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em' } }, t(key)),
          h('div', { style: { fontSize: 18, fontWeight: 650, marginTop: 5, color: tone ?? T.text } }, value ?? t('noData')),
          hint ? h('div', { style: { fontSize: 11, color: T.muted, marginTop: 3 } }, hint) : null)

          const navButton = item => h('button', {
            key: item.id,
            type: 'button',
            'data-sanya-accent': item.id === 'conversation' ? true : undefined,
            onClick: () => open(item.id),
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 7,
              height: 34, padding: '0 13px', borderRadius: 10,
              border: `1px solid ${T.border}`,
              background: item.id === 'conversation' ? T.accent : 'transparent',
              color: item.id === 'conversation' ? 'var(--sanya-accent-contrast, #fff)' : T.text,
              fontSize: 12.5, fontWeight: item.id === 'conversation' ? 600 : 500,
              cursor: 'pointer', transition: 'border-color 140ms ease',
            },
          },
          h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
            h('path', { d: ICONS[item.icon], stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })),
          h('span', null, t(item.key)))

          const linkChip = link => h('a', {
            key: link.id,
            href: link.url,
            target: '_blank',
            rel: 'noreferrer noopener',
            title: link.url,
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 6,
              height: 30, padding: '0 11px', borderRadius: 999,
              border: `1px solid ${T.border}`, background: T.layer1,
              color: T.text, fontSize: 12, textDecoration: 'none',
            },
          }, h('span', { style: { width: 6, height: 6, borderRadius: 999, background: T.accent } }), link.title)

          return h('div', { 'data-sanya-surface': true, style: { height: '100%', overflowY: 'auto', background: T.bg, color: T.text, padding: '32px 32px 48px' } },
            h('div', { style: { maxWidth: 1120, margin: '0 auto' } },
              h('div', { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' } },
                h('div', null,
                  h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 4 } }, `${clock.date} · ${clock.time} · Київ`),
                  h('h1', { style: { margin: 0, fontSize: 26, fontWeight: 650, letterSpacing: '-0.01em' } },
                    `${t(greeting(clock.hour))}${name === '' ? '' : `, ${name}`}!`),
                  h('p', { style: { margin: '6px 0 0', fontSize: 13, color: T.muted } }, t('subtitle'))),
                h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                  stats === 'error' || stats === 'unavailable'
                    ? h('button', {
                      type: 'button',
                      'data-sanya-quiet': true,
                      onClick: () => { void loadStats() },
                      title: t('statsHint'),
                      style: { height: 30, padding: '0 11px', borderRadius: 8, border: `1px solid ${T.border}`, background: 'transparent', color: 'var(--dsw-alias-state-warn-primary)', fontSize: 12, cursor: 'pointer' },
                    }, t('retryStats'))
                    : null,
                  SECTIONS.slice(0, 3).map(navButton))),

              h('div', { style: { display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 } },
                tile('balance', balance && balance.remainingUsd !== null ? usd(balance.remainingUsd) : null, balance && balance.kind === 'estimated' ? t('balanceNote') : null,
                  balance && balance.remainingUsd !== null && balance.remainingUsd <= 0 ? 'var(--dsw-alias-state-error-primary)' : T.text),
                tile('spentToday', today ? usd(today.costUsd) : null, today ? `${today.requests}` : null),
                tile('tokensToday', today ? String((today.inputTokens ?? 0) + (today.outputTokens ?? 0)) : null),
                tile('provider', summary && summary.settings ? summary.settings.provider : null)),

              h('div', { style: { marginTop: 24 } },
                h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 } }, t('tools.title')),
                h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
                  TOOLS.map(tool => h('button', {
                    key: tool.id,
                    type: 'button',
                    'data-sanya-quiet': true,
                    onClick: () => open(tool.id),
                    style: {
                      height: 30, padding: '0 11px', borderRadius: 8,
                      border: `1px solid ${T.border}`, background: 'transparent',
                      color: T.muted, fontSize: 12, cursor: 'pointer',
                    },
                  }, t(tool.key))))),

              h('div', { style: { marginTop: 24 } },
                h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 } },
                  h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em' } }, t('links')),
                  h('button', {
                    type: 'button',
                    'data-sanya-quiet': true,
                    onClick: () => open('links'),
                    style: { height: 24, padding: '0 8px', borderRadius: 7, border: `1px solid ${T.border}`, background: 'transparent', color: T.muted, fontSize: 11.5, cursor: 'pointer' },
                  }, t('allLinks'))),
                links === null
                  ? h('div', { style: { fontSize: 12, color: T.muted, border: `1px dashed ${T.border2}`, borderRadius: 12, padding: 16 } }, t('empty'))
                  : h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }, links.slice(0, 7).map(linkChip)))))
        }

        /** Sidebar glyph. */
        function HomeIcon(props) {
          const size = props?.size ?? 18
          return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
            h('path', { d: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9z', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }))
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'home', order: 1, label: () => t('panel'),
        }, HomeIcon))
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'home' }, HomePage))
      },
    }
  },
})
