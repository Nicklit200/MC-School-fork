import { useEffect,useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { StudentTimeReport } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
const minutes=(sec:number,uk=false)=>sec?Math.round(sec/60)+(uk?' хв':' мин'):'—';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }
export function LearningTimeStudentPage(){
 const uk=useIsUkrainian();
 const {studentId=''}=useParams();const[days,setDays]=useState(30);const[report,setReport]=useState<StudentTimeReport|null>(null);const[error,setError]=useState('');
 useEffect(()=>{let live=true;setError('');setReport(null);
   api.learningTime.student(studentId,days).then(x=>{if(live)setReport(x);}).catch(x=>{if(live)setError(String(x));});
   return()=>{live=false;};
 },[studentId,days]);
 return <div className="stack">
   <Link to="/admin/learning-time">{uk ? '← Уся статистика' : '← Вся статистика'}</Link>
   <h1>{report?.summary.studentName||(uk ? 'Час навчання' : 'Время обучения')}</h1>
   <label className="field">{uk?'Період':'Период'} <select className="input" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>{uk?'7 днів':'7 дней'}</option><option value={30}>{uk?'30 днів':'30 дней'}</option><option value={90}>{uk?'90 днів':'90 дней'}</option></select></label>
   {error&&<div className="banner banner--error">{error}</div>}
   {!report&&!error&&<p>{uk ? 'Завантажуємо…' : 'Загружаем…'}</p>}
   {report&&<><div className="panel row" style={{justifyContent:'space-around',flexWrap:'wrap'}}>
       <div><strong>{minutes(report.summary.cardSeconds,uk)}</strong><div className="muted">{uk ? 'Картки' : 'Карточки'}</div></div>
       <div><strong>{minutes(report.summary.homeworkSeconds,uk)}</strong><div className="muted">Домашка</div></div>
       <div><strong>{report.summary.activeDays}</strong><div className="muted">{uk ? 'Активних днів' : 'Активных дней'}</div></div>
     </div><h2>{uk ? 'Історія занять' : 'История занятий'}</h2>
     {report.details.length===0?<p className="muted">{uk ? 'Поки немає записаного часу.' : 'Пока нет записанного времени.'}</p>:
     <div className="panel" style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}>
       <thead><tr><th>Тип</th><th>{uk ? 'Завдання' : 'Задание'}</th><th>{uk ? 'Час' : 'Время'}</th><th>{uk ? 'Остання активність' : 'Последняя активность'}</th><th>Завершено</th></tr></thead>
       <tbody>{report.details.map(d=><tr key={d.kind+d.referenceId}>
       <td>{d.kind==='CARDS'?(uk ? 'Картки' : 'Карточки'):'Домашка'}</td><td>{d.label}</td><td>{minutes(d.seconds,uk)}</td><td>{d.lastActivityAt?new Date(d.lastActivityAt).toLocaleString(uk?'uk-UA':'ru-RU'):'—'}</td><td>{d.completedAt?(uk ? 'Так' : 'Да'):(uk ? 'Ні' : 'Нет')}</td>
       </tr>)}</tbody>
     </table></div>}
   </>}
 </div>;
}
