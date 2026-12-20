import { SkeletonText } from '../../components/Skeleton';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { Homework, SessionType, Today } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

/** Student home: today's card review and today's PDF homework are separate tasks. */
export function TodayPage() {
  const { language, t } = useI18n();
  const navigate = useNavigate();
  const [today, setToday] = useState<Today | null>(null);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.study.today(), api.study.homeworks()])
      .then(([todayPayload, homeworkPayload]) => {
        setToday(todayPayload);
        setHomeworks(homeworkPayload);
      })
      .catch((e) => setError(toErrorMessage(e, t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openHomeworks = useMemo(() => {
    const todayDate = localDateString(new Date());
    return homeworks
      .filter(
        (homework) =>
          homework.hasWorksheet &&
          !homework.submitted &&
          (homework.startDate === todayDate || homework.overdue),
      )
      .sort(
        (a, b) =>
          Number(b.startDate === todayDate) - Number(a.startDate === todayDate) ||
          a.startDate.localeCompare(b.startDate) ||
          (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
      );
  }, [homeworks]);

  async function start(type: SessionType) {
    setError(null);
    setBusy(true);
    try {
      const session = await api.study.startSession(type);
      navigate(`/session/${session.id}`);
    } catch (e) {
      setError(toErrorMessage(e, t));
      setBusy(false);
    }
  }

  if (!today && error) return <p className="muted">{error}</p>;
  // While loading: the same two panels with their headings, values empty and shimmering.
  if (!today) return <div className="student-today mc-skeleton-real" role="status" aria-label={t('common.loading')}>
    <h1>{t('today.title')}</h1>
    <div className="student-today__grid">
      <section className="panel student-today__review">
        <h2>{language === 'DE' ? 'Karten heute' : language === 'UK' ? 'Картки сьогодні' : 'Карточки сегодня'}</h2>
        <div className="result__stat"><SkeletonText width={48} /></div>
        <div className="muted">{t('today.due')}</div>
        <div className="student-today__actions"><span className="btn btn--block mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}>{t('today.start')}</span></div>
        <p className="muted">{t('today.learned')}: <SkeletonText width={24} /></p>
      </section>
      <section className="panel student-today__homework">
        <h2>{language === 'DE' ? 'Hausaufgabe heute' : language === 'UK' ? 'Домашка сьогодні' : 'Домашка сегодня'}</h2>
        <div className="banner mc-skeleton" aria-hidden="true" style={{ color: 'transparent' }}>{language === 'DE' ? 'Keine offene Hausaufgabe' : language === 'UK' ? 'Невиконаної домашки немає' : 'Невыполненной домашки нет'}</div>
      </section>
    </div>
  </div>;

  const notEnoughCards = today.totalCards < today.minCardsToStart;

  return (
    <div className="student-today">
      <h1>{t('today.title')}</h1>
      {error && <div className="banner banner--error">{error}</div>}
      <div className="student-today__grid">
        <section className="panel student-today__review">
          <h2>{language === 'DE' ? 'Karten heute' : language === 'UK' ? 'Картки сьогодні' : 'Карточки сегодня'}</h2>
          <div className="result__stat">{today.dueCardCount}</div>
          <div className="muted">{t('today.due')}</div>
          <div className="student-today__actions">
            {today.inProgressSessionId && <button className="btn btn--block" type="button"
              onClick={() => navigate(`/session/${today.inProgressSessionId}`)}>{t('today.resume')}</button>}
            {notEnoughCards ? <div className="banner banner--info">{today.minCardsToStart === 1
              ? t('today.needFirstCard') : t('today.needMoreCards', { min: today.minCardsToStart })}</div> : <>
              {today.canStartScheduled ? <button className="btn btn--block" type="button" disabled={busy} onClick={() => start('SCHEDULED')}>{t('today.start')}</button>
                : !today.inProgressSessionId && <div className="banner banner--success">{t('today.nothingDue')}</div>}
              {today.canPractice && <button className="btn btn--secondary btn--block" type="button" disabled={busy} onClick={() => start('PRACTICE')}>{t('today.practice')}</button>}
            </>}
          </div>
          <p className="muted">{t('today.learned')}: {today.learnedCount}</p>
        </section>
        <section className="panel student-today__homework">
          <h2>{language === 'DE' ? 'Hausaufgabe heute' : language === 'UK' ? 'Домашка сьогодні' : 'Домашка сегодня'}</h2>
          {openHomeworks.length === 0 ? <div className="banner banner--success">{language === 'DE' ? 'Keine offene Hausaufgabe 🎉' : language === 'UK' ? 'Невиконаної домашки немає 🎉' : 'Невыполненной домашки нет 🎉'}</div> : <>
            <div className="center"><div className="result__stat">{openHomeworks.length}</div><div className="muted">{language === 'DE' ? 'Offene Hausaufgaben' : language === 'UK' ? 'Невиконаних домашніх завдань' : 'Невыполненных домашних заданий'}</div></div>
            {openHomeworks.map(homework => <Link key={homework.id} className="list-row" to={`/student/homeworks/${homework.id}/worksheet`}>
              <div><div className="list-row__title">{homework.worksheetFilename ?? (language === 'DE' ? 'PDF-Hausaufgabe' : language === 'UK' ? 'Домашка в PDF' : 'Домашка в PDF')}</div>
                <div className="muted">{homework.worksheetPageCount ? `${homework.worksheetPageCount} ${language === 'DE' ? 'Seiten' : language === 'UK' ? 'стор.' : 'стр.'}` : ''}</div></div>
              <span className={`pill ${homework.overdue ? 'pill--danger' : 'pill--pending'}`}>{homework.overdue ? (language === 'DE' ? 'Überfällig — trotzdem erledigen' : language === 'UK' ? 'Прострочено, але все одно треба зробити' : 'Просрочено — всё равно нужно сделать') : (language === 'DE' ? 'Zu erledigen' : language === 'UK' ? 'Треба зробити' : 'Нужно сделать')}</span>
            </Link>)}
          </>}
        </section>
      </div>
    </div>
  );
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
