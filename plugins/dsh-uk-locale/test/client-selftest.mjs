/**
 * Offline self-test for the generated client module of the Ukrainian language pack.
 *
 * Evaluates client.js against a stubbed `window.__ModuleLoader__` and a stubbed
 * `ctx.locale`, then checks that the language definition and every namespace
 * dictionary register, that no string is empty unless the English source is, and
 * that every `{placeholder}` in a translation exists in the English source.
 *
 * Run: ELECTRON_RUN_AS_NODE=1 <electron> test/client-selftest.mjs
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const failures = [];
const check = (label, condition, detail = '') => {
  if (condition) {
    console.log(`PASS ${label}`);
    return;
  }
  failures.push(label);
  console.log(`FAIL ${label}${detail ? ` — ${detail}` : ''}`);
};

let loaded;
globalThis.window = { __ModuleLoader__: { load: (module) => { loaded = module; } } };
await import(pathToFileURL(join(root, '..', 'client.js')).href);
check('module registered with the package id', loaded?.id === '@local/dsh-uk-locale', String(loaded?.id));

const plugin = loaded.factory();
check('client plugin injects locale', Array.isArray(plugin.inject) && plugin.inject.includes('locale'));

let language;
const dictionaries = new Map();
const disposers = [];
plugin.apply({
  effect: (factory) => {
    const disposer = factory();
    if (typeof disposer === 'function') disposers.push(disposer);
    return disposer;
  },
  locale: {
    addLanguage: (definition) => { language = definition; return () => {}; },
    register: (namespace, id, dictionary) => { dictionaries.set(namespace, { id, dictionary }); return () => {}; },
  },
});

check('language id is uk', language?.id === 'uk');
check('language label is Ukrainian', language?.label === 'Українська');
check('language falls back to en', language?.fallback === 'en');
check('at least 40 namespaces registered', dictionaries.size >= 40, String(dictionaries.size));
check('every dictionary targets uk', [...dictionaries.values()].every(entry => entry.id === 'uk'));

// Cross-check against the English sources: same keys, same placeholders.
const enDir = join(root, '..', 'src', 'en');
const en = new Map();
for (const file of readdirSync(enDir).filter(name => name.endsWith('.json'))) {
  const spec = JSON.parse(readFileSync(join(enDir, file), 'utf8'));
  const bucket = en.get(spec.namespace) ?? {};
  Object.assign(bucket, spec.en);
  en.set(spec.namespace, bucket);
}

const placeholders = (value) => [...String(value).matchAll(/\{[A-Za-z0-9_.]+\}|%[sd]|\{\{[A-Za-z0-9_.]+\}\}/g)].map(match => match[0]).sort().join(',');
let keyCount = 0;
const missingNamespaces = [];
const missingKeys = [];
const emptyValues = [];
const placeholderMismatch = [];

for (const [namespace, source] of en) {
  // A namespace whose extraction produced no keys has nothing to register: the
  // UI keeps showing English there through the fallback chain.
  if (Object.keys(source).length === 0) continue;
  const entry = dictionaries.get(namespace);
  if (!entry) {
    missingNamespaces.push(namespace);
    continue;
  }
  for (const key of Object.keys(source)) {
    keyCount += 1;
    const value = entry.dictionary[key];
    if (typeof value !== 'string') {
      missingKeys.push(`${namespace}/${key}`);
      continue;
    }
    if (value.length === 0 && String(source[key]).length > 0) emptyValues.push(`${namespace}/${key}`);
    if (placeholders(source[key]) !== placeholders(value)) placeholderMismatch.push(`${namespace}/${key}`);
  }
}

check('no namespace missing from the module', missingNamespaces.length === 0, missingNamespaces.slice(0, 5).join(', '));
check('no key missing from the module', missingKeys.length === 0, missingKeys.slice(0, 5).join(', '));
check('no translation left empty', emptyValues.length === 0, emptyValues.slice(0, 5).join(', '));
check('placeholders preserved', placeholderMismatch.length === 0, placeholderMismatch.slice(0, 5).join(', '));
check('substantial key count', keyCount > 2000, String(keyCount));

// Regression guard for the round-4 audit: these are the namespaces the shipped
// 0.2.2-rc.5 client actually passes to `ctx.locale.register()`. A dictionary
// registered under a stale name (`ui-chat`, `ui-conversation`, …) is dead code:
// the UI keeps showing English while the key-count report still says 100%.
const REQUIRED_NAMESPACES = [
  'common', 'settings.locale', 'chat', 'conversation', 'agent-team', 'cordis', 'skill',
  'reference', 'secretMask', 'actionCards', 'creationRecommendations', 'pluginRecommendations',
  'deepseekChatImport', 'cotTranslation', 'permission.access', 'settings.permission',
  'settings', 'settings.models', 'settings.agentPreset', 'pluginManager', 'pluginMarket',
  'sidebar', 'workspace', 'model', 'schedule.catalog', 'schedule.manager',
];
const absent = REQUIRED_NAMESPACES.filter(name => !dictionaries.has(name));
check('native namespace names match the shipped registrations', absent.length === 0, absent.join(', '));

console.log(`\nnamespaces=${dictionaries.size} keys=${keyCount}`);
console.log(failures.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failures.join(', ')}`);
process.exitCode = failures.length === 0 ? 0 : 1;
