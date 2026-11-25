import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REVOKE_AFTER_MS, revokePendingDownloads, triggerDownload } from './download'

let created = 0
let revoke: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  created = 0
  revoke = vi.fn()
  vi.stubGlobal('URL', { ...URL, createObjectURL: () => `blob:test-${++created}`, revokeObjectURL: revoke })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  revokePendingDownloads()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const file = () => new File(['{}'], 'a.json', { type: 'application/json' })

describe('triggerDownload: Blob-URL-Widerruf', () => {
  it('widerruft nicht nach 10 s oder 1 Minute (große Dateien brauchen länger), erst nach der Absicherungsfrist', () => {
    triggerDownload(file())
    vi.advanceTimersByTime(10_000)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(REVOKE_AFTER_MS)
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:test-1')
  })

  it('widerruft beim Verlassen der Seite (revokePendingDownloads) und danach nicht noch einmal per Timer', () => {
    triggerDownload(file())
    revokePendingDownloads()
    expect(revoke).toHaveBeenCalledWith('blob:test-1')
    vi.advanceTimersByTime(REVOKE_AFTER_MS * 2)
    expect(revoke).toHaveBeenCalledTimes(1)
  })

  it('Timer-Leak: nach Widerruf (Seite verlassen oder neuer Download) bleibt kein Timer offen', () => {
    triggerDownload(file())
    expect(vi.getTimerCount()).toBe(1)
    revokePendingDownloads()
    expect(vi.getTimerCount()).toBe(0)
    triggerDownload(file())
    triggerDownload(file())
    expect(vi.getTimerCount()).toBe(1)
  })

  it('ein neuer Download widerruft die vorige URL', () => {
    triggerDownload(file())
    triggerDownload(file())
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:test-1')
  })

  it('scheitert das Auslösen, wird die URL sofort widerrufen und der Fehler weitergereicht', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      throw new Error('kaputt')
    })
    expect(() => triggerDownload(file())).toThrow('kaputt')
    expect(revoke).toHaveBeenCalledWith('blob:test-1')
  })
})
