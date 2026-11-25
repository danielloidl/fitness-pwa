/**
 * Die Datenquelle der eingebauten Liste (dynamischer Import → eigener Chunk, geladen erst bei der ersten Suche).
 * Quelle: Bundeslebensmittelschlüssel (BLS) 4.0, siehe docs/datenquelle-bls.md. `testdaten.json` ist nur noch Testfixture.
 */
export const importCatalogData = (): Promise<unknown> => import('../../../data/bls/bls-lebensmittel.json')
