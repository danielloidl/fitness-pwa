// Kontrastberechnung WCAG 2.x (relative Luminanz) für die Palette aus spezifikation.md.
// Aufruf: node docs/design/kontrast.mjs
const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) }
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const L = (h) => { const [r, g, b] = hex(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) }
const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

const P = {
  hell: { bg: '#F4F5F7', card: '#FFFFFF', card2: '#EEF0F3', segment: '#FFFFFF', label: '#14161A', label2: '#5A606B', accent: '#0B7A53', accentFill: '#0B7A53', onAccent: '#FFFFFF', accentSoft: '#E3F4EC', onAccentSoft: '#0A6646',
    ring: '#0E8F61', track: '#E4E7EC', protein: '#3D5AFE', carbs: '#B87500', fat: '#D63C72', proteinText: '#2F49D9', carbsText: '#9A6200', fatText: '#C02A62',
    danger: '#C4231C', onDanger: '#FFFFFF', warning: '#F0A000', onWarning: '#14161A' },
  dunkel: { bg: '#0F1114', card: '#1A1D22', card2: '#23272E', segment: '#3A3F48', label: '#F3F5F8', label2: '#A4ABB8', accent: '#3DD69B', accentFill: '#2BBF86', onAccent: '#06150F', accentSoft: '#143327', onAccentSoft: '#7BE8BE',
    ring: '#3DD69B', track: '#2C3038', protein: '#7C8CFF', carbs: '#F5B53D', fat: '#FF6FA0', proteinText: '#8F9CFF', carbsText: '#F5B53D', fatText: '#FF7FAB',
    danger: '#FF6B63', onDanger: '#14161A', warning: '#F5B53D', onWarning: '#14161A' },
}
// [Vordergrund, Hintergrund, Mindestwert] – 4,5 für Text, 3 für Grafik/Bedienelemente (WCAG 1.4.3 / 1.4.11)
const pairs = [
  ['label', 'bg', 4.5], ['label', 'card', 4.5], ['label', 'card2', 4.5], ['label', 'segment', 4.5],
  ['label2', 'bg', 4.5], ['label2', 'card', 4.5], ['label2', 'card2', 4.5], ['label2', 'accentSoft', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'card', 4.5], ['accent', 'card2', 4.5], ['accent', 'accentSoft', 4.5],
  ['onAccent', 'accentFill', 4.5], ['onAccentSoft', 'accentSoft', 4.5],
  ['proteinText', 'card', 4.5], ['carbsText', 'card', 4.5], ['fatText', 'card', 4.5],
  ['proteinText', 'bg', 4.5], ['carbsText', 'bg', 4.5], ['fatText', 'bg', 4.5],
  ['danger', 'card', 4.5], ['danger', 'bg', 4.5], ['onDanger', 'danger', 4.5], ['onWarning', 'warning', 4.5],
  ['ring', 'card', 3], ['ring', 'track', 3], ['protein', 'card', 3], ['protein', 'track', 3],
  ['carbs', 'card', 3], ['carbs', 'track', 3], ['fat', 'card', 3], ['fat', 'track', 3],
]
let fail = 0
for (const m of Object.keys(P)) {
  console.log(`## ${m}`)
  for (const [a, b, min] of pairs) {
    const v = cr(P[m][a], P[m][b])
    const ok = v >= min
    if (!ok) fail++
    console.log(`${ok ? 'ok  ' : 'FEHL'} ${a} ${P[m][a]} auf ${b} ${P[m][b]}: ${v.toFixed(2)} (min ${min})`)
  }
}
console.log(fail === 0 ? 'Alle Paare erfüllen WCAG AA.' : `${fail} Paare unter dem Mindestwert.`)
process.exitCode = fail === 0 ? 0 : 1
