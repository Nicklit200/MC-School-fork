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
  // From now on it is this window that writes the game down, see cloud.js: another one may still be open.
  await (await import('./cloud.js')).cloud.claim()
  const game = await import('./game.js'), { onLeave, midway, ready } = game
  await ready
  // What he is just saying is put away before the page is gone.
  onLeave(OPEN ? () => {} : () => { const said = notes?.end(); if (said) said.then(leave); else leave() })
  boot.remove()
  window.focus()
  import('./notes.js').then((m) => (notes = m).begin(game, OPEN)).catch(() => {})
  return midway
}

// His account knows where the copy of his game lies, see cloud.js. On the open link nothing of this is asked.
const accountOf = (request) => ({
  look: () => request('GET', '/sever-save', undefined, 15000).then((got) => (got ? { status: 200, got } : { status: 204 }), () => null),
  bind: (code) => request('PUT', '/sever-save', { code }, 15000).then(() => true, () => false),
})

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
  const [{ api, request }, { canPlaySever }, { cloud }, { question }] = await Promise.all([import('../src/api/client'), import('../src/racer/severAccess'), import('./cloud.js'), import('./cloudwin.js')])
  const copy = cloud.begin({ account: accountOf(request) }), user = await api.auth.me()
  if (!canPlaySever(user)) {
    status.textContent = 'Игра недоступна для этого аккаунта.'
    return
  }
  // Another phone has gone on: he chooses before the game is loaded.
  const { ask } = await copy
  if (ask) await question({ boot, ask })
  await play()
}

start().catch(() => {
  status.textContent = OPEN ? 'Не удалось открыть игру. Проверьте интернет и обновите страницу.' : 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
