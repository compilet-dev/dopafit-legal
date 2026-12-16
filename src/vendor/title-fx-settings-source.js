/* Title-only extraction from captured the source settings file.
   Values and TITLEFX_SETTINGS_APPLY are copied verbatim. */
window.TITLEFX_SETTINGS = {
  "titlefx.accent": "#85fc56",
  "titlefx.baseAlpha": 0.08,
  "titlefx.ditherSize": 1,
  "titlefx.start": 0.94,
}

window.TITLEFX_SETTINGS_APPLY = (mod, config) => {
  for (const [key, value] of Object.entries(window.TITLEFX_SETTINGS || {})) {
    if (!key.startsWith(`${mod}.`)) continue
    const path = key.slice(mod.length + 1).split('.')
    const last = path.pop()
    const parent = path.reduce((o, k) => (o == null ? o : o[k]), config)
    if (parent != null && typeof parent === 'object') parent[last] = structuredClone(value)
  }
}
