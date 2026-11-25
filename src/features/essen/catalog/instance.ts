import { createCatalogLoader } from './loader'
import { importCatalogData } from './source'

/** Lädt die eingebaute Liste (einmalig, zwischengespeichert; bei Fehler `CatalogLoadError`, erneuter Aufruf versucht es neu). */
export const loadCatalog = createCatalogLoader(importCatalogData)
