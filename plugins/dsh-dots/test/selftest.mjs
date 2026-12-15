/**
 * Offline self-test for the Dots plugin.
 *
 * Runs the real plugin against stubbed Host services (`tools`, `commands`,
 * `schedule`) inside a temporary `DSH_HOME`, so the whole flow — create,
 * activate, context, budget stop, memory, log, pause, resume, delete — is
 * exercised without the application, without a restart and without API calls.
 *
 * Run: ELECTRON_RUN_AS_NODE=1 <electron> test/selftest.mjs
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = await mkdtemp(join(tmpdir(), 'dots-selftest-'));
process.env.DSH_HOME = home;

const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const calls = [];
let toolDefinition;
let commandDefinition;
let providedService;
let typertContribution;
const ctx = {
  effect: (factory) => {
    const disposer = factory();
    return typeof disposer === 'function' ? disposer : () => {};
  },
  tools: { register: (definition) => { toolDefinition = definition; return () => {}; } },
  commands: { register: (definition) => { commandDefinition = definition; return () => {}; } },
  provide: (name, value) => { providedService = { name, value }; return () => {}; },
  typert: { register: (contribution) => { typertContribution = contribution; return () => {}; } },
  schedule: {
    async create(request, actor) { calls.push({ op: 'create', request, actor }); return { id: 'task-1', status: 'enabled' }; },
    async edit(request, actor) { calls.push({ op: 'edit', request, actor }); return { ...request, deleted: request.action === 'delete' }; },
    async run(request) { calls.push({ op: 'run', request }); return { id: request.id, status: 'queued' }; },
    async list() { return { tasks: [{ id: 'task-1', nextRunAt: '2026-12-12T17:05:00.000Z' }] }; },
  },
};

const plugin = await import('../index.js');
plugin.apply(ctx);

check('tool registered', typeof toolDefinition?.execute === 'function');
check('tool schema is an object with action', toolDefinition?.parameters?.type === 'object' && toolDefinition.parameters.required.includes('action'));
check('tool declares output.render', typeof toolDefinition?.output?.render === 'function');
check('command registered', typeof commandDefinition?.handler === 'function' && commandDefinition.name === 'dots');

// ── Host/Client RPC contract ─────────────────────────────────────────────────
check('remote service provided as `dots`', providedService?.name === 'dots' && typeof providedService.value.state === 'function');
check('typert contribution registered for the host face', typertContribution?.face === 'host' && typertContribution.package === '@local/dsh-dots');
check('four RPC endpoints declared', typertContribution?.invocations?.length === 4, JSON.stringify(typertContribution?.invocations?.map(entry => entry.id)));
check('all endpoints use SRC-JSON codecs', typertContribution?.invocations?.every(entry => entry.result?.mode === 'src-json' && entry.parameters.every(parameter => parameter.codec.mode === 'src-json')));
check('typertRemote binding is consistent', providedService.value.typertRemote?.service === providedService.value
  && providedService.value.typertRemote?.serviceKey === 'dots' && providedService.value.typertRemote?.namespace === 'dots');
check('api methods stay plain prototype methods', typeof Object.getPrototypeOf(providedService.value).state === 'function'
  && typeof Object.getPrototypeOf(providedService.value).action === 'function');

const clientSource = await readFile(new URL('../client.js', import.meta.url), 'utf8');
for (const descriptor of typertContribution?.invocations ?? []) {
  check(`client contract mirrors ${descriptor.id}`, clientSource.includes(`'${descriptor.id}'`));
}

const rpcEmpty = await providedService.value.state();
check('state endpoint returns the JSON view', rpcEmpty.version === 1 && Array.isArray(rpcEmpty.dots) && rpcEmpty.scheduler?.tasks === 0, JSON.stringify(rpcEmpty));
const rpcCreated = await providedService.value.action({ action: 'create', name: 'Через UI', goal: 'Перевірити RPC', rrule: 'FREQ=DAILY;BYHOUR=8;BYMINUTE=0', icon: '🧪' });
check('RPC action reuses the tool create path', rpcCreated.message.includes('Створено') && rpcCreated.state.dots.length === 1, JSON.stringify(rpcCreated));
const rpcDot = rpcCreated.state.dots[0];
check('RPC state carries icon, schedule and paused status', rpcDot.icon === '🧪' && rpcDot.schedule?.rrule === 'FREQ=DAILY;BYHOUR=8;BYMINUTE=0' && rpcDot.status === 'paused');
check('RPC state maps budget and scheduler counts', rpcDot.budget?.maxRunsPerDay === 0 && rpcCreated.state.scheduler.tasks === 0);
const rpcMemory = await providedService.value.memory(rpcDot.id);
const rpcRuns = await providedService.value.runs(rpcDot.id);
check('memory endpoint answers for a dot', rpcMemory.ok === true && Array.isArray(rpcMemory.items));
check('runs endpoint answers for a dot', rpcRuns.ok === true && Array.isArray(rpcRuns.items));
const rpcDeleted = await providedService.value.action({ action: 'delete', id: rpcDot.id });
check('RPC action deletes the dot', rpcDeleted.message.includes('видалено') && rpcDeleted.state.dots.length === 0);

const run = (args) => toolDefinition.execute(args, { agent: { session: { id: 'session-1' } }, signal: undefined });

const created = await run({ action: 'create', name: 'Новини ШІ', goal: 'Збирати свіжі новини ШІ', rrule: 'FREQ=DAILY;BYHOUR=19;BYMINUTE=5', timeZone: 'Europe/Kyiv', autonomy: 'observer' });
check('create reports success', created.includes('Створено агента'), created);
const stateAfterCreate = JSON.parse(await readFile(join(home, 'dots', 'dots.json'), 'utf8'));
const dotId = Object.keys(stateAfterCreate.dots)[0];
check('dot persisted', Boolean(dotId), JSON.stringify(stateAfterCreate.dots));
check('new dot is paused', stateAfterCreate.dots[dotId]?.status === 'paused');
check('no schedule task before activation', stateAfterCreate.dots[dotId]?.taskId === undefined);

const duplicate = await run({ action: 'create', name: 'Новини ШІ', goal: 'інша мета' });
check('duplicate name refused', duplicate.includes('вже існує'), duplicate);

const activated = await run({ action: 'activate', id: dotId });
const createCall = calls.find(call => call.op === 'create');
check('activation creates a schedule task', Boolean(createCall), activated);
check('rrule timing passed through', createCall?.request.timing?.kind === 'rrule' && /^DTSTART[^\n]*\nRRULE:FREQ=DAILY;BYHOUR=19;BYMINUTE=5$/m.test(createCall.request.timing.rrule), createCall?.request.timing?.rrule);
check('fresh conversation per run', createCall?.request.target?.kind === 'new');
check('actor session forwarded', createCall?.actor === 'session-1');
check('prompt is stable and short', createCall?.request.prompt?.includes(dotId) && !createCall.request.prompt.includes('Europe/Kyiv'));

const listed = await run({ action: 'list' });
check('list shows the dot', listed.includes('Новини ШІ'), listed);
check('list shows the next run time', listed.includes('наступний'), listed);

const context = await run({ action: 'context', id: dotId });
check('context carries the goal', context.includes('Збирати свіжі новини ШІ'), context);
check('context states observer limits', context.includes('лише читати'));
check('context reports empty memory', context.includes('Пам\u2019ять порожня') || context.includes("Пам'ять порожня"), context);

const memoryAdded = await run({ action: 'memory_add', id: dotId, summary: 'Дайджест надсилати о 19:05 у Києві', kind: 'preference' });
check('memory add acknowledged', memoryAdded.includes('Факт додано'), memoryAdded);
const memoryListed = await run({ action: 'memory_list', id: dotId });
check('memory listed', memoryListed.includes('Дайджест надсилати'), memoryListed);
const contextWithMemory = await run({ action: 'context', id: dotId });
check('context includes memory', contextWithMemory.includes('Дайджест надсилати'), contextWithMemory);

const logged = await run({ action: 'log', id: dotId, status: 'ok', summary: '5 новин' });
check('run logged', logged.includes('Записано'), logged);
const stateAfterLog = JSON.parse(await readFile(join(home, 'dots', 'dots.json'), 'utf8'));
check('run counter incremented', stateAfterLog.dots[dotId]?.runCount === 1);
check('run history stored', (stateAfterLog.runs[dotId] ?? []).length === 1);

await run({ action: 'update', id: dotId, maxRunsPerDay: 1 });
const budgetStop = await run({ action: 'context', id: dotId });
check('budget stops the run', budgetStop.includes('Бюджет') && budgetStop.includes('вичерпано'), budgetStop);
const pauseCall = calls.filter(call => call.op === 'edit').at(-1);
check('budget pause deactivates the task', pauseCall?.request?.patch?.active === false);

const paused = await run({ action: 'pause', id: dotId });
check('pause acknowledged', paused.includes('призупинено'), paused);
const resumed = await run({ action: 'resume', id: dotId });
check('resume acknowledged', resumed.includes('відновлено'), resumed);

const commandList = await commandDefinition.handler({ rawInput: '', agent: { session: { id: 'session-1' } } });
check('command lists dots', commandList.kind === 'success' && commandList.text.includes('Новини ШІ'), JSON.stringify(commandList));
const commandMemory = await commandDefinition.handler({ rawInput: `memory ${dotId}` });
check('command shows memory', commandMemory.kind === 'success' && commandMemory.text.includes('Дайджест'), JSON.stringify(commandMemory));
const commandUnknown = await commandDefinition.handler({ rawInput: 'bogus' });
check('command rejects unknown verb', commandUnknown.kind === 'error');

const deleted = await run({ action: 'delete', id: dotId });
check('delete acknowledged', deleted.includes('видалено'), deleted);
const deleteCall = calls.filter(call => call.op === 'edit').at(-1);
check('delete removes the schedule task', deleteCall?.request?.action === 'delete');
const stateAfterDelete = JSON.parse(await readFile(join(home, 'dots', 'dots.json'), 'utf8'));
check('state cleared', Object.keys(stateAfterDelete.dots).length === 0 && Object.keys(stateAfterDelete.memory).length === 0);

const missing = await run({ action: 'get', id: 'nope' });
check('unknown id reported', missing.includes('не знайдено'));

await rm(home, { recursive: true, force: true });

console.log(failures.length === 0 ? '\nALL CHECKS PASSED' : `\nFAILED: ${failures.join(', ')}`);
process.exitCode = failures.length === 0 ? 0 : 1;
