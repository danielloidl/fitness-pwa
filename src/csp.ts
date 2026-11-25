import type { Plugin } from 'vite'

/**
 * Content-Security-Policy der Produktiv-App. GitHub Pages setzt keine HTTP-Header, deshalb wird sie als
 * <meta http-equiv> in index.html eingefügt (nur beim Build). Begründung je Direktive: docs/csp.md.
 * Wirkungslos per meta (deshalb nicht aufgenommen): frame-ancestors, report-uri, sandbox.
 */
export const CSP_DIRECTIVES: Readonly<Record<string, readonly string[]>> = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'"],
  'connect-src': ["'self'"],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"],
}

export function buildCsp(directives: Readonly<Record<string, readonly string[]>> = CSP_DIRECTIVES): string {
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ')
}

/** Vite-Plugin: setzt die CSP als erstes Element in <head> der gebauten index.html (nicht im Dev-Server). */
export function cspMetaPlugin(csp: string = buildCsp()): Plugin {
  return {
    name: 'fitness-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
      ],
    },
  }
}
