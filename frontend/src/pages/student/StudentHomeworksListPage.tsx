import { SkeletonText, rememberedCount, rememberCount } from '../../components/Skeleton';
import { useOptionalUser } from '../../auth/AuthContext';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Homework, HomeworkCheckResult } from '../../api/types';
import { HomeworkResult } from '../../components/HomeworkResult';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

export function StudentHomeworksListPage() {
  const { language, t } = useI18n();
  const [items, setItems] = useState<Homework[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, HomeworkCheckResult>>({});
  // The results are an extra: without them the page works as before.
  useEffect(() => { api.study.homeworkResults().then(value => setResults(value ?? {})).catch(() => {}); }, []);

  useEffect(() => {
    api.study
      .homeworks()
      .then(setItems)
      .catch((e) => setError(toErrorMessage(e, t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userId = useOptionalUser()?.id;
  const expected = rememberedCount('pupilHomeworks', userId);
  const today = localDateString(new Date());
  const homeworks = useMemo(
    () => (items ?? [])
      .filter((item) => item.hasWorksheet && (item.startDate === today || item.overdue))
      .sort((a, b) => Number(b.startDate === today) - Number(a.startDate === today)
        || a.startDate.localeCompare(b.startDate)
        || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')),
    [items, today],
  );

  // The latest ten: what matters until the next lessons.
  const checked = useMemo(() => (items ?? []).filter(item => item.submitted && results[item.id])
    .sort((a, b) => b.startDate.localeCompare(a.startDate)).slice(0, 10), [items, results]);
  useEffect(() => { if (items) rememberCount('pupilHomeworks', userId, homeworks.length); }, [items, homeworks.length, userId]);
  if (error) return <div className="banner banner--error">{error}</div>;
  // While loading: the title and as many rows as there were last time; with none, the line of the empty list.
  if (!items) return <div className="mc-skeleton-real" role="status" aria-label={t('common.loading')}>
    <h1>{language === 'DE' ? 'Hausaufgaben' : language === 'UK' ? 'Домашні завдання' : 'Домашние задания'}</h1>
    {expected === 0 ? <p className="muted"><SkeletonText width={220} /></p> : <div className="panel stack">
      {Array.from({ length: expected }).map((_, i) => <div key={i} className="list-row">
        <div><div className="list-row__title"><SkeletonText width={110} /></div><div className="muted"><SkeletonText width={190} /></div></div>
        <span className="pill mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}>{language === 'DE' ? 'Heute bis 19:00' : language === 'UK' ? 'Здати сьогодні до 19:00' : 'Сдать сегодня до 19:00'}</span>
      </div>)}
    </div>}
  </div>;

  return (
    <div>
      <h1>{language === 'DE' ? 'Hausaufgaben' : language === 'UK' ? 'Домашні завдання' : 'Домашние задания'}</h1>
      {homeworks.length === 0 ? (
        <p className="muted">
          {language === 'DE' ? 'Es gibt keine offenen Hausaufgaben.' : language === 'UK' ? 'Немає невиконаної домашки.' : 'Нет невыполненной домашки.'}
        </p>
      ) : (
        <div className="panel stack">
          {homeworks.map((homework) => (
            <Link
              key={homework.id}
              className="list-row"
              to={`/student/homeworks/${homework.id}/worksheet`}
              style={{ textDecoration: 'none' }}
            >
              <div>
                <div className="list-row__title">{formatDate(homework.startDate, language)}</div>
                <div className="muted">
                  {homework.worksheetFilename ?? (language === 'DE' ? 'PDF-Hausaufgabe' : language === 'UK' ? 'Домашка в PDF' : 'Домашка в PDF')}
                  {homework.worksheetPageCount
                    ? ` · ${homework.worksheetPageCount} ${language === 'DE' ? 'Seiten' : language === 'UK' ? 'стор.' : 'стр.'}`
                    : ''}
                </div>
              </div>
              <span className={`pill ${homework.overdue ? 'pill--danger' : homework.submitted ? 'pill--learned' : 'pill--active'}`}>
                {homework.overdue
                  ? (language === 'DE' ? 'Überfällig — trotzdem erledigen' : language === 'UK' ? 'Прострочено, але все одно треба здати' : 'Просрочено — всё равно нужно сдать')
                  : homework.submitted
                    ? (language === 'DE' ? 'Abgegeben' : language === 'UK' ? 'Здано' : 'Сдано')
                    : (language === 'DE' ? 'Heute bis 19:00' : language === 'UK' ? 'Здати сьогодні до 19:00' : 'Сдать сегодня до 19:00')}
              </span>
            </Link>
          ))}
        </div>
      )}
      {checked.length > 0 && <section aria-labelledby="homework-results">
        <h2 id="homework-results">{language === 'DE' ? 'Geprüfte Hausaufgaben' : language === 'UK' ? 'Перевірена домашка' : 'Проверенная домашка'}</h2>
        <div className="panel">{checked.map(item => <div key={item.id} className="homework-results__item">
          <div className="list-row__title">{formatDate(item.startDate, language)}</div>
          <HomeworkResult homeworkId={item.id} check={results[item.id]} language={language} own />
        </div>)}</div>
      </section>}
    </div>
  );
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(date: string, language: 'DE' | 'RU' | 'UK') {
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`));
}
