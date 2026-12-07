import { useCallback, useEffect, useState } from 'react';
import { trialInvitationsApi, type TrialLessonReport } from '../../api/trialInvitations';

const GRADES = Array.from({ length: 13 }, (_, index) => index + 1);

function statusText(report: TrialLessonReport, de: boolean): string {
  if (report.grade == null) return de
    ? 'Klasse des Schuelers angeben, dann wird die Stunde ausgewertet.'
    : 'Укажите класс ученика, тогда урок будет проанализирован.';
  if (!report.boardId) return de
    ? 'Fuer diese Klasse gibt es noch keine Kompetenzkarte.'
    : 'Для этого класса пока нет карты навыков.';
  switch (report.review) {
    case 'NOT_ENDED': return de
      ? 'Die Auswertung startet, nachdem die Stunde beendet wurde.'
      : 'Анализ начнётся после завершения урока.';
    case 'QUEUED': return de
      ? 'Die Stunde wird ausgewertet. Das dauert meist einige Minuten.'
      : 'Урок анализируется. Обычно это занимает несколько минут.';
    case 'RECORDED': return de
      ? `Fertig: ${report.observations} Kompetenzen mit Beobachtungen.`
      : `Готово: навыков с наблюдениями: ${report.observations}.`;
    case 'NO_EVIDENCE': return de
      ? 'In der Stunde gab es keine Arbeit im Heft oder Antworten des Schuelers, die sich bewerten lassen.'
      : 'На уроке не нашлось работы в тетради или ответов ученика, по которым можно оценить навыки.';
    case 'NO_BOARD': return de
      ? 'Fuer diese Klasse gibt es keine passende Kompetenzkarte.'
      : 'Для этого класса нет подходящей карты навыков.';
    default: return de ? 'Die Auswertung ist fehlgeschlagen.' : 'Анализ не удался.';
  }
}

/** After a trial: the guest's skill review and a read-only link for the parent. */
export function TrialParentReport({ eventId, de }: { eventId: string; de: boolean }) {
  const [report, setReport] = useState<TrialLessonReport | null>(null);
  const [grade, setGrade] = useState('');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const next = await trialInvitationsApi.report(eventId);
      setReport(next);
      setGrade(current => current || (next.grade == null ? '' : String(next.grade)));
    } catch {
      // No invitation yet for this lesson: nothing to show.
      setReport(null);
    }
  }, [eventId]);

  useEffect(() => { void load(); }, [load]);

  // Follow a running review without a manual reload.
  useEffect(() => {
    if (report?.review !== 'QUEUED' && report?.review !== 'NOT_ENDED') return;
    const timer = window.setInterval(() => void load(), 20000);
    return () => window.clearInterval(timer);
  }, [report?.review, load]);

  if (!report) return null;

  async function saveGrade() {
    if (busy || !grade) return;
    setBusy(true); setError(''); setMessage('');
    try {
      setReport(await trialInvitationsApi.setGrade(eventId, Number(grade)));
      setMessage(de ? 'Klasse gespeichert.' : 'Класс сохранён.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Speichern fehlgeschlagen.' : 'Не удалось сохранить.'));
    } finally { setBusy(false); }
  }

  async function copyParentLink() {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const issued = await trialInvitationsApi.parentShare(eventId);
      // Same link format as a regular pupil's parent link (see StudentProfilePage).
      const link = `${window.location.origin}/#skillProgress=${encodeURIComponent(issued.token)}`;
      setUrl(link);
      try {
        await navigator.clipboard.writeText(link);
        setMessage(de ? 'Link fuer die Eltern kopiert.' : 'Ссылка для родителя скопирована.');
      } catch {
        setMessage(de ? 'Link erstellt. Bitte unten manuell kopieren.' : 'Ссылка создана. Скопируйте её из поля ниже.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Link konnte nicht erstellt werden.' : 'Не удалось создать ссылку.'));
    } finally { setBusy(false); }
  }

  const savedGrade = report.grade == null ? '' : String(report.grade);
  return <div className="stack" aria-label={de ? 'Ergebnis fuer die Eltern' : 'Результат для родителя'}
    style={{ borderTop: '1px solid var(--border, #e5e7eb)', paddingTop: 12 }}>
    <h3 style={{ margin: 0 }}>{de ? 'Ergebnis fuer die Eltern' : 'Результат для родителя'}</h3>
    {!report.guestJoined
      ? <p className="muted">{de
        ? 'Erscheint, sobald der Schueler ueber den Link beigetreten ist.'
        : 'Появится, когда ученик войдёт по ссылке.'}</p>
      : <>
        <p style={{ margin: 0 }}>{de ? 'Schueler' : 'Ученик'}: <strong>{report.guestName}</strong></p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <label htmlFor={'trial-grade-' + eventId}>{de ? 'Klasse' : 'Класс'}</label>
          <select id={'trial-grade-' + eventId} className="input" style={{ width: 'auto' }} value={grade}
            disabled={busy} onChange={event => setGrade(event.target.value)}>
            <option value="">{de ? 'waehlen' : 'выберите'}</option>
            {GRADES.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          {grade !== savedGrade && grade !== '' &&
            <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => void saveGrade()}>
              {de ? 'Klasse speichern' : 'Сохранить класс'}
            </button>}
        </div>
        <p role="status" className="muted" style={{ margin: 0 }}>{statusText(report, de)}</p>
        <div>
          <button className="btn" type="button" disabled={busy || !report.boardId} onClick={() => void copyParentLink()}>
            {de ? 'Link fuer die Eltern kopieren' : 'Скопировать ссылку для родителя'}
          </button>
        </div>
        {url && <input className="input" aria-label={de ? 'Link fuer die Eltern' : 'Ссылка для родителя'} readOnly value={url}
          onFocus={event => event.currentTarget.select()} />}
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>{de
          ? 'Die Eltern sehen nur die Kompetenzkarte dieses Kindes. Der Link aktualisiert sich nach der Auswertung von selbst.'
          : 'Родитель увидит только карту навыков этого ребёнка. Ссылку можно отправить сразу: после анализа она обновится сама.'}</p>
      </>}
    {message && <p role="status" className="muted">{message}</p>}
    {error && <p role="alert" className="banner banner--error">{error}</p>}
  </div>;
}
