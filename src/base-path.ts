/** Normalisiert BASE_PATH: leer/undefiniert → "/", sonst mit führendem und abschließendem Slash. */
export function normalizeBasePath(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/^\/+|\/+$/g, '')
  return trimmed === '' ? '/' : `/${trimmed}/`
}