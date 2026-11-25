#!/usr/bin/env node
// Konvertiert die BLS-4.0-Hauptdatei (BLS_4_0_Daten_2025_DE.xlsx) in ein kompaktes JSON für die App.
// Entwickler-Werkzeug, KEINE Laufzeit-Abhängigkeit und KEINE npm-Bibliothek: Die XLSX ist ein ZIP
// mit XML; gelesen wird mit Node-Bordmitteln (node:zlib).
//
//   node scripts/build-bls.mjs <pfad/BLS_4_0_Daten_2025_DE.xlsx>            erzeugt die JSON-Dateien
//   node scripts/build-bls.mjs <pfad/BLS_4_0_Daten_2025_DE.xlsx> --verify   prüft JSON gegen die Quelle
//
// Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0.
// Lizenz CC BY 4.0, siehe docs/datenquelle-bls.md.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'bls')
const OUT_DATA = join(OUT_DIR, 'bls-lebensmittel.json')
const OUT_SKIPPED = join(OUT_DIR, 'bls-ausgelassen.json')

// Spalten werden über die Kopfzeile (Zeile 1) gefunden: Anfang der Überschrift = EuroFIR-Code.
const COLUMNS = {
  code: { header: 'BLS Code' },
  name: { header: 'Lebensmittelbezeichnung' },
  k: { header: 'ENERCC Energie (Kilokalorien) [kcal/100g]' },
  p: { header: 'PROT625 Protein (Nx6,25) [g/100g]' },
  c: { header: 'CHO Kohlenhydrate, verfügbar [g/100g]' },
  f: { header: 'FAT Fett [g/100g]' },
}

// ---------- ZIP lesen (nur Central Directory, Methoden 0 und 8) ----------
function readZipEntry(buf, wanted) {
  let eocd = buf.length - 22
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--
  if (eocd < 0) throw new Error('Kein ZIP-Ende gefunden')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Zentralverzeichnis defekt')
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const localOffset = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    if (name === wanted) {
      const lh = localOffset
      const dataStart = lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)
      const data = buf.subarray(dataStart, dataStart + compSize)
      if (method === 0) return data
      if (method === 8) return inflateRawSync(data)
      throw new Error(`Kompressionsmethode ${method} nicht unterstützt`)
    }
    p += 46 + nameLen + extraLen + commentLen
  }
  throw new Error(`${wanted} nicht in der XLSX`)
}

const unescapeXml = (s) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e) => {
    if (e === 'amp') return '&'
    if (e === 'lt') return '<'
    if (e === 'gt') return '>'
    if (e === 'quot') return '"'
    if (e === 'apos') return "'"
    return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  })

function parseSharedStrings(xml) {
  const out = []
  for (const m of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    // Phonetik-Anmerkungen (<rPh>) gehören nicht zum Text; Rich-Text-Teile (<r><t>) werden zusammengesetzt.
    const body = m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '')
    let text = ''
    for (const t of body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) text += unescapeXml(t[1])
    out.push(text)
  }
  return out
}

const colIndex = (ref) => {
  let n = 0
  for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}

/** Liest alle Zeilen als Map Spaltenindex -> { t: Typ, v: Rohwert (Text), s: Text bei Shared String }. */
function readRows(xlsxPath) {
  const buf = readFileSync(xlsxPath)
  const sst = parseSharedStrings(readZipEntry(buf, 'xl/sharedStrings.xml').toString('utf8'))
  const sheet = readZipEntry(buf, 'xl/worksheets/sheet1.xml').toString('utf8')
  const rows = []
  for (const rm of sheet.matchAll(/<row\s[^>]*?r="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const cells = new Map()
    for (const cm of (rm[2] ?? '').matchAll(/<c\s+r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const type = /\bt="(\w+)"/.exec(cm[2])?.[1] ?? 'n'
      const raw = /<v>([\s\S]*?)<\/v>/.exec(cm[3] ?? '')?.[1]
      if (raw === undefined) {
        const inline = /<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/.exec(cm[3] ?? '')?.[1]
        if (inline !== undefined) cells.set(colIndex(cm[1]), { t: 'str', v: unescapeXml(inline) })
        continue
      }
      cells.set(colIndex(cm[1]), type === 's' ? { t: 'str', v: sst[Number(raw)] } : { t: type, v: raw })
    }
    rows.push({ row: Number(rm[1]), cells })
  }
  return { rows, sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length }
}

function findColumns(headerRow) {
  const found = {}
  for (const [key, { header }] of Object.entries(COLUMNS)) {
    const hits = [...headerRow.cells].filter(([, c]) => c.v === header)
    if (hits.length !== 1) throw new Error(`Spalte "${header}" ${hits.length}x in Zeile 1 (erwartet: genau 1)`)
    found[key] = hits[0][0]
  }
  return found
}

/** Zeile -> { entry } oder { skipped: Grund }. Fehlende/nicht numerische Nährwerte werden nie zu 0. */
function convertRow({ row, cells }, cols) {
  const code = cells.get(cols.code)?.v
  const name = cells.get(cols.name)?.v
  if (!code || !name || name.trim() === '') return { skipped: 'Code oder Name fehlt' }
  const values = {}
  const reasons = []
  for (const key of ['k', 'p', 'c', 'f']) {
    const cell = cells.get(cols[key])
    if (!cell) reasons.push(`${key} fehlt`)
    else if (cell.t !== 'n') reasons.push(`${key} nicht numerisch ("${cell.v}")`)
    else {
      const num = Number(cell.v)
      if (!Number.isFinite(num) || num < 0) reasons.push(`${key} ungültig (${cell.v})`)
      else values[key] = num
    }
  }
  if (reasons.length > 0) return { skipped: reasons.join('; '), code, name, row }
  return { entry: { i: code, n: name, k: values.k, p: values.p, c: values.c, f: values.f }, row }
}

function convert(xlsxPath) {
  const { rows, sha256, bytes } = readRows(xlsxPath)
  const cols = findColumns(rows[0])
  const entries = []
  const skipped = []
  for (const r of rows.slice(1)) {
    const res = convertRow(r, cols)
    if (res.entry) entries.push({ ...res.entry, row: r.row })
    else skipped.push({ row: r.row, i: res.code ?? null, n: res.name ?? null, grund: res.skipped })
  }
  return { entries, skipped, sourceRows: rows.length - 1, cols, sha256, bytes }
}

// ---------- Stichprobe für --verify ----------
// Erwartete Werte wurden von Hand aus dem Roh-XML der Quelle (xl/worksheets/sheet1.xml + sharedStrings) abgelesen,
// nicht mit diesem Skript erzeugt. Format: [Zeile in der Quelle, BLS-Code, Name, kcal, Protein, Kohlenhydrate, Fett]

function verify(xlsxPath) {
  const SAMPLE = JSON.parse(readFileSync(join(OUT_DIR, 'stichprobe.json'), 'utf8'))
  const { entries, skipped, sourceRows } = convert(xlsxPath)
  const json = JSON.parse(readFileSync(OUT_DATA, 'utf8'))
  const problems = []
  if (json.length !== entries.length) problems.push(`JSON hat ${json.length} Einträge, Quelle ergibt ${entries.length}`)
  if (entries.length + skipped.length !== sourceRows) problems.push('Summe Einträge + ausgelassen != Quellzeilen')
  const skippedFile = JSON.parse(readFileSync(OUT_SKIPPED, 'utf8'))
  if (skippedFile.length !== skipped.length) problems.push('bls-ausgelassen.json passt nicht zur Quelle')
  json.forEach((e, idx) => {
    const s = entries[idx]
    if (!s || s.i !== e.i || s.n !== e.n || s.k !== e.k || s.p !== e.p || s.c !== e.c || s.f !== e.f) problems.push(`Eintrag ${idx} weicht ab (${e.i})`)
  })
  for (const [row, code, name, k, p, c, f] of SAMPLE.entries) {
    const e = json.find((x) => x.i === code)
    if (!e) problems.push(`Stichprobe ${code} (Zeile ${row}) fehlt im JSON`)
    else if (e.n !== name || e.k !== k || e.p !== p || e.c !== c || e.f !== f) problems.push(`Stichprobe ${code} weicht ab: ${JSON.stringify(e)}`)
  }
  for (const [row, code, grund] of SAMPLE.skipped) {
    const s = skipped.find((x) => x.i === code)
    if (!s || s.row !== row || !s.grund.includes(grund)) problems.push(`Auslassung ${code} nicht wie erwartet`)
    if (json.some((x) => x.i === code)) problems.push(`${code} steht trotz Auslassung im JSON`)
  }
  console.log(`Quellzeilen ${sourceRows} = JSON ${json.length} + ausgelassen ${skipped.length}; Stichprobe ${SAMPLE.entries.length} + ${SAMPLE.skipped.length} Auslassungen geprüft`)
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('verify: OK')
}

const [, , xlsxPath, flag] = process.argv
if (!xlsxPath) {
  console.error('Aufruf: node scripts/build-bls.mjs <BLS_4_0_Daten_2025_DE.xlsx> [--verify]')
  process.exit(2)
}
if (flag === '--verify') verify(xlsxPath)
else {
  const { entries, skipped, sourceRows, cols, sha256, bytes } = convert(xlsxPath)
  // Die Zeilennummer dient nur dem Beleg; im JSON steht sie nicht.
  writeFileSync(OUT_DATA, JSON.stringify(entries.map(({ row: _row, ...e }) => e)) + '\n')
  writeFileSync(OUT_SKIPPED, JSON.stringify(skipped, null, 1) + '\n')
  console.log(`XLSX sha256 ${sha256} (${bytes} Byte)`)
  console.log(`Spalten (1-basiert): ${JSON.stringify(cols)}`)
  console.log(`Quellzeilen ${sourceRows}: ${entries.length} übernommen, ${skipped.length} ausgelassen`)
}
