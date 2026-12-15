/**
 * Autonomous personal agents ("Dots") for DeepSeek Harness.
 *
 * A Dot is a named, goal-driven agent definition: its own instructions, memory,
 * workspace, autonomy level, budget and schedule. Runs are delivered by the Host
 * Schedule service into a fresh conversation, so they survive a Host restart and
 * never depend on which chat is open.
 *
 * Deliberate design choices:
 * - No package imports: the plugin runs from a linked profile package, so it relies
 *   only on Host services (`tools`, `commands`, `schedule`) and Node built-ins.
 * - The scheduled prompt is stable (name + id only) so it keeps the request prefix
 *   cacheable; per-run state (goal, instructions, memory, permissions) is fetched
 *   by the agent through the `dots` tool at run time.
 * - New Dots are created paused and get a schedule task only after `activate`.
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Host plugin identity. */
export const name = 'dots';

/** Host services this plugin cannot run without. */
export const inject = ['tools', 'commands', 'schedule', 'typert'];

/** Root of the plugin's own storage: `$DSH_HOME/dots`. */
const HOME = process.env.DSH_HOME?.trim() ? process.env.DSH_HOME.trim() : join(homedir(), '.dsh');
const STORE_DIR = join(HOME, 'dots');
const STORE_FILE = join(STORE_DIR, 'dots.json');

/** Memory and run-history caps per Dot. */
const MAX_MEMORY_ENTRIES = 60;
const MAX_RUN_ENTRIES = 50;

/** Autonomy levels a Dot may declare. */
const AUTONOMY = ['observer', 'confirm', 'autonomous'];

/**
 * Host/Client RPC contract, duplicated in `client.js` (keep both in sync; the
 * selftest compares them). Codecs use the protocol's SRC-JSON mode because this
 * package has no Typert compiler: the Gateway treats the arguments as plain JSON.
 */
export const CONTRACT = [
  { id: '@local/dsh-dots#dots/state', service: 'dots', namespace: 'dots', method: 'state', invocation: { kind: 'direct' }, parameters: [], result: { mode: 'src-json' } },
  { id: '@local/dsh-dots#dots/action', service: 'dots', namespace: 'dots', method: 'action', invocation: { kind: 'direct' }, parameters: [{ name: 'input', wire: 'input', source: 'json', codec: { mode: 'src-json' } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-dots#dots/memory', service: 'dots', namespace: 'dots', method: 'memory', invocation: { kind: 'direct' }, parameters: [{ name: 'id', wire: 'id', source: 'json', codec: { mode: 'src-json' } }], result: { mode: 'src-json' } },
  { id: '@local/dsh-dots#dots/runs', service: 'dots', namespace: 'dots', method: 'runs', invocation: { kind: 'direct' }, parameters: [{ name: 'id', wire: 'id', source: 'json', codec: { mode: 'src-json' } }], result: { mode: 'src-json' } },
];

/** Stable, cache-friendly instruction delivered by the Schedule service. */
function runPrompt(dot) {
  return [
    `Автономний агент «${dot.name}» (id: ${dot.id}).`,
    `1. Виклич інструмент dots з action="context" і id="${dot.id}" — отримай мету, інструкції, пам'ять і дозволи.`,
    '2. Виконай мету в межах цих дозволів і бюджету.',
    '3. Наприкінці виклич dots з action="log" (id, status, summary) і, за потреби, memory_add для нових фактів.',
    'Якщо бракує даних або потрібне рішення людини — status="needs_user" і чітко сформулюй питання.',
  ].join('\n');
}

/** Fresh state document. */
function emptyState() {
  return { version: 1, dots: {}, memory: {}, runs: {} };
}

/** Read the state document once per process, then keep it in memory. */
let loading;
let state;
async function load() {
  if (state) return state;
  loading ??= (async () => {
    try {
      const raw = await readFile(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      state = {
        version: 1,
        dots: parsed.dots ?? {},
        memory: parsed.memory ?? {},
        runs: parsed.runs ?? {},
      };
    } catch (error) {
      // A broken store must not be silently replaced: keep it aside so the agent
      // registry stays recoverable, then start from an empty document.
      if (error?.code !== 'ENOENT') {
        try {
          await rename(STORE_FILE, `${STORE_FILE}.corrupt-${Date.now()}`);
        } catch {
          // Nothing else to preserve; the empty document below is the fallback.
        }
      }
      state = emptyState();
    }
    return state;
  })();
  return loading;
}

/** Atomic write: a crash never leaves a half-written agent registry. */
async function writeOnce() {
  await mkdir(STORE_DIR, { recursive: true });
  const temporary = `${STORE_FILE}.tmp`;
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  await rename(temporary, STORE_FILE);
}

/** One writer at a time: concurrent saves must not interleave tmp/rename. */
let writeChain = Promise.resolve();

/**
 * Queue the current document behind every earlier write. The document itself is
 * a single shared object, so serializing the flush is what makes two concurrent
 * mutations (create + log) end in the last coherent state instead of a torn file.
 * @returns {Promise<void>} settles when this flush reached disk.
 */
function save() {
  const task = writeChain.then(writeOnce, writeOnce);
  writeChain = task.then(() => undefined, () => undefined);
  return task;
}

/** Short, readable identity. */
function newId() {
  const stamp = Date.now().toString(36);
  const salt = Math.random().toString(36).slice(2, 6);
  return `dot-${stamp}-${salt}`;
}

/** `YYYY-MM-DD` in local time, used for the daily run counter. */
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * Daily budget from an explicit counter, never from the run history: the
 * history keeps only the newest 50 entries, so counting it saturated at 50 and
 * a budget above that could never be reached.
 * @param {object} dot - stored agent record.
 * @returns {{day: string, limit: number, used: number, exhausted: boolean}} state.
 */
function budgetState(dot) {
  const day = today();
  const limit = Number(dot.budget?.maxRunsPerDay) > 0 ? Number(dot.budget.maxRunsPerDay) : 0;
  const used = dot.runDayStamp === day ? Number(dot.runDayCount ?? 0) : 0;
  return { day, limit, used, exhausted: limit > 0 && used >= limit };
}

/** Resolve a Dot by id or by unique name (case-insensitive). */
function resolveDot(dots, reference) {
  if (!reference) return undefined;
  const direct = dots[reference];
  if (direct) return direct;
  const wanted = String(reference).trim().toLowerCase();
  const byName = Object.values(dots).filter(dot => dot.name.toLowerCase() === wanted);
  return byName.length === 1 ? byName[0] : undefined;
}

/** One compact line per Dot. */
function describeRow(dot, nextRunAt) {
  const flags = [dot.status];
  if (dot.autonomy) flags.push(dot.autonomy);
  const next = nextRunAt ?? dot.nextRunAt;
  const when = next ? ` | наступний: ${new Date(next).toLocaleString('uk-UA')}` : '';
  return `• ${dot.name} (${dot.id}) — ${flags.join(', ')} | ${dot.schedule?.label ?? 'без розкладу'}${when} | запусків: ${dot.runCount ?? 0}`;
}

/** Next-run times of the Host schedule tasks, keyed by task id. */
async function nextRunIndex(ctx) {
  try {
    const result = await ctx.schedule.list({ limit: 500 });
    // ScheduleService.list() returns a page `{items, shown, total, limit, offset}`
    // and each record carries its next occurrence as `scheduledAt`.
    const tasks = Array.isArray(result?.items)
      ? result.items
      : result?.tasks ?? result?.entries ?? [];
    const index = new Map();
    for (const task of tasks) {
      const when = task?.scheduledAt ?? task?.nextRunAt ?? task?.nextOccurrence ?? task?.next;
      if (task?.id && when) index.set(task.id, when);
    }
    return index;
  } catch {
    // A schedule read failure must not break the Dot list itself.
    return new Map();
  }
}

/** Tool result helper: the model sees plain text. */
function text(value) {
  return String(value);
}

/**
 * Register the model-facing `dots` tool and the `/dots` command.
 * @param ctx - Host plugin context.
 */
export function apply(ctx) {
  /** Current state or a clear failure the model can act on. */
  async function snapshot() {
    const current = await load();
    return current;
  }

  /** Plain-JSON view used by the Client page; never contains secrets. */
  async function uiSnapshot() {
    const current = await snapshot();
    const taskIndex = await nextRunIndex(ctx);
    const dots = Object.values(current.dots).map((dot) => {
      const runs = current.runs[dot.id] ?? [];
      const memory = current.memory[dot.id] ?? [];
      const maxRunsPerDay = dot.budget?.maxRunsPerDay ?? 0;
      return {
        id: dot.id,
        name: dot.name,
        icon: dot.icon ?? null,
        description: dot.description ?? null,
        goal: dot.goal,
        instructions: dot.instructions ?? '',
        status: dot.status ?? 'paused',
        autonomy: dot.autonomy ?? 'confirm',
        model: dot.model ?? null,
        provider: dot.provider ?? null,
        reasoning: dot.reasoning ?? null,
        workspacePath: dot.workspacePath ?? null,
        reuseSession: dot.reuseSession === true,
        taskId: dot.taskId ?? null,
        scheduleLabel: dot.schedule?.label ?? null,
        schedule: dot.schedule ?? null,
        nextRunAt: (dot.taskId ? taskIndex.get(dot.taskId) : undefined) ?? dot.nextRunAt ?? null,
        lastRunAt: dot.lastRunAt ?? null,
        runCount: dot.runCount ?? 0,
        budget: { maxRunsPerDay, usedToday: budgetState(dot).used },
        lastRunStatus: dot.lastRunStatus ?? null,
        lastError: dot.lastError ?? null,
        memoryCount: memory.length,
        lastRun: runs[0] ?? null,
        createdAt: dot.createdAt ?? null,
        updatedAt: dot.updatedAt ?? null,
      };
    });
    const taskIds = new Set(dots.map(dot => dot.taskId).filter(Boolean));
    const upcoming = [...taskIndex.entries()]
      .filter(([id]) => taskIds.has(id))
      .map(([, when]) => when)
      .filter(Boolean)
      .sort();
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      dots,
      scheduler: { tasks: taskIds.size, nextRunAt: upcoming[0] ?? null },
    };
  }

  /** Create the Host schedule task for a Dot and store its identity. */
  async function startTask(dot, actionContext) {
    const timing = normalizeTiming(dot);
    if (!timing) throw new Error('У агента немає коректного розкладу. Вкажи schedule (наприклад "FREQ=DAILY;BYHOUR=19;BYMINUTE=5").');
    const entry = await ctx.schedule.create(
      {
        title: `Dot: ${dot.name}`.slice(0, 120),
        prompt: runPrompt(dot),
        timing,
        target: {
          kind: dot.reuseSession === true ? 'new_once' : 'new',
          create: dot.workspacePath ? { cwd: dot.workspacePath } : {},
        },
      },
      actionContext?.agent?.session?.id,
    );
    dot.taskId = entry.id;
    dot.nextRunAt = entry?.scheduledAt ?? entry?.nextRunAt ?? entry?.nextOccurrence ?? null;
    return entry;
  }

  /** `YYYYMMDDTHHMMSS` wall-clock stamp in an IANA zone, one hour ahead. */
  function zoneStamp(zone) {
    const at = new Date(Date.now() + 60 * 60 * 1000);
    let parts;
    try {
      parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone || 'UTC',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).formatToParts(at);
    } catch {
      return undefined;
    }
    const part = type => parts.find(entry => entry.type === type)?.value ?? '00';
    return `${part('year')}${part('month')}${part('day')}T${part('hour')}${part('minute')}${part('second')}`;
  }

  /** RFC 5545 text: the Host requires one DTSTART line before the RRULE line. */
  function rruleText(rule, zone) {
    const trimmed = String(rule).trim();
    if (/^RRULE:/m.test(trimmed) || /^DTSTART/m.test(trimmed)) return trimmed;
    const stamp = zoneStamp(zone);
    if (!stamp) return `RRULE:${trimmed}`;
    return zone
      ? `DTSTART;TZID=${zone}:${stamp}\nRRULE:${trimmed}`
      : `DTSTART:${stamp}Z\nRRULE:${trimmed}`;
  }

  /** OS zone used when a cron or daily rule names none. */
  function systemZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  /** Map a stored schedule description to a Schedule request timing. */
  function normalizeTiming(dot) {
    const schedule = dot.schedule;
    if (!schedule) return undefined;
    const zone = schedule.timeZone || dot.timeZone || systemZone();
    if (schedule.rrule) return { kind: 'rrule', rrule: rruleText(schedule.rrule, zone) };
    // Cron and daily rules require `time_zone` as an exact key; omitting it made
    // the task fail validation at activate time instead of at create time.
    if (schedule.cron) return { kind: 'cron', cron: { expression: schedule.cron, time_zone: zone } };
    if (schedule.everySeconds) return { kind: 'every', every_seconds: Math.max(60, Number(schedule.everySeconds)) };
    if (schedule.dailyTime) return { kind: 'daily', daily: { time: schedule.dailyTime, time_zone: zone } };
    return undefined;
  }

  /** Pause or resume the Dot's schedule task, keeping the stored task id. */
  async function setActive(dot, active, actionContext) {
    if (!dot.taskId) {
      if (!active) {
        // Pausing an agent that never had a task must still clear its status.
        dot.status = 'paused';
        return 'Розклад уже неактивний.';
      }
      await startTask(dot, actionContext);
      dot.status = 'active';
      dot.lastError = undefined;
      return `Розклад створено: ${dot.taskId}.`;
    }
    await ctx.schedule.edit({ id: dot.taskId, action: 'update', patch: { active } }, actionContext?.agent?.session?.id);
    dot.status = active ? 'active' : 'paused';
    if (active) dot.lastError = undefined;
    return active ? 'Агента відновлено.' : 'Агента призупинено.';
  }

  /** The single model-facing surface for the whole Dots system. */
  const tool = {
    name: 'dots',
    description: [
      'Керування автономними агентами (Dots) цього Harness: створення, перелік, редагування, пауза, ручний запуск,',
      'довготривала пам\'ять і журнал запусків. Дії: create, list, get, update, delete, activate, pause, resume, run,',
      'context, log, runs, memory_add, memory_list, memory_clear. Викликай context на початку власного запуску та log у кінці.',
    ].join(' '),
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: ['create', 'list', 'get', 'update', 'delete', 'activate', 'pause', 'resume', 'run', 'context', 'log', 'runs', 'memory_add', 'memory_list', 'memory_clear'],
          description: 'Операція над агентами.',
        },
        id: { type: 'string', description: 'Ідентифікатор або унікальна назва агента.' },
        name: { type: 'string', description: 'Назва агента (create/update).' },
        goal: { type: 'string', description: 'Головна мета агента (create/update).' },
        instructions: { type: 'string', description: 'Додаткові постійні інструкції агента.' },
        icon: { type: 'string', description: 'Емодзі-іконка агента (1–4 символи).' },
        description: { type: 'string', description: 'Короткий опис агента для інтерфейсу.' },
        model: { type: 'string', description: 'Модель агента (id з каталогу провайдера).' },
        provider: { type: 'string', description: 'Провайдер моделі.' },
        reasoning: { type: 'string', description: 'Рівень міркувань, якщо провайдер його підтримує.' },
        rrule: { type: 'string', description: 'Правило повторення RFC 5545, напр. FREQ=DAILY;BYHOUR=19;BYMINUTE=5.' },
        cron: { type: 'string', description: 'Cron-вираз із 5 полів (альтернатива rrule).' },
        timeZone: { type: 'string', description: 'IANA-зона розкладу, напр. Europe/Kyiv.' },
        everySeconds: { type: 'number', description: 'Інтервал у секундах (мінімум 60).' },
        workspacePath: { type: 'string', description: 'Абсолютна робоча директорія агента.' },
        autonomy: { type: 'string', enum: ['observer', 'confirm', 'autonomous'], description: 'Рівень автономності.' },
        maxRunsPerDay: { type: 'number', description: 'Добовий ліміт запусків (0 — без ліміту).' },
        reuseSession: { type: 'boolean', description: 'Перевикористовувати одну сесію замість нової на кожен запуск.' },
        status: { type: 'string', description: 'Статус запуску для log: ok, error, needs_user.' },
        summary: { type: 'string', description: 'Короткий результат виконання (log) або текст факту (memory_add).' },
        kind: { type: 'string', description: 'Тип запису пам\'яті: fact, decision, preference, todo.' },
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: text(value) }],
    },

    async execute(args, exec) {
      const action = String(args.action ?? '');
      const current = await snapshot();
      const actor = exec?.agent?.session?.id;

      switch (action) {
        case 'create': {
          const dotName = String(args.name ?? '').trim();
          const goal = String(args.goal ?? '').trim();
          if (!dotName) return 'Потрібна назва агента (name).';
          if (!goal) return 'Потрібна мета агента (goal).';
          if (Object.values(current.dots).some(dot => dot.name.toLowerCase() === dotName.toLowerCase())) {
            return `Агент з назвою «${dotName}» вже існує. Обери іншу назву.`;
          }
          const dot = {
            id: newId(),
            name: dotName,
            goal,
            icon: args.icon ? String(args.icon).slice(0, 8) : undefined,
            description: args.description ? String(args.description).trim() : undefined,
            model: args.model ? String(args.model) : undefined,
            provider: args.provider ? String(args.provider) : undefined,
            reasoning: args.reasoning ? String(args.reasoning) : undefined,
            instructions: String(args.instructions ?? '').trim(),
            autonomy: AUTONOMY.includes(args.autonomy) ? args.autonomy : 'confirm',
            workspacePath: args.workspacePath ? String(args.workspacePath) : undefined,
            reuseSession: args.reuseSession === true,
            timeZone: args.timeZone ? String(args.timeZone) : undefined,
            schedule: args.rrule || args.cron || args.everySeconds
              ? {
                rrule: args.rrule ? String(args.rrule) : undefined,
                cron: args.cron ? String(args.cron) : undefined,
                everySeconds: args.everySeconds ? Number(args.everySeconds) : undefined,
                timeZone: args.timeZone ? String(args.timeZone) : undefined,
                label: args.rrule ? String(args.rrule) : args.cron ? `cron ${args.cron}` : `кожні ${args.everySeconds} с`,
              }
              : undefined,
            budget: { maxRunsPerDay: Number.isFinite(args.maxRunsPerDay) ? Number(args.maxRunsPerDay) : 0 },
            status: 'paused',
            runCount: 0,
            createdAt: new Date().toISOString(),
          };
          current.dots[dot.id] = dot;
          current.memory[dot.id] = current.memory[dot.id] ?? [];
          current.runs[dot.id] = current.runs[dot.id] ?? [];
          await save();
          return [
            `Створено агента «${dot.name}» (${dot.id}).`,
            `Мета: ${dot.goal}`,
            `Автономність: ${dot.autonomy}. Розклад: ${dot.schedule?.label ?? 'без розкладу'}.`,
            'Агент призупинений. Після перевірки конфігурації виклич action="activate", щоб увімкнути розклад.',
          ].join('\n');
        }

        case 'list': {
          const dots = Object.values(current.dots);
          if (dots.length === 0) return 'Агентів ще немає. Створи першого через action="create".';
          const schedule = await nextRunIndex(ctx);
          return dots.map(dot => describeRow(dot, dot.taskId ? schedule.get(dot.taskId) : undefined)).join('\n');
        }

        case 'get': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          return [
            `Агент «${dot.name}» (${dot.id})`,
            `Статус: ${dot.status}; автономність: ${dot.autonomy}`,
            `Мета: ${dot.goal}`,
            dot.instructions ? `Інструкції: ${dot.instructions}` : undefined,
            `Розклад: ${dot.schedule?.label ?? 'без розкладу'}${dot.taskId ? ` (задача ${dot.taskId})` : ''}`,
            `Робоча директорія: ${dot.workspacePath ?? '(типова)'}`,
            `Бюджет: ${dot.budget?.maxRunsPerDay ? `${dot.budget.maxRunsPerDay} запусків/добу` : 'без ліміту'}`,
            `Запусків усього: ${dot.runCount ?? 0}; останній: ${dot.lastRunAt ?? '—'}`,
          ].filter(Boolean).join('\n');
        }

        case 'update': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          if (args.name) dot.name = String(args.name).trim();
          if (args.goal) dot.goal = String(args.goal).trim();
          if (args.icon !== undefined) dot.icon = args.icon ? String(args.icon).slice(0, 8) : undefined;
          if (args.description !== undefined) dot.description = args.description ? String(args.description).trim() : undefined;
          if (args.model !== undefined) dot.model = args.model ? String(args.model) : undefined;
          if (args.provider !== undefined) dot.provider = args.provider ? String(args.provider) : undefined;
          if (args.reasoning !== undefined) dot.reasoning = args.reasoning ? String(args.reasoning) : undefined;
          if (args.instructions !== undefined) dot.instructions = String(args.instructions).trim();
          if (args.autonomy && AUTONOMY.includes(args.autonomy)) dot.autonomy = args.autonomy;
          if (args.workspacePath !== undefined) dot.workspacePath = String(args.workspacePath);
          if (args.reuseSession !== undefined) dot.reuseSession = args.reuseSession === true;
          if (Number.isFinite(args.maxRunsPerDay)) dot.budget = { maxRunsPerDay: Number(args.maxRunsPerDay) };
          if (args.timeZone) dot.timeZone = String(args.timeZone);
          if (args.rrule || args.cron || args.everySeconds) {
            dot.schedule = {
              rrule: args.rrule ? String(args.rrule) : undefined,
              cron: args.cron ? String(args.cron) : undefined,
              everySeconds: args.everySeconds ? Number(args.everySeconds) : undefined,
              timeZone: dot.timeZone,
              label: args.rrule ? String(args.rrule) : args.cron ? `cron ${args.cron}` : `кожні ${args.everySeconds} с`,
            };
          }
          dot.updatedAt = new Date().toISOString();
          await save();
          if (dot.taskId && dot.status === 'active') {
            const timing = normalizeTiming(dot);
            if (timing) {
              await ctx.schedule.edit(
                { id: dot.taskId, action: 'update', patch: { title: `Dot: ${dot.name}`.slice(0, 120), prompt: runPrompt(dot), timing } },
                actor,
              );
            }
          }
          return `Агента «${dot.name}» оновлено.`;
        }

        case 'delete': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          if (dot.taskId) {
            try {
              await ctx.schedule.edit({ id: dot.taskId, action: 'delete' }, actor);
            } catch (error) {
              return `Не вдалося видалити розклад: ${error instanceof Error ? error.message : String(error)}. Агента не видалено.`;
            }
          }
          delete current.dots[dot.id];
          delete current.memory[dot.id];
          delete current.runs[dot.id];
          await save();
          return `Агента «${dot.name}» видалено разом із пам'яттю та історією.`;
        }

        case 'activate':
        case 'resume': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const message = await setActive(dot, true, exec);
          await save();
          return message;
        }

        case 'pause': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const message = await setActive(dot, false, exec);
          await save();
          return message;
        }

        case 'run': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          if (!dot.taskId) return `У агента «${dot.name}» немає розкладу. Виклич activate, щоб його створити.`;
          const budget = budgetState(dot);
          if (budget.exhausted) {
            return `Бюджет агента «${dot.name}» вичерпано: ${budget.used}/${budget.limit} запусків за добу. Збільш maxRunsPerDay або зачекай наступної доби.`;
          }
          await ctx.schedule.run({ id: dot.taskId });
          dot.lastRunRequestedAt = new Date().toISOString();
          await save();
          return `Запуск агента «${dot.name}» поставлено в чергу.`;
        }

        case 'context': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const memory = (current.memory[dot.id] ?? []).slice(0, 15);
          const budget = dot.budget?.maxRunsPerDay ?? 0;
          const { used, exhausted } = budgetState(dot);
          if (exhausted) {
            if (dot.taskId && dot.status === 'active') {
              await setActive(dot, false, exec);
              await save();
            }
            return [
              `Бюджет агента «${dot.name}» вичерпано: ${used}/${budget} запусків за добу.`,
              'Розклад призупинено. Нічого не виконуй; поверни короткий статус бюджету.',
            ].join('\n');
          }
          return [
            `# Агент «${dot.name}» (${dot.id})`,
            `Мета: ${dot.goal}`,
            dot.instructions ? `Інструкції: ${dot.instructions}` : undefined,
            `Рівень автономності: ${dot.autonomy}.`,
            dot.autonomy === 'observer'
              ? 'Ти можеш лише читати, аналізувати й звітувати. Не змінюй файли, не роби комітів, не публікуй нічого.'
              : dot.autonomy === 'confirm'
                ? 'Готуй зміни, але перед будь-яким записом у зовнішні системи (push, деплой, публікація, надсилання) сформуй питання людині.'
                : 'Можеш самостійно виконувати дозволені операції в межах робочої директорії та бюджету.',
            `Робоча директорія: ${dot.workspacePath ?? '(типова для сесії)'}`,
            `Бюджет: ${budget > 0 ? `${used}/${budget} запусків за добу` : 'без добового ліміту'}.`,
            memory.length > 0
              ? `Пам'ять (найновіше перше):\n${memory.map(item => `- [${item.kind}] ${item.text}`).join('\n')}`
              : 'Пам\'ять порожня.',
            'Наприкінці виклич dots з action="log".',
          ].filter(Boolean).join('\n');
        }

        case 'log': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const run = {
            at: new Date().toISOString(),
            status: String(args.status ?? 'ok'),
            summary: String(args.summary ?? '').slice(0, 2000),
          };
          const runs = current.runs[dot.id] ?? [];
          runs.unshift(run);
          current.runs[dot.id] = runs.slice(0, MAX_RUN_ENTRIES);
          dot.runCount = (dot.runCount ?? 0) + 1;
          dot.lastRunAt = run.at;
          dot.lastRunStatus = run.status;
          // Daily counter independent of the capped history.
          const day = today();
          const usedToday = dot.runDayStamp === day ? Number(dot.runDayCount ?? 0) : 0;
          dot.runDayStamp = day;
          dot.runDayCount = usedToday + 1;
          if (run.status === 'error') {
            dot.status = 'error';
            dot.lastError = run.summary || 'error';
          } else if (dot.status === 'error') {
            // A successful run clears the previous failure.
            dot.status = dot.taskId ? 'active' : 'paused';
            dot.lastError = undefined;
          }
          const budget = budgetState(dot);
          if (budget.exhausted && dot.taskId && dot.status === 'active') {
            dot.status = 'paused';
            try {
              await ctx.schedule.edit({ id: dot.taskId, action: 'update', patch: { active: false } }, actor);
            } catch {
              // The budget stands even when the schedule edit fails; the next
              // `context` call pauses it again.
            }
          }
          await save();
          return `Записано результат запуску (${run.status}).`;
        }

        case 'memory_add': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const entry = String(args.summary ?? '').trim();
          if (!entry) return 'Порожній запис пам\'яті не додано.';
          const memory = current.memory[dot.id] ?? [];
          memory.unshift({ at: new Date().toISOString(), kind: String(args.kind ?? 'fact'), text: entry.slice(0, 1000) });
          current.memory[dot.id] = memory.slice(0, MAX_MEMORY_ENTRIES);
          await save();
          return 'Факт додано в пам\'ять агента.';
        }

        case 'memory_list': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const memory = current.memory[dot.id] ?? [];
          if (memory.length === 0) return `Пам'ять агента «${dot.name}» порожня.`;
          return memory.map(item => `- ${item.at} [${item.kind}] ${item.text}`).join('\n');
        }

        case 'runs': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const runs = current.runs[dot.id] ?? [];
          if (runs.length === 0) return `Історія агента «${dot.name}» порожня.`;
          return runs
            .slice(0, 20)
            .map(run => `- ${run.at} · ${run.status}${run.summary ? ` · ${run.summary}` : ''}`)
            .join('\n');
        }

        case 'memory_clear': {
          const dot = resolveDot(current.dots, args.id);
          if (!dot) return `Агента «${args.id ?? ''}» не знайдено.`;
          const removed = (current.memory[dot.id] ?? []).length;
          current.memory[dot.id] = [];
          await save();
          return `Пам'ять агента «${dot.name}» очищено (${removed} записів).`;
        }

        default:
          return `Невідома дія «${action}».`;
      }
    },
  };
  ctx.effect(() => ctx.tools.register(tool), 'dots: tool');

  /** Human-facing `/dots` command: no model request is made to answer it. */
  ctx.effect(() => ctx.commands.register({
    name: 'dots',
    description: 'Перелік і керування автономними агентами',
    input: { hint: '[list|runs <id>|run <id>|pause <id>|resume <id>|memory <id>]' },
    handler: async ({ rawInput }) => {
      const current = await snapshot();
      const [verb, reference] = String(rawInput ?? '').trim().split(/\s+/, 2);
      const query = (verb || 'list').toLowerCase();
      try {
        if (query === 'list' || !verb) {
          const dots = Object.values(current.dots);
          if (dots.length === 0) return {
            kind: 'success',
            text: 'Агентів ще немає. Попроси агента створити Dot або виклич інструмент dots з action="create".',
          };
          const schedule = await nextRunIndex(ctx);
          return {
            kind: 'success',
            text: dots.map(dot => describeRow(dot, dot.taskId ? schedule.get(dot.taskId) : undefined)).join('\n'),
          };
        }
        const dot = resolveDot(current.dots, reference);
        if (!dot) return { kind: 'error', text: `Агента «${reference ?? ''}» не знайдено.` };
        if (query === 'memory') {
          const memory = current.memory[dot.id] ?? [];
          return {
            kind: 'success',
            text: memory.length === 0
              ? `Пам'ять агента «${dot.name}» порожня.`
              : memory.map(item => `- ${item.at} [${item.kind}] ${item.text}`).join('\n'),
          };
        }
        if (query === 'runs') {
          const runs = current.runs[dot.id] ?? [];
          return {
            kind: 'success',
            text: runs.length === 0
              ? `Історія агента «${dot.name}» порожня.`
              : runs.slice(0, 20).map(run => `- ${run.at} · ${run.status}${run.summary ? ` · ${run.summary}` : ''}`).join('\n'),
          };
        }
        if (dot.taskId && (query === 'run' || query === 'pause' || query === 'resume')) {
          if (query === 'run') {
            await ctx.schedule.run({ id: dot.taskId });
            return { kind: 'success', text: `Запуск агента «${dot.name}» поставлено в чергу.` };
          }
          const message = await setActive(dot, query === 'resume', undefined);
          await save();
          return { kind: 'success', text: message };
        }
        if (!dot.taskId && (query === 'run' || query === 'pause' || query === 'resume')) {
          return { kind: 'error', text: `У агента «${dot.name}» немає розкладу. Увімкни його через інструмент dots (action="activate").` };
        }
        return { kind: 'error', text: `Невідома дія «${query}». Доступно: list, run, pause, resume, memory.` };
      } catch (error) {
        return { kind: 'error', text: `Помилка: ${error instanceof Error ? error.message : String(error)}` };
      }
    },
  }), 'dots: command');

  /**
   * Browser-facing API. One read endpoint and the same operations the `dots`
   * tool exposes, so the page and the model never diverge. Methods must stay
   * plain class methods with simple parameter names: the Gateway reads the
   * signature of an SRC-mode export.
   */
  class DotsApi {
    constructor() {
      this.ctx = ctx;
      this.name = 'dots';
      this.typertRemote = Object.freeze({ service: this, serviceKey: 'dots', namespace: 'dots' });
    }

    state() {
      return uiSnapshot();
    }

    async action(input) {
      const args = input !== null && typeof input === 'object' ? input : {};
      const sessionId = typeof args.sessionId === 'string' ? args.sessionId : undefined;
      const message = await tool.execute(args, { agent: { session: { id: sessionId } } });
      return { message, state: await uiSnapshot() };
    }

    async memory(id) {
      const current = await snapshot();
      const dot = resolveDot(current.dots, id);
      if (!dot) return { ok: false, message: 'Агента не знайдено.', items: [] };
      return { ok: true, name: dot.name, items: current.memory[dot.id] ?? [] };
    }

    async runs(id) {
      const current = await snapshot();
      const dot = resolveDot(current.dots, id);
      if (!dot) return { ok: false, message: 'Агента не знайдено.', items: [] };
      return { ok: true, name: dot.name, items: current.runs[dot.id] ?? [] };
    }
  }

  const api = new DotsApi();
  ctx.effect(() => ctx.provide('dots', api), 'dots: remote service');
  ctx.effect(() => ctx.typert.register({
    package: '@local/dsh-dots',
    face: 'host',
    schemas: [],
    invocations: CONTRACT,
    model: { services: [], events: [], objects: [] },
  }), 'dots: remote contract');
}
