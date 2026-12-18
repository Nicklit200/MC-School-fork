import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { onlineClassesApi, type PostLessonHomeworkReview } from '../../api/onlineClasses';
import './post-lesson-homework-review.css';
import { PostLessonHomeworkPdfCanvas } from './PostLessonHomeworkPdfCanvas';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

/** Errors are stored in Russian and shown in Ukrainian on screen when needed. */
const ERROR_UK: Record<string, string> = {
  'Не удалось загрузить отчёт. Проверьте доступ к уроку.': 'Не вдалося завантажити звіт. Перевірте доступ до уроку.',
  'Не удалось открыть PDF. Повторите попытку.': 'Не вдалося відкрити PDF. Спробуйте ще раз.',
  'Не удалось обновить отчёт.': 'Не вдалося оновити звіт.',
};

export function PostLessonHomeworkReviewPage() {
  const { classId = '' } = useParams();
  const uk = useIsUkrainian();
  const shownError = (text: string) => uk ? ERROR_UK[text] ?? text : text;
  const [report, setReport] = useState<PostLessonHomeworkReview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState('');
  const [day, setDay] = useState(1);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfKey, setPdfKey] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const cached = useRef(new Map<string, { url: string; blob: Blob }>());

  useEffect(() => {
    let active = true;
    setLoading(true); setReport(null); setError('');
    void onlineClassesApi.postLessonHomeworkReview(classId)
      .then(data => {
        if (!active) return;
        setReport(data);
        if (data.documents.length) {
          setStudentId(data.documents[0].studentId);
          setDay(data.documents[0].day);
        }
      })
      .catch(() => { if (active) setError('Не удалось загрузить отчёт. Проверьте доступ к уроку.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId]);

  useEffect(() => {
    const localCache = cached.current;
    return () => { localCache.forEach(entry => URL.revokeObjectURL(entry.url)); localCache.clear(); };
  }, [classId]);

  const students = useMemo(() => Array.from(new Map((report?.documents ?? [])
    .map(item => [item.studentId, item.studentName])).entries()), [report]);
  const documents = useMemo(() => (report?.documents ?? []).filter(item => item.studentId === studentId)
    .sort((a, b) => a.day - b.day), [report, studentId]);
  const current = documents.find(item => item.day === day) ?? null;
  const cacheKey = [classId, studentId, day, 'student'].join(':');

  useEffect(() => {
    if (!current) { setPdfUrl(''); setPdfBlob(null); setPdfKey(''); return; }
    let active = true;
    const saved = cached.current.get(cacheKey);
    setPdfUrl(saved?.url ?? '');
    setPdfBlob(saved?.blob ?? null);
    setPdfKey(saved ? cacheKey : '');
    setPdfError('');
    if (saved) { setPdfLoading(false); return; }
    setPdfLoading(true);
    void onlineClassesApi.postLessonHomeworkReviewPdf(classId, studentId, day, 'student')
      .then(blob => {
        if (!active) return;
        const url = URL.createObjectURL(blob);
        cached.current.set(cacheKey, { url, blob });
        setPdfUrl(url);
        setPdfBlob(blob);
        setPdfKey(cacheKey);
      })
      .catch(() => { if (active) setPdfError('Не удалось открыть PDF. Повторите попытку.'); })
      .finally(() => { if (active) setPdfLoading(false); });
    return () => { active = false; };
  }, [classId, studentId, day, cacheKey, current]);

  function changeStudent(next: string) {
    setStudentId(next);
    const first = report?.documents.find(doc => doc.studentId === next);
    setDay(first?.day ?? 1);
  }

  const visiblePdfUrl = pdfKey === cacheKey ? pdfUrl : '';
  const visiblePdfBlob = pdfKey === cacheKey ? pdfBlob : null;
  const selectedIndex = documents.findIndex(doc => doc.day === day);
  const back = () => { if (selectedIndex > 0) setDay(documents[selectedIndex - 1].day); };
  const forward = () => { if (selectedIndex >= 0 && selectedIndex < documents.length - 1) setDay(documents[selectedIndex + 1].day); };
  return (
    <div className="post-review">
      <header className="post-review-header">
        <div>
          <div className="post-review-brand">MINDCRAFTI SCHOOL · {uk ? 'ПЕРЕВІРКА ДОМАШНЬОГО ЗАВДАННЯ' : 'ПРОВЕРКА ДОМАШКИ'}</div>
          <h1>{report?.lessonTitle || (uk ? 'Домашня робота після уроку' : 'Домашняя работа после урока')}</h1>
          {report && <p>{report.state === 'PUBLISHED' ? (uk ? 'Домашнє завдання призначено' : 'Домашка назначена') : report.state === 'FAILED' ? (uk ? 'Генерацію перервано' : 'Генерация прервалась') : (uk ? 'Створюються документи' : 'Создаются документы')} · {report.generatedFiles} / {report.expectedFiles} PDF</p>}
        </div>
        <div className="post-review-header-actions">
          {report && <button type="button" className="btn btn--secondary" onClick={() => {
            setLoading(true);
            void onlineClassesApi.postLessonHomeworkReview(classId).then(setReport)
              .catch(() => setError('Не удалось обновить отчёт.')).finally(() => setLoading(false));
          }}>{uk ? 'Оновити' : 'Обновить'}</button>}
          <Link className="btn" to="/teacher/lessons">{uk ? 'До уроків' : 'К урокам'}</Link>
        </div>
      </header>
      {loading && !report && <div role="status" className="post-review-message">{uk ? 'Завантажуємо домашнє завдання…' : 'Загружаем домашку…'}</div>}
      {error && <div role="alert" className="post-review-message">{shownError(error)}</div>}
      {report && <>
        <div className="post-review-toolbar">
          <label>{uk ? 'Учень' : 'Ученик'}
            <select value={studentId} onChange={e => changeStudent(e.target.value)}>
              {students.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <div className="post-review-days" role="group" aria-label={uk ? 'День домашнього завдання' : 'День домашки'}>
            {documents.map(doc => <button type="button" key={doc.day} aria-pressed={day === doc.day}
              className={day === doc.day ? 'post-review-day active' : 'post-review-day'} onClick={() => setDay(doc.day)}>
                День {doc.day}
              </button>)}
          </div>
        </div>
        {current ? <div className="post-review-grid">
          <aside className="post-review-summary">
            <div className="post-review-eyebrow">День {current.day} · {new Date(current.date + 'T12:00:00').toLocaleDateString(uk ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'long' })}</div>
            <h2>{current.summary?.topic || (uk ? 'Завдання на день' : 'Задания на день')}</h2>
            {current.summary?.subtitle && <p>{current.summary.subtitle}</p>}
            <h3>{uk ? 'Які завдання?' : 'Какие задания?'}</h3>
            {current.summary?.tasks?.length ? <ol>
              {current.summary.tasks.map((task, index) => <li key={index}>
                <strong>{task.title}</strong>
                {task.description && <p>{task.description}</p>}
                {task.expression && <code>{task.expression}</code>}
              </li>)}
            </ol> : <p>{uk ? 'Короткий опис для цього документа ще недоступний. Відкрийте PDF праворуч.' : 'Краткое описание для этого документа ещё недоступно. Откройте PDF справа.'}</p>}
            <h3>{uk ? 'Чому саме вони?' : 'Почему именно они?'}</h3>
            <p>{current.summary?.why || (uk ? 'Завдання дібрано за матеріалами уроку. Додаткове пояснення для цього документа не збережено.' : 'Задания подобраны по материалам урока. Дополнительное объяснение для этого документа не сохранено.')}</p>
            <p className="post-review-caption">{uk ? 'Опис відображає теми та вказівки вчителя, а не ймовірні помилки учня.' : 'Описание отражает темы и указания преподавателя, а не предполагаемые ошибки ученика.'}</p>
          </aside>
          <section className="post-review-document">
            <div className="post-review-document-bar">
              <strong>{uk ? 'Завдання' : 'Задания'}</strong>
              {visiblePdfUrl && <div className="post-review-pdf-file-actions">
                <a className="btn btn--secondary" href={visiblePdfUrl} target="_blank" rel="noopener noreferrer">{uk ? 'Відкрити окремо' : 'Открыть отдельно'}</a>
                <a className="btn btn--secondary" download={'Mindcrafti_Hausaufgaben_' + current.date + '.pdf'} href={visiblePdfUrl}>{uk ? 'Завантажити PDF' : 'Скачать PDF'}</a>
              </div>}
            </div>
            {pdfLoading && !visiblePdfBlob ? <div className="post-review-message" role="status">{uk ? 'Завантажуємо PDF…' : 'Загружаем PDF…'}</div>
              : pdfError ? <div role="alert" className="post-review-message">{shownError(pdfError)}</div>
              : visiblePdfBlob ? <PostLessonHomeworkPdfCanvas key={cacheKey} blob={visiblePdfBlob} />
              : <div className="post-review-message">{uk ? 'PDF поки недоступний.' : 'PDF пока недоступен.'}</div>}
            <div className="post-review-pagination">
              <button type="button" className="btn btn--secondary" onClick={back} disabled={selectedIndex <= 0}>{uk ? '← Попередній день' : '← Предыдущий день'}</button>
              <span>День {day} {uk ? 'з' : 'из'} {report.days}</span>
              <button type="button" className="btn btn--secondary" onClick={forward} disabled={selectedIndex < 0 || selectedIndex >= documents.length - 1}>{uk ? 'Наступний день →' : 'Следующий день →'}</button>
            </div>
          </section>
        </div> : <div className="post-review-message">
          {uk ? 'Поки немає збережених PDF. Якщо генерація завершилася помилкою, відкрийте урок і повторіть її.' : 'Пока нет сохранённых PDF. Если генерация завершилась ошибкой, откройте урок и повторите её.'}
        </div>}
      </>}
    </div>
  );
}
