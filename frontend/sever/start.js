import { api } from '../src/api/client'
import { canPlaySever } from '../src/racer/severAccess'

const frame = window.frameElement
const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const button = document.getElementById('cancel')
const leave = () => frame?.dispatchEvent(new Event('sever-leave'))
// Friends of the owner come by a link of their own and need no account. Nothing else of the site opens for them.
const guest = !frame && new URLSearchParams(location.search).has('kent')

async function play() {
  const { onLeave, ready } = await import('./game.js')
  await ready
  onLeave(leave)
  boot.remove()
  window.focus()
}

async function start() {
  if (guest) return welcome()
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

// The start page of a friend. The tap on it also lets the phone play sounds and go full screen.
function welcome() {
  document.documentElement.classList.add('guest')
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), alone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  const hint = document.createElement('small')
  hint.textContent = (matchMedia('(pointer: coarse)').matches ? 'Играйте, держа телефон горизонтально. ' : '') + (ios && !alone ? 'Чтобы игра открывалась на весь экран: «Поделиться», затем «На экран „Домой“».' : '')
  boot.append(hint)
  status.textContent = 'Выживание против зомби. Вход не нужен, игра сохраняется в этом браузере.'
  button.textContent = 'Играть'
  button.hidden = false
  button.onclick = () => {
    if (matchMedia('(pointer: coarse)').matches) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {})
    button.hidden = true
    status.textContent = 'Загрузка игры…'
    play().catch(() => {
      status.textContent = 'Не удалось запустить игру. Проверьте интернет и попробуйте ещё раз. Браузер должен поддерживать WebGL 2.'
      button.textContent = 'Ещё раз'
      button.hidden = false
      button.onclick = () => location.reload()
    })
  }
}

start().catch(() => {
  status.textContent = 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
