import type { User } from '../api/types'
import { canPreviewBoard } from '../features/online-classes/boardPreview'

// Match the private racing edition, not the wider list of preview teachers.
const ownerId = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a'

export function canPlaySever(user: Pick<User, 'id' | 'role'> | null) {
  return user?.role === 'TEACHER' && user.id === ownerId && canPreviewBoard(user.id)
}
