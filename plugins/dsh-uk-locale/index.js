/**
 * Host half of the Ukrainian language pack.
 *
 * The bundle is client-only: `client.js` registers the `uk` language definition
 * and every translated UI namespace in the browser. Nothing mounts on the Host
 * side, so this plugin intentionally has no behavior — it exists because a bundle
 * mounts one Host row for the package.
 */

/** Stable plugin name used by logs and the profile row. */
export const name = 'uk-locale';

/**
 * Register the Host half. Nothing to mount: the client half owns all resources.
 */
export function apply() {}
