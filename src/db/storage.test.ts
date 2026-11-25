import { afterEach, describe, expect, it, vi } from 'vitest'
import { getStorageStatus, requestPersistentStorage } from './storage'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('requestPersistentStorage', () => {
  it('liefert true, wenn der Browser zusagt, und ruft persist genau einmal auf', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    vi.stubGlobal('navigator', { storage: { persist } })
    expect(await requestPersistentStorage()).toBe(true)
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('liefert false, wenn der Browser ablehnt', async () => {
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockResolvedValue(false) } })
    expect(await requestPersistentStorage()).toBe(false)
  })

  it('liefert false, wenn navigator.storage oder persist fehlt', async () => {
    vi.stubGlobal('navigator', {})
    expect(await requestPersistentStorage()).toBe(false)
    vi.stubGlobal('navigator', { storage: {} })
    expect(await requestPersistentStorage()).toBe(false)
  })

  it('liefert false, wenn navigator gar nicht existiert', async () => {
    vi.stubGlobal('navigator', undefined)
    expect(await requestPersistentStorage()).toBe(false)
    expect(await getStorageStatus()).toEqual({ persisted: false })
  })

  it('wirft nie, wenn der storage-Getter selbst wirft', async () => {
    vi.stubGlobal('navigator', {
      get storage(): never {
        throw new Error('Zugriff verweigert')
      },
    })
    expect(await requestPersistentStorage()).toBe(false)
    expect(await getStorageStatus()).toEqual({ persisted: false })
  })

  it('liefert nur bei echtem true true: ein truthy Nicht-Boolean zählt nicht', async () => {
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockResolvedValue('yes') } })
    expect(await requestPersistentStorage()).toBe(false)
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockResolvedValue(1) } })
    expect(await requestPersistentStorage()).toBe(false)
  })

  it('wirft nie, auch wenn persist fehlschlägt', async () => {
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockRejectedValue(new Error('boom')) } })
    expect(await requestPersistentStorage()).toBe(false)
  })
})

describe('getStorageStatus', () => {
  it('liefert persisted, usage und quota', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(true),
        estimate: vi.fn().mockResolvedValue({ usage: 1234, quota: 99999 }),
      },
    })
    expect(await getStorageStatus()).toEqual({ persisted: true, usage: 1234, quota: 99999 })
  })

  it('ohne Storage-API: persisted false, keine Zahlen', async () => {
    vi.stubGlobal('navigator', {})
    expect(await getStorageStatus()).toEqual({ persisted: false })
  })

  it('persisted bleibt erhalten, wenn estimate wirft', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(true),
        estimate: vi.fn().mockRejectedValue(new Error('x')),
      },
    })
    expect(await getStorageStatus()).toEqual({ persisted: true })
  })

  it('ein truthy Nicht-Boolean bei persisted zählt nicht als persistent', async () => {
    vi.stubGlobal('navigator', { storage: { persisted: vi.fn().mockResolvedValue('yes') } })
    expect(await getStorageStatus()).toEqual({ persisted: false })
  })

  it('wirft nie: fehlerhafte Teile fehlen im Ergebnis, der Rest bleibt', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockRejectedValue(new Error('x')),
        estimate: vi.fn().mockResolvedValue({ usage: 5 }),
      },
    })
    expect(await getStorageStatus()).toEqual({ persisted: false, usage: 5 })
  })
})
