/**
 * Host half of @local/dsh-home.
 *
 * Empty by design: the home page is a composition surface. It reads the user's
 * own preferences from local storage, the link board written by
 * `@local/dsh-quick-links`, and the ledger exposed by `@local/dsh-usage` over
 * RPC. Duplicating any of those on the Host would create a second source of
 * truth for the same numbers.
 *
 * @module @local/dsh-home
 */

/** Cordis plugin name used by logs and the profile row. */
export const name = 'home'

/** Register the Host half: nothing to mount. */
export function apply() {}
