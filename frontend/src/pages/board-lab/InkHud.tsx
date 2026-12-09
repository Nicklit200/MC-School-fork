import { useEffect, useMemo, useRef, useState } from 'react';
import { detectTabletInkBackend, getTabletInkPlatform } from '../../lib/tabletInkInput';
import type { InkMeter } from './inkMeter';
import {
  type InkRecorder, type ReplayHandle, RecordingError, SAMPLE_STRIDE,
  readRecordingFile, replayRecording, saveRecording,
} from './inkRecording';
import { hudTiles, probeReport } from './inkReport';

/** The panel reads the meter this often; the board never re-renders for it. */
const REFRESH_MS = 250;
export const FILL_SIZES = [100, 300, 1000] as const;

const BACKEND: Record<string, string> = {
  'ios-touch': 'touch (iPad)', pointer: 'pointer', 'legacy-touch': 'touch и мышь (старый браузер)',
};
const STOPPED: Record<string, string> = {
  samples: 'Запись остановлена сама: достигнут предел 120 000 точек.',
  time: 'Запись остановлена сама: прошло 5 минут.',
};

interface Props {
  meter: InkMeter;
  recorder: InkRecorder;
  board: () => HTMLElement | null;
  /** Remounts the board with this many generated lines on the first page. */
  onFill: (lines: number) => void;
}
type Notice = { text: string; error?: boolean } | null;

const count = (value: number) => value.toLocaleString('ru-RU');

/** Measuring instruments of the board sandbox: a strip of tiles above the board, never over it. */
export function InkHud({ meter, recorder, board, onFill }: Props) {
  const backend = useMemo(() => detectTabletInkBackend(getTabletInkPlatform()), []);
  const replay = useRef<ReplayHandle | null>(null);
  const read = () => ({
    snapshot: meter.snapshot(),
    recording: recorder.recording, samples: recorder.samples, seconds: Math.floor(recorder.elapsedMs / 1000),
    stored: recorder.current, stopReason: recorder.stopReason,
    replay: replay.current?.progress() ?? null,
  });
  const [view, setView] = useState(read);
  const [notice, setNotice] = useState<Notice>(null);
  const [manualCopy, setManualCopy] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setView(read()), REFRESH_MS);
    return () => {
      window.clearInterval(timer);
      replay.current?.stop();
      // Closing the panel ends a recording but keeps it for saving later.
      recorder.stop();
    };
  }, [meter, recorder]);

  const refresh = (next: Notice) => { setNotice(next); setView(read()); };
  const stopReplay = () => { replay.current?.stop(); replay.current = null; };

  const copy = () => {
    const text = probeReport(meter.snapshot(), new Date(), BACKEND[backend]);
    const manual = () => { setManualCopy(text); setNotice(null); };
    try {
      // Asked for inside the tap itself: Safari refuses the clipboard later.
      const written = navigator.clipboard?.writeText(text);
      if (!written) { manual(); return; }
      written.then(() => { setManualCopy(null); setNotice({ text: 'Замеры скопированы. Вставьте их в сообщение.' }); }, manual);
    } catch { manual(); }
  };

  const toggleRecording = () => {
    if (recorder.recording) { recorder.stop(); refresh({ text: 'Запись остановлена.' }); return; }
    stopReplay();
    refresh(recorder.start() ? null : { text: 'Доска ещё не готова, запись не началась.', error: true });
  };

  const save = () => {
    if (!recorder.current) return;
    saveRecording(recorder.current).then(
      result => setNotice(result === 'cancelled' ? null : { text: result === 'shared' ? 'Запись передана.' : 'Запись сохранена в файл.' }),
      error => setNotice({ text: error instanceof RecordingError ? error.message : 'Не удалось сохранить запись.', error: true }));
  };

  const open = (file: File | undefined) => {
    if (!file) return;
    stopReplay();
    recorder.stop();
    readRecordingFile(file).then(
      recording => { recorder.load(recording); refresh({ text: 'Запись открыта.' }); },
      error => refresh({ text: error instanceof RecordingError ? error.message : 'Не удалось открыть файл записи.', error: true }));
  };

  const toggleReplay = () => {
    if (replay.current) { stopReplay(); refresh({ text: 'Повтор остановлен.' }); return; }
    const root = board();
    if (!recorder.current || !root) return;
    // There the board takes the pen from native touch events and ignores synthetic pointer events.
    if (backend === 'ios-touch') { setNotice({ text: 'Повтор записи работает на компьютере' }); return; }
    const handle = replayRecording(recorder.current, { root });
    replay.current = handle;
    refresh(null);
    void handle.done.then(outcome => {
      if (replay.current !== handle) return;
      replay.current = null;
      refresh(!outcome.completed ? { text: 'Повтор прерван.', error: true }
        : { text: `Повтор закончен: линий ${outcome.lines}${outcome.skipped ? `, мимо доски ${outcome.skipped}` : ''}.` });
    });
  };

  const stored = view.stored;
  const storedSamples = stored ? (stored.pointer.length + stored.touch.length) / SAMPLE_STRIDE : 0;
  const status = view.recording ? `Идёт запись: ${count(view.samples)} точек, ${view.seconds} с`
    : view.replay && replay.current ? `Идёт повтор: ${Math.floor(view.replay.ms / 1000)} из ${Math.ceil(view.replay.total / 1000)} с`
    : stored ? `Запись готова: ${count(storedSamples)} точек, ${Math.round(stored.durationMs / 1000)} с. ${view.stopReason ? STOPPED[view.stopReason] ?? '' : ''}`
    : 'Записи почерка пока нет.';

  return <section className="board-lab__hud" aria-label="Приборы">
    <dl className="board-lab__tiles">
      {hudTiles(view.snapshot).map(tile => <div key={tile.key} className={`board-lab__tile${tile.wide ? ' board-lab__tile--wide' : ''}`} data-tile={tile.key}>
        <dt>{tile.label}</dt>
        <dd className="board-lab__tile-value">{tile.value}</dd>
        <dd className="board-lab__tile-note">{tile.note}</dd>
      </div>)}
    </dl>
    <div className="board-lab__hud-actions">
      <button type="button" className="btn btn--ghost" onClick={() => { meter.reset(); refresh({ text: 'Замеры сброшены.' }); }}>Сбросить замеры</button>
      <button type="button" className="btn btn--ghost" onClick={copy}>Скопировать замеры</button>
      <span className="board-lab__hud-divider" aria-hidden="true" />
      <button type="button" className={`btn btn--ghost${view.recording ? ' board-lab__hud-live' : ''}`} onClick={toggleRecording}>
        {view.recording ? 'Остановить запись' : 'Записать почерк'}
      </button>
      <button type="button" className="btn btn--ghost" disabled={!stored || view.recording} onClick={save}>Сохранить запись</button>
      <label className={`btn btn--ghost board-lab__file${view.recording ? ' board-lab__hud-off' : ''}`}>
        Открыть запись
        <input type="file" accept="application/json,.json" disabled={view.recording} onChange={event => {
          open(event.target.files?.[0]); event.target.value = '';
        }} />
      </label>
      <button type="button" className={`btn btn--ghost${replay.current ? ' board-lab__hud-live' : ''}`}
        disabled={!stored || view.recording} onClick={toggleReplay}>
        {replay.current ? 'Остановить повтор' : 'Повторить запись'}
      </button>
      <span className="board-lab__hud-divider" aria-hidden="true" />
      <span className="board-lab__hud-fill">
        Исписать страницу:
        {FILL_SIZES.map(lines => <button key={lines} type="button" className="btn btn--ghost" aria-label={`Исписать страницу: ${lines} линий`}
          onClick={() => { stopReplay(); recorder.stop(); onFill(lines); }}>{lines}</button>)}
        линий
      </span>
    </div>
    <p className="board-lab__hud-status">
      <span role="status">{status}</span>
      {notice && <span className={notice.error ? 'board-lab__hud-error' : 'board-lab__hud-notice'} role={notice.error ? 'alert' : 'status'}>{notice.text}</span>}
      {/* With the strip closed the board has its lesson size, which is the fairer measurement. */}
      <span className="board-lab__hud-hint">Замеры идут и когда приборы закрыты.</span>
    </p>
    {manualCopy !== null && <div className="board-lab__hud-copy">
      <p>Скопировать само не получилось. Выделите текст ниже и скопируйте его.</p>
      <textarea readOnly rows={6} value={manualCopy} aria-label="Замеры" onFocus={event => event.currentTarget.select()} />
      <button type="button" className="btn btn--ghost" onClick={() => setManualCopy(null)}>Закрыть</button>
    </div>}
  </section>;
}
