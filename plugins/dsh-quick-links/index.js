/**
 * Host half of @local/dsh-quick-links.
 *
 * Empty by design: the links are local preferences and opening one is the
 * shell's responsibility. The Electron main process already routes
 * `setWindowOpenHandler` to `shell.openExternal` for `https:` URLs without
 * credentials, which is exactly what an `<a target="_blank">` reaches, so no
 * privileged IPC bridge is added for this feature.
 *
 * @module @local/dsh-quick-links
 */

/** Cordis plugin name used by logs and the profile row. */
export const name = 'quick-links'

/** Register the Host half: nothing to mount. */
export function apply() {}
