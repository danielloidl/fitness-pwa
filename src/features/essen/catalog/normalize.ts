/**
 * Normalisierung für die Suche (Katalog UND eigene Lebensmittel).
 *
 * Regel (gilt identisch für Namen und Suchtext, deshalb findet jede Schreibweise jede andere):
 *  1. Kleinschreibung.
 *  2. ß → ss.
 *  3. Akzente/Diakritika weg (é → e, ç → c, …); Umlaute ä/ö/ü → a/o/u (Grundbuchstabe).
 *  4. Umschreibungen ae/oe/ue → a/o/u. Dadurch trifft „aepfel“ den Eintrag „Äpfel“ und „apfel“, und „kaese“ trifft „Käse“.
 *  Nebenwirkung (bewusst, nur für die Suche): „Quelle“ wird zu „qulle“ – weil Name und Suchtext gleich behandelt werden,
 *  findet die Suche trotzdem korrekt; es kann nur zusätzliche Treffer geben, nie fehlende.
 *  5. Alles außer Buchstaben/Ziffern wird zu einem Leerzeichen; mehrere Leerzeichen werden zu einem, Ränder entfallen.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
