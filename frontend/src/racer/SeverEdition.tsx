import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOptionalUser } from '../auth/AuthContext'
import { canPlaySever } from './severAccess'
import './sever.css'

type PhoneApp = { ReactNativeWebView?: { postMessage(data: string): void } }

function SeverPlayer({ close, uk }: { close: () => void; uk: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const note = useRef<HTMLParagraphElement>(null)
  // Keeps the game's buttons clear of the camera cut-out and the home bar.
  const passInsets = useRef(() => {
    const page = frame.current?.contentDocument?.documentElement
    if (!page || !probe.current) return
    const css = getComputedStyle(probe.current)
    page.style.setProperty('--st', css.paddingTop || '0px')
    page.style.setProperty('--sr', css.paddingRight || '0px')
    page.style.setProperty('--sb', css.paddingBottom || '0px')
    page.style.setProperty('--sl', css.paddingLeft || '0px')
    frame.current?.contentWindow?.dispatchEvent(new Event('resize'))
  }).current
  // Two quick taps enlarge a page in Safari. In the game every gesture belongs to the player, so as long as the page is
  // larger than usual, two fingers may make it small again, and a line says so in the part he sees.
  const watchZoom = useRef(() => {
    const view = window.visualViewport, large = !!view && view.scale > 1.02
    // The frame may still be empty.
    frame.current?.contentDocument?.documentElement?.classList.toggle('zoomed', large)
    if (!note.current) return
    note.current.parentElement?.classList.toggle('zoomed', large)
    note.current.hidden = !large
    if (large) Object.assign(note.current.style, { left: `${view.offsetLeft}px`, top: `${view.offsetTop}px`, width: `${view.width}px`, fontSize: `${15 / view.scale}px` })
  }).current
  useEffect(() => {
    // Browsers that listen to the page do not enlarge it at all while he plays.
    const meta = document.querySelector<HTMLMetaElement>('meta[name=viewport]'), usual = meta?.content
    if (meta) meta.content = `${usual}, maximum-scale=1, user-scalable=no`
    const view = window.visualViewport
    view?.addEventListener('resize', watchZoom)
    view?.addEventListener('scroll', watchZoom)
    watchZoom()
    return () => {
      if (meta && usual !== undefined) meta.content = usual
      view?.removeEventListener('resize', watchZoom)
      view?.removeEventListener('scroll', watchZoom)
    }
  }, [watchZoom])
  useEffect(() => {
    const webView = (window as PhoneApp).ReactNativeWebView
    const fullscreen = (on: boolean) => webView?.postMessage(JSON.stringify({ type: 'mindcrafti:fullscreen', on }))
    const overflow = document.body.style.overflow
    const element = frame.current
    document.body.style.overflow = 'hidden'
    fullscreen(true)
    element?.addEventListener('sever-leave', close)
    window.addEventListener('resize', passInsets)
    // The browser and the phone app paint the strips around the page in these colours.
    const shells = [document.documentElement, document.body, ...document.querySelectorAll<HTMLElement>('.student-shell, .teacher-shell')]
    const colors = shells.map(shell => shell.style.backgroundColor)
    shells.forEach(shell => shell.style.setProperty('background-color', '#131c1a', 'important'))
    return () => {
      element?.removeEventListener('sever-leave', close)
      window.removeEventListener('resize', passInsets)
      shells.forEach((shell, i) => {
        shell.style.removeProperty('background-color')
        if (colors[i]) shell.style.backgroundColor = colors[i]
      })
      document.body.style.overflow = overflow
      fullscreen(false)
    }
  }, [close, passInsets])
  return createPortal(
    <div className="sever-player" role="dialog" aria-modal="true" aria-label="Северный рубеж">
      <iframe ref={frame} data-sever="" title="Северный рубеж" src="/sever/index.html" allow="fullscreen; microphone"
        onLoad={() => { passInsets(); watchZoom(); frame.current?.contentWindow?.focus() }} />
      <p className="sever-zoom" ref={note} hidden>{uk ? 'Сторінку збільшено. Зведіть два пальці, щоб повернути розмір.' : 'Страница увеличена. Сведите два пальца, чтобы вернуть размер.'}</p>
      <div className="sever-insets" ref={probe} />
    </div>,
    document.body,
  )
}

export default function SeverEdition({ uk }: { uk: boolean }) {
  const user = useOptionalUser()
  const [open, setOpen] = useState(false)
  const play = useRef<HTMLButtonElement>(null)
  const close = useRef(() => {
    setOpen(false)
    play.current?.focus()
  }).current
  if (!canPlaySever(user)) return null
  return <>
    <div className="racer-entry sever-entry">
      <div>
        <strong>Северный рубеж</strong>
        <small>{uk ? 'Виживання для одного гравця · 4 локації · Прогрес у цьому браузері' : 'Одиночное выживание · 4 локации · Прогресс в этом браузере'}</small>
      </div>
      <button ref={play} type="button" onClick={() => setOpen(true)}>{uk ? 'Грати' : 'Играть'} ›</button>
    </div>
    {open && <SeverPlayer close={close} uk={uk} />}
  </>
}
