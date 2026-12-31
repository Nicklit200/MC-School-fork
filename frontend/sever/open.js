// The open link of the game, /sever/play/: whoever has it plays, without an account, and always the version that is on the site right
// now. It is the very same page as the game of the owner, see nginx.conf.template, so every change is in both at once. Only this start
// page, the place where the game is kept (saves.js) and a few rules of style (open.css) are different.
import { LINK } from './saves.js'
import { watchZoom } from './zoom.js'

// Which files this page is made of. When the page on the site names other ones, there is a newer version.
export const parts = (doc = document) => [...doc.querySelectorAll('script[src], link[rel=stylesheet][href]')].map((e) => e.getAttribute('src') || e.getAttribute('href'))
export const newer = (mine, html) => /<script/.test(html) && !mine.every((v) => html.includes('"' + v + '"'))

// A page that stays open for days would stay old for days as well. Whoever comes back to it after a while gets the newest one. His game
// is written down all the time, so nothing of it is lost. midway: not now, he is on the road or in a fight.
export function keepFresh({ mine = parts(), midway = () => false, rest = 60000, now = () => Date.now(), read = () => fetch(LINK, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')), again = () => location.reload() } = {}) {
  let asked = now()
  const look = async () => {
    if (document.hidden || now() - asked < rest) return false
    asked = now()
    const html = await read().catch(() => '')
    if (!newer(mine, html) || document.hidden || midway()) return false
    again()
    return true
  }
  document.addEventListener('visibilitychange', look)
  return look
}

// The start page. The tap on it also lets the phone play sounds and go full screen.
export function welcome({ boot, status, button, play }) {
  document.documentElement.classList.add('visitor')
  const mine = parts(), touch = matchMedia('(pointer: coarse)').matches
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), alone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  const hint = document.createElement('small')
  hint.textContent = (touch ? 'Играйте, держа телефон горизонтально. ' : '') + (ios && !alone ? 'Чтобы игра открывалась на весь экран: «Поделиться», затем «На экран „Домой“».' : '')
  boot.append(hint)
  status.textContent = 'Выживание против зомби. Вход не нужен, игра сохраняется в этом браузере.'
  button.textContent = 'Играть'
  button.hidden = false
  let midway = () => false
  keepFresh({ mine, midway: () => midway() })
  watchZoom()
  button.onclick = () => {
    if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {})
    button.hidden = true
    status.textContent = 'Загрузка игры…'
    return play().then((busy) => { midway = busy }, () => {
      status.textContent = 'Не удалось запустить игру. Проверьте интернет и попробуйте ещё раз. Браузер должен поддерживать WebGL 2.'
      button.textContent = 'Ещё раз'
      button.hidden = false
      button.onclick = () => location.reload()
    })
  }
}
