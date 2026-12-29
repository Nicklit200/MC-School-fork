import { api } from '../src/api/client'
import { canPlaySever } from '../src/racer/severAccess'

const frame = window.frameElement
const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const button = document.getElementById('cancel')
const leave = () => frame?.dispatchEvent(new Event('sever-leave'))

async function play() {
  const { onLeave, ready } = await import('./game.js')
  await ready
  onLeave(leave)
  boot.remove()
  window.focus()
}

async function start() {
  // Friends have a version of their own. Usually go.js has sent them there before anything was drawn.
  if (!frame && new URLSearchParams(location.search).has('kent')) return location.replace('/sever/kent/')
  button.hidden = false
  button.onclick = leave
  if (!frame?.hasAttribute('data-sever')) {
    location.replace('/teacher/games')
    return
  }
  const user = await api.auth.me()
  if (!canPlaySever(user)) {
    status.textContent = 'Игра недоступна для этого аккаунта.'
    return
  }
  await play()
}

start().catch(() => {
  status.textContent = 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
