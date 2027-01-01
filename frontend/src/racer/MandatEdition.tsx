import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { request } from '../api/client'
import { useOptionalUser } from '../auth/AuthContext'
import { canPlayGames } from '../features/online-classes/boardPreview'
import type { AppSource } from '../features/online-classes/generatedApp/protocol'
import { SandboxSession, type SandboxStatus } from '../features/online-classes/generatedApp/sandbox'
import { useProductMode } from '../product/productMode'
import './mandat.css'

function Player({ uk, close }: { uk: boolean; close: () => void }) {
  const mount = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<SandboxStatus>('loading')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    let disposed = false
    let session: SandboxSession | undefined
    setStatus('loading')
    request<AppSource>('GET', '/racer/mandat', undefined, 15000).then(source => {
      if (disposed || !mount.current) return
      session = new SandboxSession(mount.current, source, {}, false, { onStatus: setStatus })
    }).catch(() => { if (!disposed) setStatus('failed') })
    return () => {
      disposed = true
      session?.destroy()
      document.body.style.overflow = overflow
    }
  }, [attempt])
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Мандат" className="mandat-player">
    <div className="mandat-bar">
      <button type="button" onClick={close} autoFocus>‹ {uk ? 'До ігор' : 'К играм'}</button>
      <strong>Мандат</strong>
    </div>
    <div className="mandat-frame" ref={mount} style={{width: '100%', height: '100%'}} />
    {status !== 'ready' && <div role="status" className="mandat-message">
      {status === 'loading' ? (uk ? 'Завантаження…' : 'Загрузка…') : <>
        {uk ? 'Не вдалося запустити гру' : 'Не удалось запустить игру'}
        <button type="button" onClick={() => retry(value => value + 1)}>{uk ? 'Спробувати ще' : 'Повторить'}</button>
      </>}
    </div>}
  </div>, document.body)
}

export default function MandatEdition({ uk }: { uk: boolean }) {
  const user = useOptionalUser()
  const mode = useProductMode()
  const [params, setParams] = useSearchParams()
  const play = useRef<HTMLButtonElement>(null)
  if (mode !== 'SCHOOL' || user?.role !== 'TEACHER' || !canPlayGames(user.id)) return null
  function toggle(open: boolean) {
    const next = new URLSearchParams(params)
    if (open) next.set('game', 'mandat')
    else next.delete('game')
    setParams(next, { replace: true })
    if (!open) play.current?.focus()
  }
  return <>
    <div className="racer-entry mandat-entry">
      <div>
        <strong>Мандат</strong>
        <small>{uk ? 'Політичний симулятор · Від Кемптена до ООН · Російською' : 'Политический симулятор · От Кемптена до ООН · 10 глав'}</small>
      </div>
      <button type="button" ref={play} onClick={() => toggle(true)}>{uk ? 'Грати' : 'Играть'} ›</button>
    </div>
    {params.get('game') === 'mandat' && <Player uk={uk} close={() => toggle(false)} />}
  </>
}
