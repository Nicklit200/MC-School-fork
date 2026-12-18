import { useEffect, useRef, useState } from 'react';
import type { ManualPageCheckSummary } from './useAutomaticPageAnalysis';
import { kolinApi, type KolinPageAnalysisResult, type KolinPageSolution } from '../../api/kolin';
import { KolinRichText } from './KolinRichText';
import { useI18n } from '../../i18n/I18nContext';
import './kolin-panel.css';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

type AnalysisState = { results?: KolinPageAnalysisResult[]; failed?: boolean };

/** One metadata poll per active personal workbook, never one request per page. */
export function useSavedPageAnalyses(classId: string, studentId: string | undefined, boardId: string | undefined, enabled: boolean, ownerScrollPilot = false): AnalysisState | undefined {
  const scope = JSON.stringify([classId, studentId, boardId]);
  const [stored, setStored] = useState<AnalysisState & { scope: string }>();
  useEffect(() => {
    if (!enabled || !studentId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      try {
        if (document.visibilityState === 'hidden') return;
        const rows = await kolinApi.savedPageAnalyses(classId, studentId!);
        if (!stopped) {
          const results = rows.filter(row => row.studentId === studentId && (!boardId || row.boardId === boardId));
          setStored(previous => ownerScrollPilot && previous?.scope === scope && !previous.failed && JSON.stringify(previous.results) === JSON.stringify(results)
            ? previous : { scope, results });
        }
      } catch {
        // Keep the last successful poll on screen during a temporary network hiccup.
        // A transient read failure must never erase already saved teacher feedback.
        if (!stopped) setStored(previous => previous?.scope === scope
          ? ownerScrollPilot && previous.failed ? previous : { ...previous, failed: true }
          : { scope, failed: true });
      } finally {
        if (!stopped) timer = setTimeout(() => { void poll(); }, 3000);
      }
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [classId, studentId, boardId, scope, enabled, ownerScrollPilot]);
  return enabled && stored?.scope === scope ? stored : undefined;
}

/** Prepared solutions change rarely: load once, then refresh slowly while the lesson is open. */
/** With `common`, the notes of the lesson's shared workbook are loaded instead of one pupil's. */
export function useWorkbookSolutions(classId: string, studentId: string | undefined, enabled: boolean, ownerScrollPilot = false, common = false): KolinPageSolution[] {
  const scope = JSON.stringify([classId, common ? 'COMMON' : studentId]);
  const [stored, setStored] = useState<{ scope: string; pages: KolinPageSolution[] }>();
  useEffect(() => {
    if (!enabled || (!studentId && !common)) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        if (document.visibilityState !== 'hidden') {
          const pages = common ? await kolinApi.commonPageSolutions(classId) : await kolinApi.pageSolutions(classId, studentId!);
          if (!stopped) {
            const next = Array.isArray(pages) ? pages : [];
            setStored(previous => ownerScrollPilot && previous?.scope === scope && previous.pages.length === next.length
              && previous.pages.every((page, index) => page.pageNumber === next[index].pageNumber && page.text === next[index].text)
              ? previous : { scope, pages: next });
          }
        }
      } catch { /* Keep the last loaded solutions during a network hiccup. */ }
      finally { if (!stopped) timer = setTimeout(() => { void load(); }, 30000); }
    }
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [classId, studentId, scope, enabled, ownerScrollPilot]);
  return enabled && stored?.scope === scope ? stored.pages : [];
}

export function PageAnalysisFeedback({ current, pageNumber, de, inline = false, onCheck, checkDisabled = false, solution, ownerScrollPilot = false, solutionOnly = false }: {
  current?: AnalysisState; pageNumber: number; de: boolean; inline?: boolean;
  onCheck?: () => Promise<ManualPageCheckSummary>; checkDisabled?: boolean;
  /** Prepared "how to solve" text for this page; the check compares the pupil's work with it. */
  solution?: string;
  /** The shared board: nobody's work is checked there, the sheet only shows how to solve the page. */
  solutionOnly?: boolean;
  ownerScrollPilot?: boolean;
}) {
  const uk = useIsUkrainian();
  const flight = useRef(false);
  const reviewScroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = reviewScroll.current;
    if (!ownerScrollPilot || !inline || !element) return;
    // Leave wheel default behavior native, but do not deliver this gesture
    // to the document rail's non-passive wheel listener.
    const isolate = (event: WheelEvent) => event.stopPropagation();
    element.addEventListener('wheel', isolate, { passive: true });
    return () => element.removeEventListener('wheel', isolate);
  }, [ownerScrollPilot, inline]);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  async function runCheck() {
    if (!onCheck || checkDisabled || flight.current) return;
    flight.current = true;
    setChecking(true);
    setMessage('');
    try {
      const result = await onCheck();
      setMessage(result.failed ? (de ? 'Prüfung fehlgeschlagen' : uk ? 'Не вдалося перевірити аркуш' : 'Не удалось проверить лист')
        : result.checked ? (de ? 'Seite geprüft' : uk ? 'Аркуш перевірено' : 'Лист проверен')
        : result.skipped ? (de ? 'Seite geändert oder bereits in Prüfung' : uk ? 'Аркуш змінився або вже перевіряється' : 'Лист изменился или уже проверяется')
        : (de ? 'Keine neuen Schülereinträge' : uk ? 'Немає нових записів для перевірки' : 'Нет новых записей для проверки'));
    } catch { setMessage(de ? 'Prüfung fehlgeschlagen' : uk ? 'Не вдалося перевірити аркуш' : 'Не удалось проверить лист'); }
    finally { flight.current = false; setChecking(false); }
  }
  const pageRows = (current?.results ?? []).filter(result => result.pageNumber === pageNumber)
    .sort((a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt));
  const latest = pageRows[0];
  const row = pageRows.find(result => result.state === 'READY' && Boolean(result.text));
  const newerAttempt = latest && latest.id !== row?.id ? latest : undefined;
  const status = current?.failed
    ? (de ? 'Verbindung unterbrochen - gespeicherte Prüfung bleibt erhalten' : uk ? 'Немає зв\'язку - збережену перевірку збережено' : 'Нет связи - сохранённая проверка сохранена')
    : newerAttempt?.state === 'RUNNING'
      ? (de ? 'Neue Version wird geprüft - letzte Prüfung bleibt gespeichert' : uk ? 'Перевіряється нова версія - попередню перевірку збережено' : 'Проверяется новая версия - предыдущая проверка сохранена')
      : newerAttempt?.state === 'FAILED'
        ? (de ? 'Neue Prüfung fehlgeschlagen - letzte Prüfung bleibt gespeichert' : uk ? 'Нова перевірка не вдалася - попередню перевірку збережено' : 'Новая проверка не удалась - предыдущая проверка сохранена')
        : row?.isCurrent === false
          ? (de ? 'Letzte abgeschlossene Prüfung - Seite wurde inzwischen geändert' : uk ? 'Остання завершена перевірка - після неї сторінка змінювалася' : 'Последняя завершённая проверка - после неё страница изменялась')
          : row
            ? (de ? 'Gespeicherte Prüfung' : uk ? 'Збережена перевірка' : 'Сохранённая проверка')
            : latest?.state === 'RUNNING'
              ? (de ? 'Wird geprüft…' : uk ? 'Перевіряється…' : 'Проверяется…')
              : latest?.state === 'FAILED'
                ? (de ? 'Prüfung fehlgeschlagen' : uk ? 'Не вдалося перевірити' : 'Не удалось проверить')
                : de ? 'Noch nicht geprüft' : uk ? 'Ще не перевірено' : 'Ещё не проверено';
  const content = row?.text
      ? <div className="kolin-saved-page__content">
          {row.isCurrent === false && <small>{de ? 'Historischer Stand - neue Schülerantworten sind noch nicht geprüft.' : uk ? 'Попередня версія - нові записи учня ще не перевірено.' : 'Предыдущая версия - новые записи ученика ещё не проверены.'}</small>}
          <KolinRichText text={row.text} />
          {row.finishedAt && <small>{new Date(row.finishedAt).toLocaleTimeString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}</small>}
        </div>
      : solution ? null
      : <p>{de ? 'Noch keine abgeschlossene Prüfung für diese Seite. Fehlende Analyse bedeutet nicht fehlerfrei.'
        : uk ? 'Для цієї сторінки ще немає завершеної перевірки. Відсутність результату не означає, що помилок немає.' : 'Для этой страницы ещё нет завершённой проверки. Отсутствие результата не означает, что ошибок нет.'}</p>;
  // Keep the solution node and its open state in the owner-only pilot.
  const [solutionOpen, setSolutionOpen] = useState<boolean | null>(null);
  const solutionBlock = solution
    ? <details className="kolin-saved-page__solution"
        open={ownerScrollPilot ? solutionOpen ?? !row?.text : !row?.text}
        onToggle={ownerScrollPilot ? event => setSolutionOpen(event.currentTarget.open) : undefined}
        key={ownerScrollPilot ? 'solution' : row?.text ? 'checked' : 'unchecked'}>
        <summary>{de ? 'Lösungsweg' : uk ? 'Як розв\'язувати' : 'Как решать'}</summary>
        <div className="kolin-saved-page__content"><KolinRichText text={solution} /></div>
      </details>
    : null;
  if (inline) return <aside className={`kolin-saved-page kolin-saved-page--inline${solutionOnly ? ' kolin-saved-page--solution-only' : ''}`} data-review-page={pageNumber} tabIndex={ownerScrollPilot ? -1 : 0}
    aria-label={solutionOnly ? (de ? `Lösungsweg · ${pageNumber}` : uk ? `Розв'язок аркуша · ${pageNumber}` : `Решение листа · ${pageNumber}`) : de ? `Seitenprüfung · ${pageNumber}` : uk ? `Перевірка аркуша · ${pageNumber}` : `Проверка листа · ${pageNumber}`}>
    <header><strong>{de ? 'Seite' : uk ? 'Аркуш' : 'Лист'} {pageNumber}</strong>
      {onCheck ? <button type="button" className="kolin-saved-page__check"
        style={{ border: '1px solid #e8884d', borderRadius: 7, background: '#3a312b', color: '#ffe3d1', padding: '4px 8px', minHeight: 32, cursor: 'pointer' }}
        aria-label={de ? 'Seite ' + pageNumber + ' prüfen' : uk ? 'Перевірити аркуш ' + pageNumber : 'Проверить лист ' + pageNumber}
        aria-busy={checking} disabled={checking || checkDisabled || latest?.state === 'RUNNING'}
        onClick={() => { void runCheck(); }}>
        {checking ? (de ? 'Prüft…' : uk ? 'Перевіряється…' : 'Проверяется…') : (de ? 'Prüfen' : uk ? 'Перевірити' : 'Проверить')}
      </button> : solutionOnly ? null : <span>Kolyn</span>}
    </header>
    {ownerScrollPilot ? <div ref={reviewScroll} className="kolin-saved-page__scroll-body"
        tabIndex={0} role="region" aria-label={de ? `Lösungen · Seite ${pageNumber}` : uk ? `Розв'язки · Аркуш ${pageNumber}` : `Решения · Лист ${pageNumber}`}>
      {message && <div className="kolin-saved-page__status" role="status">{message}</div>}
      {solutionOnly ? null : <div className="kolin-saved-page__status" role="status">{status}</div>}
      {solutionOnly ? (solution ? null : <p>{de ? 'Für diese Seite ist kein Lösungsweg gespeichert.' : uk ? 'Для цього аркуша розв\'язок не збережено.' : 'Для этого листа решение не сохранено.'}</p>) : content}{solutionBlock}
    </div> : <>
      {message && <div className="kolin-saved-page__status" role="status">{message}</div>}
      <div className="kolin-saved-page__status" role="status">{status}</div>
      {row?.text ? <>{content}{solutionBlock}</> : <>{solutionBlock}{content}</>}
    </>}
  </aside>;
  return <details className="kolin-saved-page">
    <summary>{de ? 'Seite' : uk ? 'Аркуш' : 'Лист'} {pageNumber} · <span role="status">{status}</span></summary>
    {ownerScrollPilot || row?.text ? <>{content}{solutionBlock}</> : <>{solutionBlock}{content}</>}
  </details>;
}

export function SavedPageAnalysis({ classId, studentId, pageNumber, boardId, de, enabled }: {
  classId: string; studentId?: string; pageNumber?: number; boardId?: string; de: boolean; enabled: boolean;
}) {
  const current = useSavedPageAnalyses(classId, studentId, boardId, enabled && Boolean(pageNumber));
  if (!enabled || !studentId || !pageNumber) return null;
  return <PageAnalysisFeedback current={current} pageNumber={pageNumber} de={de} />;
}
