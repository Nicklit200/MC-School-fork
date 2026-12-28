import './drift.css'
import { api } from '../src/api/client'
import { canPreviewBoard } from '../src/features/online-classes/boardPreview'

const ownerId = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a'

async function openGarage() {
  const frame = window.frameElement
  if (!frame || !frame.hasAttribute('data-pupil')) {
    location.replace('/teacher/games')
    return
  }
  const user = await api.auth.me()
  if (user.role !== 'TEACHER' || !canPreviewBoard(user.id)) throw new Error('No access')
  // Keep the existing school edition for teachers outside the private test.
  if (user.id !== ownerId) {
    location.replace('/racer-v6/garage.html?v=3')
    return
  }
  await import('./private-game.js')
}
openGarage().catch(() => {
  const startup = document.querySelector('#startup small')
  if (startup) startup.textContent = 'Гараж недоступен. Проверьте вход в аккаунт и перезапустите игру.'
})
