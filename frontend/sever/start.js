import { api } from '../src/api/client'
import { canPlaySever } from '../src/racer/severAccess'

const frame = window.frameElement
const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const leave = () => frame?.dispatchEvent(new Event('sever-leave'))
document.getElementById('cancel').onclick = leave

async function start() {
  if (!frame?.hasAttribute('data-sever')) {
    location.replace('/teacher/games')
    return
  }
  const user = await api.auth.me()
  if (!canPlaySever(user)) {
    status.textContent = 'Игра недоступна для этого аккаунта.'
    return
  }
  const { save } = await import('./game.js')
  document.getElementById('leave').onclick = () => {
    save()
    leave()
  }
  boot.remove()
  window.focus()
}

start().catch(() => {
  status.textContent = 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
