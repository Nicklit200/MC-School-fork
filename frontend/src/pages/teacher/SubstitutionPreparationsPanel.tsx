import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { onlineClassesApi } from '../../api/onlineClasses';
import { lessonPreparationApi } from '../../api/lessonPreparation';
import type { SubstitutionPreparation, StudentLessonHistoryItem } from '../../api/types';
import { TeacherIcon } from '../../components/TeacherIcon';

// These assignments are displayed in the ordinary calendar, not a second list.
export function useSubstitutionPreparations() {
  const [outgoing,setOutgoing] = useState<SubstitutionPreparation[]>([]);
  const [incoming,setIncoming] = useState<SubstitutionPreparation[]>([]);
  useEffect(()=>{
    let active=true;
    const load=()=>api.substitutionPreparation.list().then(data=>{if(active)setIncoming(data);}).catch(()=>{if(active)setIncoming([]);});
    const loadOutgoing=()=>api.substitutionPreparation.outgoing().then(data=>{if(active)setOutgoing(data);}).catch(()=>{});
    void load();void loadOutgoing();
    window.addEventListener('focus',load);window.addEventListener('focus',loadOutgoing);
    return ()=>{active=false;window.removeEventListener('focus',load);window.removeEventListener('focus',loadOutgoing);};
  },[]);
  return {incoming,outgoing};
}

export function SubstitutionLessonCard({item,de,expanded,onToggle,startTime,endTime}: {
  item:SubstitutionPreparation;de:boolean;expanded:boolean;onToggle:()=>void;startTime:string;endTime:string;
}) {
  const navigate = useNavigate();
  const optionsId = 'lesson-options-' + item.eventId;
  return <article className="lesson-agenda-card lesson-agenda-card--substitution">
    <div className="lesson-agenda-card__row">
      <Link className="lesson-agenda-card__link" to={'/teacher/lessons/'+encodeURIComponent(item.eventId)+'?substitution=1'} aria-label={(de?'Unterricht öffnen: ':'Открыть урок: ')+item.title}>
        <div className="lesson-agenda-card__when"><strong>{startTime}</strong><span>{endTime}</span></div>
        <div className="lesson-agenda-card__info"><h3>{item.title}</h3><p>{item.pupils.map(pupil=>pupil.name).join(' · ')}</p></div>
        <span className="lesson-row-readiness"><span className="lesson-substitution-label">{de?'Vertretung':'Замена'}</span></span>
        <TeacherIcon name="chevronRight"/>
      </Link>
      <button className="teacher-icon-button lesson-row-menu" type="button" aria-label={(de?'Unterrichtseinstellungen: ':'Настройки урока: ')+item.title} aria-expanded={expanded} aria-controls={optionsId} onClick={onToggle}>⋯</button>
    </div>
    {expanded && <div id={optionsId} className="lesson-agenda-card__options stack">
      <Link className="btn btn--secondary" to={'/teacher/lessons/'+encodeURIComponent(item.eventId)+'?substitution=1'}>{de?'Unterricht vorbereiten':'Открыть подготовку урока'}</Link>
      <PrepareRoom item={item} de={de} open={id=>navigate('/online-classes/'+encodeURIComponent(id))}/>
      {item.pupils.map(pupil=><SubstitutionPupilHistory key={pupil.studentId} pupil={pupil} de={de}/>)}
      <p className="muted">{de?'Frag ChatGPT mit verbundenem Mindcrafti-Connector (MCH3) nach der Unterrichtshistorie dieser Schüler.':'Для вопросов по всей истории и подготовки урока открой ChatGPT с подключённым Mindcrafti (MCH3) и попроси прочитать историю этих учеников.'}</p>
    </div>}
  </article>;
}
export function SubstitutionPupilHistory({pupil,de}:{pupil:SubstitutionPreparation['pupils'][number];de:boolean}) {
  const [history,setHistory] = useState<StudentLessonHistoryItem[] | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  async function open() {
    setBusy(true);setError(false);setHistory(null);
    try {setHistory(await api.students.lessonHistory(pupil.studentId));}
    catch {setError(true);}
    finally {setBusy(false);}
  }
  return <div className="stack" style={{borderTop:'1px solid var(--border, #ddd)',paddingTop:10}}>
    <div className="lesson-substitution-pupil"><strong>{pupil.name}</strong><button className="btn btn--ghost" disabled={busy} onClick={()=>void open()}>{de?'Unterrichtshistorie anzeigen':'Показать историю уроков'}</button></div>
    {error && <p role="alert">{de?'Zugriff nicht verfügbar.':'История недоступна. Возможно, доступ отозван.'}</p>}
    {history && (history.length ? <ul>{history.map(row=><li key={row.sourceTeacherId+':'+row.eventId}>
      <Link to={`/teacher/students/${encodeURIComponent(pupil.studentId)}/lesson-history/${encodeURIComponent(row.sourceTeacherId)}/${encodeURIComponent(row.eventId)}?substitution=1`}>{new Date(row.startsAt).toLocaleDateString(de?'de-DE':'ru-RU',{timeZone:'Europe/Berlin'})} · {row.title}{row.hasTranscript ? (de?' · Transkript':' · Транскрипция') : ''}</Link>
    </li>)}</ul> : <p>{de?'Keine gespeicherten Stunden.':'Нет сохранённых уроков.'}</p>)}
  </div>;
}

function PrepareRoom({item,de,open}:{item:SubstitutionPreparation;de:boolean;open:(id:string)=>void}) {
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function start() {
    setBusy(true);setMessage('');
    try {
      if(item.classStatus==='SCHEDULED') await onlineClassesApi.start(item.classId);
      open(item.classId);
    } catch(e) {setMessage(e instanceof Error?e.message:String(e));}
    finally {setBusy(false);}
  }
  async function upload(file: File) {
    setBusy(true);setMessage('');
    try {
      await lessonPreparationApi.appendWorkbook(item.eventId,file);
      setMessage(de?'Arbeitsblatt hinzugefügt.':'Рабочий лист добавлен к уроку.');
    } catch(e) {setMessage(e instanceof Error?e.message:String(e));}
    finally {setBusy(false);}
  }
  return <div className="stack">
    {['SCHEDULED','LOBBY_OPEN','LIVE'].includes(item.classStatus) && <button className="btn" disabled={busy} onClick={()=>void start()}>{de?'Unterricht öffnen':'Открыть онлайн-урок'}</button>}
    {item.classStatus==='SCHEDULED' && <label>{de?'PDF zum Unterricht hinzufügen':'Добавить PDF к уроку'}<input type="file" accept="application/pdf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value='';}}/></label>}
    {message && <p role="status">{message}</p>}
  </div>;
}
