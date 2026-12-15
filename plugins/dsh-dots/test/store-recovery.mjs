/**
 * Corrupt-store recovery test for the Dots plugin.
 *
 * A damaged `dots.json` must not be silently discarded: the plugin renames it to
 * `dots.json.corrupt-<timestamp>` and starts from an empty registry, so the user
 * can still recover hand-written agent definitions.
 *
 * Run: ELECTRON_RUN_AS_NODE=1 <electron> test/store-recovery.mjs
 */

import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = await mkdtemp(join(tmpdir(), 'dots-recovery-'));
process.env.DSH_HOME = home;
await mkdir(join(home, 'dots'), { recursive: true });
await writeFile(join(home, 'dots', 'dots.json'), '{ this is not json', 'utf8');

const failures = [];
const check = (label, condition, detail = '') => {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${label}${condition || !detail ? '' : ` — ${detail}`}`);
  if (!condition) failures.push(label);
};

let tool;
const plugin = await import('../index.js');
plugin.apply({
  effect: (factory) => { const disposer = factory(); return typeof disposer === 'function' ? disposer : () => {}; },
  tools: { register: (definition) => { tool = definition; return () => {}; } },
  commands: { register: () => () => {} },
  provide: () => () => {},
  typert: { register: () => () => {} },
  schedule: { async create() { return { id: 't' }; }, async edit() {}, async run() {}, async list() { return { tasks: [] }; } },
});

const listed = await tool.execute({ action: 'list' }, { agent: { session: { id: 's' } } });
check('starts from an empty registry', listed.includes('Агентів ще немає'), listed);

const files = await readdir(join(home, 'dots'));
const kept = files.find(file => file.startsWith('dots.json.corrupt-'));
check('corrupt store preserved', Boolean(kept), files.join(', '));
if (kept) {
  const content = await readFile(join(home, 'dots', kept), 'utf8');
  check('preserved bytes are the original', content === '{ this is not json', content);
}

const created = await tool.execute({ action: 'create', name: 'Тест', goal: 'Перевірка' }, { agent: { session: { id: 's' } } });
check('registry usable after recovery', created.includes('Створено агента'), created);

const runs = await tool.execute({ action: 'runs', id: 'Тест' }, { agent: { session: { id: 's' } } });
check('run history readable', runs.includes('порожня'), runs);

await rm(home, { recursive: true, force: true });
console.log(failures.length === 0 ? '\nALL CHECKS PASSED' : `\nFAILED: ${failures.join(', ')}`);
process.exitCode = failures.length === 0 ? 0 : 1;
