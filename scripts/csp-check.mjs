#!/usr/bin/env node
// Browser-Beweis für die Content-Security-Policy: fährt die gebaute App (vite preview) in EINEM Headless-Edge/Chrome
// über CDP durch alle Funktionen und listet jeden CSP-Verstoß je Schritt auf.
//
//   npm run build && npx vite preview --port 4573 --strictPort     (in einem zweiten Terminal)
//   node scripts/csp-check.mjs http://localhost:4573/ root
//   Unterpfad-Variante: siehe docs/csp.md
//
// Umgebung: EDGE = Pfad zu msedge.exe/chrome (Standard: Edge unter Windows), OUT = Ausgabeordner (Standard: Temp),
// CDP_PORT = fester Debug-Port (muss frei sein; Standard: der Browser wählt selbst einen freien).
// Das Skript verbindet sich nur mit dem Browser seines eigenen Wegwerf-Profils (csp-profile-*) und beendet am Ende
// alle Prozesse dieses Profils.
// Exit 0: alles erfüllt. 1: Verstoß, fehlgeschlagene Prüfung, Positivkontrolle nicht erkannt oder Browser-Rest. 2: Abbruch.
// Wirkt nur gegen eine lokale Vorschau, schreibt nichts ins Repo. Node >= 22 (globales WebSocket).
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const [, , BASE_URL = 'http://localhost:4573/', LABEL = 'lauf'] = process.argv
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const OUT = process.env.OUT ?? join(tmpdir(), 'csp-check')
const CDP_PORT = Number(process.env.CDP_PORT || 0) // 0 = der Browser wählt selbst einen freien Port
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/** Lauscht dort schon jemand? */
const listening = (port, host) =>
  new Promise((done) => {
    const socket = connect({ port, host })
    const end = (result) => {
      socket.destroy()
      done(result)
    }
    socket.setTimeout(1500, () => end(false))
    socket.once('connect', () => end(true))
    socket.once('error', () => end(false))
  })
if (!Number.isInteger(CDP_PORT) || CDP_PORT < 0 || CDP_PORT > 65535) {
  console.error(`ABBRUCH: CDP_PORT "${process.env.CDP_PORT}" ist keine Portnummer`)
  process.exit(2)
}
if (CDP_PORT && ((await listening(CDP_PORT, '127.0.0.1')) || (await listening(CDP_PORT, '::1')))) {
  console.error(`ABBRUCH: CDP_PORT ${CDP_PORT} ist belegt (läuft dort noch ein Browser?). Anderen Port wählen oder CDP_PORT weglassen.`)
  process.exit(2)
}
const profile = mkdtempSync(join(tmpdir(), 'csp-profile-'))

// ---------- Browser und CDP ----------
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })

/** Prozess-IDs des Browsers mit dem eigenen Profil. proc.kill() allein reicht nicht: Edge läuft in weiteren Prozessen weiter. */
function profilePids() {
  const mark = basename(profile)
  let out = ''
  if (process.platform === 'win32') {
    const command = `Get-CimInstance Win32_Process -Filter "Name='${basename(EDGE)}'" | Where-Object { $_.CommandLine -like '*${mark}*' } | ForEach-Object { $_.ProcessId }`
    out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8' })
  } else {
    try {
      out = execFileSync('pgrep', ['-f', mark], { encoding: 'utf8' })
    } catch (e) {
      if (e.status !== 1) throw e // 1 = nichts gefunden
    }
  }
  return out.split(/\s+/).filter(Boolean).map(Number)
}
/** Beendet alle Prozesse des eigenen Profils und prüft, dass keiner übrig ist. Rückgabe: '' oder die Beschreibung des Rests. */
function endBrowser() {
  // synchron, damit es auch beim Abbruch (uncaughtException, Strg+C) zu Ende läuft
  const pause = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
  let rest
  try {
    proc.kill()
    const until = Date.now() + 30_000
    let pids = profilePids()
    while (pids.length && Date.now() < until) {
      for (const pid of pids) {
        try {
          process.kill(pid)
        } catch {
          /* schon beendet */
        }
      }
      pause()
      pids = profilePids()
    }
    rest = pids.length ? `${pids.length} Browser-Prozesse mit Profil ${basename(profile)} laufen noch (PID ${pids.join(', ')})` : ''
  } catch (e) {
    rest = `Rest nicht prüfbar (Profil ${basename(profile)}): ${e.message}`
  }
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  } catch {
    /* Profil noch gesperrt */
  }
  return rest
}
const abort = (e) => {
  console.error('ABBRUCH:', e?.stack ?? e)
  const rest = endBrowser()
  console.error(rest ? `ACHTUNG: ${rest}` : 'Browser beendet: kein Rest')
  process.exit(2)
}
process.on('uncaughtException', abort)
process.on('SIGINT', () => abort('abgebrochen (SIGINT)'))
process.on('SIGTERM', () => abort('abgebrochen (SIGTERM)'))

// Adresse finden. Ohne CDP_PORT steht sie in der Datei, die NUR der Browser dieses Profils schreibt. Mit festem Port
// schreibt Edge diese Datei nicht: dann über den (vorher freien) Port fragen und unten prüfen, wem der Browser gehört.
let endpoint
for (let i = 0; i < 100 && !endpoint; i++) {
  try {
    if (CDP_PORT) {
      const version = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json()
      endpoint = { port: CDP_PORT, url: version.webSocketDebuggerUrl }
    } else {
      const [port, path] = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')
      if (port && path) endpoint = { port: Number(port), url: `ws://127.0.0.1:${port}${path.trim()}` }
    }
  } catch {
    /* Browser noch nicht bereit */
  }
  if (!endpoint) await sleep(300)
}
if (!endpoint) throw new Error(`Browser nicht erreichbar (${CDP_PORT ? `Port ${CDP_PORT}` : 'kein DevToolsActivePort'}, Pfad ${EDGE})`)
const ws = new WebSocket(endpoint.url)
await new Promise((resolve, reject) => {
  ws.onopen = resolve
  ws.onerror = () => reject(new Error(`Keine Verbindung zu ${endpoint.url}`))
})
let nextId = 0
const pending = new Map()
const events = [] // { t, session, kind, text }
const sessions = new Map() // sessionId -> Beschreibung
let step = '(Start)'
const note = (session, kind, text) => events.push({ step, session: sessions.get(session) ?? session ?? 'browser', kind, text })
const seenViolationIds = new Set()
/** Verstoß aus dem Seitenkontext; jede id wird genau einmal gezählt, egal über welchen Kanal sie ankommt. */
const recordListener = (session, v) => {
  if (seenViolationIds.has(v.id)) return
  seenViolationIds.add(v.id)
  note(session, 'csp-listener', `${v.directive} blockiert ${v.blocked} (Quelle ${v.source}:${v.line}) ${v.sample ?? ''} [${v.disposition}]`)
}

ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d)
    pending.delete(d.id)
    return
  }
  const p = d.params
  switch (d.method) {
    case 'Target.attachedToTarget':
      if (p.targetInfo.type === 'page') break // die Seite wird unten selbst angehängt (sonst doppelte Meldungen)
      sessions.set(p.sessionId, `${p.targetInfo.type}:${p.targetInfo.url}`)
      void enableDomains(p.sessionId, p.targetInfo.type)
      break
    case 'Log.entryAdded':
      note(d.sessionId, `log-${p.entry.source}-${p.entry.level}`, `${p.entry.text} ${p.entry.url ?? ''}`)
      break
    case 'Runtime.consoleAPICalled': {
      const first = p.args[0]?.value
      if (typeof first === 'string' && first.startsWith('__CSPV__')) {
        recordListener(d.sessionId, JSON.parse(first.slice(8)))
        break
      }
      note(d.sessionId, `console-${p.type}`, p.args.map((a) => a.value ?? a.description ?? '').join(' '))
      break
    }
    case 'Runtime.exceptionThrown':
      note(d.sessionId, 'exception', p.exceptionDetails.exception?.description ?? p.exceptionDetails.text)
      break
    default:
  }
}
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++nextId
    pending.set(id, (d) => (d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result)))
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
  })

async function enableDomains(sessionId, type) {
  try {
    await send('Log.enable', {}, sessionId)
    await send('Runtime.enable', {}, sessionId)
    if (type === 'service_worker') await send('Runtime.runIfWaitingForDebugger', {}, sessionId)
  } catch {
    /* Ziel schon weg */
  }
}

if (CDP_PORT) {
  // nie an einen fremden Browser hängen: sein Hauptprozess muss zum eigenen Profil gehören
  const { processInfo } = await send('SystemInfo.getProcessInfo')
  const pid = processInfo.find((p) => p.type === 'browser')?.id
  if (!profilePids().includes(pid)) throw new Error(`Auf CDP_PORT ${CDP_PORT} antwortet ein fremder Browser (PID ${pid})`)
}

await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })
const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true })
sessions.set(S, 'page')
const cmd = (method, params) => send(method, params, S)
await cmd('Page.enable')
await cmd('Log.enable')
await cmd('Runtime.enable')
await cmd('Network.enable')
await cmd('DOM.enable')
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })

// vor allen Seitenskripten: securitypolicyviolation mitschreiben, Blob-Downloads merken
await cmd('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    // wird bei JEDER Navigation neu installiert (addScriptToEvaluateOnNewDocument); meldet sofort per Konsole (überlebt die Navigation)
    // und merkt sich zusätzlich in window.__csp (zweiter Kanal, wird in drain() ausgelesen)
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      const v = { id: crypto.randomUUID(), directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile, line: e.lineNumber, sample: e.sample, disposition: e.disposition };
      window.__csp.push(v);
      console.debug('__CSPV__' + JSON.stringify(v));
    });
    window.__blobs = [];
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__blobs.push(b); return orig(b); };
  `,
})

const ev = async (expression) => {
  const r = await Promise.race([
    cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
    sleep(25000).then(() => { throw new Error('Zeitüberschreitung (25 s) bei: ' + expression.slice(0, 80)) }),
  ])
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
const nav = async (url, wait = 1800) => {
  await drain() // Rest des alten Dokuments einsammeln, bevor es verschwindet
  await cmd('Page.navigate', { url: 'about:blank' })
  await sleep(300)
  await cmd('Page.navigate', { url })
  await sleep(wait)
}
const drain = async () => {
  try {
    const list = await ev('window.__csp ? window.__csp.splice(0) : []')
    for (const v of list) recordListener(S, v)
  } catch {
    /* Seite wechselt gerade */
  }
}

// ---------- Bedienhelfer ----------
const SEL = 'button,a,[role=radio],[role=button],[role=tab],summary'
const clickText = async (text, { within = '' } = {}) => {
  const r = await ev(`(() => {
    const root = ${within ? `document.querySelector(${JSON.stringify(within)})` : 'document'};
    if (!root) return 'NOTFOUND-ROOT ${text}';
    const label = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim();
    const els = [...root.querySelectorAll(${JSON.stringify(SEL)})].filter((e) => e.getClientRects().length && !e.disabled);
    const e = els.find((e) => label(e) === ${JSON.stringify(text)}) || els.find((e) => label(e).startsWith(${JSON.stringify(text)}));
    if (!e) return 'NOTFOUND ${text}';
    e.click(); return 'ok';
  })()`)
  if (r !== 'ok') {
    const labels = await ev(`[...document.querySelectorAll(${JSON.stringify(SEL)})].filter((e) => e.getClientRects().length).map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)).join(' | ')`)
    note(S, 'bedienung', `Klick fehlgeschlagen: ${r}; sichtbar: ${labels}`)
  }
  await sleep(450)
  return r === 'ok'
}
const setInput = async (label, value) => {
  const r = await ev(`(() => {
    const l = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith(${JSON.stringify(label)}));
    const i = l && (l.control || document.getElementById(l.htmlFor));
    if (!i) return 'NOTFOUND ${label}';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)});
    i.dispatchEvent(new Event('input', { bubbles: true })); return 'ok';
  })()`)
  if (r !== 'ok') note(S, 'bedienung', `Eingabe fehlgeschlagen: ${r}`)
  await sleep(300)
}
const has = (sel) => ev(`!!document.querySelector(${JSON.stringify(sel)})`)
const bodyHas = (text) => ev(`document.body.innerText.replace(/ /g, ' ').includes(${JSON.stringify(text)})`)
const key = async (k) => {
  await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: k })
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: k })
  await sleep(300)
}
const results = [] // { name, checks, violations, controls, other }
const controlLog = [] // { step, name, listener, console }
const CONTROL_MARK = '__control__'
/**
 * Positivkontrolle IM aktuellen Zustand (Sheet offen, Diagramm sichtbar …): provoziert ein Bild und einen fetch auf einen fremden
 * Host mit Marker in der URL. Beides muss im selben Schritt über den Seiten-Listener UND über den Konsolenkanal ankommen.
 * Kontrollverstöße zählen nie zur Summe (Marker in der URL).
 */
const control = async (check, name) => {
  const from = events.length
  await ev(`(() => { const i = document.createElement('img'); i.src = 'https://example.org/${CONTROL_MARK}/${name}.png'; document.body.appendChild(i);
    fetch('https://example.org/${CONTROL_MARK}/${name}').catch(() => {}); return 1 })()`)
  await sleep(1000)
  await drain()
  const mine = events.slice(from).filter((e) => e.text.includes(`${CONTROL_MARK}/${name}`))
  const listener = mine.filter((e) => e.kind === 'csp-listener').length
  const consoleMsgs = mine.filter((e) => e.kind !== 'csp-listener').length
  controlLog.push({ step, name, listener, console: consoleMsgs })
  check(`Positivkontrolle "${name}": Verstoß erkannt (Listener ${listener}, Konsole ${consoleMsgs})`, listener >= 2 && consoleMsgs >= 1)
}
const run = async (name, fn) => {
  step = name
  const from = events.length
  const checks = []
  const check = (what, ok) => checks.push(`${ok ? '✓' : '✗'} ${what}`)
  try {
    await fn(check)
  } catch (e) {
    note(S, 'skriptfehler', String(e.message))
  }
  await sleep(300)
  await drain()
  const mine = events.slice(from)
  const all = mine.filter((e) => /csp-listener|Content Security Policy|Refused to|violat/i.test(`${e.kind} ${e.text}`))
  const controls = all.filter((e) => e.text.includes(CONTROL_MARK))
  const violations = all.filter((e) => !e.text.includes(CONTROL_MARK))
  const other = mine.filter((e) => !all.includes(e) && /error|exception|skriptfehler|bedienung/.test(e.kind))
  results.push({ name, checks, violations, controls, other })
}

const tab = (name) => clickText(name, { within: 'nav' })

// ---------- Durchlauf ----------
let failure
try {
  await run('1 Start, Service-Worker-Registrierung, Aktivierung', async (check) => {
    await nav(`${BASE_URL}#/training`, 2500)
    check('App gerendert (Tab-Leiste)', await has('nav'))
    const sw = await ev(`(async () => { const r = await navigator.serviceWorker.ready; return r.active ? r.active.state : 'kein active' })()`)
    check(`Service Worker aktiv (${sw})`, sw === 'activated')
    await sleep(1500)
    await nav(`${BASE_URL}#/training`, 2000)
    check('Seite wird vom Service Worker kontrolliert', await ev('!!navigator.serviceWorker.controller'))
    await control(check, 'start')
  })

  await run('2 Testdaten anlegen (IndexedDB, wie Import/Seed)', async (check) => {
    const r = await ev(`(async () => {
      const open = () => new Promise((res, rej) => { const q = indexedDB.open('fitness-tracker'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) });
      const d = await open();
      const add = (s, o) => new Promise((res, rej) => { const t = d.transaction(s, 'readwrite'); const q = t.objectStore(s).add(o); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) });
      const day = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') };
      const now = Date.now();
      const bank = await add('exercises', { name: 'Bankdrücken', muscleGroup: 'Brust', createdAt: now });
      const tpl = await add('templates', { name: 'Push A', items: [{ exerciseId: bank, sets: 3 }], createdAt: now });
      for (const [i, n] of [21, 14, 7].entries()) {
        const w = await add('workouts', { date: day(n), startedAt: now - n * 864e5, endedAt: now - n * 864e5 + 3e6, templateId: tpl });
        await add('workoutSets', { workoutId: w, exerciseId: bank, order: 0, weightKg: 60 + i * 2.5, reps: 8, createdAt: now });
      }
      for (const [i, n] of [6, 4, 2, 0].entries()) await add('bodyWeights', { date: day(n), kg: 82 - i * 0.4 });
      const f = await add('foods', { name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 });
      await add('foodEntries', { date: day(0), foodId: f, amountG: 80, createdAt: now });
      d.close(); return 'ok' })()`)
    check('Seed', r === 'ok')
    await nav(`${BASE_URL}#/training`, 2000)
  })

  await run('3 Training: Liste, Training starten, Übung/Satz-Sheet, Satz löschen (ConfirmDialog)', async (check) => {
    check('Verlauf sichtbar', await bodyHas('Bankdrücken'))
    await clickText('Training starten')
    await clickText('Übung hinzufügen')
    check('Sheet "Übung hinzufügen" offen', await has('[role=dialog]'))
    await clickText('Bankdrücken', { within: '[role=dialog]' })
    await setInput('Gewicht', '70')
    await setInput('Wiederholungen', '8')
    await clickText('Satz speichern')
    check('Satz gespeichert', await bodyHas('70 kg'))
    await clickText('Satz 1')
    await clickText('Satz löschen')
    check('ConfirmDialog offen', await has('[role=alertdialog]')) // das Satz-Sheet allein zählt nicht
    await key('Escape') // ConfirmDialog schließen
    await clickText('Schließen') // Satz-Sheet schließen
  })

  await run('4 Training: Übungen, Übungsverlauf mit Diagramm, Vorlagen-Sheet', async (check) => {
    await clickText('Zurück')
    await clickText('Übungen')
    await clickText('Bankdrücken')
    await sleep(1200)
    check('Diagramm (svg) gerendert', await has('svg.recharts-surface, .recharts-wrapper svg'))
    await clickText('Übungen') // zurück zur Übungsliste
    await clickText('Vorlagen')
    await clickText('Vorlage anlegen')
    check('Sheet Vorlage offen', await has('[role=dialog]'))
    await clickText('Schließen')
  })

  await run('5 Essen: Tag, Sheet, Lebensmittelsuche mit dynamischem Katalog-Chunk, Eintrag speichern', async (check) => {
    await tab('Essen')
    check('Tagesansicht', await bodyHas('Haferflocken'))
    await clickText('Essen hinzufügen')
    check('Sheet offen', await has('[role=dialog]'))
    await control(check, 'essen-sheet-offen')
    await setInput('Lebensmittel suchen', 'apfel')
    await sleep(2000)
    check('Katalog-Treffer geladen', await has('[aria-label=Lebensmittelliste]'))
    await ev(`document.querySelector('[aria-label=Lebensmittelliste] button')?.click()`)
    await sleep(500)
    check('Einheiten zur Auswahl (Portion und g)', await has('[role=dialog] [role=radiogroup] [role=radio]'))
    await clickText('g', { within: '[role=dialog] [role=radiogroup]' })
    await setInput('Menge', '150')
    // zurück zur ersten Portion: gespeichert wird ein Eintrag mit Portion
    await ev(`document.querySelector('[role=dialog] [role=radiogroup] [role=radio]')?.click()`)
    await sleep(300)
    await setInput('Menge', '2')
    check('Vorschau für die Portionen', await bodyHas('für 2 '))
    await ev(`document.querySelector('[role=dialog] form button[type=submit]')?.click()`)
    await sleep(900)
    check('Eintrag gespeichert (Sheet zu)', !(await has('[role=dialog]')))
    check('Tagesliste nennt die Portion', await ev(`/2 \\S.*\\(\\d/.test(document.body.innerText)`))
    await ev(`[...document.querySelectorAll('button')].find((b) => /2 \\S.*\\(\\d/.test(b.textContent))?.click()`)
    await sleep(500)
    check('Bearbeiten stellt die Portion wieder her', await has('[role=dialog] [role=radiogroup] [role=radio]:not(:last-child)[aria-checked=true]'))
    await clickText('Schließen')
    await clickText('Ziel festlegen') // ohne Tagesziel; mit Ziel heißt der Knopf „Ziel ändern“
    check('Sheet Tagesziel offen', await has('[role=dialog]'))
    await clickText('Schließen')
  })

  await run('6 Essen: Lebensmittel verwalten, Sheet Lebensmittel und Eintrag, je mit Löschdialog', async (check) => {
    await clickText('Lebensmittel verwalten')
    await clickText('Haferflocken')
    check('Sheet Lebensmittel offen', await has('[role=dialog]'))
    await clickText('Portion hinzufügen')
    check('Zeile für eigene Portion', await has('[role=dialog] [role=group][aria-label="Portion 1"]'))
    await clickText('Lebensmittel löschen')
    check('Löschdialog Lebensmittel offen', await has('[role=alertdialog]'))
    await key('Escape') // nur den Dialog schließen, nichts löschen
    await clickText('Schließen')
    await clickText('Zurück zu Essen')
    // die Eintragszeile beginnt mit dem Buchstaben-Kreis, deshalb nicht über den Anfang der Beschriftung suchen
    await ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Haferflocken'))?.click()`)
    await sleep(500)
    check('Sheet Eintrag bearbeiten offen', await bodyHas('Eintrag bearbeiten'))
    await clickText('Eintrag löschen')
    check('Löschdialog Eintrag offen', await has('[role=alertdialog]'))
    await key('Escape')
    await clickText('Schließen')
  })

  await run('7 Gewicht: Liste, Diagramm, Sheet Gewicht eintragen', async (check) => {
    await tab('Gewicht')
    await sleep(1200)
    check('Diagramm (svg) gerendert', await has('svg.recharts-surface, .recharts-wrapper svg'))
    await control(check, 'gewicht-diagramm')
    await clickText('Gewicht eintragen')
    check('Sheet offen', await has('[role=dialog]'))
    await setInput('Gewicht', '81,5')
    await clickText('Schließen')
  })

  await run('8 Einstellungen: Quellen-Abschnitt, Export (Blob-Download)', async (check) => {
    await tab('Einstellungen')
    check('Datenquellen-Abschnitt', await bodyHas('Bundeslebensmittelschlüssel'))
    await ev(`Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }); 1`) // erzwingt die Blob-Download-Variante
    await clickText('Daten exportieren')
    await sleep(1200)
    check('"Sicherung bereit"', await bodyHas('Sicherung bereit'))
    await clickText('Sicherung speichern/teilen') // canShare=false → Blob-Download
    check('Download-Hinweis', await bodyHas('Download gestartet'))
    await sleep(800)
    const text = await ev(`window.__blobs.length ? window.__blobs[window.__blobs.length - 1].text() : ''`)
    check('Blob mit Sicherung erzeugt und als Download ausgelöst', text.includes('"foods"'))
    writeFileSync(join(OUT, `${LABEL}-sicherung.json`), text)
  })

  await run('9 Einstellungen: Export (navigator.share-Stub)', async (check) => {
    await nav(`${BASE_URL}#/einstellungen`, 2000)
    await ev(`Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { value: async (d) => { window.__shared = d.files.length }, configurable: true }); 1`)
    await clickText('Daten exportieren')
    await sleep(1200)
    await clickText('Sicherung speichern/teilen')
    await sleep(800)
    check('navigator.share mit 1 Datei aufgerufen', (await ev('window.__shared')) === 1)
  })

  await run('10 Einstellungen: Import (Datei wählen, Vorschau, Bestätigung)', async (check) => {
    await nav(`${BASE_URL}#/einstellungen`, 2000)
    const { root } = await cmd('DOM.getDocument', { depth: -1 })
    const { nodeId } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-testid=import-file]' })
    await cmd('DOM.setFileInputFiles', { files: [join(OUT, `${LABEL}-sicherung.json`).replaceAll('/', '\\')], nodeId })
    await sleep(1500)
    check('Vorschau sichtbar', await has('[data-testid=import-preview]'))
    await clickText('Aktuelle Daten ersetzen')
    check('Bestätigungsdialog offen', await has('[role=alertdialog]'))
    await clickText('Ersetzen')
    await sleep(1500)
    check('Import abgeschlossen (Vorschau weg)', !(await has('[data-testid=import-preview]')))
  })

  await run('11 Dunkelmodus: alle vier Tabs und Diagramme', async (check) => {
    // Hell ist Standard (K23): „System“ speichern, sonst bliebe die App trotz emuliertem Dunkelmodus hell
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
    await ev(`localStorage.setItem('fta-theme', 'system'); 1`)
    await nav(`${BASE_URL}#/training`, 1800)
    check('theme-init.js hat das Theme gesetzt', (await ev('document.documentElement.dataset.theme')) === 'system')
    check('Seitenhintergrund ist dunkel', (await ev('getComputedStyle(document.documentElement).backgroundColor')) === 'rgb(15, 17, 20)')
    for (const t of ['Essen', 'Gewicht', 'Einstellungen', 'Training']) {
      await tab(t)
      await sleep(900)
    }
    await tab('Gewicht')
    await sleep(1000)
    check('Diagramm im Dunkelmodus', await has('svg.recharts-surface, .recharts-wrapper svg'))
    await control(check, 'dunkelmodus-diagramm')
    await ev(`localStorage.removeItem('fta-theme'); 1`)
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  })

  await run('12 /#/demo gibt es im Produktivbuild nicht', async (check) => {
    await nav(`${BASE_URL}#/demo`, 1800)
    const hash = await ev('location.hash')
    check(`Rückfall auf Essen (Hash ${hash})`, hash.includes('/essen') && (await bodyHas('Essen')))
  })

  await run('13 Offline-Neuladen nach Precache (Netzwerk aus)', async (check) => {
    await cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
    await nav(`${BASE_URL}#/essen`, 2500)
    check('App startet offline', await has('nav'))
    await clickText('Essen hinzufügen')
    await setInput('Lebensmittel suchen', 'brot')
    await sleep(2000)
    check('Katalogsuche offline (Chunk aus Precache)', await has('[aria-label=Lebensmittelliste]'))
    await control(check, 'offline-suchergebnis')
    await key('Escape')
    await cmd('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  })
} catch (e) {
  failure = e
  console.error('FEHLER im Lauf:', e?.stack ?? e)
} finally {
  // zuerst den Browser beenden, damit das Ergebnis im Bericht steht
  await Promise.race([send('Browser.close').catch(() => {}), sleep(3000)])
  try {
    ws.close()
  } catch {
    /* egal */
  }
  const rest = endBrowser()
  const total = results.reduce((n, r) => n + r.violations.length, 0)
  const controlsOk = controlLog.length >= 5 && controlLog.every((c) => c.listener >= 2 && c.console >= 1)
  const failedChecks = results.flatMap((r) => r.checks).filter((c) => c.startsWith('✗')).length
  const lines = [`# CSP-Lauf ${LABEL} (${BASE_URL})`, '', `Gesamt: ${total} Verstöße${failure ? ' (Lauf abgebrochen: ' + String(failure.message ?? failure) + ')' : ''}`, '', '| Schritt | Verstöße | Prüfungen |', '|---|---|---|']
  for (const r of results) lines.push(`| ${r.name} | ${r.violations.length} | ${r.checks.join('<br>') || '–'} |`)
  lines.push('', `Positivkontrollen (absichtliche Verstöße im jeweiligen Zustand, zählen nicht zur Summe): ${controlLog.length} Stück, ${controlsOk ? 'alle erkannt' : 'NICHT ALLE ERKANNT'}`, '', '| Kontrolle | Schritt | Listener-Meldungen | Konsolenmeldungen |', '|---|---|---|---|')
  for (const c of controlLog) lines.push(`| ${c.name} | ${c.step} | ${c.listener} | ${c.console} |`)
  const detail = results.flatMap((r) => [...r.violations.map((e) => `- VERSTOSS [${r.name}] (${e.session}) ${e.kind}: ${e.text}`), ...r.other.map((e) => `- Hinweis [${r.name}] (${e.session}) ${e.kind}: ${e.text}`)])
  lines.push('', '## Einzelmeldungen', ...(detail.length ? detail : ['- keine']))
  lines.push('', '## Ziele (Sitzungen)', ...[...sessions.values()].map((s) => `- ${s}`))
  lines.push('', '## Browser', `- CDP-Port ${endpoint.port}${CDP_PORT ? ' (vorgegeben, vorher frei)' : ' (vom Browser gewählt)'}`, rest ? `- ACHTUNG: ${rest}` : '- beendet, kein Prozess des Profils übrig')
  const report = lines.join('\n')
  try {
    writeFileSync(join(OUT, `${LABEL}.md`), report)
  } catch (e) {
    console.error('Bericht konnte nicht geschrieben werden:', e)
  }
  console.log(report)
  process.exitCode = failure ? 2 : total === 0 && controlsOk && failedChecks === 0 && !rest ? 0 : 1
}
