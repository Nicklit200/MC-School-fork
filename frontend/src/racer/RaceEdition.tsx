import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './edition.css'

type PhoneApp = { ReactNativeWebView?: { postMessage(data: string): void } }
/** Asks the phone app to give the page the whole screen, or to take it back. Browsers ignore it. */
function fillScreen(on: boolean) {
  (window as PhoneApp).ReactNativeWebView?.postMessage(JSON.stringify({ type: 'mindcrafti:fullscreen', on }))
}

export default function RaceEdition({ uk }: { uk: boolean }) {
  const [open, setOpen] = useState(false)
  const [roster, setRoster] = useState<{id:string;fullName:string}[] | null>(null)
  const [pupil, setPupil] = useState('')
  const [submitted, setSubmitted] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function loadRoster() {
    setBusy(true)
    setError('')
    try {
      const { api } = await import('../api/client')
      const list = await api.students.list()
      setRoster(list.map(({id,fullName})=>({id,fullName})))
    } catch { setError(uk ? 'Не вдалося завантажити учнів' : 'Не удалось загрузить учеников') }
    finally { setBusy(false) }
  }
  async function launch() {
    if (!pupil) { setSubmitted([]); setOpen(true); return }
    setBusy(true)
    setError('')
    try {
      const { api } = await import('../api/client')
      const list = await api.homeworks.listForStudent(pupil)
      setSubmitted([...new Set(list.filter(h => h.studentId === pupil && h.hasWorksheet && h.submitted === true).map(h => h.id))])
      setOpen(true)
    } catch { setError(uk ? 'Не вдалося перевірити роботи' : 'Не удалось проверить домашние работы') }
    finally { setBusy(false) }
  }
  const frame = useRef<HTMLIFrameElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  // Keeps the game's buttons clear of the camera cut-out and the home bar.
  function passInsets() {
    const page = frame.current?.contentDocument?.documentElement
    if (!page || !probe.current) return
    const css = getComputedStyle(probe.current)
    page.style.setProperty('--st', css.paddingTop)
    page.style.setProperty('--sr', css.paddingRight)
    page.style.setProperty('--sb', css.paddingBottom)
    page.style.setProperty('--sl', css.paddingLeft)
    frame.current?.contentWindow?.dispatchEvent(new Event('resize'))
  }
  useEffect(() => {
    if (!open) return
    setReady(false)
    fillScreen(true)
    const game = frame.current, area = probe.current
    const leave = () => setOpen(false), started = () => setReady(true)
    game?.addEventListener('racer-leave', leave)
    game?.addEventListener('racer-ready', started)
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(passInsets)
    if (area) for (const part of [area, ...area.children]) sizes?.observe(part)
    return () => {
      fillScreen(false)
      sizes?.disconnect()
      game?.removeEventListener('racer-leave', leave)
      game?.removeEventListener('racer-ready', started)
    }
  }, [open])
  // The game always stays landscape: remember which side the phone was last held on.
  const [flip, setFlip] = useState(false)
  useEffect(() => {
    if (!open) return
    function turned() {
      if (window.innerWidth <= window.innerHeight) return
      const angle = window.screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0
      setFlip((angle + 360) % 360 === 270)
    }
    turned()
    window.addEventListener('resize', turned)
    return () => window.removeEventListener('resize', turned)
  }, [open])
  useEffect(() => {
    if (!open) return
    const saved = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // The phone app paints the strips around the page in the shell's background colour.
    const shell = document.querySelector<HTMLElement>('.student-shell, .teacher-shell')
    const color = shell?.style.backgroundColor ?? ''
    shell?.style.setProperty('background-color', '#101115', 'important')
    return () => {
      document.body.style.overflow = saved
      if (!shell) return
      shell.style.removeProperty('background-color')
      if (color) shell.style.backgroundColor = color
    }
  }, [open])
  return <>
    <div className="racer-entry">
      <div><strong>Mindcrafti Racer 3D</strong>
        <small>{uk ? '12 авто · 11 босів · Прогрес у цьому браузері' : '12 машин · 11 боссов · Прогресс в этом браузере'}</small>
        <div className="racer-check">
          {roster === null ? <button type="button" disabled={busy} onClick={loadRoster}>{uk ? 'Перевірити домашні роботи' : 'Проверить домашку'}</button> :
            <select aria-label={uk ? 'Учень' : 'Ученик'} disabled={busy} value={pupil} onChange={e=>{setPupil(e.target.value); setError('')}}>
              <option value="">{uk ? 'Без учня' : 'Без ученика'}</option>
              {roster.map(s=><option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>}
          <small>{error || (uk ? '150 C за здану роботу · тест у цьому браузері' : '150 C за сданную работу · проверка в этом браузере')}</small>
        </div>
      </div>
      <button type="button" disabled={busy} onClick={launch}>{uk ? 'Грати' : 'Играть'} ›</button>
    </div>
    {open && createPortal(<div className={flip ? 'racer-view racer-flip' : 'racer-view'} role="dialog" aria-modal="true" aria-label="Mindcrafti Racer">
      <div ref={probe} className="racer-insets" aria-hidden="true"><i /><i /></div>
      {!ready && <button type="button" onClick={() => setOpen(false)}>‹ {uk ? 'Ігри' : 'Игры'}</button>}
      <p className="racer-loading">{uk ? 'Завантаження гри…' : 'Загрузка игры…'}</p>
      <iframe data-pupil={pupil} data-submitted={JSON.stringify(submitted)} ref={frame} title="Mindcrafti Racer 3D" src="/racer-v6/garage.html?v=3" onLoad={() => { passInsets(); frame.current?.contentWindow?.focus() }} allow="fullscreen; accelerometer; gyroscope; magnetometer" />
    </div>, document.body)}
  </>
}