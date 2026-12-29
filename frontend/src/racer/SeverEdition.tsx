import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOptionalUser } from '../auth/AuthContext'
import { canPlaySever } from './severAccess'
import './sever.css'

type PhoneApp = { ReactNativeWebView?: { postMessage(data: string): void } }

function SeverPlayer({ close }: { close: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const probe = useRef<HTMLDivElement>(null)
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
        onLoad={() => { passInsets(); frame.current?.contentWindow?.focus() }} />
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
    {open && <SeverPlayer close={close} />}
  </>
}
