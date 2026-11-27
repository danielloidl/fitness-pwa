#!/usr/bin/env node
// Abschluss-Screenshots (Welle 7, mit Portionen aus Welle 8): 35 Aufnahmen × hell/dunkel vom PRODUKTIVBUILD, mit Messwerten und Prüftabelle.
//
//   npm run build                       (vorher, unter der Gate-Sperre)
//   node scripts/screenshots-w7.mjs     (startet selbst vite preview auf 4573 und EINEN Headless-Edge, beendet beide)
//
// Umgebung: BASIS = App-Commit, den README/messung.json nennen (Abbruch, falls die App seither geändert ist),
// OUT = Ausgabeordner (Standard docs/screenshots/w7), ONLY = z. B. "01,07" (nur diese Aufnahmen),
// EDGE = Browserpfad, PORT (4573), CDP_PORT (9333), BROWSER_LOCK = Sperrverzeichnis. Node >= 22.
// Exit-Code: 0 alles ok, 1 Abweichungen/fehlende Aufnahmen, 2 Abbruch, 3 Browser-Sperre belegt.
//
// Testdaten: scripts/seeds-w7/*.json (Sicherungsformat), geladen über den echten Import der App.
// Die Uhr der Seite steht fest auf 2026-11-26 12:00 (Ortszeit), damit „heute“-Ansichten zu den Seeds passen.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const OUT = resolve(process.env.OUT ?? join(ROOT, 'docs/screenshots/w7'))
const SEEDS = join(ROOT, 'scripts/seeds-w7')
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = Number(process.env.PORT ?? 4573)
const CDP_PORT = Number(process.env.CDP_PORT ?? 9333)
const LOCK = process.env.BROWSER_LOCK ?? 'C:/Claude/fta-wt/.browser-lock'
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null
const BASE = `http://localhost:${PORT}/`
const WIDTH = 390
const HEIGHT = 844
const SAFE = { top: 47, bottom: 34, left: 0, right: 0 }
const THEMES = ['hell', 'dunkel']
const SEED_FILES = { S1: 's1-gefuellt.json', S2: 's2-laufendes-training.json', S3: 's3-import-vorschau.json' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// Aufnahmen. `go` bedient die Seite, `ready` muss danach wahr werden (sonst gibt es KEIN Bild).
// ---------------------------------------------------------------------------
const DIALOG = (title) => `[...document.querySelectorAll('[role=dialog] h2')].some((h) => h.textContent.trim() === ${JSON.stringify(title)})`
const TEXT = (t) => `document.body.innerText.replace(/\\u00a0/g, ' ').includes(${JSON.stringify(t)})`
const SEL = (s) => `Boolean(document.querySelector(${JSON.stringify(s)}))`
const ALL = (...parts) => parts.map((p) => `(${p})`).join(' && ')

/** Leer-Hinweis: in der Ring-Karte, ohne Scrollen über der Tab-Leiste sichtbar; keine Überschrift „Heute gegessen“. */
const EMPTY_HINT = `(() => {
  const hint = [...document.querySelectorAll('[data-testid=summary] p')].find((p) => p.textContent === 'Heute noch nichts gegessen')
  const nav = document.querySelector('nav')
  return Boolean(hint) && hint.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top && !document.body.innerText.includes('Heute gegessen')
})()`
/** Info für die Prüftabelle: die ersten fünf Treffer der Lebensmittelliste, wie sie wirklich erscheinen. */
const TOP_HITS = `[...document.querySelectorAll('[aria-label=Lebensmittelliste] button')].slice(0, 5).map((b) => b.querySelector('.text-body').textContent.trim())`

const openAdd = async (p) => p.tap('Essen hinzufügen')
const searchTopfen = async (p) => {
  await openAdd(p)
  await p.waitFor(TEXT('Zuletzt verwendet'))
  await p.type('Lebensmittel suchen', 'topfen')
}

const SHOTS = [
  ['01', 'essen-leer', 'S0', 'essen', null, EMPTY_HINT],
  ['02', 'essen-suche-leer-neu', 'S0', 'essen', openAdd, ALL(DIALOG('Essen hinzufügen'), TEXT('Hier stehen bald'))],
  ['03', 'essen-verwalten-leer', 'S0', 'essen', (p) => p.tap('Lebensmittel verwalten'), TEXT('Noch keine Lebensmittel')],
  ['04', 'essen-gefuellt', 'S1', 'essen', null, ALL(SEL('[data-testid=summary]'), TEXT('Haferflocken'))],
  ['05', 'essen-gefuellt-unten', 'S1', 'essen', async (p) => { await p.waitFor(TEXT('Haferflocken')); await p.scrollEnd() }, TEXT('Lebensmittel verwalten')],
  ['06', 'essen-suche-leer', 'S1', 'essen', openAdd, ALL(DIALOG('Essen hinzufügen'), TEXT('Zuletzt verwendet'))],
  ['07', 'essen-suche-topfen', 'S1', 'essen', searchTopfen, SEL('[role=dialog] [aria-label=Lebensmittelliste] button'), TOP_HITS],
  ['08', 'essen-menge', 'S1', 'essen', async (p) => {
    await searchTopfen(p)
    await p.waitFor(SEL('[aria-label=Lebensmittelliste] button'))
    await p.tapSelector('[aria-label=Lebensmittelliste] button')
    await p.tap('g')
    await p.type('Menge', '150')
  }, SEL('[data-testid=entry-preview]')],
  ['09', 'essen-ziel', 'S1', 'essen', (p) => p.tap('Ziel ändern'), DIALOG('Tagesziel')],
  ['10', 'essen-verwalten', 'S1', 'essen', (p) => p.tap('Lebensmittel verwalten'), ALL(TEXT('Zurück zu Essen'), TEXT('Haferflocken'))],
  ['11', 'essen-eintrag', 'S1', 'essen', (p) => p.tap('Haferflocken'), DIALOG('Eintrag bearbeiten')],
  ['12', 'essen-loeschen-dialog', 'S1', 'essen', async (p) => { await p.tap('Haferflocken'); await p.tap('Eintrag löschen') }, SEL('[role=alertdialog]')],

  ['13', 'training-leer', 'S0', 'training', null, TEXT('Noch kein Training')],
  ['14', 'training-gefuellt', 'S1', 'training', null, ALL(TEXT('Bereit fürs Training?'), TEXT('Verlauf'), TEXT('Bankdrücken'))],
  ['15', 'training-uebungen', 'S1', 'training', (p) => p.tap('Übungen'), TEXT('Übung anlegen')],
  ['16', 'training-uebungsdetail', 'S1', 'training', async (p) => { await p.tap('Übungen'); await p.tap('Bankdrücken') }, ALL(SEL('.recharts-surface'), TEXT('Bestleistung'))],
  ['17', 'training-vorlagen', 'S1', 'training', (p) => p.tap('Vorlagen'), ALL(TEXT('Push A'), TEXT('Vorlage anlegen'))],
  ['18', 'training-laufend', 'S2', 'training', null, ALL(TEXT('Läuft'), TEXT('Satz hinzufügen'))],
  ['19', 'training-satz-sheet', 'S2', 'training', (p) => p.tap('Satz hinzufügen'), ALL(SEL('[role=dialog]'), TEXT('Satz speichern'))],
  ['20', 'training-satz-loeschen-dialog', 'S2', 'training', async (p) => { await p.tap('Satz 1 '); await p.tap('Satz löschen') }, SEL('[role=alertdialog]')],

  ['21', 'gewicht-leer', 'S0', 'gewicht', null, TEXT('Noch kein Gewicht eingetragen')],
  ['22', 'gewicht-gefuellt', 'S1', 'gewicht', null, ALL(SEL('[data-testid=current-weight]'), SEL('.recharts-surface'))],
  ['23', 'gewicht-eintragen', 'S1', 'gewicht', (p) => p.tap('Gewicht eintragen'), ALL(DIALOG('Gewicht eintragen'), TEXT('gibt es schon einen Eintrag'))],
  ['24', 'gewicht-loeschen-dialog', 'S1', 'gewicht', async (p) => {
    await p.tapSelector('[data-scroll-container] ul:not(nav ul) button')
    await p.tap('Eintrag löschen')
  }, SEL('[role=alertdialog]')],

  ['25', 'einstellungen-leer', 'S0', 'einstellungen', null, TEXT('0 Datensätze')],
  ['26', 'einstellungen-darstellung', 'S1', 'einstellungen', null, ALL(TEXT('Darstellung'), TEXT('Datensätze'))],
  ['27', 'einstellungen-unten', 'S1', 'einstellungen', async (p) => { await p.waitFor(TEXT('Datensätze')); await p.scrollEnd() }, TEXT('Bundeslebensmittelschlüssel')],
  ['28', 'einstellungen-sicherung-bereit', 'S1', 'einstellungen', async (p) => {
    await p.waitFor(TEXT('Datensätze'))
    await p.tap('Daten exportieren')
    await p.waitFor(SEL('[data-testid=export-ready]'))
    await p.scrollTo('[data-testid=export-ready]', 'center')
  }, SEL('[data-testid=export-ready]')],
  ['29', 'einstellungen-importvorschau', 'S1', 'einstellungen', async (p) => {
    await p.chooseImport('S3')
    await p.scrollTo('[data-testid=import-preview]', 'top')
  }, SEL('[data-testid=import-preview]')],
  ['30', 'einstellungen-importvorschau-unten', 'S1', 'einstellungen', async (p) => {
    await p.chooseImport('S3')
    // so weit, dass die Aktionen der Vorschau in der Mitte stehen (darunter folgen noch die Datenquellen)
    await p.scrollTo('[data-testid=import-preview] > div:last-child', 'center')
  }, ALL(SEL('[data-testid=import-preview]'), TEXT('Aktuelle Daten ersetzen'))],
  ['31', 'einstellungen-ersetzen-dialog', 'S1', 'einstellungen', async (p) => {
    await p.chooseImport('S3')
    await p.tap('Aktuelle Daten ersetzen …')
  }, SEL('[role=alertdialog]')],
  ['32', 'training-vorlage-sheet', 'S1', 'training', (p) => p.tap('Aus Vorlage starten'), DIALOG('Aus Vorlage starten')],
  ['33', 'essen-menge-portion', 'S1', 'essen', async (p) => {
    await searchTopfen(p)
    await p.waitFor(SEL('[aria-label=Lebensmittelliste] button'))
    await p.tapSelector('[aria-label=Lebensmittelliste] button')
  }, ALL(SEL('[data-testid=entry-preview]'), SEL('[role=dialog] [role=radio][aria-checked=true]'), TEXT('für 1 '))],
  ['34', 'essen-eintrag-portion', 'S1', 'essen', async (p) => {
    await openAdd(p)
    await p.tap('Haferflocken')
    await p.tap('Portion (ca.')
    await p.type('Menge', '2')
    await p.tap('Hinzufügen')
    await p.waitFor(TEXT('2 Portionen'))
    await p.tap('2 Portionen')
  }, ALL(DIALOG('Eintrag bearbeiten'), TEXT('für 2 Portionen'))],
  ['35', 'essen-lebensmittel-portion', 'S1', 'essen', async (p) => {
    await p.tap('Lebensmittel verwalten')
    await p.tap('Haferflocken')
    await p.tap('Portion hinzufügen')
    await p.type('Name der Portion', 'Schüssel')
    await p.type('Gewicht', '60')
    await p.scrollTo('[role=dialog] [role=group]', 'center')
  }, ALL(DIALOG('Lebensmittel bearbeiten'), SEL('[role=dialog] [role=group][aria-label="Portion 1"]'))],
].map(([nr, name, seed, route, go, ready, info]) => ({ nr, name, seed, route, go, ready, info }))

// ---------------------------------------------------------------------------
// Skripte in der Seite
// ---------------------------------------------------------------------------
const FAKE_CLOCK = `(() => {
  const Real = Date
  const offset = new Real(2026, 10, 26, 12, 0, 0).getTime() - Real.now()
  window.Date = class extends Real {
    constructor(...args) { if (args.length === 0) super(Real.now() + offset); else super(...args) }
    static now() { return Real.now() + offset }
  }
})()`

const CSP_LISTENER = `
  window.__csp = []
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.effectiveDirective + ' ' + e.blockedURI))
`

const SAFE_PROBE = `(() => {
  const d = document.createElement('div')
  d.style.position = 'fixed'
  d.style.paddingTop = 'var(--sat)'
  d.style.paddingBottom = 'var(--sab)'
  document.body.appendChild(d)
  const s = getComputedStyle(d)
  const out = { sat: s.paddingTop, sab: s.paddingBottom, navPadding: getComputedStyle(document.querySelector('nav')).paddingBottom }
  d.remove()
  const h1 = document.querySelector('h1')
  out.titelHuellePadding = h1 ? getComputedStyle(h1.closest('.relative')).paddingTop : null
  return out
})()`

const MEASURE = `(() => {
  const box = (e) => e.getBoundingClientRect()
  const r = (n) => Math.round(n * 10) / 10
  const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('type') || e.tagName).replace(/\\s+/g, ' ').trim().slice(0, 60)
  const overlays = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')]
  const top = overlays.at(-1)
  const scope = top ?? document
  const visible = (e) => { const b = box(e); return b.width > 1 && b.height > 1 && getComputedStyle(e).visibility !== 'hidden' }
  const targets = [...scope.querySelectorAll('button, a, [role=radio], input, select, textarea')].filter((e) => visible(e) && !e.disabled && e.type !== 'hidden' && e.type !== 'file')
  const fields = [...scope.querySelectorAll('input, select, textarea')].filter((e) => visible(e) && e.type !== 'file')
  const sizes = targets.map((e) => ({ name: name(e), b: box(e) }))
  const nav = document.querySelector('nav')
  const main = document.querySelector('[data-scroll-container]')
  const h1 = document.querySelector('h1')
  const sheet = document.querySelector('[role=dialog]')
  const out = {
    theme: document.documentElement.dataset.theme,
    scrollWidth: document.documentElement.scrollWidth,
    inhaltScrollWidth: main.scrollWidth,
    fensterScroll: window.scrollY + document.documentElement.scrollTop,
    kleinsteTippflaeche: sizes.length ? { breite: r(Math.min(...sizes.map((s) => s.b.width))), hoehe: r(Math.min(...sizes.map((s) => s.b.height))) } : null,
    zuKleineTippflaechen: sizes.filter((s) => s.b.width < 43.5 || s.b.height < 43.5).map((s) => s.name + ' (' + r(s.b.width) + '×' + r(s.b.height) + ')'),
    kleinsteEingabeschrift: fields.length ? Math.min(...fields.map((e) => parseFloat(getComputedStyle(e).fontSize))) : null,
    tabLeiste: { unten: r(box(nav).bottom), paddingUnten: getComputedStyle(nav).paddingBottom },
    titelOben: h1 && main.scrollTop === 0 ? r(box(h1).top) : null,
    sheet: null,
    gekuerzt: [...scope.querySelectorAll('.truncate, [class*=line-clamp]')].filter((e) => visible(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map((e) => name(e)),
    cspVerstoesse: window.__csp ?? [],
  }
  if (sheet) out.sheet = { inhaltPaddingUnten: getComputedStyle(sheet.lastElementChild).paddingBottom, hoehe: r(box(sheet).height) }
  return out
})()`

/** Sollwerte aus dem Plan; liefert die Abweichungen als Text. */
function judge(m, theme, konsole) {
  const bad = []
  if (m.theme !== theme) bad.push(`Theme ${m.theme} statt ${theme}`)
  if (m.scrollWidth > WIDTH || m.inhaltScrollWidth > WIDTH) bad.push(`horizontaler Überlauf ${m.scrollWidth}/${m.inhaltScrollWidth}`)
  if (m.fensterScroll !== 0) bad.push(`Fenster gescrollt (${m.fensterScroll})`)
  if (m.zuKleineTippflaechen.length) bad.push(`Tippfläche < 44: ${m.zuKleineTippflaechen.join(', ')}`)
  if (m.kleinsteEingabeschrift !== null && m.kleinsteEingabeschrift < 17) bad.push(`Eingabeschrift ${m.kleinsteEingabeschrift}`)
  if (Math.abs(m.tabLeiste.unten - HEIGHT) > 0.5 || m.tabLeiste.paddingUnten !== `${8 + SAFE.bottom}px`) bad.push(`Tab-Leiste ${m.tabLeiste.unten}/${m.tabLeiste.paddingUnten}`)
  if (m.titelOben !== null && m.titelOben < SAFE.top) bad.push(`Titel in der Statusleiste (${m.titelOben})`)
  if (m.sheet) {
    if (m.sheet.inhaltPaddingUnten !== `${16 + SAFE.bottom}px`) bad.push(`Sheet unten ${m.sheet.inhaltPaddingUnten}`)
    if (m.sheet.hoehe > HEIGHT * 0.92 + 0.5) bad.push(`Sheet zu hoch (${m.sheet.hoehe})`)
  }
  if (konsole.length) bad.push(`Konsole: ${konsole.join(' | ').slice(0, 300)}`)
  if (m.cspVerstoesse.length) bad.push(`CSP: ${m.cspVerstoesse.join(', ')}`)
  return bad
}

// ---------------------------------------------------------------------------
// Browser (ein Prozess, je Theme und Seed ein eigener Kontext = frischer Speicher)
// ---------------------------------------------------------------------------
let ws
let nextId = 0
const pending = new Map()
const consoleBySession = new Map()
function send(method, params = {}, sessionId) {
  return new Promise((res, rej) => {
    const id = ++nextId
    const timer = setTimeout(() => {
      pending.delete(id)
      rej(new Error(`CDP-Zeitüberschreitung: ${method}`))
    }, 25_000)
    pending.set(id, (d) => {
      clearTimeout(timer)
      if (d.error) rej(new Error(`${method}: ${d.error.message}`))
      else res(d.result)
    })
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
  })
}
function onMessage(event) {
  const d = JSON.parse(event.data)
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d)
    pending.delete(d.id)
    return
  }
  const log = consoleBySession.get(d.sessionId)
  if (!log) return
  const p = d.params
  if (d.method === 'Runtime.exceptionThrown') log.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text)
  else if (d.method === 'Runtime.consoleAPICalled' && p.type === 'error') log.push(p.args.map((a) => a.value ?? a.description ?? '').join(' '))
  else if (d.method === 'Log.entryAdded' && p.entry.level === 'error') log.push(`${p.entry.text} ${p.entry.url ?? ''}`)
}

async function openContext(theme) {
  const { browserContextId } = await send('Target.createBrowserContext')
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const log = []
  consoleBySession.set(sessionId, log)
  const cmd = (method, params) => send(method, params, sessionId)
  for (const domain of ['Page', 'Runtime', 'Log', 'DOM']) await cmd(`${domain}.enable`)
  // im Vordergrund, damit Einzelbilder (und damit Animationen) sicher laufen
  await cmd('Page.bringToFront')
  await cmd('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: true })
  await cmd('Emulation.setSafeAreaInsetsOverride', { insets: SAFE })
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `${FAKE_CLOCK}\n${CSP_LISTENER}\ntry { localStorage.setItem('fta-theme', '${theme}') } catch { /* about:blank hat keinen Speicher */ }` })

  const evaluate = async (expression) => {
    const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const waitFor = async (expression, ms = 15_000) => {
    const end = Date.now() + ms
    for (;;) {
      if (await evaluate(`Boolean(${expression})`).catch(() => false)) return
      if (Date.now() > end) {
        const running = await evaluate(`JSON.stringify({ sichtbar: document.visibilityState, animationen: document.getAnimations().map((a) => [a.animationName ?? a.transitionProperty, a.playState, a.currentTime, a.effect.getComputedTiming().endTime]) })`).catch(() => '?')
        throw new Error(`Warte-Bedingung nicht erfüllt: ${expression.slice(0, 160)} ${expression.includes('getAnimations') ? running : ''}`)
      }
      await sleep(100)
    }
  }
  /** Bis Einblendungen fertig sind (CSS-Animationen und Übergänge). */
  const calm = async () => {
    await sleep(150)
    await waitFor(`document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().endTime === Infinity)`, 5_000)
    await sleep(150)
  }
  const goto = async (route) => {
    await cmd('Page.navigate', { url: 'about:blank' })
    await sleep(100)
    await cmd('Page.navigate', { url: `${BASE}#/${route}` })
    await waitFor(`location.hash === '#/${route}' && document.querySelector('h1') && !document.body.innerText.includes('Lädt …')`)
    await calm()
  }
  /** Echter Tipp auf die Mitte des Elements (im obersten Dialog, falls offen); verdeckt = Fehler. */
  const tapElement = async (find, label) => {
    await waitFor(`(${find})`)
    await calm()
    const p = await evaluate(`(() => {
      const el = (${find})
      const free = () => { const b = el.getBoundingClientRect(); const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return Boolean(hit) && el.contains(hit) }
      if (!free()) el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const b = el.getBoundingClientRect()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, free: free() }
    })()`)
    if (!p.free) throw new Error(`verdeckt: ${label}`)
    for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 })
    await calm()
  }
  const byName = (name) => `(() => {
    const scope = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].at(-1) ?? document
    const label = (e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/\\s+/g, ' ').trimStart()
    const all = [...scope.querySelectorAll('button, a, [role=radio]')].filter((e) => !e.disabled && e.getClientRects().length)
    const n = ${JSON.stringify(name)}
    return all.find((e) => label(e).trimEnd() === n) ?? all.find((e) => label(e).startsWith(n)) ?? all.find((e) => label(e).includes(n))
  })()`
  const scrollMain = async (script) => {
    await evaluate(`(() => { const main = document.querySelector('[data-scroll-container]'); ${script} })()`)
    await calm()
  }

  const page = {
    cmd,
    evaluate,
    waitFor,
    calm,
    goto,
    log,
    tap: (name) => tapElement(byName(name), name),
    tapSelector: (selector) => tapElement(`document.querySelector(${JSON.stringify(selector)})`, selector),
    type: async (label, value) => {
      const find = `[...document.querySelectorAll('label')].find((l) => l.textContent.trim() === ${JSON.stringify(label)})`
      await waitFor(find)
      await evaluate(`(() => {
        const input = (${find}).control
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)})
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })()`)
      await calm()
    },
    scrollEnd: () => scrollMain('main.scrollTop = main.scrollHeight'),
    scrollTo: (selector, where) =>
      scrollMain(`
        const el = document.querySelector(${JSON.stringify(selector)})
        if (${JSON.stringify(where)} === 'center') el.scrollIntoView({ block: 'center', behavior: 'instant' })
        // „top“: knapp unter die kompakte Titelzeile (Safe-Area + 44 px)
        else main.scrollTop += el.getBoundingClientRect().top - ${SAFE.top + 44}
      `),
    chooseImport: async (seed) => {
      // Der Import ist erst bedienbar, wenn der Bestand gelesen ist
      await waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Sicherung importieren' && !b.disabled)`)
      const { root } = await cmd('DOM.getDocument', { depth: -1 })
      const { nodeId } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-testid=import-file]' })
      await cmd('DOM.setFileInputFiles', { files: [resolve(SEEDS, SEED_FILES[seed])], nodeId })
      await waitFor(SEL('[data-testid=import-preview]'))
      await calm()
    },
    /** Seed über den echten Import der App laden (die App prüft die Datei dabei selbst). */
    seed: async (seed) => {
      await goto('einstellungen')
      await page.chooseImport(seed)
      await page.tap('Aktuelle Daten ersetzen …')
      await page.tap('Ersetzen')
      await waitFor(TEXT('Daten wiederhergestellt'))
    },
    close: async () => {
      consoleBySession.delete(sessionId)
      await send('Target.disposeBrowserContext', { browserContextId })
    },
  }
  return page
}

/** Nimmt auf, sobald zwei Bilder hintereinander gleich sind (Diagramm-Animationen laufen per JavaScript). */
async function stableScreenshot(page) {
  let last = ''
  for (let i = 0; i < 12; i++) {
    const { data } = await page.cmd('Page.captureScreenshot', { format: 'png' })
    if (data === last) return { data, ruhig: true }
    last = data
    await sleep(300)
  }
  return { data: last, ruhig: false }
}

/** Zählt (und beendet auf Wunsch) die Edge-Prozesse mit genau diesem Profil. */
function profileProcesses(profile, stop) {
  if (process.platform !== 'win32') return 0
  const action = stop ? '$p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -Confirm:$false -ErrorAction SilentlyContinue };' : ''
  const command = `$p = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${basename(profile)}*' }); ${action} $p.Count`
  return Number(execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim() || 0)
}

/** Wartet, bis kein Prozess des Profils mehr läuft: 10 s von selbst, danach mit Nachhelfen, höchstens 60 s. */
async function endBrowser(profile) {
  const begin = Date.now()
  let left = profileProcesses(profile, false)
  while (left && Date.now() - begin < 60_000) {
    await sleep(1000)
    left = profileProcesses(profile, Date.now() - begin > 10_000)
  }
  if (left) console.log(`ACHTUNG: ${left} Edge-Prozesse mit Profil ${basename(profile)} laufen noch`)
}


/** BASIS=<commit>: nennt den App-Stand der Bilder – nur wenn sich die App seither nicht geändert hat (sonst Abbruch). */
function appBase() {
  if (!process.env.BASIS) return undefined
  const app = ['src', 'public', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts']
  const run = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
  if (run('diff', '--name-only', process.env.BASIS, '--', ...app)) throw new Error(`App-Code weicht von BASIS=${process.env.BASIS} ab`)
  return run('rev-parse', '--short', process.env.BASIS)
}
const portFree = (url) => fetch(url, { signal: AbortSignal.timeout(1500) }).then(() => false, () => true)

async function waitForHttp(url, label) {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return res
    } catch {
      /* noch nicht bereit */
    }
    await sleep(200)
  }
  throw new Error(`${label} nicht erreichbar: ${url}`)
}

function writeReport(results, meta) {
  const shots = SHOTS.filter((s) => results.some((r) => r.nr === s.nr))
  const cell = (r) => (!r ? '–' : r.fehlt ? 'FEHLT' : r.befunde.length ? `[Abweichung](${r.datei})` : `[ok](${r.datei})`)
  const values = (m) =>
    m ? `Breite ${m.scrollWidth}; Tippfläche min ${m.kleinsteTippflaeche?.hoehe ?? '–'}; Schrift min ${m.kleinsteEingabeschrift ?? '–'}` : '–'
  const lines = [
    '# Abschluss-Screenshots Welle 7',
    '',
    `Stand: ${meta.basis ? `App-Code ${meta.basis} (Skriptstand ${meta.commit})` : meta.commit}, aufgenommen am ${meta.datum}. Erzeugt von \`scripts/screenshots-w7.mjs\` (diese Datei nicht von Hand ändern).`,
    '',
    `Produktivbuild mit \`vite preview\`, Edge headless, ${WIDTH}×${HEIGHT}, 2-fach, emulierte Safe-Area oben ${SAFE.top} / unten ${SAFE.bottom} px (Statusleiste und Home-Balken werden nicht gezeichnet). Uhr der Seite fest auf 26.11.2026 12:00, Schreibmarke ausgeblendet. Testdaten aus \`scripts/seeds-w7/\`, über den Import der App geladen. Kein echtes iPhone: was nur dort prüfbar ist, steht in \`.orchestrator/belege/W7-abschluss/screenshot-plan.md\`, Abschnitt 5.`,
    '',
    `Ergebnis: ${results.filter((r) => !r.fehlt).length} von ${results.length} Bildern, ${results.filter((r) => r.befunde.length).length} mit Abweichung. Konsolenfehler gesamt: ${meta.konsole}. CSP-Verstöße gesamt: ${meta.csp}.`,
    '',
    '| Aufnahme | hell | dunkel | Messwerte (hell) | Befund |',
    '|---|---|---|---|---|',
    ...shots.map((s) => {
      const [h, d] = THEMES.map((t) => results.find((r) => r.nr === s.nr && r.theme === t))
      const befund = [h, d].flatMap((r) => (r ? r.befunde.map((b) => `${r.theme}: ${b}`) : [])).join('; ').replaceAll('|', '\\|')
      return `| ${s.nr} ${s.name} | ${cell(h)} | ${cell(d)} | ${values(h?.messung)} | ${befund || '–'} |`
    }),
    '',
    '## Treffer bei der Suche „topfen“ (erste fünf, wie aufgenommen)',
    '',
    ...(results.find((r) => r.theme === 'hell' && r.treffer)?.treffer.map((t, i) => `${i + 1}. ${t}`) ?? ['- nicht aufgenommen']),
    '',
    '## Erst im zweiten Versuch aufgenommen',
    '',
    ...(results.some((r) => r.wiederholt) ? results.filter((r) => r.wiederholt).map((r) => `- ${r.nr} ${r.name} ${r.theme}: ${r.wiederholt.slice(0, 300)}`) : ['- keine']),
    '',
    '## Gekürzte Texte (nur Info, „…“ im Bild)',
    '',
    ...results.filter((r) => r.theme === 'hell' && r.messung?.gekuerzt.length).map((r) => `- ${r.nr} ${r.name}: ${r.messung.gekuerzt.slice(0, 6).join(' · ')}${r.messung.gekuerzt.length > 6 ? ` (+${r.messung.gekuerzt.length - 6})` : ''}`),
    '',
  ]
  writeFileSync(join(OUT, 'README.md'), lines.join('\n'))
}

async function main() {
  if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('dist/ fehlt: zuerst npm run build')
  if (!(await portFree(BASE))) throw new Error(`Port ${PORT} ist belegt (fremder Server?)`)
  if (!(await portFree(`http://127.0.0.1:${CDP_PORT}/json/version`))) throw new Error(`CDP-Port ${CDP_PORT} ist belegt`)
  mkdirSync(OUT, { recursive: true })

  const profile = mkdtempSync(join(tmpdir(), 'w7-profile-'))
  let preview
  let browser
  try {
    preview = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
    await waitForHttp(BASE, 'vite preview')
    browser = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
    const version = await (await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 'Browser')).json()
    ws = new WebSocket(version.webSocketDebuggerUrl)
    await new Promise((r, j) => {
      ws.onopen = r
      ws.onerror = j
    })
    ws.onmessage = onMessage

    // Vorab-Beleg: Wirkt die Safe-Area-Emulation? Ohne sie wird nichts aufgenommen.
    const probe = await openContext('hell')
    await probe.goto('essen')
    const safe = await probe.evaluate(SAFE_PROBE)
    await probe.cmd('Emulation.setSafeAreaInsetsOverride', { insets: {} })
    await probe.goto('essen')
    const without = await probe.evaluate(SAFE_PROBE)
    await probe.close()
    console.log('Safe-Area mit Emulation:', JSON.stringify(safe), 'ohne:', JSON.stringify(without))
    const expected = { sat: `${SAFE.top}px`, sab: `${SAFE.bottom}px`, navPadding: `${8 + SAFE.bottom}px`, titelHuellePadding: `${SAFE.top}px` }
    for (const [key, value] of Object.entries(expected)) {
      if (safe[key] !== value) throw new Error(`Safe-Area-Emulation greift nicht: ${key} = ${safe[key]}, erwartet ${value}`)
    }

    const selected = SHOTS.filter((s) => !ONLY || ONLY.has(s.nr))
    const results = []
    for (const theme of THEMES) {
      for (const seed of ['S0', 'S1', 'S2']) {
        const shots = selected.filter((s) => s.seed === seed)
        if (!shots.length) continue
        const page = await openContext(theme)
        if (seed !== 'S0') await page.seed(seed)
        for (const shot of shots) {
          const datei = `${shot.nr}-${shot.name}-${theme}.png`
          rmSync(join(OUT, datei), { force: true })
          let result
          let ersterFehler
          for (let versuch = 1; versuch <= 2; versuch++) {
            page.log.length = 0
            result = { nr: shot.nr, name: shot.name, theme, seed, datei, befunde: [] }
            try {
              await page.goto(shot.route)
              if (shot.go) await shot.go(page)
              await page.waitFor(shot.ready)
              await page.calm()
              // blinkende Schreibmarke ausblenden (CSSOM, von der CSP erlaubt), sonst steht das Bild nie still
              await page.evaluate(`void (document.activeElement && (document.activeElement.style.caretColor = 'transparent'))`)
              const { data, ruhig } = await stableScreenshot(page)
              result.messung = await page.evaluate(MEASURE)
              if (shot.info) result.treffer = await page.evaluate(shot.info)
              result.konsole = [...page.log]
              result.befunde = judge(result.messung, theme, result.konsole)
              if (!ruhig) result.befunde.push('Bild kam nicht zur Ruhe')
              writeFileSync(join(OUT, datei), Buffer.from(data, 'base64'))
              break
            } catch (e) {
              result.fehlt = true
              result.befunde = [String(e.message)]
              result.konsole = [...page.log]
              ersterFehler ??= String(e.message)
            }
          }
          // die Wiederholung wird nie verschwiegen (messung.json und README)
          if (ersterFehler && !result.fehlt) result.wiederholt = ersterFehler
          results.push(result)
          console.log(shot.nr, theme, result.befunde.length ? result.befunde.join('; ') : 'ok', result.wiederholt ? `(erst im 2. Versuch: ${result.wiederholt.slice(0, 400)})` : '')
        }
        await page.close()
      }
    }

    const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
    const meta = {
      commit: git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--', 'src') ? ' (src geändert!)' : ''),
      basis: appBase(),
      datum: new Date().toISOString().slice(0, 10),
      browser: version.Browser,
      safeArea: { mit: safe, ohne: without },
      konsole: results.reduce((n, r) => n + (r.konsole?.length ?? 0), 0),
      csp: results.reduce((n, r) => n + (r.messung?.cspVerstoesse.length ?? 0), 0),
    }
    writeFileSync(join(OUT, 'messung.json'), JSON.stringify({ meta, aufnahmen: results }, null, 1) + '\n')
    writeReport(results, meta)
    const deviations = results.filter((r) => r.befunde.length).length
    console.log(`FERTIG: ${results.length - results.filter((r) => r.fehlt).length}/${results.length} Bilder, ${deviations} mit Abweichung → ${OUT}`)
    process.exitCode = deviations ? 1 : 0
  } finally {
    try {
      if (ws?.readyState === 1) await send('Browser.close').catch(() => {})
      ws?.close()
      preview?.kill()
      await endBrowser(profile)
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
    } catch (e) {
      console.log('Aufräumen unvollständig:', e.message)
    }
  }
}

try {
  mkdirSync(LOCK)
} catch {
  console.log(`Browser-Sperre belegt (${LOCK}) – nichts getan.`)
  process.exit(3)
}
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    rmdirSync(LOCK)
    process.exit(2)
  })
}
try {
  await main()
} catch (e) {
  console.log('ABBRUCH:', e.message)
  process.exitCode = 2
} finally {
  rmdirSync(LOCK)
}
