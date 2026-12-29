import { api, request, requestForm } from '../src/api/client'
import { canPlaySever } from '../src/racer/severAccess'

const frame = window.frameElement
const boot = document.getElementById('boot')
const status = boot.querySelector('[role=status]')
const leave = () => frame?.dispatchEvent(new Event('sever-leave'))
document.getElementById('cancel').onclick = leave

// The companion's understanding and hearing live on the server. Without them the
// game still runs and he obeys the simple orders.
async function companion(connect) {
  const has = await request('GET', '/sever/buddy').catch(() => ({}))
  connect({
    think: has.mind && ((ask) => request('POST', '/sever/buddy/think', ask, 15000)),
    hear: has.ears && (async (clip) => {
      const form = new FormData()
      form.append('audio', clip, 'phrase.wav')
      return (await requestForm('/sever/buddy/hear', form)).text
    }),
  })
}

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
  const { onLeave, ready, connect } = await import('./game.js')
  await ready
  companion(connect)
  onLeave(leave)
  boot.remove()
  window.focus()
}

start().catch(() => {
  status.textContent = 'Не удалось запустить игру. Проверьте вход в кабинет и поддержку WebGL 2 в браузере.'
})
