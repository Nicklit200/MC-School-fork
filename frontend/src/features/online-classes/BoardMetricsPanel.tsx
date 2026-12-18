import { useEffect, useState, useSyncExternalStore } from 'react';
import { onlineClassesApi } from '../../api/onlineClasses';
import { boardMetrics, watchGestureFrames } from './boardMetrics';
import { canPreviewBoard } from './boardPreview';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

type Summary = Awaited<ReturnType<typeof onlineClassesApi.connectionSummary>>;

const CAUSES: [string, string, string][] = [
  ['MEDIA_RECONNECTING', 'переподключение', 'перепідключення'],
  ['CONNECTION_LOST', 'обрыв', 'обрив'],
  ['PAGE_RELOADED', 'перезагрузка страницы', 'перезавантаження сторінки'],
  ['MEDIA_NETWORK', 'сеть', 'мережа'],
  ['MEDIA_SIGNALING', 'сигнальный канал', 'сигнальний канал'],
  ['MEDIA_QUALITY_POOR', 'слабая связь', 'слабкий зв’язок'],
];

/** `?metrics=1` in the lesson address turns the panel on for this device, `?metrics=0` off. */
function applyAddressSwitch(): void {
  try {
    const value = new URLSearchParams(window.location.search).get('metrics');
    if (value === '1') boardMetrics.setEnabled(true);
    if (value === '0') boardMetrics.setEnabled(false);
  } catch { /* no address to read */ }
}

const ms = (value: number | undefined) => value === undefined ? '…' : value >= 1000 ? `${(value / 1000).toFixed(1)} с` : `${Math.round(value)} мс`;

/** Owner-only measurements of the board on this device, and of the lesson's connections. */
export function BoardMetricsPanel({ classId, userId, host }: { classId: string; userId: string; host: boolean }) {
  const uk = useIsUkrainian();
  const allowed = canPreviewBoard(userId);
  useState(() => { if (allowed) applyAddressSwitch(); });
  const metrics = useSyncExternalStore(boardMetrics.subscribe, boardMetrics.get);
  const on = allowed && boardMetrics.enabled();
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => on ? watchGestureFrames() : undefined, [on]);
  useEffect(() => {
    if (!on || !host) return;
    let active = true;
    const load = () => onlineClassesApi.connectionSummary(classId).then(rows => { if (active) setSummary(rows); }).catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [on, host, classId]);

  if (!on) return null;
  const causes = (counts: Record<string, number>) => CAUSES.filter(([key]) => counts[key]).map(([key, label, labelUk]) => `${uk ? labelUk : label} ${counts[key]}`).join(', ') || (uk ? 'без збоїв' : 'без сбоев');
  return <aside className="board-metrics" aria-label={uk ? 'Вимірювання дошки' : 'Замеры доски'}>
    <header><strong>{uk ? 'Вимірювання' : 'Замеры'}</strong>
      <button type="button" onClick={() => boardMetrics.setEnabled(false)} aria-label={uk ? 'Сховати вимірювання' : 'Скрыть замеры'}>×</button></header>
    <dl>
      <dt>{uk ? 'Сторінки' : 'Страницы'}</dt><dd>{metrics.pageSource === 'server' ? (uk ? 'зображення із сервера' : 'картинки с сервера') : metrics.pageSource === 'device' ? (uk ? 'малює пристрій' : 'рисует устройство') : '…'}</dd>
      <dt>{uk ? 'Перша сторінка' : 'Первая страница'}</dt><dd>{ms(metrics.firstPageMs)}</dd>
      <dt>{uk ? 'Чітка сторінка' : 'Резкая страница'}</dt><dd>{ms(metrics.sharpPageMs)}</dd>
      <dt>{uk ? 'PDF: завантаження / відкриття' : 'PDF: загрузка / открытие'}</dt><dd>{ms(metrics.pdfDownloadMs)} / {ms(metrics.pdfOpenMs)}</dd>
      <dt>{uk ? 'Жест: кадрів за секунду' : 'Жест: кадров в секунду'}</dt><dd>{metrics.gestureFps ?? '…'}</dd>
      <dt>{uk ? 'Жест: найгірший кадр' : 'Жест: худший кадр'}</dt><dd>{ms(metrics.gestureWorstFrameMs)}</dd>
      <dt>{uk ? 'Після відпускання' : 'После отпускания'}</dt><dd>{ms(metrics.releaseWorstFrameMs)}</dd>
      <dt>{uk ? 'Цей пристрій' : 'Это устройство'}</dt><dd>{causes(metrics.incidents)}</dd>
    </dl>
    {host && summary && <ul>{summary.map(row => <li key={row.userId}><b>{row.name}</b>: {causes(row.counts)}</li>)}</ul>}
  </aside>;
}
