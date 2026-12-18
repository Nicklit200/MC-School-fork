import { useEffect, useRef, useState } from 'react';
import { aiPilotApi, type PupilWorkbookProgress } from '../../api/aiPilot';

function uiIsUkrainian() {
  try { return localStorage.getItem('language') === 'UK'; } catch { return false; }
}

/** Generation steps in order; REWRITING and REPAIRING repeat a step. */
const STEPS = ['CONTEXT', 'WRITING', 'RENDERING', 'PUBLISHING'] as const;
const STEP_OF: Record<string, number> = { CONTEXT: 0, WRITING: 1, REWRITING: 1, RENDERING: 2, REPAIRING: 2, PUBLISHING: 3 };

export function progressText(row: PupilWorkbookProgress, de: boolean): string {
  const uk = !de && uiIsUkrainian();
  if (row.state === 'QUEUED') return de ? 'In der Warteschlange' : uk ? 'У черзі' : 'В очереди';
  if (row.state === 'FAILED') return de ? 'Fehler beim Erstellen' : uk ? 'Помилка генерації' : 'Ошибка генерации';
  if (row.state === 'SKIPPED') return row.errorCode === 'NO_PUPIL_CONTEXT'
    ? (de ? 'Übersprungen: kein Plan, keine Stunde, keine Hausaufgabe' : uk ? 'Пропущено: немає плану, уроків і домашнього завдання' : 'Пропущено: нет плана, уроков и домашки')
    : (de ? 'Übersprungen' : uk ? 'Пропущено' : 'Пропущено');
  switch (row.phase) {
    case 'CONTEXT': return de ? 'Sammle Plan, letzte Stunde und Hausaufgaben' : uk ? 'Збираю план, минулий урок і домашнє завдання' : 'Собираю план, прошлый урок и домашку';
    case 'WRITING': return de ? 'KI schreibt die Aufgaben' : uk ? 'ШІ пише завдання' : 'ИИ пишет задания';
    case 'REWRITING': return de ? 'KI ergänzt Aufgaben' : uk ? 'ШІ додає завдання' : 'ИИ добавляет задания';
    case 'RENDERING': return de ? 'Mathe-Prüfung und PDF' : uk ? 'Перевіряю математику та PDF' : 'Проверяю математику и PDF';
    case 'REPAIRING': return de ? 'Layout wird neu erstellt' : uk ? 'Переробляю верстку' : 'Переделываю вёрстку';
    case 'PUBLISHING': return de ? 'Wird angehängt' : uk ? 'Прикріплюю зошит' : 'Прикрепляю тетрадь';
    default: return de ? 'Wird erstellt' : uk ? 'Створюється' : 'Создаётся';
  }
}

function elapsed(since: string | undefined, now: number, de: boolean): string {
  const uk = !de && uiIsUkrainian();
  if (!since) return '';
  const seconds = Math.max(0, Math.round((now - Date.parse(since)) / 1000));
  const [s, m] = de ? ['s', 'min'] : uk ? ['с', 'хв'] : ['с', 'мин'];
  return seconds < 60 ? `${seconds} ${s}` : `${Math.floor(seconds / 60)} ${m} ${seconds % 60} ${s}`;
}

/** Live line in the pupil's row while the generator works on their workbook. */
export function WorkbookProgressLine({ row, de }: { row: PupilWorkbookProgress; de: boolean }) {
  const uk = !de && uiIsUkrainian();
  const [now, setNow] = useState(Date.now());
  const running = row.state === 'RUNNING';
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const step = running ? (STEP_OF[row.phase ?? ''] ?? 0) : -1;
  const tasks = row.tasksWritten != null ? `${row.tasksWritten}/${row.tasksWanted ?? 18} ${de ? 'Aufgaben' : uk ? 'завдань' : 'заданий'}` : '';
  return <div className={`workbook-progress workbook-progress--${row.state.toLowerCase()}`} role="status">
    <div className="workbook-progress__text">
      <span>{progressText(row, de)}</span>
      {running && <span className="workbook-progress__meta">{[tasks, elapsed(row.since, now, de)].filter(Boolean).join(' · ')}</span>}
    </div>
    {(running || row.state === 'QUEUED') && <div className="workbook-progress__steps" aria-hidden="true">
      {STEPS.map((name, index) => <span key={name} className={index < step ? 'done' : index === step ? 'active' : ''} />)}
    </div>}
  </div>;
}

/**
 * Per-pupil generator state for the lesson. Polls every 3 s while a job is queued or running
 * and calls onFinished when one of them ends, so the row can show the new file.
 */
export function useWorkbookProgress(eventId: string, active: boolean, onFinished: () => void) {
  const [rows, setRows] = useState<Record<string, PupilWorkbookProgress>>({});
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const busy = Object.values(rows).some(row => row.state === 'QUEUED' || row.state === 'RUNNING');
  useEffect(() => {
    if (!active) return;
    let alive = true;
    let wasBusy = false;
    const load = () => Promise.resolve().then(() => aiPilotApi.workbookStatus(eventId)).then(status => {
      if (!alive) return;
      const next: Record<string, PupilWorkbookProgress> = {};
      for (const row of status.students ?? []) next[row.studentId] = row;
      const nowBusy = Object.values(next).some(row => row.state === 'QUEUED' || row.state === 'RUNNING');
      if (wasBusy && Object.values(next).some(row => row.state === 'READY')) finished.current();
      wasBusy = nowBusy;
      setRows(next);
    }).catch(() => { /* rows stay as they were */ });
    void load();
    // Every 3 s while a job runs; every 15 s otherwise, so a job started elsewhere
    // (the morning run, a resumed job, another tab) shows up without reloading.
    let tick = 0;
    const timer = window.setInterval(() => { tick++; if (wasBusy || tick % 5 === 0) void load(); }, 3000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [eventId, active]);
  return { rows, busy };
}
