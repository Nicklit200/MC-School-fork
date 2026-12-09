import { useCallback, useEffect, useState } from 'react';
import { trialInvitationsApi, type TrialLessonReport, type ManualTrialSkills } from '../../api/trialInvitations';

const GRADES = Array.from({ length: 13 }, (_, index) => index + 1);

function statusText(report: TrialLessonReport, de: boolean): string {
  if (report.manualDiagnostic && report.boardId) return de
    ? `Manuelle Diagnose: ${report.observations} bewertete Kompetenzen.`
    : `Ручная диагностика: оценено навыков: ${report.observations}.`;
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
  const [name, setName] = useState('');
  const [manualSkills, setManualSkills] = useState<ManualTrialSkills | null>(null);
  const [selectedSkill, setSelectedSkill] = useState('');
  const [score, setScore] = useState('');
  const [explanation, setExplanation] = useState('');
  const [pendingObservation, setPendingObservation] = useState<{ fingerprint: string; key: string } | null>(null);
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

  const loadManualSkills = useCallback(async () => {
    try {
      setManualSkills(await trialInvitationsApi.manualSkills(eventId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Kompetenzen konnten nicht geladen werden.' : 'Не удалось загрузить навыки.'));
    }
  }, [eventId, de]);

  useEffect(() => {
    setManualSkills(null);
    setSelectedSkill('');
    setScore('');
    setExplanation('');
    if (report?.manualDiagnostic && report.boardId) void loadManualSkills();
  }, [report?.manualDiagnostic, report?.boardId, loadManualSkills]);

  // Follow a running review without a manual reload.
  useEffect(() => {
    if (report?.review !== 'QUEUED' && report?.review !== 'NOT_ENDED') return;
    const timer = window.setInterval(() => void load(), 20000);
    return () => window.clearInterval(timer);
  }, [report?.review, load]);

  if (!report) return null;

  async function createManual() {
    if (busy || name.trim().length < 2 || !grade) return;
    setBusy(true); setError(''); setMessage('');
    try {
      setReport(await trialInvitationsApi.createManual(eventId, name.trim(), Number(grade)));
      setMessage(de ? 'Manuelle Diagnose erstellt.' : 'Ручная диагностика создана.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Speichern fehlgeschlagen.' : 'Не удалось создать диагностику.'));
    } finally { setBusy(false); }
  }

  async function saveManualSkill() {
    if (busy || !manualSkills || !selectedSkill || score.trim() === '' || !explanation.trim()) return;
    const value = Number(score);
    if (!Number.isInteger(value) || value < 0 || value > 100) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const body = {
        boardId: manualSkills.boardId, skillId: selectedSkill, mastery: value,
        explanation: explanation.trim(),
      };
      const fingerprint = JSON.stringify([eventId, body]);
      const observationKey = pendingObservation?.fingerprint === fingerprint
        ? pendingObservation.key : crypto.randomUUID();
      setPendingObservation({ fingerprint, key: observationKey });
      setReport(await trialInvitationsApi.saveManualSkill(eventId, { ...body, observationKey }));
      setPendingObservation(null);
      await loadManualSkills();
      setSelectedSkill(''); setScore(''); setExplanation('');
      setMessage(de ? 'Kompetenz gespeichert.' : 'Навык сохранён.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Speichern fehlgeschlagen.' : 'Не удалось сохранить навык.'));
    } finally { setBusy(false); }
  }

  async function revokeParentLink() {
    if (busy || !window.confirm(de ? 'Elternlink widerrufen?' : 'Отозвать ссылку для родителя?')) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await trialInvitationsApi.revokeParentLink(eventId);
      setUrl('');
      setMessage(de ? 'Link widerrufen.' : 'Ссылка отозвана.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (de ? 'Widerruf fehlgeschlagen.' : 'Не удалось отозвать ссылку.'));
    } finally { setBusy(false); }
  }

  async function saveGrade() {
    if (busy || !grade) return;
    setBusy(true); setError(''); setMessage('');
    try {
      setReport(await trialInvitationsApi.setGrade(eventId, Number(grade)));
      setUrl('');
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
    {!report.guestJoined && !report.manualDiagnostic
      ? <>
        {report.manualAvailable ? <>
          <p className="muted">{de
            ? 'Der Schüler konnte nicht beitreten. Eine manuelle Diagnose ändert die Anwesenheit nicht.'
            : 'Ученик не подключился. Ручная диагностика не изменяет журнал посещений.'}</p>
          <label htmlFor={'trial-manual-name-' + eventId}>{de ? 'Name des Schülers' : 'Имя ученика'}</label>
          <input id={'trial-manual-name-' + eventId} className="input" value={name}
            maxLength={80} disabled={busy} onChange={event => setName(event.target.value)} />
          <label htmlFor={'trial-manual-grade-' + eventId}>{de ? 'Klasse' : 'Класс'}</label>
          <select id={'trial-manual-grade-' + eventId} className="input" value={grade}
            disabled={busy} onChange={event => setGrade(event.target.value)}>
            <option value="">{de ? 'wählen' : 'выберите'}</option>
            {GRADES.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          <button type="button" className="btn" disabled={busy || name.trim().length < 2 || !grade}
            onClick={() => void createManual()}>
            {de ? 'Manuelle Diagnose erstellen' : 'Создать диагностику вручную'}
          </button>
        </> : <p className="muted">{de
          ? 'Erscheint, sobald der Schueler ueber den Link beigetreten ist.'
          : 'Появится, когда ученик войдёт по ссылке.'}</p>}
      </>
      : <>
        <p style={{ margin: 0 }}>{de ? 'Schueler' : 'Ученик'}: <strong>{report.guestName}</strong></p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <label htmlFor={'trial-grade-' + eventId}>{de ? 'Klasse' : 'Класс'}</label>
          <select id={'trial-grade-' + eventId} className="input" style={{ width: 'auto' }} value={grade}
            disabled={busy || Boolean(report.manualDiagnostic && report.observations > 0)} onChange={event => setGrade(event.target.value)}>
            <option value="">{de ? 'waehlen' : 'выберите'}</option>
            {GRADES.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          {grade !== savedGrade && grade !== '' &&
            <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => void saveGrade()}>
              {de ? 'Klasse speichern' : 'Сохранить класс'}
            </button>}
        </div>
        <p role="status" className="muted" style={{ margin: 0 }}>{statusText(report, de)}</p>
        {report.manualDiagnostic && <>
          <p className="muted">{de
            ? 'Nur tatsächlich beobachtete Fähigkeiten bewerten. Nicht geprüfte Fähigkeiten bleiben offen.'
            : 'Оценивайте только действительно проверенные навыки. Остальные оставьте без оценки.'}</p>
          {manualSkills && <>
            <label htmlFor={'trial-manual-skill-' + eventId}>{de ? 'Kompetenz' : 'Навык'}</label>
            <select id={'trial-manual-skill-' + eventId} className="input" disabled={busy} value={selectedSkill}
              onChange={event => {
                const id = event.target.value;
                setSelectedSkill(id);
                const value = manualSkills.skills.find(skill => skill.skillId === id)?.mastery;
                setScore(value == null ? '' : String(value));
                setExplanation('');
              }}>
              <option value="">{de ? 'wählen' : 'выберите'}</option>
              {manualSkills.skills.map(skill => <option key={skill.skillId} value={skill.skillId}>
                {(de ? skill.de || skill.title : skill.title) + (skill.mastery == null ? '' : ' (' + skill.mastery + '%)')}
              </option>)}
            </select>
            {selectedSkill && <>
              <label htmlFor={'trial-manual-score-' + eventId}>{de ? 'Bewertung (0–100%)' : 'Оценка (0–100%)'}</label>
              <input id={'trial-manual-score-' + eventId} className="input" type="number" min={0} max={100} step={1}
                disabled={busy} value={score} onChange={event => setScore(event.target.value)} />
              <label htmlFor={'trial-manual-note-' + eventId}>{de ? 'Beobachtung / Begründung' : 'Наблюдение / обоснование'}</label>
              <textarea id={'trial-manual-note-' + eventId} className="input" rows={3} maxLength={1200}
                disabled={busy} value={explanation} onChange={event => setExplanation(event.target.value)} />
              <button type="button" className="btn btn--secondary"
                disabled={busy || score.trim() === '' || !Number.isInteger(Number(score)) || Number(score) < 0 || Number(score) > 100 || !explanation.trim()}
                onClick={() => void saveManualSkill()}>{de ? 'Kompetenz speichern' : 'Сохранить навык'}</button>
            </>}
          </>}
        </>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn" type="button" disabled={busy || !report.boardId || Boolean(report.manualDiagnostic && report.observations === 0)} onClick={() => void copyParentLink()}>
            {de ? 'Link fuer die Eltern kopieren' : 'Скопировать ссылку для родителя'}
          </button>
          {report.manualDiagnostic && report.observations > 0 &&
            <button type="button" className="btn btn--ghost" disabled={busy}
              onClick={() => void revokeParentLink()}>{de ? 'Elternlink widerrufen' : 'Отозвать ссылку для родителя'}</button>}
        </div>
        {url && <input className="input" aria-label={de ? 'Link fuer die Eltern' : 'Ссылка для родителя'} readOnly value={url}
          onFocus={event => event.currentTarget.select()} />}
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>{report.manualDiagnostic
          ? (de ? 'Die Eltern sehen nur die Kompetenzkarte dieses Kindes. Änderungen erscheinen im selben Link.' : 'Родитель увидит только карту навыков этого ребёнка. Новые оценки появятся по той же ссылке.')
          : (de ? 'Die Eltern sehen nur die Kompetenzkarte dieses Kindes. Der Link aktualisiert sich nach der Auswertung von selbst.'
          : 'Родитель увидит только карту навыков этого ребёнка. Ссылку можно отправить сразу: после анализа она обновится сама.')}</p>
      </>}
    {message && <p role="status" className="muted">{message}</p>}
    {error && <p role="alert" className="banner banner--error">{error}</p>}
  </div>;
}
