import { SkeletonText } from '../../components/Skeleton';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Card, Homework } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';

/** Student view of one homework: PDF worksheet plus flashcard practice. */
export function StudentHomeworkDetailPage() {
  const { homeworkId = '' } = useParams();
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const homework = useMemo(
    () => homeworks.find((item) => item.id === homeworkId) ?? null,
    [homeworks, homeworkId],
  );

  const reload = useCallback(async () => {
    const [homeworkPayload, cardPayload] = await Promise.all([
      api.study.homeworks(),
      api.study.homeworkCards(homeworkId),
    ]);
    setHomeworks(homeworkPayload);
    setCards(cardPayload);
    setLoading(false);
  }, [homeworkId]);

  useEffect(() => {
    reload().catch((e) => {
      setError(toErrorMessage(e, t));
      setLoading(false);
    });
  }, [reload, t]);

  async function startPractice() {
    setBusy(true);
    setError(null);
    try {
      const session = await api.study.startSession('PRACTICE', homeworkId);
      navigate(`/session/${session.id}`);
    } catch (e) {
      setError(toErrorMessage(e, t));
      setBusy(false);
    }
  }

  return (
    <div>
      <p><Link to="/my-cards" className="muted">← {t('common.back')}</Link></p>
      {error && <div className="banner banner--error">{error}</div>}

      <h1>{homework ? formatHomeworkDate(homework.startDate, language) : t('homeworks.title')}</h1>

      {homework && (
        <div className="panel row center">
          <SummaryStat label={t('homeworks.total')} value={homework.totalCards} />
          <SummaryStat label={t('homeworks.notStarted')} value={homework.notStarted} />
          <SummaryStat label={t('homeworks.inProgress')} value={homework.inProgress} />
          <SummaryStat label={t('homeworks.learned')} value={homework.learned} />
        </div>
      )}

      {homework?.hasWorksheet && (
        <div className="panel stack" style={{ marginBottom: 16 }}>
          <div>
            <h2 style={{ marginTop: 0 }}>{language === 'DE' ? 'PDF-Hausaufgabe' : language === 'UK' ? 'Домашнє завдання в PDF' : 'Домашка в PDF'}</h2>
            <div className="muted">
              {homework.worksheetFilename}
              {homework.worksheetPageCount ? ` · ${homework.worksheetPageCount} ${language === 'DE' ? 'Seiten' : language === 'UK' ? 'стор.' : 'стр.'}` : ''}
            </div>
          </div>
          <Link className="btn btn--block" to={`/student/homeworks/${homeworkId}/worksheet`}>
            {homework.submitted
              ? (language === 'DE' ? 'Hausaufgabe öffnen' : language === 'UK' ? 'Відкрити здане домашнє завдання' : 'Открыть сданную домашку')
              : (language === 'DE' ? 'Hausaufgabe lösen' : language === 'UK' ? 'Розв\'язати домашнє завдання' : 'Решить домашку')}
          </Link>
          {homework.submitted && homework.submittedAt && (
            <div className="banner banner--success">
              {language === 'DE' ? 'Abgegeben:' : language === 'UK' ? 'Здано:' : 'Сдано:'} {new Date(homework.submittedAt).toLocaleString(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU')}
            </div>
          )}
        </div>
      )}

      <button className="btn btn--block" type="button" onClick={startPractice} disabled={busy || cards.length === 0}>
        {t('homeworks.practice')}
      </button>

      <h2>{t('cards.title')}</h2>
      {loading ? (
        <p className="muted mc-skeleton-real" role="status" aria-label={t('common.loading')}><SkeletonText width={220} /></p>
      ) : cards.length === 0 ? (
        <p className="muted">{t('cards.empty')}</p>
      ) : (
        <div className="panel stack">
          {cards.map((card) => (
            <div key={card.id} className="list-row">
              <div>
                <div className="list-row__title">{card.question}</div>
                <div className="muted">{card.correctAnswer}</div>
              </div>
              <span className={`pill ${card.status === 'LEARNED' ? 'pill--learned' : 'pill--active'}`}>
                {t(`cards.status.${card.status}`)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatHomeworkDate(date: string, language: 'DE' | 'RU' | 'UK') {
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(`${date}T00:00:00`));
}

function SummaryStat({ label, value }: { label: string; value: number }) {
  return <div><div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div><div className="muted" style={{ fontSize: 13 }}>{label}</div></div>;
}
