import { beforeAll, describe, expect, it } from 'vitest'
import doc from '../../../../docs/datenquelle-bls.md?raw'
import { loadCatalog, searchCatalog } from './index'
import type { CatalogItem } from './index'

/**
 * Wächter für die Tabelle „erster Treffer“ in docs/datenquelle-bls.md, Abschnitt „Sortierung der Treffer (K25)“.
 * Sie hält fest, wo die Sortierung NICHT das Erwartete liefert; das ist kein gewünschtes Verhalten. Wird dieser Test rot,
 * hat sich ein erster Treffer geändert (Rangregel oder Lebensmittelliste): dann die Tabelle in der Doku anpassen.
 * Die Werte stehen nur in der Doku, nicht hier, damit beides nicht auseinanderlaufen kann.
 */
const table = doc.split('Erste Treffer in der Liste')[1]?.split('###')[0] ?? ''
const rows = Array.from(table.matchAll(/^\|\s*„([^“]+)“\s*\|\s*([^|]+?)\s*\|\s*$/gm), (m) => [m[1]!, m[2]!] as const)

let all: CatalogItem[]
beforeAll(async () => {
  loadCatalog.reset()
  all = await loadCatalog()
})

describe('docs/datenquelle-bls.md: Tabelle „erster Treffer“', () => {
  it('die Tabelle wird gefunden und nennt rind, hähnchen, käse, huhn', () => {
    expect(rows.map(([query]) => query)).toEqual(['rind', 'hähnchen', 'käse', 'huhn'])
  })

  it.each(rows)('der erste Treffer für „%s“ ist wie in der Doku: %s', (query, first) => {
    expect(searchCatalog(query, all)[0]?.name, 'Tabelle „erster Treffer“ in docs/datenquelle-bls.md anpassen').toBe(first)
  })
})
