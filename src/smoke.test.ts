import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

describe('Test-Setup', () => {
  it('rendert eine React-Komponente (jsdom + jest-dom)', () => {
    render(createElement('main', null, 'Fitness Tracker'))
    expect(screen.getByText('Fitness Tracker')).toBeInTheDocument()
  })

  it('speichert und liest Daten über Dexie (fake-indexeddb)', async () => {
    const db = new Dexie('smoke-test')
    try {
      db.version(1).stores({ eintraege: '++id, name' })
      await db.table('eintraege').add({ name: 'Kniebeuge' })
      const alle = await db.table('eintraege').toArray()
      expect(alle).toHaveLength(1)
      expect(alle[0].name).toBe('Kniebeuge')
    } finally {
      await db.delete()
    }
  })
})
