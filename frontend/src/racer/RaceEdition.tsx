import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import garage from './garage.html?raw'
import './edition.css'

export default function RaceEdition({ uk }: { uk: boolean }) {
  const [open, setOpen] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    if (!open) return
    const saved = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = saved }
  }, [open])
  return <>
    <div className="racer-entry">
      <div><strong>Mindcrafti Racer 3D</strong>
        <small>{uk ? '12 авто · 11 босів · Прогрес у цьому браузері' : '12 машин · 11 боссов · Прогресс в этом браузере'}</small>
      </div>
      <button type="button" onClick={() => setOpen(true)}>{uk ? 'Грати' : 'Играть'} ›</button>
    </div>
    {open && createPortal(<div className="racer-view" role="dialog" aria-modal="true" aria-label="Mindcrafti Racer">
      <button type="button" onClick={() => setOpen(false)}>‹ {uk ? 'Ігри' : 'Игры'}</button>
      <iframe ref={frame} title="Mindcrafti Racer 3D" srcDoc={garage} onLoad={() => frame.current?.contentWindow?.focus()} allow="fullscreen; accelerometer; gyroscope" />
    </div>, document.body)}
  </>
}