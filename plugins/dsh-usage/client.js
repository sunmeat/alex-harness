/**
 * Client half of @local/dsh-usage (SanyaGPT Token Intelligence).
 *
 * Renders the "Токени та витрати" page in `main[key=usage]` and a sidebar
 * launcher. Every number comes from the Host ledger over RPC; the page never
 * computes a balance on its own and never invents a value: a null stays
 * "Немає даних".
 *
 * Registration is unconditional — the panel must exist even if the RPC
 * namespace fails, otherwise a broken ledger would silently remove the feature.
 *
 * @module @local/dsh-usage/client
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-usage',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback } = React

    const NS = 'sanyaUsage'

    /** Pass-through strict codec: `$mount` requires strict parameter codecs. */
    const strict = typeSymbol => ({ mode: 'strict', typeSymbol, create: () => ({ parse: value => value }) })

    const DESCRIPTORS = [
      { id: '@local/dsh-usage#usage/summary', service: 'usage', namespace: 'usage', method: 'summary', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('summary') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-usage#usage/entries', service: 'usage', namespace: 'usage', method: 'entries', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('entries') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-usage#usage/configure', service: 'usage', namespace: 'usage', method: 'configure', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('configure') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-usage#usage/export', service: 'usage', namespace: 'usage', method: 'exportData', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('export') }], result: { mode: 'src-json' } },
    ]

    const T = {
      bg: 'var(--dsw-alias-bg-base)', layer1: 'var(--dsw-alias-bg-layer-1)', layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)', border2: 'var(--dsw-alias-border-l2)',
      text: 'var(--dsw-alias-label-primary)', muted: 'var(--dsw-alias-label-secondary)',
      accent: 'var(--dsw-alias-brand-primary)', danger: 'var(--dsw-alias-state-error-primary)',
      ok: 'var(--dsw-alias-state-success-primary)', warn: 'var(--dsw-alias-state-warn-primary)',
    }

    const UK = {
      panel: 'Токени та витрати', title: 'Токени та витрати',
      subtitle: 'Локальний журнал використання: токени, оцінка вартості та орієнтовний баланс',
      balance: 'Баланс', estimated: 'Орієнтовний баланс', unknown: 'Немає даних',
      starting: 'Підтверджений стартовий баланс, USD', spentAll: 'Витрачено всього', remaining: 'Залишок (оцінка)',
      today: 'Сьогодні', week: 'За 7 днів', month: 'За 30 днів', allTime: 'За весь час',
      requests: 'Запитів', tokens: 'Токенів', cost: 'Вартість', avgRequest: 'Середня вартість запиту',
      avgDay: 'Середньодобова витрата', forecast: 'Прогноз вичерпання', days: 'днів',
      byDay: 'Витрати за днями', byModel: 'За моделями', bySession: 'Найдорожчі чати',
      table: 'Останні записи', exportCsv: 'Експорт CSV', exportJson: 'Експорт JSON',
      refresh: 'Оновити', save: 'Зберегти', saved: 'Збережено',
      coverage: 'Період покриття', noData: 'Немає даних', loading: 'Завантаження…',
      error: 'Не вдалося отримати статистику',
      widgetToday: 'сьогодні',
      approxShort: 'Орієнт. баланс',
      balanceCardTitle: 'Залишок коштів',
      balanceUpdated: 'Оновлено',
      refreshBalance: 'Оновити',
      syncBalance: 'Синхронізувати баланс',
      openProvider: 'Кабінет провайдера',
      never: 'ніколи',
      updatedAt: 'оновлено',
      widgetBalance: 'залишок',
      balanceUnavailable: 'Статистика недоступна: сервіс витрат не відповідає. Відкрийте «Токени та витрати» і натисніть «Повторити».',
      honestyShort: 'Оцінка за локальним журналом; офіційного billing API немає. Витрати інших застосунків тим самим ключем не враховуються.',      invalidResponse: 'Некоректна відповідь сервера', retry: 'Повторити',
      source: 'Джерело тарифів', tariffNote: 'Тарифи Deploy.com (станом на 12.12.2026): DeepSeek $0.12/$0.48, cache $0.0024; GLM $0.05/$0.17, cache $0.01 за 1M токенів.',
      honesty: 'Deploy не публікує billing API, тому баланс обчислюється локально: підтверджений стартовий баланс мінус витрати за цим журналом. Якщо цим ключем користуються інші застосунки, їхні витрати тут не враховані.',
      unpriced: 'без тарифу', status: 'Статус', model: 'Модель', when: 'Час', inTok: 'Вхід', outTok: 'Вихід', cacheTok: 'Кеш',
      limits: 'Ліміти', softLimit: 'М’який денний ліміт, USD', lowBalance: 'Поріг низького балансу, USD',
      provider: 'Провайдер', entries: 'записів', manual: 'Тариф вручну', tariffModel: 'Модель', tariffIn: 'Вхід $/1M', tariffOut: 'Вихід $/1M', applyTariff: 'Застосувати тариф',
    }

    const EN = {
      panel: 'Tokens & spend', title: 'Tokens & spend',
      subtitle: 'Local usage ledger: tokens, cost estimate and an estimated balance',
      balance: 'Balance', estimated: 'Estimated balance', unknown: 'No data',
      starting: 'Confirmed starting balance, USD', spentAll: 'Spent in total', remaining: 'Remaining (estimate)',
      today: 'Today', week: 'Last 7 days', month: 'Last 30 days', allTime: 'All time',
      requests: 'Requests', tokens: 'Tokens', cost: 'Cost', avgRequest: 'Average cost per request',
      avgDay: 'Average per active day', forecast: 'Runs out in', days: 'days',
      byDay: 'Spend by day', byModel: 'By model', bySession: 'Most expensive chats',
      table: 'Recent entries', exportCsv: 'Export CSV', exportJson: 'Export JSON',
      refresh: 'Refresh', save: 'Save', saved: 'Saved',
      coverage: 'Coverage period', noData: 'No data', loading: 'Loading…',
      error: 'Could not load usage',
      widgetToday: 'today',
      approxShort: 'Est. balance',
      balanceCardTitle: 'Available funds',
      balanceUpdated: 'Updated',
      refreshBalance: 'Refresh',
      syncBalance: 'Sync balance',
      openProvider: 'Provider dashboard',
      never: 'never',
      updatedAt: 'updated',
      widgetBalance: 'remaining',
      balanceUnavailable: 'Usage is unavailable: the service did not answer. Open Tókens and retry.',
      honestyShort: 'Estimated from the local ledger; there is no billing API. Spend of other apps with the same key is not included.',      invalidResponse: 'The server returned a malformed summary', retry: 'Retry',
      source: 'Tariff source', tariffNote: 'Deploy.com tariffs (as of 2026-12-12): DeepSeek $0.12/$0.48, cache $0.0024; GLM $0.05/$0.17, cache $0.01 per 1M tokens.',
      honesty: 'Deploy publishes no billing API, so the balance is computed locally: a confirmed starting balance minus the spend in this ledger. Usage by other apps with the same key is not included here.',
      unpriced: 'no tariff', status: 'Status', model: 'Model', when: 'Time', inTok: 'In', outTok: 'Out', cacheTok: 'Cache',
      limits: 'Limits', softLimit: 'Soft daily limit, USD', lowBalance: 'Low balance threshold, USD',
      provider: 'Provider', entries: 'entries', manual: 'Manual tariff', tariffModel: 'Model', tariffIn: 'Input $/1M', tariffOut: 'Output $/1M', applyTariff: 'Apply tariff',
    }

    const RU = {
      panel: 'Токены и расходы', title: 'Токены и расходы',
      subtitle: 'Локальный журнал использования: токены, оценка стоимости и ориентировочный баланс',
      balance: 'Баланс', estimated: 'Ориентировочный баланс', unknown: 'Нет данных',
      starting: 'Подтверждённый стартовый баланс, USD', spentAll: 'Израсходовано всего', remaining: 'Остаток (оценка)',
      today: 'Сегодня', week: 'За 7 дней', month: 'За 30 дней', allTime: 'За всё время',
      requests: 'Запросов', tokens: 'Токенов', cost: 'Стоимость', avgRequest: 'Средняя стоимость запроса',
      avgDay: 'Среднесуточный расход', forecast: 'Прогноз исчерпания', days: 'дней',
      byDay: 'Расходы по дням', byModel: 'По моделям', bySession: 'Самые дорогие чаты',
      table: 'Последние записи', exportCsv: 'Экспорт CSV', exportJson: 'Экспорт JSON',
      refresh: 'Обновить', save: 'Сохранить', saved: 'Сохранено',
      coverage: 'Период покрытия', noData: 'Нет данных', loading: 'Загрузка…',
      error: 'Не удалось получить статистику',
      widgetToday: 'сегодня',
      approxShort: 'Ориент. баланс',
      balanceCardTitle: 'Остаток средств',
      balanceUpdated: 'Обновлено',
      refreshBalance: 'Обновить',
      syncBalance: 'Синхронизировать баланс',
      openProvider: 'Кабинет провайдера',
      never: 'никогда',
      updatedAt: 'обновлено',
      widgetBalance: 'остаток',
      balanceUnavailable: 'Статистика недоступна: сервис расходов не отвечает. Откройте «Токены и расходы» и нажмите «Повторить».',
      honestyShort: 'Оценка по локальному журналу; официального billing API нет. Расходы других приложений тем же ключом не учитываются.',      invalidResponse: 'Некорректный ответ сервера', retry: 'Повторить',
      source: 'Источник тарифов', tariffNote: 'Тарифы Deploy.com (на 12.12.2026): DeepSeek $0.12/$0.48, cache $0.0024; GLM $0.05/$0.17, cache $0.01 за 1M токенов.',
      honesty: 'Deploy не публикует billing API, поэтому баланс считается локально: подтверждённый стартовый баланс минус расходы по этому журналу. Расходы других приложений с тем же ключом здесь не учтены.',
      unpriced: 'без тарифа', status: 'Статус', model: 'Модель', when: 'Время', inTok: 'Вход', outTok: 'Выход', cacheTok: 'Кеш',
      limits: 'Лимиты', softLimit: 'Мягкий дневной лимит, USD', lowBalance: 'Порог низкого баланса, USD',
      provider: 'Провайдер', entries: 'записей', manual: 'Тариф вручную', tariffModel: 'Модель', tariffIn: 'Вход $/1M', tariffOut: 'Выход $/1M', applyTariff: 'Применить тариф',
    }

    /** Format USD with enough precision for fractions of a cent. */
    function usd(value) {
      if (value === null || value === undefined) return null
      if (value === 0) return '$0.00'
      if (Math.abs(value) < 0.01) return `$${value.toFixed(4)}`
      return `$${value.toFixed(2)}`
    }

    /** Compact token counts. */
    function tokens(value) {
      if (value === null || value === undefined) return null
      if (value < 1000) return String(value)
      if (value < 1_000_000) return `${(value / 1000).toFixed(1)}k`
      return `${(value / 1_000_000).toFixed(2)}M`
    }

    /** One stat tile; a null value renders the explicit "no data" label. */
    function Tile(props) {
      const noData = props.value === null || props.value === undefined
      return h('div', {
        style: {
          border: `1px solid ${T.border}`, borderRadius: 12, background: T.layer1,
          padding: 12, minWidth: 140, flex: '1 1 140px',
        },
      },
      h('div', { style: { fontSize: 11, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em' } }, props.label),
      h('div', { style: { fontSize: 19, fontWeight: 650, marginTop: 5, color: props.tone ?? T.text } },
        noData ? (props.emptyLabel ?? '—') : props.value),
      props.hint ? h('div', { style: { fontSize: 11, color: T.muted, marginTop: 3 } }, props.hint) : null)
    }

    return {
      inject: ['locale', 'remote', 'slots'],
      __internals: { usd, tokens, DESCRIPTORS },

      async apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const uk = ctx.locale.register(NS, 'uk', UK)
          const en = ctx.locale.register(NS, 'en', EN)
          const ru = ctx.locale.register(NS, 'ru', RU)
          return () => { uk(); en(); ru() }
        }, 'usage: dictionaries')

        let mounting = null
        const api = () => {
          if (mounting === null) {
            mounting = (async () => {
              try {
                await ctx.remote.$mount({ package: '@local/dsh-usage', descriptors: DESCRIPTORS })
                return await new Promise((resolve) => {
                  const dispose = ctx.inject(['remote.usage'], (child) => {
                    resolve(child.remote.usage)
                    return () => dispose()
                  })
                  setTimeout(() => resolve(null), 4000)
                })
              } catch (error) {
                return { __error: String(error && error.message ? error.message : error) }
              }
            })()
          }
          return mounting
        }

        const call = async (method, payload) => {
          const ns = await api()
          if (!ns || typeof ns[method] !== 'function') {
            return { ok: false, error: { code: 'rpc-unavailable', message: ns && ns.__error ? ns.__error : 'namespace not mounted' } }
          }
          try {
            return await ns[method](payload)
          } catch (error) {
            return { ok: false, error: { code: 'rpc-failed', message: String(error && error.message ? error.message : error) } }
          }
        }

        /** Download a generated text payload without a server round-trip. */
        const download = (filename, mime, content) => {
          try {
            const blob = new Blob([content], { type: `${mime};charset=utf-8` })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = filename
            link.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
          } catch {
            // Download is best-effort; the page stays usable.
          }
        }

        function UsagePage() {
          const [state, setState] = useState({ status: 'loading', data: null, error: null })
          const [rows, setRows] = useState([])
          const [form, setForm] = useState({ starting: '', soft: '', low: '' })
          const [notice, setNotice] = useState(null)
          const [tariff, setTariff] = useState({ model: '', input: '', output: '' })

          /**
           * Unwrap the Host answer.
           *
           * The Host method already returns `{ ok, value }`, and the RPC carrier
           * wraps the successful result in its own `{ ok, value }`. The renderer
           * therefore got `{ ok: true, value: { ok, value } }` and `data.byDay`
           * was `undefined` — `Cannot read properties of undefined (reading
           * 'length')` inside `useMemo`. Both shapes are accepted here, and a
           * shape that carries neither becomes an explicit error state.
           * @param {unknown} answer - raw RPC answer.
           * @returns {{ok: true, value: unknown} | {ok: false, error: {code: string, message: string}}} normalized answer.
           */
          const unwrap = (answer) => {
            if (!answer || typeof answer !== 'object') return { ok: false, error: { code: 'invalid-response', message: 'empty RPC answer' } }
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

          /**
           * Validate the summary payload so a partial answer never reaches
           * `useMemo` as a missing array.
           * @param {unknown} value - unwrapped summary.
           * @returns {{ok: true, data: object} | {ok: false, reason: string}} outcome.
           */
          const normalizeSummary = (value) => {
            if (value === null || typeof value !== 'object') return { ok: false, reason: 'summary is not an object' }
            if (!Array.isArray(value.byDay) || !Array.isArray(value.byModel) || !Array.isArray(value.bySession)) {
              return { ok: false, reason: 'summary arrays are missing' }
            }
            const totals = candidate => (candidate && typeof candidate === 'object' ? candidate : { requests: null, inputTokens: null, outputTokens: null, cachedTokens: null, costUsd: null })
            return {
              ok: true,
              data: {
                ...value,
                settings: value.settings && typeof value.settings === 'object' ? value.settings : {},
                today: totals(value.today),
                week: totals(value.week),
                month: totals(value.month),
                all: totals(value.all),
                balance: value.balance && typeof value.balance === 'object' ? value.balance : null,
                counters: value.counters && typeof value.counters === 'object' ? value.counters : {},
                tariffs: value.tariffs && typeof value.tariffs === 'object' ? value.tariffs : {},
              },
            }
          }

          const load = useCallback(async () => {
            setState(previous => ({ ...previous, status: previous.data ? 'refreshing' : 'loading' }))
            const [rawSummary, rawEntries] = await Promise.all([call('summary', {}), call('entries', { limit: 50 })])
            const summary = unwrap(rawSummary)
            if (!summary.ok) {
              setState({ status: 'error', data: null, error: summary.error?.message ?? 'error' })
              return
            }
            const normalized = normalizeSummary(summary.value)
            if (!normalized.ok) {
              setState({ status: 'error', data: null, error: `${t('invalidResponse')}: ${normalized.reason}` })
              return
            }
            setState({ status: 'ready', data: normalized.data, error: null })
            const entries = unwrap(rawEntries)
            setRows(entries.ok && entries.value && Array.isArray(entries.value.rows) ? entries.value.rows : [])
            const settings = normalized.data.settings
            setForm({
              starting: settings.startingBalanceUsd === null || settings.startingBalanceUsd === undefined ? '' : String(settings.startingBalanceUsd),
              soft: settings.dailySoftLimitUsd === null || settings.dailySoftLimitUsd === undefined ? '' : String(settings.dailySoftLimitUsd),
              low: settings.lowBalanceUsd === null || settings.lowBalanceUsd === undefined ? '' : String(settings.lowBalanceUsd),
            })
          }, [])

          useEffect(() => { void load() }, [load])

          const data = state.data
          const totals = data?.today ?? null
          const balance = data?.balance ?? null
          const summaryProvider = data?.settings?.provider ?? null
          const balanceUpdatedAt = data?.coverage?.to ? new Date(data.coverage.to).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' }) : null

          const saveSettings = async () => {
            const number = value => (value.trim() === '' ? null : Number(value))
            const answer = unwrap(await call('configure', {
              startingBalanceUsd: number(form.starting),
              dailySoftLimitUsd: number(form.soft),
              lowBalanceUsd: number(form.low),
            }))
            if (answer.ok) {
              const normalized = normalizeSummary(answer.value)
              if (!normalized.ok) { setState({ status: 'error', data: null, error: `${t('invalidResponse')}: ${normalized.reason}` }); return }
              setState({ status: 'ready', data: normalized.data, error: null })
              setNotice(t('saved'))
              setTimeout(() => setNotice(null), 2000)
            }
          }

          const applyTariff = async () => {
            const answer = unwrap(await call('configure', {
              tariff: { model: tariff.model.trim(), input: Number(tariff.input), output: Number(tariff.output), cacheRead: 0 },
            }))
            if (answer.ok) {
              const normalized = normalizeSummary(answer.value)
              if (!normalized.ok) { setState({ status: 'error', data: null, error: `${t('invalidResponse')}: ${normalized.reason}` }); return }
              setState({ status: 'ready', data: normalized.data, error: null })
              setNotice(t('saved'))
            }
          }

          const exportData = async (format) => {
            const answer = unwrap(await call('export', { format }))
            if (answer.ok) download(answer.value.filename, answer.value.mime, answer.value.content)
          }

          const maxDay = useMemo(() => {
            if (!data || !Array.isArray(data.byDay) || data.byDay.length === 0) return 0
            return Math.max(...data.byDay.map(day => day.costUsd), 0.0001)
          }, [data])

          if (state.status === 'loading') {
            return h('div', { style: { padding: 32, color: T.muted } }, t('loading'))
          }
          if (state.status === 'error') {
            return h('div', { style: { padding: 32 } },
              h('div', { style: { color: T.danger, marginBottom: 8 } }, t('error')),
              h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 12 } }, state.error),
              h('button', { type: 'button', onClick: () => { void load() }, style: { height: 30, padding: '0 12px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, cursor: 'pointer' } }, t('retry')))
          }

          const section = (label, children) => h('div', { style: { marginTop: 22 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 600, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 } }, label),
            children)

          /** Per-model breakdown table. */
          const modelTable = rowsByModel => h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12.5 } },
            h('thead', null, h('tr', null,
              h('th', { style: { textAlign: 'left', padding: '6px 8px', color: T.muted, fontWeight: 600 } }, t('model')),
              h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, fontWeight: 600 } }, t('requests')),
              h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, fontWeight: 600 } }, t('tokens')),
              h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, fontWeight: 600 } }, t('cost')))),
            h('tbody', null, rowsByModel.map(row => h('tr', { key: row.model, style: { borderTop: `1px solid ${T.border}` } },
              h('td', { style: { padding: '6px 8px' } }, row.model),
              h('td', { style: { padding: '6px 8px', textAlign: 'right' } }, row.requests),
              h('td', { style: { padding: '6px 8px', textAlign: 'right' } }, tokens(row.tokens)),
              h('td', { style: { padding: '6px 8px', textAlign: 'right' } }, usd(row.costUsd) ?? t('noData'))))))

          const inputStyle = { height: 30, padding: '0 8px', borderRadius: 8, border: `1px solid ${T.border}`, background: T.layer1, color: T.text, fontSize: 12.5, outline: 'none' }

          return h('div', { 'data-sanya-surface': true, style: { height: '100%', overflowY: 'auto', background: T.bg, color: T.text, padding: '28px 32px 48px' } },
            h('div', { style: { maxWidth: 1140, margin: '0 auto' } },
              h('div', { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' } },
                h('div', null,
                  h('h1', { style: { margin: 0, fontSize: 24, fontWeight: 650 } }, t('title')),
                  h('p', { style: { margin: '6px 0 0', fontSize: 13, color: T.muted, maxWidth: 680, lineHeight: 1.5 } }, t('subtitle'))),
                h('div', { style: { display: 'flex', gap: 8 } },
                  h('button', { type: 'button', onClick: () => { void load() }, style: { ...inputStyle, cursor: 'pointer' } }, t('refresh')),
                  h('button', { type: 'button', onClick: () => { void exportData('csv') }, style: { ...inputStyle, cursor: 'pointer' } }, t('exportCsv')),
                  h('button', { type: 'button', onClick: () => { void exportData('json') }, style: { ...inputStyle, cursor: 'pointer' } }, t('exportJson')))),

              // The provider balance headline: state, source and a manual sync.
              h('div', {
                'data-sanya-balance-card': true,
                style: { display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 16px', borderRadius: 12, border: `1px solid ${T.border}`, background: T.card },
              },
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 150 } },
                h('div', { style: { fontSize: 11.5, letterSpacing: '0.04em', textTransform: 'uppercase', color: T.muted } }, t('balanceCardTitle')),
                h('div', { style: { fontSize: 26, fontWeight: 650, fontVariantNumeric: 'tabular-nums' } },
                  balance && balance.remainingUsd !== null ? usd(balance.remainingUsd) : t('unknown')),
                h('div', { style: { fontSize: 11.5, color: T.muted } },
                  `${balance && balance.kind === 'estimated' ? t('estimated') : t('balance')}${summaryProvider ? ` · ${summaryProvider}` : ''}`)),
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: T.muted, flex: '1 1 240px', minWidth: 200 } },
                h('div', null, balance && balance.kind === 'estimated' ? t('honesty') : t('balanceUnavailable')),
                h('div', null, `${t('balanceUpdated')}: ${balanceUpdatedAt ?? t('never')}`),
                h('div', { style: { display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' } },
                  h('button', {
                    type: 'button',
                    onClick: () => { void load() },
                    style: { font: 'inherit', fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${T.border}`, background: T.card2, color: T.text, cursor: 'pointer' },
                  }, t('refreshBalance')),
                  h('button', {
                    type: 'button',
                    onClick: () => { setSettingsOpen(true) },
                    style: { font: 'inherit', fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, cursor: 'pointer' },
                  }, t('syncBalance')),
                  h('a', {
                    href: 'https://deploy.com',
                    target: '_blank',
                    rel: 'noreferrer noopener',
                    style: { fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${T.border}`, color: T.text, textDecoration: 'none' },
                  }, t('openProvider'))))),

              section(t('balance'), h('div', { style: { display: 'flex', gap: 10, flexWrap: 'wrap' } },
                h(Tile, {
                  label: balance && balance.kind === 'estimated' ? t('estimated') : t('balance'),
                  value: balance && balance.remainingUsd !== null ? usd(balance.remainingUsd) : null,
                  emptyLabel: t('unknown'),
                  tone: balance && balance.remainingUsd !== null && balance.remainingUsd <= 0 ? T.danger : T.text,
                  hint: balance && balance.kind === 'estimated' ? `${t('spentAll')}: ${usd(balance.spentUsd)} · ${t('starting')}: ${usd(balance.startingUsd)}` : null,
                }),
                h(Tile, { label: t('today'), value: totals ? usd(totals.costUsd) : null, emptyLabel: t('noData'), hint: totals ? `${totals.requests} ${t('requests').toLowerCase()}` : null }),
                h(Tile, { label: t('week'), value: data ? usd(data.week.costUsd) : null, emptyLabel: t('noData') }),
                h(Tile, { label: t('month'), value: data ? usd(data.month.costUsd) : null, emptyLabel: t('noData') }),
                h(Tile, { label: t('avgDay'), value: balance && balance.averagePerActiveDay !== null ? usd(balance.averagePerActiveDay) : null, emptyLabel: t('noData') }),
                h(Tile, {
                  label: t('forecast'),
                  value: balance && balance.forecastDays !== null ? `${balance.forecastDays} ${t('days')}` : null,
                  emptyLabel: t('noData'),
                  hint: balance && balance.forecastDays !== null ? t('estimated') : null,
                }))),

              section(t('allTime'), h('div', { style: { display: 'flex', gap: 10, flexWrap: 'wrap' } },
                h(Tile, { label: t('requests'), value: data ? data.all.requests : null, emptyLabel: t('noData') }),
                h(Tile, { label: t('tokens'), value: data ? tokens(data.all.inputTokens + data.all.outputTokens) : null, emptyLabel: t('noData'), hint: data ? `${t('inTok')} ${tokens(data.all.inputTokens)} · ${t('outTok')} ${tokens(data.all.outputTokens)}` : null }),
                h(Tile, { label: t('cacheTok'), value: data ? tokens(data.all.cachedTokens) : null, emptyLabel: t('noData') }),
                h(Tile, { label: t('cost'), value: data ? usd(data.all.costUsd) : null, emptyLabel: t('noData'), hint: data && data.all.unpricedRequests > 0 ? `${data.all.unpricedRequests} ${t('unpriced')}` : null }),
                h(Tile, { label: t('avgRequest'), value: data ? usd(data.averageCostPerRequest ?? null) : null, emptyLabel: t('noData') }))),

              data && Array.isArray(data.byDay) && data.byDay.length > 0 ? section(t('byDay'), h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: 4, height: 120, padding: '8px 0', borderBottom: `1px solid ${T.border}` } },
                data.byDay.slice(-30).map(day => h('div', {
                  key: day.day,
                  title: `${day.day}: ${usd(day.costUsd)} · ${day.requests} ${t('requests').toLowerCase()}`,
                  style: {
                    flex: '1 1 0', minWidth: 4, height: `${Math.max(3, Math.round((day.costUsd / maxDay) * 100))}%`,
                    background: T.accent, borderRadius: '3px 3px 0 0', opacity: 0.85,
                  },
                })))) : null,

              data && Array.isArray(data.byModel) && data.byModel.length > 0 ? section(t('byModel'), modelTable(data.byModel)) : null,

              section(t('table'), rows.length === 0
                ? h('div', { style: { border: `1px dashed ${T.border2}`, borderRadius: 12, padding: '28px 16px', textAlign: 'center', color: T.muted } }, t('noData'))
                : h('div', { style: { maxHeight: 340, overflowY: 'auto', border: `1px solid ${T.border}`, borderRadius: 10 } },
                  h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } },
                    h('thead', null, h('tr', null,
                      h('th', { style: { textAlign: 'left', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('when')),
                      h('th', { style: { textAlign: 'left', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('model')),
                      h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('inTok')),
                      h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('outTok')),
                      h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('cacheTok')),
                      h('th', { style: { textAlign: 'right', padding: '6px 8px', color: T.muted, position: 'sticky', top: 0, background: T.layer1 } }, t('cost')))),
                    h('tbody', null, rows.map(row => h('tr', { key: row.id, style: { borderTop: `1px solid ${T.border}` } },
                      h('td', { style: { padding: '5px 8px', color: T.muted, whiteSpace: 'nowrap' } }, new Date(row.at).toLocaleString()),
                      h('td', { style: { padding: '5px 8px' } }, row.model ?? t('noData')),
                      h('td', { style: { padding: '5px 8px', textAlign: 'right' } }, tokens(row.inputTokens)),
                      h('td', { style: { padding: '5px 8px', textAlign: 'right' } }, tokens(row.outputTokens)),
                      h('td', { style: { padding: '5px 8px', textAlign: 'right' } }, tokens(row.cacheReadTokens)),
                      h('td', { style: { padding: '5px 8px', textAlign: 'right' } }, row.costUsd === null ? t('noData') : usd(row.costUsd)))))))),

              section(t('limits'), h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                h('input', { style: { ...inputStyle, width: 160 }, placeholder: t('starting'), value: form.starting, onChange: event => setForm({ ...form, starting: event.target.value }) }),
                h('input', { style: { ...inputStyle, width: 160 }, placeholder: t('softLimit'), value: form.soft, onChange: event => setForm({ ...form, soft: event.target.value }) }),
                h('input', { style: { ...inputStyle, width: 160 }, placeholder: t('lowBalance'), value: form.low, onChange: event => setForm({ ...form, low: event.target.value }) }),
                h('button', { type: 'button', onClick: () => { void saveSettings() }, style: { ...inputStyle, cursor: 'pointer', background: T.accent, border: 'none', color: 'var(--sanya-accent-contrast, #fff)', fontWeight: 600 } }, t('save')))),

              section(t('manual'), h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                h('input', { style: { ...inputStyle, width: 240 }, placeholder: t('tariffModel'), value: tariff.model, onChange: event => setTariff({ ...tariff, model: event.target.value }) }),
                h('input', { style: { ...inputStyle, width: 110 }, placeholder: t('tariffIn'), value: tariff.input, onChange: event => setTariff({ ...tariff, input: event.target.value }) }),
                h('input', { style: { ...inputStyle, width: 110 }, placeholder: t('tariffOut'), value: tariff.output, onChange: event => setTariff({ ...tariff, output: event.target.value }) }),
                h('button', { type: 'button', onClick: () => { void applyTariff() }, style: { ...inputStyle, cursor: 'pointer' } }, t('applyTariff')))),

              h('p', { style: { fontSize: 11.5, color: T.muted, lineHeight: 1.6, marginTop: 24, maxWidth: 820 } }, t('tariffNote')),
              h('p', { style: { fontSize: 11.5, color: T.muted, lineHeight: 1.6, marginTop: 6, maxWidth: 820 } }, t('honesty')),
              data && data.coverage ? h('p', { style: { fontSize: 11.5, color: T.muted, marginTop: 6 } },
                `${t('coverage')}: ${new Date(data.coverage.from).toLocaleString()} — ${new Date(data.coverage.to).toLocaleString()} · ${data.counters.total} ${t('entries')}`) : null,
              notice ? h('div', { style: { marginTop: 12, fontSize: 12, color: T.ok } }, notice) : null))
        }

        /** Sidebar glyph. */
        function UsageIcon(props) {
          const size = props?.size ?? 18
          return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
            h('path', { d: 'M4 19V9m5 10V5m5 14v-7m5 7V7', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }))
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'usage', order: 30, label: () => t('panel'),
        }, UsageIcon))
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'usage' }, UsagePage))

        // Mount the namespace at start-up: Home and the composer read it without
        // opening the Usage page first, and this plugin stays the only owner.
        void api()

        /**
         * Compact balance indicator for the sidebar footer.
         *
         * Reads the same `remote.usage` service as the page (this plugin owns the
         * namespace, so there is no second mount). Unknown values render as «—»
         * with an explanation, never as $0.00.
         */
        function BalanceWidget() {
          const [state, setState] = useState({ status: 'loading', summary: null })
          useEffect(() => {
            let alive = true
            void (async () => {
              const namespace = await api()
              if (!alive) return
              if (!namespace || typeof namespace.summary !== 'function') { setState({ status: 'unavailable', summary: null }); return }
              try {
                const answer = unwrap(await namespace.summary({}))
                const normalized = answer.ok ? normalizeSummary(answer.value) : null
                if (!alive) return
                setState(normalized && normalized.ok ? { status: 'ready', summary: normalized.data } : { status: 'error', summary: null })
              } catch {
                if (alive) setState({ status: 'error', summary: null })
              }
            })()
            return () => { alive = false }
          }, [])

          const summary = state.summary
          const spent = summary && summary.today && typeof summary.today.costUsd === 'number' ? summary.today.costUsd : null
          const remaining = summary && summary.balance && typeof summary.balance.remainingUsd === 'number' ? summary.balance.remainingUsd : null
          const estimated = summary && summary.balance && summary.balance.kind === 'estimated'
          const label = state.status === 'loading' ? '…' : spent === null ? '—' : `$${spent.toFixed(spent < 1 ? 3 : 2)}`

          return h('div', {
            'data-sanya-balance': true,
            title: state.status === 'unavailable'
              ? t('balanceUnavailable')
              : `${t('widgetToday')}: ${spent === null ? t('unknown') : `$${spent.toFixed(4)}`} · ${t('widgetBalance')}: ${remaining === null ? t('unknown') : `$${remaining.toFixed(2)}`}${estimated ? ` (${t('estimated')})` : ''}\n${t('honestyShort')}`,
            style: { display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 8, fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)' },
          },
          h('span', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, label),
          h('span', null, t('widgetToday')),
          remaining !== null ? h('span', { style: { opacity: 0.9 } }, `· $${remaining.toFixed(2)}`) : null)
        }

        /**
         * Compact balance line under the composer, next to the native counters.
         *
         * Reads the same `remote.usage` service as the page (no second mount) and
         * distinguishes an estimate from an unknown value; it never renders a
         * fabricated number.
         */
        function ComposerBalance() {
          const [state, setState] = useState({ status: 'loading', summary: null })
          const load = useCallback(async () => {
            const namespace = await api()
            if (!namespace || typeof namespace.summary !== 'function') { setState({ status: 'unavailable', summary: null }); return }
            try {
              const answer = unwrap(await namespace.summary({}))
              const normalized = answer.ok ? normalizeSummary(answer.value) : null
              setState(normalized && normalized.ok ? { status: 'ready', summary: normalized.data } : { status: 'error', summary: null })
            } catch { setState({ status: 'error', summary: null }) }
          }, [])
          useEffect(() => { let alive = true; void (async () => { await load(); if (alive) return })(); return () => { alive = false } }, [load])

          const summary = state.summary
          const balance = summary && summary.balance ? summary.balance : null
          const remaining = balance && typeof balance.remainingUsd === 'number' ? balance.remainingUsd : null
          const estimated = Boolean(balance && balance.kind === 'estimated')
          const provider = summary && summary.settings && summary.settings.provider ? summary.settings.provider : null
          const updated = state.status === 'ready' ? new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }) : null

          const tone = remaining === null
            ? 'var(--dsw-alias-label-secondary)'
            : remaining <= 0
              ? 'var(--dsw-alias-state-error-primary)'
              : remaining < 5
                ? 'var(--dsw-alias-state-warn-primary)'
                : 'var(--dsw-alias-state-success-primary)'
          const text = state.status === 'loading'
            ? `${t('balance')}: …`
            : remaining === null
              ? `${t('balance')}: —`
              : `${estimated ? t('approxShort') : t('balance')}: $${remaining.toFixed(2)}`

          const openUsage = () => { try { ctx.layout.selectPanel('usage') } catch { /* панель відсутня */ } }
          return h('div', {
            'data-sanya-composer-balance': true,
            role: 'button',
            tabIndex: 0,
            onClick: openUsage,
            onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openUsage() } },
            title: remaining === null
              ? t('balanceUnavailable')
              : `${t('widgetBalance')}: ${estimated ? t('estimated') : t('balance')}${provider ? ` · ${provider}` : ''}${updated ? ` · ${t('updatedAt')} ${updated}` : ''}\n${t('honestyShort')}`,
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap', cursor: 'pointer' },
          },
          h('span', { style: { fontWeight: 600, color: tone } }, text),
          provider ? h('span', null, `· ${provider}`) : null,
          updated ? h('span', { style: { opacity: 0.8 } }, `· ${updated}`) : null,
          h('button', {
            type: 'button',
            'aria-label': t('retry'),
            title: t('retry'),
            onClick: (event) => { event.stopPropagation(); void load() },
            style: { font: 'inherit', fontSize: 11, padding: '0 4px', border: 'none', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' },
          }, '⟳'))
        }
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action', id: 'usage-balance', order: 20, locale: NS,
        }, () => null))

        // The composer dock carries the native run/token/cache counters; the balance
        // joins them instead of living only in the sidebar.
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock', id: 'usage-composer-balance', order: 60, locale: NS,
        }, () => null))
      },
    }
  },
})
