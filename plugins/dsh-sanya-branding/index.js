/**
 * Host half of @local/dsh-sanya-branding.
 *
 * The bundle is client-only: the browser half owns the sidebar brand slots,
 * the document title guard and the Personalization/About settings pages.
 * Nothing is model-facing and nothing is persisted on the Host, so `apply`
 * is intentionally empty. The row exists so a bundle mounts one Host entry.
 */

/** Stable plugin name used by logs and the profile row. */
export const name = 'sanya-branding';

/** Register the Host half. Nothing to mount. */
export function apply() {}
