// The open link of the game, /sever/play/: whoever has it plays, without an account, and always the version that is on the site right
// now. It is the very same page as the game of the owner, see nginx.conf.template, so every change is in both at once. Only this start
// page, the place where the game is kept (saves.js) and a few rules of style (open.css) are different.
import { LINK } from './saves.js'
import { cloud } from './cloud.js'
import { createKeys, question } from './cloudwin.js'
import { takers } from './keypad.js'
import { offer } from './notes.js'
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
  status.textContent = 'Выживание против зомби. Вход не нужен, игра сохраняется сама.'
  button.textContent = 'Играть'
  button.hidden = false
  // Whoever has a code, and nobody else has to know what it is good for: twelve digits bring his game from another phone, eight make this
  // phone his for the microphone, see notes.js. In the game the settings have the same button.
  const key = document.createElement('button')
  key.type = 'button'
  key.className = 'key'
  key.textContent = 'Ввести код'
  button.after(key)
  let midway = () => false
  const look = keepFresh({ mine, midway: () => midway() })
  // A game that was played in a newer version elsewhere holds things this page knows nothing of, and they would be gone from it. So a start page
  // that has stood open for a while looks once more before it begins. It does not wait for that any longer than for the question below.
  let newest = null
  const check = () => (newest = Promise.race([look(), new Promise((go) => setTimeout(go, 2500))]))
  watchZoom()
  const full = () => { if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}) }
  const wait = () => { button.hidden = key.hidden = true; status.textContent = 'Загрузка игры…' }
  const go = async () => {
    wait()
    if (await (newest || check())) return
    // From now on the settings of the game say which codes there are.
    takers.clear()
    return play().then((busy) => { midway = busy }, (e) => {
      status.textContent = 'Не удалось запустить игру. Проверьте интернет и попробуйте ещё раз. Браузер должен поддерживать WebGL 2.'
      button.textContent = 'Ещё раз'
      button.hidden = false
      button.onclick = () => location.reload()
      // It may be the game itself that he has brought here. Then the one before is still there. Not when only the net was gone: then the
      // browser says that it has found no module.
      if (/module/i.test(e?.message) || !cloud.state.left) return
      key.textContent = 'Вернуть прежнюю игру'
      key.hidden = false
      key.onclick = async () => { const line = await cloud.back(); if (line) status.textContent = line; else location.reload() }
    })
  }
  // Meanwhile it is asked what lies on the server, see cloud.js. It takes a few seconds at most, and only when another phone has gone on
  // there is something to choose: with that tap the game starts as well. As long as he types a code nothing else is put before him.
  let tapped = false, tap = null, typing = null, brought = false, chosen = false
  const ask = (tapped) => cloud.begin({ tapped }).then(tell)
  async function tell(found) {
    await typing
    if (brought) return
    if (found.ask) { await question({ boot, ask: found.ask, tap: full }); chosen = true; if (!tapped) await go() } else if (found.line && !tapped) { cloud.told(); status.textContent = found.line }
  }
  const asked = ask(new Promise((go) => { tap = go }))
  const keys = createKeys({ boot, cloud, tap: full })
  offer()
  key.onclick = () => { typing = keys().then(async (ok) => { if (ok) { brought = true; await go() } }) }
  button.onclick = () => {
    tapped = true; tap(); full(); wait(); check()
    // The page may have stood open since yesterday: then it is asked once more.
    return asked.then(() => (!chosen && cloud.late() ? ask(null) : undefined)).then(go)
  }
}
