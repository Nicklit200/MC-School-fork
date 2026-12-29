import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { User } from '../api/types'
import { useOptionalUser } from '../auth/AuthContext'
import { BOARD_PREVIEW_OWNER_IDS } from '../features/online-classes/boardPreview'
import SeverEdition from './SeverEdition'

vi.mock('../auth/AuthContext', () => ({ useOptionalUser: vi.fn() }))

function user(id: string, role: User['role']): User {
  return {
    id,
    role,
    fullName: 'Test User',
    email: null,
    username: null,
    status: 'ACTIVE',
    preferredLanguage: 'RU',
    googleDriveTrialTranscriptFolderId: null,
  }
}

it('opens the game only for the owner and restores scrolling when the game closes', () => {
  const mockUser = vi.mocked(useOptionalUser)
  const [ownerId, secondPreviewTeacherId] = BOARD_PREVIEW_OWNER_IDS
  const previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'auto'
  const playButton = { name: /играть/i }
  mockUser.mockReturnValue(user(secondPreviewTeacherId, 'TEACHER'))
  const view = render(<SeverEdition uk={false} />)

  try {
    expect(screen.queryByRole('button', playButton)).toBeNull()

    mockUser.mockReturnValue(user(ownerId, 'STUDENT'))
    view.rerender(<SeverEdition uk={false} />)
    expect(screen.queryByRole('button', playButton)).toBeNull()

    mockUser.mockReturnValue(user(ownerId, 'TEACHER'))
    view.rerender(<SeverEdition uk={false} />)
    fireEvent.click(screen.getByRole('button', playButton))

    const dialog = screen.getByRole('dialog', { name: 'Северный рубеж' })
    const frame = within(dialog).getByTitle('Северный рубеж')
    expect(frame).toHaveAttribute('src', '/sever/index.html')
    expect(document.body.style.overflow).toBe('hidden')
    // Strips around the page turn dark while the game is open.
    expect(document.body.style.backgroundColor).toBe('rgb(19, 28, 26)')

    fireEvent(frame, new CustomEvent('sever-leave'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('auto')
    expect(document.body.style.backgroundColor).toBe('')
  } finally {
    view.unmount()
    document.body.style.overflow = previousOverflow
    mockUser.mockReset()
  }
})

it('does not let two quick taps enlarge the game, and puts the page back as it was', () => {
  const mockUser = vi.mocked(useOptionalUser), usual = 'width=device-width, initial-scale=1.0'
  const meta = Object.assign(document.createElement('meta'), { name: 'viewport', content: usual })
  document.head.append(meta)
  const eye = Object.assign(new EventTarget(), { scale: 1, offsetLeft: 0, offsetTop: 0, width: 844 })
  vi.stubGlobal('visualViewport', eye)
  mockUser.mockReturnValue(user(BOARD_PREVIEW_OWNER_IDS[0], 'TEACHER'))
  const view = render(<SeverEdition uk={false} />)
  try {
    fireEvent.click(screen.getByRole('button', { name: /играть/i }))
    expect(meta.content).toBe(`${usual}, maximum-scale=1, user-scalable=no`)
    const frame = screen.getByTitle('Северный рубеж') as HTMLIFrameElement, note = screen.getByText(/Сведите два пальца/)
    expect(note).not.toBeVisible()
    const page = frame.contentDocument!
    if (!page.documentElement) page.append(page.createElement('html'))
    // Safari may have enlarged it all the same: two fingers are free again, and he is told so.
    Object.assign(eye, { scale: 2, offsetLeft: 90 })
    eye.dispatchEvent(new Event('resize'))
    expect(note).toBeVisible()
    expect(note.style.left).toBe('90px')
    expect(page.documentElement).toHaveClass('zoomed')
    expect(screen.getByRole('dialog')).toHaveClass('zoomed')
    eye.scale = 1
    eye.dispatchEvent(new Event('resize'))
    expect(note).not.toBeVisible()
    expect(page.documentElement).not.toHaveClass('zoomed')
    expect(screen.getByRole('dialog')).not.toHaveClass('zoomed')
    fireEvent(frame, new CustomEvent('sever-leave'))
    expect(meta.content).toBe(usual)
  } finally {
    view.unmount()
    meta.remove()
    vi.unstubAllGlobals()
    mockUser.mockReset()
  }
})
