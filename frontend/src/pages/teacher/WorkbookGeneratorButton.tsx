import { useEffect, useRef, useState } from 'react';
import { aiPilotApi, type OwnerWorkbookStatus } from '../../api/aiPilot';
import { api } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

export const MIN_TASKS = 18;
const MAX_TASKS = 40;

/** Status line under the button, for the states the teacher can act on. */
export function generatorStatusText(status: OwnerWorkbookStatus | null, de: boolean, uk = false): string {
  if (!status) return '';
  switch (status.state) {
    case 'QUEUED': return de ? 'In der Warteschlange' : uk ? 'У черзі' : 'В очереди';
    case 'RUNNING': return de ? 'Arbeitshefte werden erstellt' : uk ? 'Зошити створюються' : 'Тетради создаются';
    case 'SUCCEEDED': return de ? 'Arbeitshefte und Lösungen sind fertig' : uk ? 'Зошити й розв\'язки готові' : 'Тетради и решения готовы';
    case 'PARTIAL_SKIPPED': return de ? 'Fertig, außer übersprungenen Schülern' : uk ? 'Готово, крім пропущених учнів' : 'Готово, кроме пропущенных учеников';
    case 'FAILED': return de ? 'Fehler beim Erstellen. Erneut versuchen.' : uk ? 'Помилка генерації. Можна повторити.' : 'Ошибка генерации. Можно повторить.';
    case 'ALREADY_ATTACHED': return de
      ? 'Alle Schüler haben schon ein Arbeitsheft. Lösche es, um ein neues zu erstellen.'
      : uk ? 'У всіх учнів уже є зошит. Видаліть його в учня, щоб створити новий.' : 'У всех учеников уже есть тетрадь. Удалите её у ученика, чтобы создать новую.';
    case 'NOT_ELIGIBLE': return de
      ? 'Diese Stunde hat keine Schüler.'
      : uk ? 'У цьому уроці немає учнів.' : 'В этом уроке нет учеников.';
    case 'NO_CONTEXT': return de ? 'Kein Plan und keine Vorgeschichte: schreibe einen Prompt.' : uk ? 'Немає плану й минулих уроків: напишіть промт.' : 'Нет плана и прошлых уроков: напишите промт.';
    default: return '';
  }
}

/**
 * Starts the Mindcrafti generator for this lesson: one personal workbook with answers for every pupil,
 * also in group lessons. The teacher may add a prompt and the number of tasks (at least 18).
 */
export function WorkbookGeneratorButton({ eventId, de, onReady, onStarted }: {
  eventId: string; de: boolean; onReady?: () => void;
  /** Called once the jobs are queued, so the pupils' rows can show their progress. */
  onStarted?: () => void;
}) {
  const uk = useIsUkrainian();
  const dialog = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState('');
  const [tasks, setTasks] = useState(MIN_TASKS);
  const [pupils, setPupils] = useState<Array<{ studentId: string; studentName: string }> | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());

  /** Opens the window and loads who is in the lesson; everyone is chosen at first. */
  function openDialog() {
    dialog.current?.showModal();
    void Promise.resolve().then(() => api.lessons.participants(eventId)).then(list => {
      const rows = Array.isArray(list) ? list : [];
      setPupils(rows);
      setChosen(new Set(rows.map(row => row.studentId)));
    }).catch(() => setPupils([]));
  }
  function toggle(id: string) {
    setChosen(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  const [status, setStatus] = useState<OwnerWorkbookStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = status?.state === 'QUEUED' || status?.state === 'RUNNING';
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => aiPilotApi.workbookStatus(eventId)).then(next => {
      if (active && (next.state === 'QUEUED' || next.state === 'RUNNING' || next.state === 'FAILED')) setStatus(next);
    }).catch(() => { /* the button works without it */ });
    return () => { active = false; };
  }, [eventId]);

  useEffect(() => {
    if (!running) return;
    let active = true;
    const timer = window.setInterval(() => {
      void aiPilotApi.workbookStatus(eventId).then(next => {
        if (!active) return;
        setStatus(next);
        if (next.state !== 'QUEUED' && next.state !== 'RUNNING') readyRef.current?.();
      }).catch(() => { /* try again on the next tick */ });
    }, 8000);
    return () => { active = false; window.clearInterval(timer); };
  }, [eventId, running]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      const count = Math.max(MIN_TASKS, Math.min(MAX_TASKS, Math.round(tasks) || MIN_TASKS));
      const studentIds = pupils && pupils.length ? pupils.map(row => row.studentId).filter(id => chosen.has(id)) : undefined;
      const next = await aiPilotApi.generateWorkbook(eventId, { prompt: prompt.trim() || undefined, tasks: count, studentIds });
      setStatus(next);
      dialog.current?.close();
      onStarted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return <div className="workbook-generator">
    <button type="button" className="btn btn--secondary" disabled={running} onClick={openDialog}>
      {running ? (de ? 'Wird erstellt…' : uk ? 'Створюється…' : 'Создаётся…') : (de ? 'Generieren' : uk ? 'Згенерувати' : 'Сгенерировать')}
    </button>
    {status && <span role="status" className="workspace-resource-hint">{generatorStatusText(status, de, uk)}</span>}
    <dialog ref={dialog} className="workspace-homework-dialog workbook-generator__dialog"
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div className="workspace-dialog-heading">
        <h2>{de ? 'Arbeitsheft generieren' : uk ? 'Згенерувати зошит' : 'Сгенерировать тетрадь'}</h2>
        <button type="button" className="teacher-icon-button" aria-label={de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}
          onClick={() => dialog.current?.close()}>×</button>
      </div>
      <p className="muted workbook-generator__hint">
        {de ? 'Jeder Schüler der Stunde bekommt ein eigenes Arbeitsheft mit Lösungen, nach seinem Plan und den letzten Stunden.'
          : uk ? 'Кожен учень уроку отримає свій зошит із розв\'язками, за його планом і минулими уроками.' : 'Каждый ученик урока получит свою тетрадь с решениями, по его плану и прошлым урокам.'}
      </p>
      {pupils && pupils.length > 0 && <fieldset className="workbook-generator__pupils">
        <legend>{de ? 'Für wen' : uk ? 'Кому створити' : 'Кому создать'}</legend>
        {pupils.length > 1 && <button type="button" className="workbook-generator__all"
          onClick={() => setChosen(chosen.size === pupils.length ? new Set() : new Set(pupils.map(row => row.studentId)))}>
          {chosen.size === pupils.length ? (de ? 'Keinen' : uk ? 'Зняти всіх' : 'Снять всех') : (de ? 'Alle' : uk ? 'Вибрати всіх' : 'Выбрать всех')}</button>}
        {pupils.map(row => <label key={row.studentId} className="workbook-generator__pupil">
          <input type="checkbox" checked={chosen.has(row.studentId)} onChange={() => toggle(row.studentId)} />
          <span>{row.studentName}</span>
        </label>)}
      </fieldset>}
      <label className="workbook-generator__field">
        <span>{de ? 'Prompt (optional)' : uk ? 'Промт (необов\'язково)' : 'Промт (необязательно)'}</span>
        <textarea className="input" rows={6} maxLength={4000} value={prompt} onChange={e => setPrompt(e.target.value)}
          placeholder={de ? 'Zum Beispiel: nur Bruchgleichungen, zuerst leichte Aufgaben' : uk ? 'Наприклад: лише дробові рівняння, спочатку легкі завдання' : 'Например: только дробные уравнения, сначала лёгкие задания'} />
      </label>
      <label className="workbook-generator__field workbook-generator__count">
        <span>{de ? 'Aufgaben' : uk ? 'Завдань' : 'Заданий'}</span>
        <input className="input" type="number" min={MIN_TASKS} max={MAX_TASKS} value={tasks}
          onChange={e => setTasks(Number(e.target.value))} />
        <small className="muted">{de ? `mindestens ${MIN_TASKS}` : uk ? `мінімум ${MIN_TASKS}` : `минимум ${MIN_TASKS}`}</small>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="workbook-generator__actions">
        <button type="button" className="btn" disabled={busy || (pupils !== null && pupils.length > 0 && chosen.size === 0)} onClick={() => void start()}>
          {busy ? (de ? 'Wird gestartet…' : uk ? 'Запускаємо…' : 'Запускаем…') : (de ? 'Erstellen' : uk ? 'Створити' : 'Создать')}
        </button>
      </div>
    </dialog>
  </div>;
}
