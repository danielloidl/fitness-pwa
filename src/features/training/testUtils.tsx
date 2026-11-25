import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { resetDb } from '../../db/testing'
import TrainingPage from './TrainingPage'

/** Gemeinsames Setup der Seiten-Tests: leere Datenbank, scrollTo-Stub, frischer Render. */
export function setupPageTests() {
  beforeEach(async () => {
    await resetDb()
    vi.stubGlobal('scrollTo', vi.fn())
  })
  afterEach(async () => {
    await resetDb()
  })
}

export async function renderPage() {
  const user = userEvent.setup()
  const view = render(<TrainingPage />)
  await screen.findByRole('heading', { level: 1, name: 'Training' })
  return { user, ...view }
}

export async function openTab(user: ReturnType<typeof userEvent.setup>, name: 'Training' | 'Übungen' | 'Vorlagen') {
  await user.click(screen.getByRole('radio', { name }))
}

/** Klickt in einem geöffneten Dialog (alertdialog) den Button mit diesem Namen. */
export async function confirmIn(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))
}
