import { OPEN } from './saves.js'
import { install } from './tall.js'

install()

const frame = window.frameElement
const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const button = document.getElementById('cancel')
const leave = () => frame?.dispatchEvent(new Event('sever-leave'))

// The small sign with which he says aloud what he does not like, see notes.js. Only he has it, and the game never waits for it.
let notes = null

async function play() {
  const game = await import('./game.js'), { onLeave, midway, ready } = game
  await ready
  // What he is just saying is put away before the page is gone.
  onLeave(OPEN ? () => {} : () => { const said = notes?.end(); if (said) said.then(leave); else leave() })
  boot.remove()
  window.focus()
  import('./notes.js').then((m) => (notes = m).begin(game, OPEN)).catch(() => {})
  return midway
}

async function start() {
  // Friends have a version of their own. Usually go.js has sent them there before anything was drawn.
  if (!frame && new URLSearchParams(location.search).has('kent')) return location.replace('/sever/kent/')
  // By the open link everybody plays without an account. Nothing else of the site is asked for there.
  if (OPEN) return (await import('./open.js')).welcome({ boot, status, button, play })
  button.hidden = false
  button.onclick = leave
  if (!frame?.hasAttribute('data-sever')) {
    location.replace('/teacher/games')
    return
  }
  const [{ api }, { canPlaySever }] = await Promise.all([import('../src/api/client'), import('../src/racer/severAccess')])
  const user = await api.auth.me()
  if (!canPlaySever(user)) {
    status.textContent = 'Игра недоступна для этого аккаунта.'
    return
  }
  await play()
}

start().catch(() => {
  status.textContent = OPEN ? 'Не удалось открыть игру. Проверьте интернет и обновите страницу.' : 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
