// The friends of the owner come by a link and need no account. Nothing else of the site opens for them.
import { watchZoom } from './zoom.js'

const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const button = document.getElementById('cancel')

async function play() {
  const { onLeave, ready } = await import('./game.js')
  await ready
  onLeave(() => {})
  boot.remove()
  window.focus()
}

// The start page. The tap on it also lets the phone play sounds and go full screen.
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

welcome()
watchZoom()
