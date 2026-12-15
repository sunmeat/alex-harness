/**
 * Client half of @local/dsh-dots.
 *
 * Mounts the Host RPC contract (namespace `dots`), adds the "Мої агенти" panel
 * icon to the sidebar and renders the agents page in the main column. All data
 * and every mutation goes through the single Host service, so the page, the
 * `dots` tool and `/dots` share one source of truth.
 *
 * No package imports beyond the module table's React: the contract descriptors
 * are plain data, and strict parameter codecs are pass-through factories that
 * the mounting surface never executes for these descriptors.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-dots',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    /** Pass-through strict codec: `$mount` requires strict parameter codecs. */
    const strict = typeSymbol => ({
      mode: 'strict',
      typeSymbol,
      create: () => ({ parse: value => value }),
    })

    /** Mirror of the Host CONTRACT in index.js; test/selftest.mjs compares both. */
    const DESCRIPTORS = [
      { id: '@local/dsh-dots#dots/state', service: 'dots', namespace: 'dots', method: 'state', invocation: { kind: 'direct' }, parameters: [], result: { mode: 'src-json' } },
      { id: '@local/dsh-dots#dots/action', service: 'dots', namespace: 'dots', method: 'action', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: strict('@local/dsh-dots#dots/action:input') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-dots#dots/memory', service: 'dots', namespace: 'dots', method: 'memory', invocation: { kind: 'direct' }, parameters: [{ name: 'id', wire: 'id', source: 'json', codec: strict('@local/dsh-dots#dots/memory:id') }], result: { mode: 'src-json' } },
      { id: '@local/dsh-dots#dots/runs', service: 'dots', namespace: 'dots', method: 'runs', invocation: { kind: 'direct' }, parameters: [{ name: 'id', wire: 'id', source: 'json', codec: strict('@local/dsh-dots#dots/runs:id') }], result: { mode: 'src-json' } },
    ]

    const UK = {
      panel: 'Мої агенти',
      title: 'Мої агенти',
      subtitle: 'Автономні агенти, їхні розклади, пам\'ять і запуски',
      refresh: 'Оновити',
      create: 'Створити агента',
      empty: 'Агентів ще немає.',
      emptyHint: 'Створи агента кнопкою вище або попроси про це в чаті — інструмент dots створить його призупиненим.',
      loading: 'Завантаження…',
      error: 'Помилка',
      retry: 'Повторити',
      goal: 'Мета',
      instructions: 'Інструкції',
      model: 'Модель',
      provider: 'Провайдер',
      reasoning: 'Міркування',
      workspace: 'Робочий простір',
      schedule: 'Розклад',
      nextRun: 'Наступний запуск',
      lastRun: 'Останній запуск',
      runsCount: 'Запусків',
      budget: 'Бюджет',
      memory: 'Пам\'ять',
      history: 'Історія',
      runNow: 'Запустити зараз',
      pause: 'Призупинити',
      activate: 'Активувати',
      remove: 'Видалити',
      duplicate: 'Дублювати',
      edit: 'Редагувати',
      save: 'Зберегти',
      cancel: 'Скасувати',
      close: 'Закрити',
      name: 'Назва',
      icon: 'Іконка',
      description: 'Опис',
      autonomy: 'Автономність',
      rrule: 'RRULE',
      cron: 'Cron',
      everySeconds: 'Інтервал, с',
      timeZone: 'Часовий пояс',
      maxRunsPerDay: 'Запусків на добу (0 — без ліміту)',
      notSet: 'не вказано',
      never: 'не заплановано',
      noMemory: 'Пам\'ять порожня.',
      noRuns: 'Історія порожня.',
      deleteConfirm: 'Видалити агента разом із пам\'яттю та історією?',
      scheduler: 'Планувальник',
      activeTasks: 'активних задач',
      statusActive: 'активний',
      statusPaused: 'призупинений',
      statusError: 'помилка',
      hintChat: 'Створити описово можна в чаті: «Створи агента, який щодня о 19:05 …».',
      createHint: 'Опишіть, хто це і що він робить. Розклад можна залишити ручним.',
      descriptionHint: 'Коротко: за що відповідає',
      goalHint: 'Наприклад: щодня збирати новини AI і готувати дайджест',
      workspaceHint: 'Шлях до проєкту (необовʼязково)',
      modeManual: 'Вручну',
      modeDaily: 'Щодня',
      modeWeekly: 'Щотижня',
      modeInterval: 'Інтервал',
      time: 'Час запуску',
      manualNote: 'Без розкладу агент запускається лише вручну.',
      showAdvanced: 'Розширені: Cron / RRULE',
      hideAdvanced: 'Сховати Cron / RRULE',
      scheduleNote: 'Запуск виконується, лише поки Harness запущений. Пропущені запуски не відтворюються всі — доставляється останній.',
      autonomyObserver: 'Спостерігач',
      autonomyConfirm: 'Підтвердження',
      autonomyAutonomous: 'Автономний',
      autonomyNote: 'Рівень автономності зараз передається як текстова інструкція в промпт, а не як обмеження прав. Реальні права визначає permission-пресет сесії.',      draftPaused: 'Новий агент створюється призупиненим — перевірте конфігурацію й активуйте його.',
      modelNotApplied: 'Модель, провайдер і рівень міркувань зберігаються, але Schedule створює сесію запуску з типовим пресетом — ці поля наразі не впливають на виконання.',
    }

    const EN = {
      panel: 'My agents',
      title: 'My agents',
      subtitle: 'Autonomous agents, their schedules, memory and runs',
      refresh: 'Refresh',
      create: 'Create agent',
      empty: 'No agents yet.',
      emptyHint: 'Create one with the button above, or ask in chat — the dots tool creates it paused.',
      loading: 'Loading…',
      error: 'Error',
      retry: 'Retry',
      goal: 'Goal',
      instructions: 'Instructions',
      model: 'Model',
      provider: 'Provider',
      reasoning: 'Reasoning',
      workspace: 'Workspace',
      schedule: 'Schedule',
      nextRun: 'Next run',
      lastRun: 'Last run',
      runsCount: 'Runs',
      budget: 'Budget',
      memory: 'Memory',
      history: 'History',
      runNow: 'Run now',
      pause: 'Pause',
      activate: 'Activate',
      remove: 'Delete',
      duplicate: 'Duplicate',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      close: 'Close',
      name: 'Name',
      icon: 'Icon',
      description: 'Description',
      autonomy: 'Autonomy',
      rrule: 'RRULE',
      cron: 'Cron',
      everySeconds: 'Interval, s',
      timeZone: 'Time zone',
      maxRunsPerDay: 'Runs per day (0 — unlimited)',
      notSet: 'not set',
      never: 'not scheduled',
      noMemory: 'Memory is empty.',
      noRuns: 'History is empty.',
      deleteConfirm: 'Delete this agent together with its memory and history?',
      scheduler: 'Scheduler',
      activeTasks: 'active tasks',
      statusActive: 'active',
      statusPaused: 'paused',
      statusError: 'error',
      hintChat: 'Create one in words in chat: "Create an agent that every day at 19:05 …".',
      createHint: 'Describe who it is and what it does. The schedule can stay manual.',
      descriptionHint: 'Short: what it is responsible for',
      goalHint: 'For example: collect AI news daily and prepare a digest',
      workspaceHint: 'Project path (optional)',
      modeManual: 'Manual',
      modeDaily: 'Daily',
      modeWeekly: 'Weekly',
      modeInterval: 'Interval',
      time: 'Run time',
      manualNote: 'Without a schedule the agent only runs on demand.',
      showAdvanced: 'Advanced: Cron / RRULE',
      hideAdvanced: 'Hide Cron / RRULE',
      scheduleNote: 'Runs happen only while Harness is running. Missed runs are not replayed in full — the latest one is delivered.',
      autonomyObserver: 'Observer',
      autonomyConfirm: 'Confirm',
      autonomyAutonomous: 'Autonomous',
      autonomyNote: 'The autonomy level is currently passed as prompt text, not as a permission limit. Real permissions come from the session permission preset.',      draftPaused: 'A new agent starts paused — review its configuration and activate it.',
      modelNotApplied: 'The model, provider and reasoning level are stored, but Schedule starts the run with the default preset; these fields do not affect execution yet.',
    }

    const c = {
      page: { height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '28px 32px 64px', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)' },
      inner: { maxWidth: 980, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 },
      header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' },
      h1: { margin: 0, fontSize: 22, fontWeight: 650, letterSpacing: '-0.01em' },
      sub: { margin: '4px 0 0', fontSize: 13, color: 'var(--dsw-alias-label-secondary)' },
      row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      card: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, background: 'var(--dsw-alias-bg-layer-1)', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 },
      cardHead: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      iconBox: { width: 34, height: 34, borderRadius: 9, display: 'grid', placeItems: 'center', background: 'var(--dsw-alias-bg-layer-2)', fontSize: 18, flex: '0 0 auto' },
      name: { margin: 0, fontSize: 15, fontWeight: 600 },
      badge: { fontSize: 11, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-secondary)' },
      meta: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '4px 18px', fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)' },
      metaLine: { display: 'flex', gap: 6, minWidth: 0 },
      metaKey: { color: 'var(--dsw-alias-label-secondary)', opacity: 0.85, flex: '0 0 auto' },
      metaVal: { color: 'var(--dsw-alias-label-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      btn: { font: 'inherit', fontSize: 12.5, padding: '5px 10px', borderRadius: 7, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer' },
      btnPrimary: { font: 'inherit', fontSize: 12.5, padding: '6px 12px', borderRadius: 7, border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-bg-base)', cursor: 'pointer', fontWeight: 600 },
      btnDanger: { color: 'var(--dsw-alias-state-error-primary)', borderColor: 'var(--dsw-alias-state-error-primary)' },
      banner: { fontSize: 12.5, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)' },
      overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 24 },
      dialog: { width: 'min(720px, 100%)', maxHeight: '85vh', overflowY: 'auto', background: 'var(--dsw-alias-bg-overlay)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 },
      field: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 },
      label: { color: 'var(--dsw-alias-label-secondary)' },
      input: { font: 'inherit', fontSize: 13, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', width: '100%', boxSizing: 'border-box' },
      grid2: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 },
      dots: { display: 'flex', flexDirection: 'column', gap: 12 },
      empty: { border: '1px dashed var(--dsw-alias-border-l2)', borderRadius: 12, padding: 28, textAlign: 'center', color: 'var(--dsw-alias-label-secondary)' },
      hint: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      item: { fontSize: 12.5, borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: 6, marginTop: 6, display: 'flex', gap: 8 },
      itemTime: { color: 'var(--dsw-alias-label-secondary)', flex: '0 0 auto', fontVariantNumeric: 'tabular-nums' },
      // ── editor (round 3) ──────────────────────────────────────────────────
      dialogWide: { width: 'min(760px, 100%)', maxHeight: 'min(88vh, 860px)', overflow: 'hidden', background: 'var(--dsw-alias-bg-overlay)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 14, display: 'flex', flexDirection: 'column' },
      dialogHeader: { padding: '16px 20px 12px', borderBottom: '1px solid var(--dsw-alias-border-l1)', display: 'flex', alignItems: 'flex-start', gap: 12, justifyContent: 'space-between' },
      dialogBody: { padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18, flex: '1 1 auto', minHeight: 0 },
      dialogFooter: { padding: '12px 20px', borderTop: '1px solid var(--dsw-alias-border-l1)', display: 'flex', justifyContent: 'flex-end', gap: 8, background: 'var(--dsw-alias-bg-layer-1)' },
      section: { display: 'flex', flexDirection: 'column', gap: 10 },
      sectionTitle: { fontSize: 11.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--dsw-alias-label-secondary)' },
      iconChoice: { width: 34, height: 34, borderRadius: 9, fontSize: 17, lineHeight: 1, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', cursor: 'pointer', display: 'inline-grid', placeItems: 'center' },
      iconChoiceActive: { border: '2px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-layer-2)' },
      segment: { display: 'inline-flex', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 8, overflow: 'hidden' },
      segmentBtn: { font: 'inherit', fontSize: 12.5, padding: '6px 12px', border: 'none', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' },
      segmentBtnActive: { background: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-bg-base)', fontWeight: 600 },
      notice: { fontSize: 12, lineHeight: 1.45, padding: '8px 10px', borderRadius: 8, border: '1px dashed var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)' },
    }

    function PanelIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 18
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('circle', { cx: 12, cy: 12, r: 3.4, fill: 'currentColor' }),
        h('circle', { cx: 12, cy: 3.4, r: 1.7, fill: 'currentColor', opacity: 0.6 }),
        h('circle', { cx: 12, cy: 20.6, r: 1.7, fill: 'currentColor', opacity: 0.6 }),
        h('circle', { cx: 3.4, cy: 12, r: 1.7, fill: 'currentColor', opacity: 0.6 }),
        h('circle', { cx: 20.6, cy: 12, r: 1.7, fill: 'currentColor', opacity: 0.6 }))
    }

    return {
      inject: ['locale', 'remote'],
      async apply(ctx) {
        const t = ctx.locale.bind('dots')
        ctx.effect(() => {
          const uk = ctx.locale.register('dots', 'uk', UK)
          const en = ctx.locale.register('dots', 'en', EN)
          return () => { uk(); en() }
        }, 'dots: dictionaries')

        // The namespace is a traced child Service (`remote.dots`), not a plain
        // property of the `remote` object. Cordis only resolves a Service on a
        // fiber that declared it in `inject`; reading `ctx.remote.dots` from
        // this plugin's own fiber therefore throws
        // `cannot get property "remote.dots" without inject` even though
        // `$mount()` succeeded. Mount first, then run the page inside a child
        // fiber that declares the namespace — the same pattern the shipped
        // self-mounting client plugins use (`ctx.inject([...], body)`).
        await ctx.remote.$mount({ package: '@local/dsh-dots', descriptors: DESCRIPTORS })

        const start = (scope) => {
        let state = { status: 'loading', data: null, error: null, notice: null, noticeError: false, busy: null }
        const listeners = new Set()
        let timer = null
        let users = 0

        const emit = (patch) => {
          state = { ...state, ...patch }
          for (const listener of listeners) listener(state)
        }

        async function refresh() {
          try {
            const answer = await scope.remote.dots.state()
            if (!answer.ok) { emit({ status: 'error', error: answer.error.message }); return }
            emit({ status: 'ready', data: answer.value, error: null })
          } catch (error) {
            emit({ status: 'error', error: String(error && error.message || error) })
          }
        }

        async function run(input) {
          emit({ busy: input.action, notice: null })
          try {
            const answer = await scope.remote.dots.action(input)
            if (!answer.ok) { emit({ busy: null, notice: answer.error.message, noticeError: true }); return null }
            emit({ status: 'ready', error: null, busy: null, data: answer.value.state, notice: answer.value.message, noticeError: false })
            return answer.value
          } catch (error) {
            emit({ busy: null, notice: String(error && error.message || error), noticeError: true })
            return null
          }
        }

        const refreshIfVisible = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          void refresh()
        }

        const onVisibility = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'visible') void refresh()
        }

        const controller = {
          snapshot: () => state,
          subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
          start() {
            users += 1
            if (users > 1) return
            void refresh()
            // A hidden page never polls: the interval is a visible-tab fallback,
            // and every mutation already returns the fresh snapshot.
            if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
            timer = setInterval(refreshIfVisible, 20000)
          },
          stop() {
            users = Math.max(0, users - 1)
            if (users > 0) return
            if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
            if (timer !== null) {
              clearInterval(timer)
              timer = null
            }
          },
          refresh,
          run,
        }

        const formatTime = (value) => {
          if (!value) return t('notSet')
          const date = new Date(value)
          if (Number.isNaN(date.getTime())) return String(value)
          // Follow the interface/OS locale instead of a hard-coded one.
          return date.toLocaleString(undefined, {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit',
          })
        }

        function Btn(props) {
          const { children, onClick, disabled, tone, title } = props
          const style = { ...c.btn, ...(tone === 'primary' ? c.btnPrimary : {}), ...(tone === 'danger' ? c.btnDanger : {}), ...(disabled ? { opacity: 0.55, cursor: 'default' } : {}) }
          return h('button', { type: 'button', style, onClick, disabled, title }, children)
        }

        function Field(props) {
          const { label, value, onChange, placeholder, multiline, type } = props
          const common = { style: c.input, value: value ?? '', onChange, placeholder, spellCheck: false }
          return h('label', { style: c.field },
            h('span', { style: c.label }, label),
            multiline ? h('textarea', { ...common, rows: 3 }) : h('input', { ...common, type: type || 'text' }))
        }

        function MetaLine(props) {
          return h('div', { style: c.metaLine },
            h('span', { style: c.metaKey }, props.label + ':'),
            h('span', { style: c.metaVal, title: String(props.value) }, props.value))
        }

        function statusBadge(dot) {
          const active = dot.status === 'active'
          const color = dot.status === 'error' ? 'var(--dsw-alias-state-error-primary)' : active ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-idle-primary)'
          return h('span', { style: { ...c.badge, color, borderColor: color } }, active ? t('statusActive') : dot.status === 'error' ? t('statusError') : t('statusPaused'))
        }

        /** Icon palette for the agent avatar; the raw field stays untouched. */
        const ICON_CHOICES = ['🤖', '🦝', '🦉', '🧠', '📚', '⚙️', '🚀', '🧭', '🧪', '🎯']

        /** Weekday ids used by the visual schedule and by RRULE. */
        const WEEKDAYS = [
          { id: 'MO', label: 'Пн' }, { id: 'TU', label: 'Вт' }, { id: 'WE', label: 'Ср' },
          { id: 'TH', label: 'Чт' }, { id: 'FR', label: 'Пт' }, { id: 'SA', label: 'Сб' }, { id: 'SU', label: 'Нд' },
        ]

        /**
         * Build an RRULE from the visual schedule controls.
         * @param {object} form - editor state.
         * @returns {string} RFC 5545 rule.
         */
        function visualRule(form) {
          const [hour, minute] = String(form.time || '19:00').split(':')
          const time = `BYHOUR=${Number(hour) || 0};BYMINUTE=${Number(minute) || 0}`
          if (form.mode === 'weekly') {
            const days = (form.days && form.days.length > 0 ? form.days : ['MO']).join(',')
            return `FREQ=WEEKLY;BYDAY=${days};${time}`
          }
          return `FREQ=DAILY;${time}`
        }

        function DotEditor(props) {
          const { dot, onClose } = props
          const editing = Boolean(dot && dot.id)
          const schedule = (dot && dot.schedule) || {}
          /** Infer the visual mode from a stored schedule so editing keeps it. */
          const initialMode = schedule.everySeconds ? 'interval' : schedule.cron ? 'advanced' : schedule.rrule ? (/FREQ=WEEKLY/.test(schedule.rrule) ? 'weekly' : 'daily') : 'manual'
          const [form, setForm] = useState({
            name: (dot && dot.name) || '',
            icon: (dot && dot.icon) || '🤖',
            description: (dot && dot.description) || '',
            goal: (dot && dot.goal) || '',
            instructions: (dot && dot.instructions) || '',
            autonomy: (dot && dot.autonomy) || 'confirm',
            model: (dot && dot.model) || '',
            provider: (dot && dot.provider) || '',
            reasoning: (dot && dot.reasoning) || '',
            workspacePath: (dot && dot.workspacePath) || '',
            rrule: schedule.rrule || '',
            cron: schedule.cron || '',
            everySeconds: schedule.everySeconds ? String(schedule.everySeconds) : '3600',
            timeZone: schedule.timeZone || 'Europe/Kyiv',
            maxRunsPerDay: String(dot && dot.budget ? dot.budget.maxRunsPerDay : 0),
            mode: initialMode,
            time: (() => {
              const match = /BYHOUR=(\d+)/.exec(schedule.rrule || '')
              const minutes = /BYMINUTE=(\d+)/.exec(schedule.rrule || '')
              return match ? `${String(match[1]).padStart(2, '0')}:${String(minutes ? minutes[1] : '0').padStart(2, '0')}` : '09:00'
            })(),
            days: (() => {
              const match = /BYDAY=([A-Z,]+)/.exec(schedule.rrule || '')
              return match ? match[1].split(',') : ['MO']
            })(),
            showAdvanced: initialMode === 'advanced',
          })
          const set = key => event => setForm({ ...form, [key]: event.target.value })
          const [error, setError] = useState(null)

          // Escape closes the dialog, like every other modal in the shell.
          useEffect(() => {
            const onKey = (event) => { if (event.key === 'Escape') onClose() }
            if (typeof document !== 'undefined') document.addEventListener('keydown', onKey)
            return () => { if (typeof document !== 'undefined') document.removeEventListener('keydown', onKey) }
          }, [onClose])

          /** Toggle one weekday in the visual schedule. */
          const toggleDay = (id) => {
            const days = form.days.includes(id) ? form.days.filter(day => day !== id) : [...form.days, id]
            setForm({ ...form, days })
          }

          async function save() {
            const action = editing ? 'update' : 'create'
            const payload = { action }
            if (editing) payload.id = dot.id
            for (const key of ['name', 'goal', 'instructions', 'icon', 'description', 'model', 'provider', 'reasoning', 'workspacePath', 'timeZone']) {
              const value = String(form[key] || '').trim()
              if (value) payload[key] = value
            }
            if (!payload.name) { setError('Потрібна назва агента.'); return }
            if (!payload.goal) { setError('Потрібна мета агента.'); return }
            if (form.mode === 'daily' || form.mode === 'weekly') payload.rrule = visualRule(form)
            if (form.mode === 'interval') payload.everySeconds = Math.max(60, Number(form.everySeconds) || 3600)
            if (form.mode === 'advanced') {
              if (form.cron.trim()) payload.cron = form.cron.trim()
              else if (form.rrule.trim()) payload.rrule = form.rrule.trim()
            }
            payload.maxRunsPerDay = Number.isFinite(Number(form.maxRunsPerDay)) ? Number(form.maxRunsPerDay) : 0
            payload.autonomy = form.autonomy
            const result = await controller.run(payload)
            if (result === null) { setError('Не вдалося зберегти агента.'); return }
            onClose()
          }

          const section = (title, children, note) => h('section', { style: c.section },
            h('div', { style: c.sectionTitle }, title),
            children,
            note ? h('div', { style: c.notice }, note) : null)

          const segment = (options, value, onChange) => h('div', { style: c.segment, role: 'group' },
            options.map(option => h('button', {
              key: option.id,
              type: 'button',
              'aria-pressed': value === option.id,
              onClick: () => onChange(option.id),
              style: { ...c.segmentBtn, ...(value === option.id ? c.segmentBtnActive : {}) },
            }, option.label)))

          return h('div', {
            style: c.overlay,
            role: 'presentation',
            onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() },
          },
          h('div', { style: c.dialogWide, role: 'dialog', 'aria-modal': 'true', 'aria-label': editing ? t('edit') : t('create') },
            h('div', { style: c.dialogHeader },
              h('div', null,
                h('h2', { style: { ...c.h1, fontSize: 18 } }, editing ? t('edit') : t('create')),
                h('p', { style: { ...c.sub, marginTop: 2 } }, t('createHint'))),
              h(Btn, { onClick: onClose, title: t('cancel') }, '✕')),

            h('div', { style: c.dialogBody },
              error ? h('div', { style: { ...c.banner, color: 'var(--dsw-alias-state-error-primary)', borderColor: 'var(--dsw-alias-state-error-primary)' }, role: 'alert' }, error) : null,

              section('Основне',
                h('div', { style: c.grid2 },
                  h(Field, { label: t('name'), value: form.name, onChange: set('name'), placeholder: 'Research agent' }),
                  h(Field, { label: t('description'), value: form.description, onChange: set('description'), placeholder: t('descriptionHint') })),
                h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
                  h('span', { style: c.label }, t('icon')),
                  ICON_CHOICES.map(icon => h('button', {
                    key: icon,
                    type: 'button',
                    'aria-pressed': form.icon === icon,
                    onClick: () => setForm({ ...form, icon }),
                    style: { ...c.iconChoice, ...(form.icon === icon ? c.iconChoiceActive : {}) },
                  }, icon)))),

              section(t('goal') + ' · ' + t('instructions'),
                h(Field, { label: t('goal'), value: form.goal, onChange: set('goal'), multiline: true, placeholder: t('goalHint') }),
                h(Field, { label: t('instructions'), value: form.instructions, onChange: set('instructions'), multiline: true })),

              section(t('schedule'),
                h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                  segment([
                    { id: 'manual', label: t('modeManual') },
                    { id: 'daily', label: t('modeDaily') },
                    { id: 'weekly', label: t('modeWeekly') },
                    { id: 'interval', label: t('modeInterval') },
                  ], form.mode, value => setForm({ ...form, mode: value }))),
                form.mode === 'daily' || form.mode === 'weekly'
                  ? h('div', { style: c.grid2 },
                    h(Field, { label: t('time'), value: form.time, onChange: set('time'), type: 'time' }),
                    h(Field, { label: t('timeZone'), value: form.timeZone, onChange: set('timeZone'), placeholder: 'Europe/Kyiv' }))
                  : null,
                form.mode === 'weekly'
                  ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                    WEEKDAYS.map(day => h('button', {
                      key: day.id,
                      type: 'button',
                      'aria-pressed': form.days.includes(day.id),
                      onClick: () => toggleDay(day.id),
                      style: { ...c.btn, ...(form.days.includes(day.id) ? { borderColor: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-brand-primary)' } : {}) },
                    }, day.label)))
                  : null,
                form.mode === 'interval'
                  ? h(Field, { label: t('everySeconds'), value: form.everySeconds, onChange: set('everySeconds'), type: 'number' })
                  : null,
                form.mode === 'manual' ? h('div', { style: c.notice }, t('manualNote')) : null,
                h('button', {
                  type: 'button',
                  onClick: () => setForm({ ...form, showAdvanced: !form.showAdvanced, mode: form.showAdvanced ? form.mode : 'advanced' }),
                  style: { ...c.btn, alignSelf: 'flex-start' },
                }, form.showAdvanced ? t('hideAdvanced') : t('showAdvanced')),
                form.showAdvanced || form.mode === 'advanced'
                  ? h('div', { style: c.grid2 },
                    h(Field, { label: t('rrule'), value: form.rrule, onChange: set('rrule'), placeholder: 'FREQ=DAILY;BYHOUR=19;BYMINUTE=5' }),
                    h(Field, { label: t('cron'), value: form.cron, onChange: set('cron'), placeholder: '5 19 * * *' }))
                  : null,
                h('div', { style: c.notice }, t('scheduleNote'))),

              section(t('autonomy') + ' · ' + t('budget'),
                segment([
                  { id: 'observer', label: t('autonomyObserver') },
                  { id: 'confirm', label: t('autonomyConfirm') },
                  { id: 'autonomous', label: t('autonomyAutonomous') },
                ], form.autonomy, value => setForm({ ...form, autonomy: value })),
                h('div', { style: c.grid2 },
                  h(Field, { label: t('maxRunsPerDay'), value: form.maxRunsPerDay, onChange: set('maxRunsPerDay'), type: 'number' }),
                  h(Field, { label: t('workspace'), value: form.workspacePath, onChange: set('workspacePath'), placeholder: t('workspaceHint') })),
                h('div', { style: c.notice }, t('autonomyNote'))),

              section(t('model') + ' · ' + t('provider') + ' · ' + t('reasoning'),
                h('div', { style: c.grid2 },
                  h(Field, { label: t('model'), value: form.model, onChange: set('model') }),
                  h(Field, { label: t('provider'), value: form.provider, onChange: set('provider') }),
                  h(Field, { label: t('reasoning'), value: form.reasoning, onChange: set('reasoning') })),
                h('div', { style: { ...c.notice, borderColor: 'var(--dsw-alias-state-warn-primary)' } }, t('modelNotApplied')))),

            h('div', { style: c.dialogFooter },
              h('span', { style: { ...c.hint, marginRight: 'auto' } }, t('draftPaused')),
              h(Btn, { onClick: onClose }, t('cancel')),
              h(Btn, { tone: 'primary', onClick: save, disabled: state.busy !== null }, editing ? t('save') : t('create')))))
        }

        function DetailDialog(props) {
          const { detail, onClose } = props
          const items = detail.items || []
          return h('div', { style: c.overlay, role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } },
            h('div', { style: c.dialog, role: 'dialog', 'aria-modal': 'true', 'aria-label': detail.kind === 'memory' ? t('memory') : t('history') },
              h('h2', { style: c.h1 }, `${detail.kind === 'memory' ? t('memory') : t('history')} — ${detail.name}`),
              detail.loading ? h('div', { style: c.hint }, t('loading')) : null,
              detail.message ? h('div', { style: c.banner }, detail.message) : null,
              items.length === 0 && !detail.loading ? h('div', { style: c.hint }, detail.kind === 'memory' ? t('noMemory') : t('noRuns')) : null,
              items.map((item, index) => h('div', { style: c.item, key: index },
                h('span', { style: c.itemTime }, formatTime(item.at)),
                h('span', null, detail.kind === 'memory' ? `[${item.kind}] ${item.text}` : `${item.status} · ${item.summary || ''}`))),
              h('div', { style: c.row }, h(Btn, { onClick: onClose }, t('close')))))
        }

        function DotsPage() {
          const [view, setView] = useState(state)
          useEffect(() => {
            const unsubscribe = controller.subscribe(setView)
            controller.start()
            return () => { unsubscribe(); controller.stop() }
          }, [])
          const [editor, setEditor] = useState(null)
          const [detail, setDetail] = useState(null)

          const dots = (view.data && view.data.dots) || []
          const scheduler = view.data && view.data.scheduler

          async function openDetail(kind, dot) {
            setDetail({ kind, name: dot.name, loading: true, items: [] })
            try {
              const answer = kind === 'memory' ? await scope.remote.dots.memory(dot.id) : await scope.remote.dots.runs(dot.id)
              if (!answer.ok) { setDetail({ kind, name: dot.name, loading: false, items: [], message: answer.error.message }); return }
              setDetail({ kind, name: dot.name, loading: false, items: answer.value.items || [], message: answer.value.ok === false ? answer.value.message : null })
            } catch (error) {
              setDetail({ kind, name: dot.name, loading: false, items: [], message: String(error && error.message || error) })
            }
          }

          async function duplicate(dot) {
            const schedule = dot.schedule || {}
            const payload = {
              action: 'create',
              name: `${dot.name} (копія)`,
              goal: dot.goal,
              autonomy: dot.autonomy,
              maxRunsPerDay: dot.budget ? dot.budget.maxRunsPerDay : 0,
            }
            for (const [key, value] of [['instructions', dot.instructions], ['icon', dot.icon], ['description', dot.description], ['model', dot.model], ['provider', dot.provider], ['reasoning', dot.reasoning], ['workspacePath', dot.workspacePath]]) {
              if (value) payload[key] = value
            }
            if (schedule.rrule) payload.rrule = schedule.rrule
            if (schedule.cron) payload.cron = schedule.cron
            if (schedule.everySeconds) payload.everySeconds = schedule.everySeconds
            if (schedule.timeZone) payload.timeZone = schedule.timeZone
            await controller.run(payload)
          }

          async function remove(dot) {
            if (!window.confirm(t('deleteConfirm'))) return
            await controller.run({ action: 'delete', id: dot.id })
          }

          return h('div', { style: c.page },
            h('div', { style: c.inner },
              h('div', { style: c.header },
                h('div', null,
                  h('h1', { style: c.h1 }, t('title')),
                  h('p', { style: c.sub }, t('subtitle'))),
                h('div', { style: c.row },
                  scheduler ? h('span', { style: c.badge }, `${t('scheduler')}: ${scheduler.tasks} ${t('activeTasks')} · ${t('nextRun')}: ${formatTime(scheduler.nextRunAt)}`) : null,
                  h(Btn, { onClick: () => { void controller.refresh() }, disabled: view.busy !== null }, t('refresh')),
                  h(Btn, { tone: 'primary', onClick: () => setEditor({ dot: null }) }, t('create')))),
              view.notice ? h('div', { style: { ...c.banner, color: view.noticeError ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-primary)' } }, view.notice) : null,
              view.status === 'error' ? h('div', { style: { ...c.banner, color: 'var(--dsw-alias-state-error-primary)' } },
                `${t('error')}: ${view.error || ''} `,
                h(Btn, { onClick: () => { void controller.refresh() } }, t('retry'))) : null,
              view.status === 'loading' ? h('div', { style: c.hint }, t('loading')) : null,
              dots.length === 0 && view.status === 'ready'
                ? h('div', { style: c.empty }, h('div', null, t('empty')), h('div', { style: { ...c.hint, marginTop: 8 } }, t('emptyHint')))
                : h('div', { style: c.dots }, dots.map(dot => h('div', { style: c.card, key: dot.id },
                  h('div', { style: c.cardHead },
                    h('div', { style: c.iconBox }, dot.icon || '◍'),
                    h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
                      h('div', { style: { ...c.cardHead, gap: 8 } },
                        h('h2', { style: c.name }, dot.name),
                        statusBadge(dot)),
                      dot.description ? h('div', { style: c.hint }, dot.description) : null),
                    h('div', { style: c.row },
                      h(Btn, { onClick: () => { void controller.run({ action: 'run', id: dot.id }) }, disabled: view.busy !== null || !dot.taskId }, t('runNow')),
                      dot.status === 'active'
                        ? h(Btn, { onClick: () => { void controller.run({ action: 'pause', id: dot.id }) }, disabled: view.busy !== null }, t('pause'))
                        : h(Btn, { onClick: () => { void controller.run({ action: 'activate', id: dot.id }) }, disabled: view.busy !== null }, t('activate')))),
                  h('div', { style: c.meta },
                    h(MetaLine, { label: t('goal'), value: dot.goal || t('notSet') }),
                    h(MetaLine, { label: t('model'), value: dot.model || t('notSet') }),
                    h(MetaLine, { label: t('provider'), value: dot.provider || t('notSet') }),
                    h(MetaLine, { label: t('reasoning'), value: dot.reasoning || t('notSet') }),
                    h(MetaLine, { label: t('workspace'), value: dot.workspacePath || t('notSet') }),
                    h(MetaLine, { label: t('schedule'), value: dot.scheduleLabel || t('notSet') }),
                    h(MetaLine, { label: t('nextRun'), value: formatTime(dot.nextRunAt) }),
                    h(MetaLine, { label: t('lastRun'), value: formatTime(dot.lastRunAt) }),
                    h(MetaLine, { label: t('runsCount'), value: String(dot.runCount ?? 0) }),
                    h(MetaLine, { label: t('budget'), value: dot.budget && dot.budget.maxRunsPerDay ? `${dot.budget.usedToday}/${dot.budget.maxRunsPerDay}` : `${dot.budget ? dot.budget.usedToday : 0}/∞` })),
                  h('div', { style: { ...c.hint, marginTop: 2 } }, t('modelNotApplied')),
              dot.lastRun ? h('div', { style: c.hint }, `${t('lastRun')}: ${dot.lastRun.status} · ${dot.lastRun.summary || ''}`) : null,
                  h('div', { style: c.row },
                    h(Btn, { onClick: () => { void openDetail('memory', dot) } }, `${t('memory')} (${dot.memoryCount})`),
                    h(Btn, { onClick: () => { void openDetail('runs', dot) } }, t('history')),
                    h(Btn, { onClick: () => setEditor({ dot }) }, t('edit')),
                    h(Btn, { onClick: () => { void duplicate(dot) }, disabled: view.busy !== null }, t('duplicate')),
                    h(Btn, { tone: 'danger', onClick: () => { void remove(dot) }, disabled: view.busy !== null }, t('remove')))))),

              h('div', { style: c.hint }, t('hintChat')),

              editor ? h(DotEditor, { dot: editor.dot, onClose: () => setEditor(null) }) : null,
              detail ? h(DetailDialog, { detail, onClose: () => setDetail(null) }) : null))
        }

        scope.slots.inject('sidebar.panellist', () => scope.slots.register({
          name: 'sidebar.panellist', id: 'dots', order: 20, label: () => t('panel'),
        }, PanelIcon))
        scope.slots.inject('main', () => scope.slots.register({ name: 'main', key: 'dots' }, DotsPage))

        }

        // Registered only now: the child parks until the mounted namespace is
        // available, so a page opened immediately after boot still resolves it.
        await ctx.inject(['slots', 'remote.dots'], start)
      },
    }
  },
})
