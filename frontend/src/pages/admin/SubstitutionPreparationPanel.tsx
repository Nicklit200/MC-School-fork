import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import type { GroupLesson, SubstitutionPreparation, TeacherAssignmentOption } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function SubstitutionPreparationPanel({owner, lesson}: {owner: string; lesson: GroupLesson}) {
  const uk = useIsUkrainian();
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
    }).catch(() => { if (active) setError((uk ? 'Не вдалося завантажити дані заміни.' : 'Не удалось загрузить данные замены.')); });
    return () => {active = false;};
  },[owner, lesson.eventId]);

  async function save(revoke: boolean) {
    if (!ready || busy) return;
    if (!window.confirm(revoke ? (uk ? 'Скасувати заміну й повернути урок початковому вчителю?' : 'Отменить замену и вернуть урок исходному преподавателю?') :
        (uk ? 'Передати цей урок вибраному вчителю? Час, учні, дошки та матеріали збережуться. Інші уроки не зміняться.' : 'Передать этот урок выбранному преподавателю? Время, ученики, доски и материалы сохранятся. Остальные уроки не изменятся.'))) return;
    setBusy(true);setError('');
    try {
      if (revoke) await api.substitutionPreparation.revoke(owner,lesson.eventId);
      else await api.substitutionPreparation.grant(owner,lesson.eventId,selected);
      const grant = await api.substitutionPreparation.get(owner,lesson.eventId);
      setCurrent(grant);
      setSelected(grant?.substituteTeacherId ?? '');
    } catch (e) {setError(e instanceof Error ? e.message : (uk ? 'Не вдалося змінити заміну.' : 'Не удалось изменить замену.'));}
    finally {setBusy(false);}
  }
  return <section className="panel stack">
    <h2>{uk ? 'Заміна вчителя на один урок' : 'Замена преподавателя на один урок'}</h2>
    <p className="muted">{uk ? 'Оберіть, хто проведе саме цей урок. Учні залишаються у свого постійного вчителя. Вчитель на заміні отримає тимчасовий доступ до історії та транскрипцій.' : 'Выберите, кто проведёт именно этот урок. Ученики остаются у своего постоянного преподавателя. Замещающий преподаватель получит временный доступ к истории и транскрипциям.'}</p>
    {current && <p>{uk ? 'Урок передано: ' : 'Урок передан: '}<strong>{current.substituteName}</strong> ({current.pupils.map(p=>p.name).join(', ')}). До {new Date(current.expiresAt).toLocaleString(uk ? 'uk-UA' : 'ru-RU',{timeZone:'Europe/Berlin'})}.</p>}
    {error && <div role="alert" className="banner banner--error">{error}</div>}
    <label>{uk ? 'Вчитель' : 'Преподаватель'}
      <select value={selected} onChange={e=>setSelected(e.target.value)} disabled={!ready || busy}>
        <option value="">{uk ? 'Оберіть вчителя' : 'Выберите преподавателя'}</option>
        {teachers.map(t=><option key={t.id} value={t.id}>{t.fullName}</option>)}
      </select>
    </label>
    <div className="row" style={{flexWrap:'wrap'}}>
      <button type="button" className="btn" disabled={!ready || busy || !selected || selected===current?.substituteTeacherId || Date.parse(lesson.startsAt)<=Date.now()} onClick={()=>void save(false)}>{uk ? 'Передати урок' : 'Передать урок'}</button>
      {current && <button className="btn btn--ghost" disabled={busy || !ready || current.classStatus !== "SCHEDULED"} onClick={()=>void save(true)}>{uk ? 'Скасувати заміну' : 'Отменить замену'}</button>}
    </div>
  </section>;
}
