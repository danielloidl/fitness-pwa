// Erzeugt die PWA-Icons (PNG) aus einem SVG. Aufruf: npm run icons
import sharp from 'sharp'
import { writeFileSync } from 'node:fs'

const symbol = `
  <g fill="#fff">
    <rect x="150" y="226" width="212" height="60" rx="10"/>
    <rect x="104" y="176" width="46" height="160" rx="14"/>
    <rect x="362" y="176" width="46" height="160" rx="14"/>
    <rect x="62" y="206" width="42" height="100" rx="12"/>
    <rect x="408" y="206" width="42" height="100" rx="12"/>
  </g>`
const gradient = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#ff9f0a"/><stop offset="1" stop-color="#ff375f"/></linearGradient></defs>`

// Vollflächig (für maskable und apple-touch: iOS rundet selbst)
const full = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" fill="url(#g)"/>${inner}</svg>`
// Symbol auf 70 % verkleinert = innerhalb der maskable-Safe-Zone
const small = `<g transform="translate(256 256) scale(0.7) translate(-256 -256)">${symbol}</g>`
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" rx="112" fill="url(#g)"/>${symbol}</svg>`

const out = (name, svg, size) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/${name}`)
await out('icon-192.png', rounded, 192)
await out('icon-512.png', rounded, 512)
await out('icon-maskable-512.png', full(small), 512)
await out('apple-touch-icon.png', full(symbol.replace('<g fill', '<g transform="translate(256 256) scale(0.85) translate(-256 -256)" fill')), 180)
writeFileSync('public/favicon.svg', rounded)
console.log('Icons erzeugt.')
