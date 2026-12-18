import { useEffect,useMemo,useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { StudentTimeSummary } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

const minutes=(sec:number,uk=false)=>sec?Math.round(sec/60)+(uk?' хв':' мин'):'—';
export function LearningTimeAdminPage(){
  const uk=useIsUkrainian();
  const [rows,setRows]=useState<StudentTimeSummary[]>([]);
  const [days,setDays]=useState(30);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [search,setSearch]=useState('');
  useEffect(()=>{let live=true;setLoading(true);setError('');
    api.learningTime.school(days).then(v=>{if(live)setRows(v);})
      .catch(e=>{if(live)setError(String(e));}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[days]);
  const visible=useMemo(()=>rows.filter(r=>r.studentName.toLowerCase().includes(search.toLowerCase())),[rows,search]);
  const totalCards=visible.reduce((s,r)=>s+r.cardSeconds,0);
  const totalHomework=visible.reduce((s,r)=>s+r.homeworkSeconds,0);
  return <div className="stack">
    <h1>{uk?'Час навчання учнів':'Время обучения учеников'}</h1>
    <p className="muted">{uk?'Активні хвилини на картках і в PDF-домашці. Час бездіяльності та роботи поза сайтом не враховується. Історичні заняття до встановлення таймера не включено.':'Активные минуты на карточках и в PDF-домашке. Время бездействия и работы вне сайта не учитывается. Исторические занятия до установки таймера не включены.'}</p>
    <div className="row" style={{alignItems:'center',gap:12,flexWrap:'wrap'}}>
      <label className="field">{uk?'Період':'Период'} <select className="input" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>{uk?'7 днів':'7 дней'}</option><option value={30}>{uk?'30 днів':'30 дней'}</option><option value={90}>{uk?'90 днів':'90 дней'}</option></select></label>
      <label className="field">{uk?'Учень':'Ученик'} <input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder={uk?'Пошук за ім’ям':'Поиск по имени'}/></label>
    </div>
    <div className="panel row" style={{justifyContent:'space-around',flexWrap:'wrap'}}>
      <div><strong>{minutes(totalCards,uk)}</strong><div className="muted">{uk?'Картки':'Карточки'}</div></div>
      <div><strong>{minutes(totalHomework,uk)}</strong><div className="muted">Домашка</div></div>
      <div><strong>{visible.filter(r=>r.cardSeconds+r.homeworkSeconds>0).length}</strong><div className="muted">{uk?'Активних учнів':'Активных учеников'}</div></div>
    </div>
    {loading&&<p>{uk?'Завантажуємо…':'Загружаем…'}</p>}
    {error&&<div className="banner banner--error">{error}</div>}
    {!loading&&!error&&<div className="panel" style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}>
      <thead><tr><th>{uk?'Учень':'Ученик'}</th><th>{uk?'Картки':'Карточки'}</th><th>Домашка</th><th>{uk?'Усього':'Всего'}</th><th>{uk?'Днів активності':'Дней активности'}</th></tr></thead>
      <tbody>{visible.map(r=><tr key={r.studentId}><td><Link to={'/admin/learning-time/'+r.studentId}>{r.studentName}</Link></td><td>{minutes(r.cardSeconds,uk)}</td><td>{minutes(r.homeworkSeconds,uk)}</td><td>{minutes(r.cardSeconds+r.homeworkSeconds,uk)}</td><td>{r.activeDays}</td></tr>)}</tbody>
    </table></div>}
  </div>;
}
