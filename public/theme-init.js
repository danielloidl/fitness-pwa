/* Setzt das Theme vor dem ersten Paint (K23). Klassisches Skript, gleiche Regeln wie src/ui/theme.ts. */
;(function () {
  var theme = 'hell'
  try {
    var stored = window.localStorage.getItem('fta-theme')
    if (stored === 'hell' || stored === 'dunkel' || stored === 'system') theme = stored
  } catch {
    /* Speicher gesperrt (Privatmodus): Standard Hell */
  }
  document.documentElement.dataset.theme = theme

  var scheme = document.querySelector('meta[name="color-scheme"]')
  if (scheme) scheme.setAttribute('content', theme === 'dunkel' ? 'dark' : theme === 'system' ? 'light dark' : 'light')

  var meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) return
  var dark =
    theme === 'dunkel' ||
    (theme === 'system' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  var color = meta.getAttribute(dark ? 'data-dunkel' : 'data-hell')
  if (color) meta.setAttribute('content', color)
})()
