import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { adminKolinUsageApi, type AdminKolinUsageLesson, type KolinPageUsageResponse } from '../../api/kolin';

const money = (value: number | null, complete: boolean, uk = false) =>
  value == null ? (uk ? 'Невідомо' : 'Неизвестно') : (complete ? '' : '≥ ') + '$' + value.toFixed(4);
const lessonDate = (value: string, uk = false) => new Date(value).toLocaleString(uk ? 'uk-UA' : 'ru-RU', {
  timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short',
});
const keyFor = (row: AdminKolinUsageLesson) => row.classId + ':' + row.teacherId;
const cell = { padding: '8px 10px', textAlign: 'left' as const, verticalAlign: 'top' as const };

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function AdminKolinUsagePage() {
  const uk = useIsUkrainian();
  const [days, setDays] = useState(30);
  const [refresh, setRefresh] = useState(0);
  const [lessons, setLessons] = useState<AdminKolinUsageLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<AdminKolinUsageLesson>();
  const [detail, setDetail] = useState<KolinPageUsageResponse>();
  const [detailError, setDetailError] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false); setLessons([]);
    adminKolinUsageApi.lessons(days).then(rows => {
      if (active) setLessons(rows);
    }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, refresh]);
  useEffect(() => {
    let active = true;
    setDetail(undefined); setDetailError(false);
    if (selected) adminKolinUsageApi.detail(selected.classId, selected.teacherId).then(data => {
      if (active) setDetail(data);
    }).catch(() => { if (active) setDetailError(true); });
    return () => { active = false; };
  }, [selected, refresh]);
  const groups = new Map<string, KolinPageUsageResponse['pages']>();
  for (const page of detail?.pages ?? []) {
    const pages = groups.get(page.studentId) ?? [];
    pages.push(page); groups.set(page.studentId, pages);
  }
  const total = (rows: { costUsd: number | null; costComplete: boolean }[]) => {
    const values = rows.map(row => row.costUsd).filter((value): value is number => value !== null);
    return money(values.length ? values.reduce((a,b) => a+b,0) : null, rows.every(row => row.costComplete), uk);
  };
  return <div className="stack">
    <h1>Статистика Kolyn</h1>
    <p className="muted">{uk ? 'Внутрішній облік перевірок зошитів. Лише адміністрація. Не включає чат, домашні завдання та інші функції. Невідома вартість не вважається нульовою.' : 'Внутренний учёт проверок тетрадей. Только администрация. Не включает чат, домашние задания и другие функции. Неизвестная стоимость не считается нулевой.'}</p>
    <div className="row" style={{ alignItems:'center', flexWrap:'wrap', gap:12 }}>
      <label className="field">{uk ? 'Період' : 'Период'} <select className="input" value={days} onChange={e=>{setDays(Number(e.target.value));setSelected(undefined);setDetail(undefined);}}>
        <option value={7}>{uk ? '7 днів' : '7 дней'}</option><option value={30}>{uk ? '30 днів' : '30 дней'}</option><option value={90}>{uk ? '90 днів' : '90 дней'}</option><option value={365}>{uk ? '365 днів' : '365 дней'}</option>
      </select></label>
      <button type="button" className="btn" onClick={()=>setRefresh(n=>n+1)}>{uk ? 'Оновити' : 'Обновить'}</button>
    </div>
    {loading && <p>{uk ? 'Завантаження…' : 'Загрузка…'}</p>}
    {error && <p role="alert">{uk ? 'Не вдалося завантажити статистику.' : 'Не удалось загрузить статистику.'}</p>}
    {!loading && !error && !lessons.length && <p>{uk ? 'За вибраний період немає врахованих перевірок.' : 'За выбранный период нет учтённых проверок.'}</p>}
    {!loading && !error && lessons.length>0 && <>
      <div className="panel row" style={{ flexWrap:'wrap', gap:24 }}>
        <div><strong>{lessons.length}</strong><div className="muted">{uk ? 'Уроків у таблиці' : 'Уроков в таблице'}</div></div>
        <div><strong>{lessons.reduce((n,row)=>n+row.aiRequests,0)}</strong><div className="muted">{uk ? 'Виклики ШІ' : 'Вызовы ИИ'}</div></div>
        <div><strong>{lessons.reduce((n,row)=>n+row.cacheHits,0)}</strong><div className="muted">{uk ? 'Кеш' : 'Кэш'}</div></div>
        <div><strong>{total(lessons)}</strong><div className="muted">{uk ? 'Врахована вартість' : 'Учтённая стоимость'}</div></div>
      </div>
      <p className="muted">{uk ? 'Останні 500 уроків із врахованими перевірками за вибраний період. Натисніть на урок, щоб побачити деталі.' : 'Последние 500 уроков с учтёнными проверками за выбранный период. Нажмите на урок для детализации.'}</p>
      <div className="panel" style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>
          {(uk ? ['Урок / викладач','Запити','Ревізії','Виклики ШІ','Відповіді ШІ','Кеш','Токени','Вартість'] : ['Урок / преподаватель','Запросы','Ревизии',(uk ? 'Виклики ШІ' : 'Вызовы ИИ'),'Ответы ИИ',(uk ? 'Кеш' : 'Кэш'),'Токены','Стоимость']).map(label=><th key={label} style={cell}>{label}</th>)}
        </tr></thead><tbody>{lessons.map(row=><tr key={keyFor(row)}>
          <td style={cell}><button type="button" className="btn" aria-pressed={selected ? keyFor(selected)===keyFor(row) : false}
            onClick={()=>{setDetail(undefined);setSelected({...row});}}>{row.title} · {lessonDate(row.scheduledStartAt, uk)}</button><div className="muted">{row.teacherName}</div></td>
          <td style={cell}>{row.checks}</td><td style={cell}>{row.uniqueRevisions}</td><td style={cell}>{row.aiRequests}</td>
          <td style={cell}>{row.aiResponses}</td><td style={cell}>{row.cacheHits}</td><td style={cell}>{row.inputTokens+row.outputTokens}</td>
          <td style={cell}>{money(row.costUsd,row.costComplete,uk)}</td>
        </tr>)}</tbody></table>
      </div>
    </>}
    {selected && <section className="panel stack" aria-label={uk ? 'Деталізація уроку' : 'Детализация урока'}>
      <h2>{selected.title} · {selected.teacherName}</h2>
      {detailError ? <p role="alert">{uk ? 'Не вдалося завантажити деталізацію.' : 'Не удалось загрузить детализацию.'}</p> : !detail ? <p>{uk ? 'Завантаження…' : 'Загрузка…'}</p> : <>
        <p>{uk
          ? <>Усього: {detail.totals.checks} запитів, {detail.totals.uniqueRevisions} ревізій, {detail.totals.aiRequests} викликів ШІ, {detail.totals.aiResponses} відповідей ШІ, {detail.totals.cacheHits} з кешу. Вартість: {money(detail.totals.costUsd,detail.totals.costComplete,uk)}.</>
          : <>Всего: {detail.totals.checks} запросов, {detail.totals.uniqueRevisions} ревизий, {detail.totals.aiRequests} вызовов ИИ, {detail.totals.aiResponses} ответов ИИ, {detail.totals.cacheHits} из кэша. Стоимость: {money(detail.totals.costUsd,detail.totals.costComplete)}.</>}</p>
        {Array.from(groups.entries()).map(([id,pages])=><section key={id} className="stack">
          <h3>{pages[0].studentName} · {total(pages)}</h3>
          <p className="muted">{uk ? 'Запити: ' : 'Запросы: '}{pages.reduce((n,p)=>n+p.checks,0)}{uk ? ' · Виклики ШІ: ' : ' · Вызовы ИИ: '}{pages.reduce((n,p)=>n+p.aiRequests,0)}{uk ? ' · Кеш: ' : ' · Кэш: '}{pages.reduce((n,p)=>n+p.cacheHits,0)}</p>
          <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>
            {(uk ? ['Аркуш','Запити','Ревізії','Виклики ШІ','Відповіді ШІ','Кеш','Токени','Вартість'] : ['Лист','Запросы','Ревизии',(uk ? 'Виклики ШІ' : 'Вызовы ИИ'),'Ответы ИИ',(uk ? 'Кеш' : 'Кэш'),'Токены','Стоимость']).map(label=><th key={label} style={cell}>{label}</th>)}
          </tr></thead><tbody>{pages.map(page=><tr key={page.boardId+':'+page.pageNumber}>
            <td style={cell}>{page.pageNumber}</td><td style={cell}>{page.checks}</td><td style={cell}>{page.uniqueRevisions}</td>
            <td style={cell}>{page.aiRequests}</td><td style={cell}>{page.aiResponses}</td><td style={cell}>{page.cacheHits}</td>
            <td style={cell}>{page.inputTokens+page.outputTokens}</td><td style={cell}>{money(page.costUsd,page.costComplete,uk)}</td>
          </tr>)}</tbody></table></div>
        </section>)}
      </>}
    </section>}
  </div>;
}
