import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import { getSchoolDateString } from '../../lib/homeworkHistory';
import './pupil-base.css';

export type HomeworkRhythm = 'once' | 'daily' | 'everyOther';

/** The dates a homework series lands on: one day, every day, or every other day from the first day. */
export function plannedHomeworkDates(firstDay: string, rhythm: HomeworkRhythm, count: number): string[] {
  const [year, month, day] = firstDay.split('-').map(Number);
  if (!year || !month || !day) return [];
  const total = rhythm === 'once' ? 1 : Math.min(31, Math.max(1, Math.floor(count) || 1));
  const step = rhythm === 'everyOther' ? 2 : 1;
  return Array.from({ length: total }, (_, index) => {
    const date = new Date(year, month - 1, day + index * step);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
}

/**
 * "Create homework" as a window over the page: the first day, the rhythm
 * (one day, every day, every other day) and one PDF for each of the days.
 * It is for one pupil or, with groupId, for a whole group. After a lesson it
 * opens by itself with its own heading and a "skip" button.
 */
export function PupilHomeworkDialog({ studentId, groupId, open, onClose, onCreated, heading, note, cancelLabel }: {
  studentId?: string | null; groupId?: string | null; open: boolean; onClose: () => void; onCreated: () => void;
  heading?: string; note?: string; cancelLabel?: string;
}) {
  const { language } = useI18n();
  const t = (ru: string, de: string, uk: string) => language === 'DE' ? de : language === 'UK' ? uk : ru;
  const locale = language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU';
  const dialog = useRef<HTMLDialogElement>(null);
  const [firstDay, setFirstDay] = useState(() => getSchoolDateString());
  const [rhythm, setRhythm] = useState<HomeworkRhythm>('once');
  const [count, setCount] = useState(7);
  const [files, setFiles] = useState<(File | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dates = useMemo(() => plannedHomeworkDates(firstDay, rhythm, count), [firstDay, rhythm, count]);
  const ready = dates.length > 0 && dates.every((_, index) => files[index]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) { setError(''); setFiles([]); if (typeof element.showModal === 'function') element.showModal(); else element.setAttribute('open', ''); }
    if (!open && element.open) element.close();
  }, [open]);

  function setFile(index: number, file: File | null) {
    setFiles(current => { const next = dates.map((_, i) => current[i] ?? null); next[index] = file; return next; });
  }
  function fillInOrder(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).filter(file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    setFiles(dates.map((_, i) => picked[i] ?? null));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError('');
    let done = 0;
    try {
      for (let index = 0; index < dates.length; index += 1) { if (groupId) await api.groups.createPdfHomework(groupId, dates[index], files[index]!); else if (studentId) await api.homeworks.createPdf(studentId, dates[index], files[index]!); else throw new Error('No pupil'); done += 1; }
      onCreated(); onClose();
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      setError(done > 0 ? t(`Создано ${done} из ${dates.length}. Дальше ошибка: ${reason}`, `${done} von ${dates.length} erstellt. Dann Fehler: ${reason}`, `Створено ${done} з ${dates.length}. Далі помилка: ${reason}`) : reason);
      if (done > 0) { setFiles(current => current.map((file, index) => index < done ? null : file)); onCreated(); }
    } finally { setBusy(false); }
  }

  const label = (key: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(`${key}T00:00:00`));
  const rhythms: [HomeworkRhythm, string][] = [['once', t('Один день', 'Ein Tag', 'Один день')], ['daily', t('Каждый день', 'Jeden Tag', 'Щодня')], ['everyOther', t('Через день', 'Jeden zweiten Tag', 'Через день')]];

  return <dialog ref={dialog} className="workspace-homework-dialog pupil-hw-dialog" onClose={onClose} onCancel={event => { if (busy) event.preventDefault(); }}>
    <form className="pupil-hw-dialog__form" onSubmit={submit}>
      <h2>{heading ?? t('Создать домашку', 'Hausaufgabe erstellen', 'Створити домашку')}</h2>
      {note && <p className="pupil-hw-dialog__note">{note}</p>}
      <div className="pupil-hw-dialog__row">
        <label className="field"><span className="field__label">{rhythm === 'once' ? t('День', 'Tag', 'День') : t('Первый день', 'Erster Tag', 'Перший день')}</span>
          <input className="input" type="date" value={firstDay} onChange={event => setFirstDay(event.target.value)} disabled={busy} required /></label>
        {rhythm !== 'once' && <label className="field"><span className="field__label">{t('Сколько домашек', 'Wie viele', 'Скільки домашок')}</span>
          <input className="input" type="number" min={2} max={31} value={count} onChange={event => setCount(Number(event.target.value))} disabled={busy} required /></label>}
      </div>
      <div className="skills-ov__switch pupil-hw-dialog__rhythm" role="group" aria-label={t('Как задавать', 'Rhythmus', 'Як задавати')}>
        {rhythms.map(([key, text]) => <button key={key} type="button" aria-pressed={rhythm === key} className={rhythm === key ? 'is-active' : ''} disabled={busy} onClick={() => setRhythm(key)}>{text}</button>)}
      </div>
      {dates.length > 1 && <label className="btn btn--secondary pupil-hw-dialog__many">{t('Выбрать несколько PDF сразу', 'Mehrere PDFs auf einmal wählen', 'Вибрати кілька PDF одразу')}
        <input type="file" accept="application/pdf,.pdf" multiple hidden disabled={busy} onChange={event => { fillInOrder(event.target.files); event.target.value = ''; }} /></label>}
      <ul className="pupil-hw-dialog__days">
        {dates.map((date, index) => { const file = files[index]; return <li key={date}>
          <span><strong>{label(date)}</strong><small>{file ? file.name : t('PDF не добавлен', 'Kein PDF', 'PDF не додано')}</small></span>
          {file && <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => setFile(index, null)}>{t('Убрать', 'Entfernen', 'Прибрати')}</button>}
          <label className={file ? 'btn btn--secondary' : 'btn'}>{file ? t('Заменить', 'Ersetzen', 'Замінити') : t('Добавить PDF', 'PDF hinzufügen', 'Додати PDF')}
            <input type="file" accept="application/pdf,.pdf" hidden disabled={busy} aria-label={`PDF, ${label(date)}`} onChange={event => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) setFile(index, picked); }} /></label>
        </li>; })}
      </ul>
      {error && <div className="banner banner--error" role="alert">{error}</div>}
      <div className="pupil-hw-dialog__actions">
        <button type="button" className="btn btn--secondary" disabled={busy} onClick={onClose}>{cancelLabel ?? t('Отмена', 'Abbrechen', 'Скасувати')}</button>
        <button type="submit" className="btn" disabled={!ready || busy}>{busy ? t('Создаём…', 'Wird erstellt…', 'Створюємо…') : dates.length > 1 ? t(`Задать ${dates.length} домашек`, `${dates.length} Hausaufgaben vergeben`, `Задати домашок: ${dates.length}`) : t('Задать домашку', 'Hausaufgabe vergeben', 'Задати домашку')}</button>
      </div>
    </form>
  </dialog>;
}
