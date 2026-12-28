import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOptionalUser } from '../auth/AuthContext'
import { canPlaySever } from './severAccess'
import './sever.css'

type PhoneApp = { ReactNativeWebView?: { postMessage(data: string): void } }

function SeverPlayer({ close }: { close: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const webView = (window as PhoneApp).ReactNativeWebView
    const fullscreen = (on: boolean) => webView?.postMessage(JSON.stringify({ type: 'mindcrafti:fullscreen', on }))
    const overflow = document.body.style.overflow
    const element = frame.current
    document.body.style.overflow = 'hidden'
    fullscreen(true)
    element?.addEventListener('sever-leave', close)
    return () => {
      element?.removeEventListener('sever-leave', close)
      document.body.style.overflow = overflow
      fullscreen(false)
    }
  }, [close])
  return createPortal(
    <div className="sever-player" role="dialog" aria-modal="true" aria-label="Северный рубеж">
      <iframe ref={frame} data-sever="" title="Северный рубеж" src="/sever/index.html" allow="fullscreen"
        onLoad={() => frame.current?.contentWindow?.focus()} />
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
