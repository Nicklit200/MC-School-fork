import { useEffect, useMemo, useRef, useState } from 'react';
import { detectTabletInkBackend, getTabletInkPlatform } from '../../lib/tabletInkInput';
import type { InkMeter } from './inkMeter';
import {
  type InkRecorder, type InkRecording, type ReplayHandle, type ReplayOutcome, type ReplayPlan, RecordingError, SAMPLE_STRIDE, SAVE_BLOCKED,
  canSaveRecording, readRecordingFile, replayPlan, replayRecording, saveRecording,
} from './inkRecording';
import { hudFacts, hudTiles, plural, probeReport, toolName } from './inkReport';

/** The panel reads the meter this often; the board never re-renders for it. */
const REFRESH_MS = 250;
export const FILL_SIZES = [100, 300, 1000] as const;

const BACKEND: Record<string, string> = {
  'ios-touch': 'touch (iPad)', pointer: 'pointer', 'legacy-touch': 'touch и мышь (старый браузер)',
};
const STOPPED: Record<string, string> = {
  samples: 'Остановлена сама: предел 120 000 точек.',
  time: 'Остановлена сама: прошло 5 минут.',
};
export const REPLAY_REFUSED = 'На iPad повтор не работает. Сохраните запись и откройте её на компьютере.';
export const CONFIRM_REPLACE = 'Прошлая запись не сохранена. Нажмите «Записать почерк» ещё раз, чтобы заменить её.';
export const DOWNLOAD_SENT = 'Файл отправлен в загрузки. Если его там нет, нажмите «Сохранить запись» ещё раз.';

interface Props {
  meter: InkMeter;
  recorder: InkRecorder;
  board: () => HTMLElement | null;
  /** The running replay. The page owns it, so that a new board can stop it. */
  replay: { current: ReplayHandle | null };
  /** Remounts the board with this many generated lines on the first page. */
  onFill: (lines: number) => void;
}
type Notice = { text: string; error?: boolean } | null;

const count = (value: number) => value.toLocaleString('ru-RU');
const points = (value: number) => `${count(value)} ${plural(value, 'точка', 'точки', 'точек')}`;
const sampleCount = (recording: InkRecording) => (recording.pointer.length + recording.touch.length) / SAMPLE_STRIDE;

/** What a recording that just stopped left behind, in the owner's words. */
function stoppedText(recorder: InkRecorder): string {
  if (!recorder.empty) return 'Запись остановлена.';
  return recorder.current ? 'На доске ничего не написали, запись пуста. Прошлая запись осталась.' : 'На доске ничего не написали, запись пуста.';
}

function openedText(recording: InkRecording, plan: ReplayPlan): string {
  // An iPad delivers every line twice; when the two streams disagree, one of them lost a line.
  if (!recording.pointer.length || !recording.touch.length || plan.starts.pointer === plan.starts.touch) return 'Запись открыта.';
  return `Запись открыта. Начал линий: pointer ${plan.starts.pointer}, touch ${plan.starts.touch}; повтор возьмёт ${plan.stream}.`;
}

function replayText(outcome: ReplayOutcome, plan: ReplayPlan): string {
  const parts = [`Повтор закончен: ${outcome.lines} ${plural(outcome.lines, 'линия', 'линии', 'линий')}.`];
  if (outcome.skipped) parts.push(`Не попали на страницу: ${outcome.skipped}.`);
  if (plan.controls) parts.push(`Нажатий мимо страниц пропущено: ${plan.controls}.`);
  const tools = Object.entries(plan.tools).map(([tool, lines]) => `«${toolName(tool)}» ${lines}`).join(', ');
  // A replayed tap does not press a toolbar button, so the tool never changes during a replay.
  parts.push(tools ? `Рисует выбранным сейчас инструментом; в записи: ${tools}.` : 'Рисует выбранным сейчас инструментом.');
  return parts.join(' ');
}

/** Measuring instruments of the board sandbox: a strip of tiles above the board, never over it. */
export function InkHud({ meter, recorder, board, replay, onFill }: Props) {
  const backend = useMemo(() => detectTabletInkBackend(getTabletInkPlatform()), []);
  const read = () => ({
    snapshot: meter.snapshot(),
    recording: recorder.recording, samples: recorder.samples, seconds: Math.floor(recorder.elapsedMs / 1000),
    stored: recorder.current, stopReason: recorder.stopReason, saved: recorder.saved,
    replay: replay.current?.progress() ?? null,
  });
  const [view, setView] = useState(read);
  const [notice, setNotice] = useState<Notice>(null);
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const saving = useRef(false);
  const copyBox = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setView(read()), REFRESH_MS);
    // A recording that stops by itself shows at once, not a quarter of a second later.
    const unsubscribe = recorder.subscribe(() => setView(read()));
    return () => {
      window.clearInterval(timer);
      unsubscribe();
      // A recording goes on with the panel closed: that is when the board has its lesson size.
      replay.current?.stop();
      replay.current = null;
    };
  }, [meter, recorder, replay]);

  const refresh = (next: Notice) => { setNotice(next); setView(read()); };
  const stopReplay = () => { const handle = replay.current; replay.current = null; handle?.stop(); };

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
    // The button the owner saw decides. A recording that reached its limit a moment
    // ago must not be answered with a new one that would take its place.
    if (view.recording) {
      if (!recorder.recording) { refresh(null); return; }
      recorder.stop();
      refresh({ text: stoppedText(recorder) });
      return;
    }
    if (recorder.recording) { refresh(null); return; }
    // Asked once: the question is on screen until the next press.
    if (recorder.current && !recorder.saved && notice?.text !== CONFIRM_REPLACE) { refresh({ text: CONFIRM_REPLACE }); return; }
    stopReplay();
    if (!recorder.start()) { refresh({ text: 'Доска ещё не готова, запись не началась.', error: true }); return; }
    refresh(canSaveRecording() ? null : { text: SAVE_BLOCKED, error: true });
  };

  const save = () => {
    const recording = recorder.current;
    // A second tap while the share sheet is open would only be refused by the browser.
    if (!recording || saving.current) return;
    saving.current = true;
    saveRecording(recording).then(
      result => {
        if (result === 'cancelled') { setNotice(null); return; }
        if (recorder.current === recording) recorder.markSaved();
        refresh({ text: result === 'shared' ? 'Запись передана.' : DOWNLOAD_SENT });
      },
      error => setNotice({ text: error instanceof RecordingError ? error.message : 'Не удалось сохранить запись.', error: true }),
    ).finally(() => { saving.current = false; });
  };

  const open = (file: File | undefined) => {
    if (!file) return;
    stopReplay();
    recorder.stop();
    readRecordingFile(file).then(
      recording => { recorder.load(recording); refresh({ text: openedText(recording, replayPlan(recording)) }); },
      error => refresh({ text: error instanceof RecordingError ? error.message : 'Не удалось открыть файл записи.', error: true }));
  };

  const toggleReplay = () => {
    if (replay.current) { stopReplay(); refresh({ text: 'Повтор остановлен.' }); return; }
    const root = board();
    if (!recorder.current || !root) return;
    // There the board takes the pen from native touch events and ignores synthetic pointer events.
    if (backend === 'ios-touch') { refresh({ text: REPLAY_REFUSED, error: true }); return; }
    const handle = replayRecording(recorder.current, { root });
    replay.current = handle;
    refresh(null);
    void handle.done.then(outcome => {
      // Stopped by the button above or by the panel closing: that already said so.
      if (replay.current !== handle) return;
      replay.current = null;
      refresh(outcome.completed ? { text: replayText(outcome, handle.plan) }
        : outcome.stopped ? { text: 'Повтор остановлен: доска сменилась.' }
        : { text: 'Повтор прерван: запись не удалось проиграть.', error: true });
    });
  };

  const stored = view.stored;
  const status = view.recording ? `Идёт запись: ${points(view.samples)}, ${view.seconds} с`
    : view.replay && replay.current ? `Идёт повтор: ${Math.floor(view.replay.ms / 1000)} из ${Math.ceil(view.replay.total / 1000)} с`
    : stored ? [`Запись готова: ${points(sampleCount(stored))}, ${Math.round(stored.durationMs / 1000)} с.`,
      view.saved ? '' : 'Не сохранена.', view.stopReason ? STOPPED[view.stopReason] ?? '' : ''].filter(Boolean).join(' ')
    : 'Записи почерка пока нет.';

  return <section className="board-lab__hud" aria-label="Приборы">
    <dl className="board-lab__tiles">
      {hudTiles(view.snapshot).map(tile => <div key={tile.key} className="board-lab__tile" data-tile={tile.key}>
        <dt>{tile.label}</dt>
        <dd className="board-lab__tile-value">{tile.value}</dd>
        <dd className="board-lab__tile-note">{tile.note}</dd>
      </div>)}
    </dl>
    <p className="board-lab__hud-facts">{hudFacts(view.snapshot)}</p>
    <div className="board-lab__hud-actions">
      <span className="board-lab__hud-group">
        <button type="button" className="btn btn--ghost" onClick={() => { meter.reset(); refresh({ text: 'Замеры сброшены.' }); }}>Сбросить замеры</button>
        <button type="button" className="btn btn--ghost" onClick={copy}>Скопировать замеры</button>
      </span>
      <span className="board-lab__hud-group">
        <button type="button" className={`btn btn--ghost board-lab__hud-toggle${view.recording ? ' board-lab__hud-live' : ''}`} onClick={toggleRecording}>
          {view.recording ? 'Остановить запись' : 'Записать почерк'}
        </button>
        <button type="button" className="btn btn--ghost" disabled={!stored || view.recording} onClick={save}>Сохранить запись</button>
        <label className={`btn btn--ghost board-lab__file${view.recording ? ' board-lab__hud-off' : ''}`}>
          Открыть запись
          <input type="file" accept="application/json,.json" disabled={view.recording} onChange={event => {
            open(event.target.files?.[0]); event.target.value = '';
          }} />
        </label>
        <button type="button" className={`btn btn--ghost board-lab__hud-toggle${replay.current ? ' board-lab__hud-live' : ''}`}
          disabled={!stored || view.recording} onClick={toggleReplay}>
          {replay.current ? 'Остановить повтор' : 'Повторить запись'}
        </button>
      </span>
      <span className="board-lab__hud-group board-lab__hud-fill">
        Очистить и исписать:
        {FILL_SIZES.map(lines => <button key={lines} type="button" className="btn btn--ghost" aria-label={`Очистить доску и исписать страницу: ${lines} линий`}
          onClick={() => { onFill(lines); refresh(null); }}>{lines}</button>)}
        линий
      </span>
    </div>
    {/* Two lines of a fixed height: nothing in them may move the board while a line is being written. */}
    <div className="board-lab__hud-status">
      <p>
        {/* Not a live region: the counter changes four times a second. */}
        <span className="board-lab__hud-state">{status}</span>
        {/* With the panel closed the board has its lesson size, which is the fairer measurement. */}
        <span className="board-lab__hud-hint">Замеры и запись идут и когда приборы закрыты.</span>
      </p>
      <p className={notice?.error ? 'board-lab__hud-error' : 'board-lab__hud-notice'} role={notice?.error ? 'alert' : 'status'} title={notice?.text}>
        {notice?.text ?? ''}
      </p>
    </div>
    {manualCopy !== null && <div className="board-lab__hud-copy">
      <p>Скопировать само не получилось. Нажмите «Выделить всё» и скопируйте текст.</p>
      <textarea ref={copyBox} readOnly rows={6} value={manualCopy} aria-label="Замеры" onFocus={event => event.currentTarget.select()} />
      <button type="button" className="btn btn--ghost" onClick={() => {
        const box = copyBox.current;
        if (!box) return;
        box.focus();
        // select() alone does nothing in Safari on an iPad for a field that is read only.
        box.setSelectionRange(0, box.value.length);
      }}>Выделить всё</button>
      <button type="button" className="btn btn--ghost" onClick={() => setManualCopy(null)}>Закрыть</button>
    </div>}
  </section>;
}

/**
 * Shown instead of the panel while it is closed and a recording made with it
 * is still running or waiting to be saved, so that closing the panel to write
 * on the full board never loses sight of the recording.
 */
export function InkRecordingStrip({ recorder }: { recorder: InkRecorder }) {
  const read = () => ({ recording: recorder.recording, stored: recorder.current, empty: recorder.empty, reason: recorder.stopReason, saved: recorder.saved });
  const [view, setView] = useState(read);
  useEffect(() => { setView(read()); return recorder.subscribe(() => setView(read())); }, [recorder]);
  const text = view.recording ? 'Идёт запись почерка.'
    : view.empty ? 'Запись остановлена: на доске ничего не написали.'
    : view.stored ? [view.saved ? 'Запись готова.' : 'Запись готова, но не сохранена.', view.reason ? STOPPED[view.reason] ?? '' : '',
      'Откройте приборы, чтобы сохранить её.'].filter(Boolean).join(' ')
    : 'Записи почерка нет.';
  return <div className="board-lab__rec">
    <span className={view.recording ? 'board-lab__hud-live' : undefined} role="status">{text}</span>
    {/* Kept in place when the recording ends by itself, so that nothing moves under the pen. */}
    <button type="button" className="btn btn--ghost" disabled={!view.recording} onClick={() => recorder.stop()}>Остановить запись</button>
  </div>;
}
