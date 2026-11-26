import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import { afterAll, describe, expect, it } from 'vitest'
import { CSP_DIRECTIVES, buildCsp, cspMetaPlugin } from './csp'

/** Genau diese Direktiven mit genau diesen Werten (ein Name fehlt oder kommt dazu = Test rot). */
const EXPECTED: Record<string, string[]> = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'"],
  'connect-src': ["'self'"],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"],
}

/** Browsergetreu: Direktivennamen und Schlüsselwörter sind nicht groß-/kleinschreibungsabhängig; eine doppelte Direktive ist ein Fehler (der Browser nähme die erste). */
function parsePolicy(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>()
  for (const part of policy.split(';')) {
    const [rawName, ...values] = part.trim().split(/\s+/)
    if (!rawName) continue
    const name = rawName.toLowerCase()
    if (map.has(name)) throw new Error(`Direktive ${name} doppelt`)
    map.set(name, values.map((v) => v.toLowerCase()))
  }
  return map
}

/** Prüft die Richtlinie unabhängig von der Quelle (Konstante oder gebautes HTML). */
function expectStrictPolicy(policy: string) {
  const p = parsePolicy(policy)
  expect([...p.keys()].sort()).toEqual(Object.keys(EXPECTED).sort())
  for (const [name, values] of Object.entries(EXPECTED)) expect(p.get(name), name).toEqual(values)
  const lower = policy.toLowerCase()
  expect(lower).not.toMatch(/unsafe-eval|unsafe-inline|unsafe-hashes|strict-dynamic|wasm-unsafe-eval/)
  expect(lower).not.toMatch(/https?:\/\//)
  expect(lower).not.toMatch(/(^|[\s;])\*($|[\s;])/)
  expect(lower).not.toMatch(/\b(data|blob|filesystem):/)
}

describe('CSP-Richtlinie (Quelle)', () => {
  it('ist so streng wie vorgesehen, mit genau den erwarteten Direktiven', () => {
    expectStrictPolicy(buildCsp())
  })

  it.each([
    ['script-src mit unsafe-inline', { ...CSP_DIRECTIVES, 'script-src': ["'self'", "'unsafe-inline'"] }],
    ['unsafe-inline in Großbuchstaben', { ...CSP_DIRECTIVES, 'script-src': ["'self'", "'UNSAFE-INLINE'"] }],
    ['style-src mit unsafe-inline', { ...CSP_DIRECTIVES, 'style-src': ["'self'", "'unsafe-inline'"] }],
    ['worker-src fehlt', Object.fromEntries(Object.entries(CSP_DIRECTIVES).filter(([k]) => k !== 'worker-src'))],
    ['img-src fehlt', Object.fromEntries(Object.entries(CSP_DIRECTIVES).filter(([k]) => k !== 'img-src'))],
    ['manifest-src fehlt', Object.fromEntries(Object.entries(CSP_DIRECTIVES).filter(([k]) => k !== 'manifest-src'))],
    ['worker-src none', { ...CSP_DIRECTIVES, 'worker-src': ["'none'"] }],
    ['img-src none', { ...CSP_DIRECTIVES, 'img-src': ["'none'"] }],
    ['manifest-src none', { ...CSP_DIRECTIVES, 'manifest-src': ["'none'"] }],
    ['img-src mit data:', { ...CSP_DIRECTIVES, 'img-src': ["'self'", 'data:'] }],
    ['connect-src mit Fremdhost', { ...CSP_DIRECTIVES, 'connect-src': ["'self'", 'https://example.org'] }],
    ['zusätzliche Direktive font-src', { ...CSP_DIRECTIVES, 'font-src': ["'self'"] }],
    ['Wildcard', { ...CSP_DIRECTIVES, 'img-src': ['*'] }],
  ])('Mutant wird erkannt: %s', (_name, directives) => {
    expect(() => expectStrictPolicy(buildCsp(directives))).toThrow()
  })

  it('Parser: doppelte Direktive (zweite lockerere script-src) wird abgelehnt, Namen und Schlüsselwörter sind case-insensitiv', () => {
    expect(() => parsePolicy("script-src 'self'; script-src 'self' 'unsafe-inline'")).toThrow(/doppelt/)
    expect(() => parsePolicy("script-src 'self'; SCRIPT-SRC 'self' 'unsafe-inline'")).toThrow(/doppelt/)
    expect(parsePolicy("Script-Src 'SELF' 'UNSAFE-INLINE'").get('script-src')).toEqual(["'self'", "'unsafe-inline'"])
    expect(() => expectStrictPolicy(buildCsp().replace("script-src 'self'", "script-src 'self'; script-src 'self' 'unsafe-inline'"))).toThrow()
  })

  it('wird nur beim Build eingefügt (kein Dev-Server) und liefert genau ein meta-Tag in head-prepend', () => {
    const plugin = cspMetaPlugin()
    expect(plugin.apply).toBe('build')
    const hook = plugin.transformIndexHtml
    const handler = typeof hook === 'object' && hook !== null && 'handler' in hook ? hook.handler : undefined
    expect(handler).toBeTypeOf('function')
    const tags = (handler as unknown as () => { tag: string; attrs: Record<string, string>; injectTo: string }[])()
    expect(tags).toHaveLength(1)
    expect(tags[0]).toMatchObject({ tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp() } })
  })
})

describe('CSP und Build-Ausgabe', () => {
  const dirs: string[] = []
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  })

  async function buildApp(basePath: string | undefined) {
    const outDir = mkdtempSync(join(tmpdir(), 'csp-build-'))
    dirs.push(outDir)
    const before = process.env.BASE_PATH
    if (basePath === undefined) delete process.env.BASE_PATH
    else process.env.BASE_PATH = basePath
    try {
      await build({ configFile: resolve(__dirname, '../vite.config.ts'), root: resolve(__dirname, '..'), logLevel: 'silent', build: { outDir, emptyOutDir: true } })
    } finally {
      if (before === undefined) delete process.env.BASE_PATH
      else process.env.BASE_PATH = before
    }
    const html = readFileSync(join(outDir, 'index.html'), 'utf8')
    return { outDir, html, doc: new DOMParser().parseFromString(html, 'text/html') }
  }

  function expectSecureDocument(html: string, doc: Document, prefix: string) {
    const metas = doc.querySelectorAll('meta[http-equiv="Content-Security-Policy" i]')
    expect(metas).toHaveLength(1)
    // vor allen Skripten und Stylesheets: sonst würde sie für davor geladene Ressourcen nicht gelten
    expect(doc.head.firstElementChild).toBe(metas[0])
    expectStrictPolicy(metas[0]!.getAttribute('content')!)
    expect(metas[0]!.getAttribute('content')).toBe(buildCsp())

    const scripts = [...doc.querySelectorAll('script')]
    expect(scripts.length).toBeGreaterThan(0)
    for (const s of scripts) {
      expect(s.getAttribute('src'), 'Inline-Skript ohne src').toBeTruthy()
      expect(s.textContent?.trim()).toBe('')
    }
    // der Service-Worker-Registrierer ist eine Datei, kein Inline-Code
    expect(doc.querySelector(`script[src="${prefix}registerSW.js"]`)).not.toBeNull()
    expect(doc.querySelector(`script[type=module][src^="${prefix}assets/"]`)).not.toBeNull()

    for (const el of doc.querySelectorAll('*')) {
      const names = el.getAttributeNames()
      expect(names.filter((n) => n.startsWith('on')), `Event-Handler-Attribut an <${el.localName}>`).toEqual([])
      expect(names, `style-Attribut an <${el.localName}>`).not.toContain('style')
    }
    expect(doc.querySelectorAll('style')).toHaveLength(0)
    expect(html).not.toMatch(/javascript:/i)

    // ALLE src/href zeigen auf eigene Dateien unter dem erwarteten Pfad (Skripte, Stylesheets, Manifest, Icons, registerSW.js)
    const urls = [...doc.querySelectorAll('[src], [href]')].map((el) => el.getAttribute('src') ?? el.getAttribute('href') ?? '')
    expect(urls.length).toBeGreaterThanOrEqual(6)
    for (const u of urls) {
      expect(u.startsWith(prefix), `URL ${u} beginnt nicht mit ${prefix}`).toBe(true)
      expect(u).not.toMatch(/^(https?:)?\/\//)
    }
    for (const rel of ['manifest', 'icon', 'apple-touch-icon', 'stylesheet']) {
      expect(doc.querySelector(`link[rel="${rel}"]`), `link rel=${rel}`).not.toBeNull()
    }
  }

  /** K23: theme-init.js läuft als klassisches Skript vor allem anderen, mit richtigem Basis-Pfad, und liegt offline vor. */
  function expectThemeInit(outDir: string, doc: Document, prefix: string) {
    const scripts = [...doc.querySelectorAll('script')]
    const init = scripts.filter((s) => s.getAttribute('src')?.endsWith('theme-init.js'))
    expect(init).toHaveLength(1)
    expect(init[0]!.getAttribute('src')).toBe(`${prefix}theme-init.js`)
    expect(init[0]!.parentElement).toBe(doc.head)
    for (const attr of ['type', 'defer', 'async']) expect(init[0]!.hasAttribute(attr), attr).toBe(false)
    expect(scripts[0]).toBe(init[0])
    expect(scripts.findIndex((s) => s.type === 'module')).toBeGreaterThan(0)
    // die Meta-Tags, die das Skript anpasst, stehen davor
    for (const name of ['theme-color', 'color-scheme']) {
      const meta = doc.querySelector(`meta[name="${name}"]`)!
      expect(meta.compareDocumentPosition(init[0]!) & Node.DOCUMENT_POSITION_FOLLOWING, name).toBeTruthy()
    }
    expect(readFileSync(join(outDir, 'theme-init.js'), 'utf8')).toBe(readFileSync(resolve(__dirname, '../public/theme-init.js'), 'utf8'))
    // installierte App: Startfarbe = heller Seitenhintergrund
    const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8')) as Record<string, unknown>
    const hell = doc.querySelector('meta[name="theme-color"]')!.getAttribute('data-hell')
    expect(hell).toBe('#F4F5F7')
    expect(manifest.theme_color).toBe(hell)
    expect(manifest.background_color).toBe(hell)
    // Precache-Manifest des Service Workers (nicht nur irgendeine Erwähnung)
    expect(readFileSync(join(outDir, 'sw.js'), 'utf8')).toMatch(/\{\s*"?url"?:\s*"theme-init\.js",\s*"?revision"?:\s*"[0-9a-f]+"\s*\}/)
  }

  function expectSafeServiceWorkerAndManifest(outDir: string) {
    const sw = readFileSync(join(outDir, 'sw.js'), 'utf8')
    const workboxFiles = (sw.match(/workbox-[\w-]+/g) ?? []).map((n) => `${n}.js`)
    expect(workboxFiles.length).toBeGreaterThan(0)
    for (const file of ['sw.js', ...new Set(workboxFiles)]) {
      const code = readFileSync(join(outDir, file), 'utf8')
      expect(code, file).not.toMatch(/\beval\s*\(/)
      expect(code, file).not.toMatch(/new\s+Function\b/)
      for (const m of code.matchAll(/importScripts\s*\(([^)]*)\)/g)) expect(m[1], `${file}: importScripts`).not.toMatch(/https?:|\/\//)
    }
    const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8')) as {
      start_url: string
      scope: string
      id: string
      icons: { src: string }[]
    }
    for (const v of [manifest.start_url, manifest.scope, manifest.id]) expect(v).toMatch(/^\.\//)
    expect(manifest.icons.length).toBeGreaterThan(0)
    for (const icon of manifest.icons) {
      expect(icon.src).not.toMatch(/^(\/|https?:)/)
      expect(existsSync(join(outDir, icon.src)), `Icon ${icon.src}`).toBe(true)
    }
  }

  it('Stammpfad: Richtlinie als erstes Element im head, nur eigene Dateien unter /, kein Inline-Skript, Service Worker und Manifest unbedenklich', { timeout: 120_000 }, async () => {
    const { outDir, html, doc } = await buildApp(undefined)
    expectSecureDocument(html, doc, '/')
    expectSafeServiceWorkerAndManifest(outDir)
    expectThemeInit(outDir, doc, '/')
  })

  it('BASE_PATH=/fitness-pwa/: gleiche Richtlinie, alle URLs unter /fitness-pwa/', { timeout: 120_000 }, async () => {
    const { outDir, html, doc } = await buildApp('/fitness-pwa/')
    expectSecureDocument(html, doc, '/fitness-pwa/')
    expectSafeServiceWorkerAndManifest(outDir)
    expectThemeInit(outDir, doc, '/fitness-pwa/')
  })

  it('Mutant: Die Prüfung der Build-Ausgabe würde ein Inline-Skript und ein fremdes Skript erkennen', () => {
    const bad = new DOMParser().parseFromString(`<!doctype html><head><meta http-equiv="Content-Security-Policy" content="${buildCsp()}"></head><body><script>1</script><script src="https://example.org/x.js"></script></body>`, 'text/html')
    expect(() => expectSecureDocument(bad.documentElement.outerHTML, bad, '/')).toThrow(/Inline-Skript ohne src/)
  })
})
