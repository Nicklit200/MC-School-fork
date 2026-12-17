import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import type { GroupLesson, SubstitutionPreparation, TeacherAssignmentOption } from '../../api/types';

export function SubstitutionPreparationPanel({owner, lesson}: {owner: string; lesson: GroupLesson}) {
  const [teachers, setTeachers] = useState<TeacherAssignmentOption[]>([]);
  const [current, setCurrent] = useState<SubstitutionPreparation | null>(null);
  const [selected, setSelected] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true;
    setReady(false);
    Promise.all([api.adminAccounts.teacherOptions(),api.substitutionPreparation.get(owner,lesson.eventId)]).then(([options, grant]) => {
      if (!active) return;
      setTeachers(options.filter(item => item.id !== owner && !item.archived && item.status === 'ACTIVE'));
      setCurrent(grant);
      setSelected(grant?.substituteTeacherId ?? '');
      setReady(true);
    }).catch(() => { if (active) setError('Не удалось загрузить данные замены.'); });
    return () => {active = false;};
  },[owner, lesson.eventId]);

  async function save(revoke: boolean) {
    if (!ready || busy) return;
    if (!window.confirm(revoke ? 'Отменить замену и вернуть урок исходному преподавателю?' :
        'Передать этот урок выбранному преподавателю? Время, ученики, доски и материалы сохранятся. Остальные уроки не изменятся.')) return;
    setBusy(true);setError('');
    try {
      if (revoke) await api.substitutionPreparation.revoke(owner,lesson.eventId);
      else await api.substitutionPreparation.grant(owner,lesson.eventId,selected);
      const grant = await api.substitutionPreparation.get(owner,lesson.eventId);
      setCurrent(grant);
      setSelected(grant?.substituteTeacherId ?? '');
    } catch (e) {setError(e instanceof Error ? e.message : 'Не удалось изменить замену.');}
    finally {setBusy(false);}
  }
  return <section className="panel stack">
    <h2>Замена преподавателя на один урок</h2>
    <p className="muted">Выберите, кто проведёт именно этот урок. Ученики остаются у своего постоянного преподавателя. Замещающий преподаватель получит временный доступ к истории и транскрипциям.</p>
    {current && <p>Урок передан: <strong>{current.substituteName}</strong> ({current.pupils.map(p=>p.name).join(', ')}). До {new Date(current.expiresAt).toLocaleString('ru-RU',{timeZone:'Europe/Berlin'})}.</p>}
    {error && <div role="alert" className="banner banner--error">{error}</div>}
    <label>Преподаватель
      <select value={selected} onChange={e=>setSelected(e.target.value)} disabled={!ready || busy}>
        <option value="">Выберите преподавателя</option>
        {teachers.map(t=><option key={t.id} value={t.id}>{t.fullName}</option>)}
      </select>
    </label>
    <div className="row" style={{flexWrap:'wrap'}}>
      <button type="button" className="btn" disabled={!ready || busy || !selected || selected===current?.substituteTeacherId || Date.parse(lesson.startsAt)<=Date.now()} onClick={()=>void save(false)}>Передать урок</button>
      {current && <button className="btn btn--ghost" disabled={busy || !ready || current.classStatus !== "SCHEDULED"} onClick={()=>void save(true)}>Отменить замену</button>}
    </div>
  </section>;
}
