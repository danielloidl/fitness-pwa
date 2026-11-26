/**
 * Misst die Suchdauer von searchFoods über die echte Lebensmittelliste (Tabelle in docs/datenquelle-bls.md).
 * Aufruf im Projektordner:  node src/features/essen/catalog/messen.mjs
 * Kein Teil der App und der Tests; lädt die TypeScript-Module über Vite.
 */
/* global console, performance, process */
import { cpus, platform, release } from 'node:os'
import { createServer } from 'vite'

const QUERIES = ['e', 'a', 'apfel', 'topfen', 'apfel gekocht', 'tb topfen', 'paradeisersauce', 'marillenknödel', 'rahm', 'apfel mit zimt und zucker']
const RUNS = 50

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
try {
  const { loadCatalog, searchFoods } = await server.ssrLoadModule('/src/features/essen/catalog/index.ts')
  const items = await loadCatalog()
  const time = (query) => {
    const start = performance.now()
    searchFoods(query, [], items)
    return performance.now() - start
  }
  const ms = (n) => n.toFixed(1).replace('.', ',')

  console.log(`${items.length} Einträge · Node ${process.version} · ${platform()} ${release()} · ${cpus()[0]?.model.trim()}`)
  console.log(`Erster Aufruf inklusive Vorbereitung der Namen: ${Math.round(time('apfel'))} ms; danach je ${RUNS} Aufrufe\n`)
  console.log('| Suche | Median (ms) | Höchstwert (ms) |\n|---|---|---|')
  for (const query of QUERIES) {
    time(query) // Aufwärmlauf
    const times = Array.from({ length: RUNS }, () => time(query)).sort((a, b) => a - b)
    console.log(`| ${query} | ${ms((times[RUNS / 2 - 1] + times[RUNS / 2]) / 2)} | ${ms(times[RUNS - 1])} |`)
  }
} finally {
  await server.close()
}
