import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { request } from '../api/client'
import type { User } from '../api/types'
import { useOptionalUser } from '../auth/AuthContext'
import { BOARD_PREVIEW_OWNER_IDS } from '../features/online-classes/boardPreview'
import { useProductMode } from '../product/productMode'
import MandatEdition from './MandatEdition'

vi.mock('../api/client', () => ({ request: vi.fn() }))
vi.mock('../auth/AuthContext', () => ({ useOptionalUser: vi.fn() }))
vi.mock('../product/productMode', () => ({ useProductMode: vi.fn(() => 'SCHOOL') }))

const [owner, teacher] = BOARD_PREVIEW_OWNER_IDS
const page = (initial = '/teacher/games') =>
  <MemoryRouter initialEntries={[initial]}><MandatEdition uk={false} /></MemoryRouter>

it('never loads the private game for another account or product, even through the launch URL', () => {
  for (const [id, role, mode] of [[teacher, 'TEACHER', 'SCHOOL'], [owner, 'STUDENT', 'SCHOOL'],
    [owner, 'ADMIN', 'SCHOOL'], [owner, 'TEACHER', 'STUNDO']] as const) {
    vi.mocked(useOptionalUser).mockReturnValue({ id, role } as User)
    vi.mocked(useProductMode).mockReturnValue(mode)
    const view = render(page('/teacher/games?game=mandat'))
    expect(view.container).toBeEmptyDOMElement()
    expect(screen.queryByRole('dialog')).toBeNull()
    view.unmount()
  }
  expect(request).not.toHaveBeenCalled()
})

it('launches on demand in an isolated frame and removes it on exit', async () => {
  vi.mocked(useOptionalUser).mockReturnValue({ id: owner, role: 'TEACHER' } as User)
  vi.mocked(useProductMode).mockReturnValue('SCHOOL')
  vi.mocked(request).mockResolvedValue({ title: 'Мандат', runtimeVersion: '1', aspectRatio: 1 })
  const view = render(page())
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText(/Играть/))
  await waitFor(() => expect(document.querySelector('iframe')).toHaveAttribute('sandbox', 'allow-scripts'))
  expect(request).toHaveBeenCalledWith('GET', '/racer/mandat', undefined, 15000)
  fireEvent.click(screen.getByText(/К играм/))
  expect(document.querySelector('iframe')).toBeNull()
  view.unmount()
})
