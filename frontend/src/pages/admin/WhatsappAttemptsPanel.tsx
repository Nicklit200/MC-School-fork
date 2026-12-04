import { useEffect, useState, type FormEvent } from 'react';
import { trialLeadsApi, type WhatsappAttempt } from '../../api/trialLeads';

type Draft = { attemptId?: string; phone: string; grade: string; subject: string; goal: string; date: string };
const empty = (): Draft => ({ phone: '', grade: '', subject: 'Математика', goal: '', date: '' });

export function WhatsappAttemptsPanel({ onSaved }: { onSaved: () => void }) {
  const [attempts,setAttempts] = useState<WhatsappAttempt[]>([]);
  const [draft,setDraft] = useState<Draft|null>(null);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  async function load() {
    try { setAttempts(await trialLeadsApi.listWhatsappAttempts()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось загрузить переходы WhatsApp'); }
  }
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 10000);
    return () => window.clearInterval(timer);
  }, []);
  const pending = attempts.filter(a => a.decision === 'PENDING');
  const rejected = attempts.filter(a => a.decision === 'NO_MESSAGE');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true);setError('');setNotice('');
    try {
      const result = await trialLeadsApi.confirmWhatsapp({
        attemptId: draft.attemptId, phone: draft.phone, grade: draft.grade || undefined,
        subject: draft.subject || undefined, goal: draft.goal || undefined,
        createdAt: draft.date ? new Date(draft.date).toISOString() : undefined,
      });
      setDraft(null);
      setNotice(result.created ? 'Обычный лид добавлен.' : 'Номер уже был в заявках. Дубликат не создан.');
      await load();onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось подтвердить лид'); }
    finally { setBusy(false); }
  }
  async function reject(id: string) {
    setBusy(true);setError('');setNotice('');
    try { await trialLeadsApi.rejectWhatsapp(id);if(draft?.attemptId===id)setDraft(null);await load(); }
    catch(e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить статус'); }
    finally { setBusy(false); }
  }
  function select(a: WhatsappAttempt) {
    setDraft({ ...empty(), attemptId:a.id,grade:a.grade||'',subject:a.subject||'Математика',goal:a.goal||'' });
    setError('');setNotice('');
  }
  function cards(items: WhatsappAttempt[]) {
    return items.map(a => <article className="trial-lead-card" key={a.id}>
      <div className="trial-lead-card__top"><strong>{a.evidence==='CLICK'?'Переход в WhatsApp':'Возможный переход (старые данные)'}</strong>
        <time>{new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}).format(new Date(a.createdAt))}</time></div>
      <p>{a.grade||'Класс не указан'} · {a.goal||'Цель не указана'}</p>
      <p>Источник: {a.source||'Не передан'}</p>
      <div className="trial-lead-actions">
        <button type="button" className="btn btn--primary" disabled={busy} onClick={()=>select(a)}>Написал, подтвердить лид</button>
        {a.decision==='PENDING' && <button type="button" className="btn btn--secondary" disabled={busy} onClick={()=>void reject(a.id)}>Не написал</button>}
      </div>
    </article>);
  }
  return <section className="trial-leads-list" aria-label="WhatsApp">
    <div className="trial-leads-heading"><div><h2>Переходы в WhatsApp ({pending.length})</h2>
      <p>Переход сам по себе не считается лидом. Подтвердите, только если получили сообщение.</p></div>
      <button type="button" className="btn" disabled={busy} onClick={()=>{setDraft(empty());setError('');setNotice('');}}>Добавить лид вручную</button>
    </div>
    {error && <div role="alert" className="trial-leads-error">{error}</div>}
    {notice && <p role="status">{notice}</p>}
    {draft && <form className="trial-lead-card" onSubmit={save}>
      <h3>{draft.attemptId?'Подтвердить сообщение':'Добавить сообщение WhatsApp вручную'}</h3>
      <label>Телефон <input type="tel" required maxLength={40} placeholder="+49..." value={draft.phone} onChange={e=>setDraft({...draft,phone:e.target.value})}/></label>
      <label>Класс <input maxLength={80} value={draft.grade} onChange={e=>setDraft({...draft,grade:e.target.value})}/></label>
      <label>Предмет <input maxLength={120} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
      <label>Цель <input maxLength={500} value={draft.goal} onChange={e=>setDraft({...draft,goal:e.target.value})}/></label>
      <label>Дата сообщения (местное время, необязательно) <input type="datetime-local" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
      <div className="trial-lead-actions"><button type="submit" className="btn btn--primary" disabled={busy}>Сохранить обычный лид</button>
        <button type="button" className="btn btn--secondary" disabled={busy} onClick={()=>setDraft(null)}>Отмена</button></div>
    </form>}
    {pending.length===0 && <p>Нет ожидающих подтверждения переходов.</p>}
    {cards(pending)}
    {rejected.length>0 && <details><summary>Не написали ({rejected.length})</summary>{cards(rejected)}</details>}
  </section>;
}
