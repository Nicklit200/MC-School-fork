import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONFIRM_REPLACE, DOWNLOAD_SENT, InkHud, InkRecordingStrip, REPLAY_REFUSED } from './InkHud';
import { type Capabilities, InkMeter } from './inkMeter';
import { type InkRecording, InkRecorder, MAX_DURATION_MS, PHASE, DEVICE, type ReplayHandle, SAVE_BLOCKED, serializeRecording } from './inkRecording';
import { NO_DATA, REPORT_HEADER } from './inkReport';

const CAPABILITIES: Capabilities = {
  coalesced: true, predicted: false, rawUpdate: false, dpr: 2, screen: [820, 1180], userAgent: 'test', maxTouchPoints: 5,
};
const RECORDING: InkRecording = {
  format: 'mc-ink-recording', version: 1, createdAt: '2026-01-01T00:00:00.000Z', userAgent: 'test', devicePixelRatio: 2,
  board: { width: 800, height: 600 }, durationMs: 40,
  pointer: [
    0, PHASE.down, 1, DEVICE.pen, 10, 10, 0.5, 0,
    20, PHASE.move, 1, DEVICE.pen, 20, 20, 0.5, 0,
    40, PHASE.up, 1, DEVICE.pen, 20, 20, 0, 0,
  ],
  touch: [], pages: [],
};
const IPAD_APP = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15';

const saved = ['userAgent', 'clipboard', 'share', 'canShare'].map(key => [key, Object.getOwnPropertyDescriptor(navigator, key)] as const);
const setNavigator = (key: string, value: unknown) => Object.defineProperty(navigator, key, { configurable: true, value });

function mount() {
  const root = document.body.appendChild(document.createElement('main'));
  const meter = new InkMeter({ root: () => root, stages: () => [], requestFrame: () => 1, cancelFrame: () => {}, capabilities: CAPABILITIES });
  const recorder = new InkRecorder({ root: () => root });
  const replay: { current: ReplayHandle | null } = { current: null };
  const onFill = vi.fn();
  const view = render(<InkHud meter={meter} recorder={recorder} board={() => root} replay={replay} onFill={onFill} />);
  return { root, meter, recorder, replay, onFill, view };
}
const tile = (key: string) => document.querySelector(`[data-tile="${key}"] .board-lab__tile-value`)?.textContent;
const state = () => document.querySelector('.board-lab__hud-state')?.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** A pen line of three events on the board, so that a recording has something in it. */
function write(root: Element) {
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { pointerId: 1, pointerType: 'pen', clientX: 5, clientY: 5, pressure: 0.5 });
    root.dispatchEvent(event);
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(navigator, key, descriptor); else Reflect.deleteProperty(navigator, key);
  }
  Reflect.deleteProperty(window, 'ontouchstart');
  Reflect.deleteProperty(document, 'elementFromPoint');
});

describe('instrument panel', () => {
  it('says there is no data until a line has been drawn', () => {
    mount();
    for (const key of ['device', 'raw', 'accepted', 'fps', 'latency', 'penUp', 'points']) expect(tile(key)).toBe(NO_DATA);
    expect(state()).toBe('Записи почерка пока нет.');
    expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeDisabled();
  });

  it('shows eight tiles of one size and the facts about the device as one line under them', () => {
    mount();
    expect([...document.querySelectorAll('.board-lab__tile')].map(node => node.getAttribute('data-tile'))).toEqual(
      ['device', 'raw', 'accepted', 'fps', 'latency', 'penUp', 'points', 'canvases']);
    expect(document.querySelector('.board-lab__tile--wide')).toBeNull();
    expect(document.querySelector('.board-lab__hud-facts')?.textContent).toBe('Браузер, экран 820×1180, DPR 2, промежуточные точки: да, прогноз точек: нет, rawupdate: нет');
  });

  it('reads the meter at most four times a second', () => {
    vi.useFakeTimers();
    const { meter } = mount();
    const snapshot = vi.spyOn(meter, 'snapshot');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(snapshot.mock.calls.length).toBeLessThanOrEqual(4);
    expect(snapshot.mock.calls.length).toBeGreaterThan(0);
  });

  it('shows a finished line after the next refresh', () => {
    vi.useFakeTimers();
    const { meter } = mount();
    meter.strokeStart('pen');
    meter.sample(true);
    meter.strokeEnd(12);
    act(() => { vi.advanceTimersByTime(250); });
    expect(tile('points')).toBe('12');
  });

  it('copies the report inside the click and confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator('clipboard', { writeText });
    mount();
    press('Скопировать замеры');
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0][0]).split('\n')[0]).toBe(REPORT_HEADER);
    expect(await screen.findByText('Замеры скопированы. Вставьте их в сообщение.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Замеры' })).toBeNull();
  });

  it.each([
    ['the clipboard refuses', { writeText: () => Promise.reject(new Error('denied')) }],
    ['the clipboard throws', { writeText: () => { throw new Error('insecure'); } }],
    ['there is no clipboard', undefined],
  ])('offers the whole text to copy by hand when %s', async (_name, value) => {
    setNavigator('clipboard', value);
    mount();
    press('Скопировать замеры');
    const text = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Замеры' });
    expect(text.readOnly).toBe(true);
    expect(text.value.split('\n')[0]).toBe(REPORT_HEADER);
    expect(text.value.split('\n').at(-1)).toMatch(/^json: \{/);
    expect(screen.getByText('Скопировать само не получилось. Нажмите «Выделить всё» и скопируйте текст.')).toBeInTheDocument();
    // The box shows six lines of about thirty: selecting by hand would take a part of the report.
    text.setSelectionRange(3, 3);
    press('Выделить всё');
    expect([text.selectionStart, text.selectionEnd]).toEqual([0, text.value.length]);
    expect(document.activeElement).toBe(text);
    press('Закрыть');
    expect(screen.queryByRole('textbox', { name: 'Замеры' })).toBeNull();
  });

  it('records, counts the samples in good Russian and keeps the recording when stopped', () => {
    vi.useFakeTimers();
    const { root, recorder } = mount();
    press('Записать почерк');
    expect(recorder.recording).toBe(true);
    write(root);
    act(() => { vi.advanceTimersByTime(250); });
    expect(state()).toBe('Идёт запись: 3 точки, 0 с');
    press('Остановить запись');
    expect(recorder.recording).toBe(false);
    expect(screen.getByText('Запись остановлена.')).toBeInTheDocument();
    expect(state()).toBe('Запись готова: 3 точки, 0 с. Не сохранена.');
    expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeEnabled();
  });

  it('keeps the ticking counter out of the live regions', () => {
    mount();
    press('Сбросить замеры');
    expect(document.querySelector('.board-lab__hud-state')?.closest('[role], [aria-live]')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Замеры сброшены.');
  });

  it('goes on recording when the panel closes, so that the full board can be written on', () => {
    const { root, recorder, view } = mount();
    press('Записать почерк');
    write(root);
    view.unmount();
    expect(recorder.recording).toBe(true);
    write(root);
    expect(recorder.samples).toBe(6);
    expect(recorder.stop()?.pointer).toHaveLength(6 * 8);
  });

  it('shows a recording that stopped by itself at once, and does not take the next press for a new recording', () => {
    vi.useFakeTimers();
    const { root, recorder } = mount();
    press('Записать почерк');
    write(root);
    // The five minutes run out: no quarter of a second in which the button still says "stop".
    act(() => { vi.advanceTimersByTime(MAX_DURATION_MS); });
    expect(recorder).toMatchObject({ recording: false, stopReason: 'time' });
    expect(screen.queryByRole('button', { name: 'Остановить запись' })).toBeNull();
    expect(state()).toBe('Запись готова: 3 точки, 300 с. Не сохранена. Остановлена сама: прошло 5 минут.');
    const first = recorder.current;
    // The owner's finger was already on its way to "stop".
    press('Записать почерк');
    expect(recorder.recording).toBe(false);
    expect(screen.getByRole('status')).toHaveTextContent(CONFIRM_REPLACE);
    expect(recorder.current).toBe(first);
    // Asked once: the second press means it.
    press('Записать почерк');
    expect(recorder.recording).toBe(true);
  });

  it('acts on the button the owner saw, even if the recording ended a moment before the press', () => {
    vi.useFakeTimers();
    // A panel that hears of the stop only at its next refresh, a quarter of a second later.
    vi.spyOn(InkRecorder.prototype, 'subscribe').mockReturnValue(() => {});
    const { root, recorder } = mount();
    press('Записать почерк');
    write(root);
    act(() => { recorder.stop('time'); });
    expect(screen.getByRole('button', { name: 'Остановить запись' })).toBeInTheDocument();
    const kept = recorder.current;
    press('Остановить запись');
    // Not a new recording in place of the five minutes just written.
    expect(recorder).toMatchObject({ recording: false, current: kept });
    expect(screen.getByRole('button', { name: 'Записать почерк' })).toBeInTheDocument();
    expect(state()).toBe('Запись готова: 3 точки, 0 с. Не сохранена. Остановлена сама: прошло 5 минут.');
  });

  it('keeps the recording it had when a new one ends with nothing written', () => {
    const { root, recorder } = mount();
    press('Записать почерк');
    press('Остановить запись');
    expect(screen.getByRole('status')).toHaveTextContent('На доске ничего не написали, запись пуста.');
    expect(state()).toBe('Записи почерка пока нет.');
    expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
    press('Записать почерк');
    write(root);
    press('Остановить запись');
    const first = recorder.current;
    press('Записать почерк');
    press('Записать почерк');
    press('Остановить запись');
    expect(screen.getByRole('status')).toHaveTextContent('На доске ничего не написали, запись пуста. Прошлая запись осталась.');
    expect(recorder.current).toBe(first);
    expect(state()).toBe('Запись готова: 3 точки, 0 с. Не сохранена.');
  });

  it('saves once however often the button is tapped, and then calls the recording saved', async () => {
    let finish: () => void = () => {};
    const share = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    setNavigator('canShare', () => true);
    setNavigator('share', share);
    const { root, recorder } = mount();
    press('Записать почерк');
    write(root);
    press('Остановить запись');
    press('Сохранить запись');
    press('Сохранить запись');
    expect(share).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); });
    expect(await screen.findByText('Запись передана.')).toBeInTheDocument();
    expect(recorder.saved).toBe(true);
    expect(state()).toBe('Запись готова: 3 точки, 0 с.');
    // Saved: a new recording may take its place without a question.
    press('Записать почерк');
    expect(recorder.recording).toBe(true);
  });

  it('does not claim that a download arrived', async () => {
    Object.assign(URL, { createObjectURL: () => 'blob:recording', revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { recorder } = mount();
    act(() => { recorder.load(RECORDING); });
    press('Сохранить запись');
    expect(await screen.findByText(DOWNLOAD_SENT)).toBeInTheDocument();
    expect(DOWNLOAD_SENT).toBe('Файл отправлен в загрузки. Если его там нет, нажмите «Сохранить запись» ещё раз.');
  });

  it('warns before the writing, not after it, where a recording could not be saved', async () => {
    setNavigator('userAgent', IPAD_APP);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { root } = mount();
    press('Записать почерк');
    expect(screen.getByRole('alert')).toHaveTextContent(SAVE_BLOCKED);
    write(root);
    press('Остановить запись');
    press('Сохранить запись');
    expect(await screen.findByRole('alert')).toHaveTextContent(SAVE_BLOCKED);
    expect(click).not.toHaveBeenCalled();
    expect(state()).toBe('Запись готова: 3 точки, 0 с. Не сохранена.');
  });

  it('does not replay where the board takes the pen from native touch events, and says what to do instead', () => {
    setNavigator('userAgent', `${IPAD_APP} Version/17.4 Safari/604.1`);
    Object.defineProperty(window, 'ontouchstart', { configurable: true, value: null });
    const { root, recorder, replay } = mount();
    const seen = vi.fn();
    root.addEventListener('pointerdown', seen);
    act(() => { recorder.load(RECORDING); });
    press('Сбросить замеры');
    press('Повторить запись');
    expect(screen.getByRole('alert')).toHaveTextContent(REPLAY_REFUSED);
    expect(REPLAY_REFUSED).toBe('На iPad повтор не работает. Сохраните запись и откройте её на компьютере.');
    expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeInTheDocument();
    expect(replay.current).toBeNull();
    expect(seen).not.toHaveBeenCalled();
  });

  describe('replay', () => {
    const playing = (recording: InkRecording = RECORDING) => {
      vi.useFakeTimers();
      const parts = mount();
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => parts.root });
      const seen: string[] = [];
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) parts.root.addEventListener(type, () => seen.push(type));
      act(() => { parts.recorder.load(recording); });
      press('Повторить запись');
      return { ...parts, seen };
    };

    it('says how many lines were drawn, with which tool, and what the recording used', async () => {
      const { seen, replay } = playing({ ...RECORDING, lines: [[0, 'pen'], [10, 'erase'], [20, 'pen']] });
      expect(replay.current).not.toBeNull();
      expect(screen.getByRole('button', { name: 'Остановить повтор' })).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(seen).toEqual(['pointerdown', 'pointermove', 'pointerup']);
      expect(screen.getByRole('status')).toHaveTextContent('Повтор закончен: 1 линия. Рисует выбранным сейчас инструментом; в записи: «Перо» 2, «Ластик» 1.');
      expect(replay.current).toBeNull();
      expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeInTheDocument();
    });

    it('names the lines that missed their page and the taps beside the pages in plain words', async () => {
      // The second contact has no page frame (a tap on the toolbar); the third lands beside the board.
      const contact = (time: number) => [time, PHASE.down, 1, DEVICE.pen, 10, 10, 0.5, 0, time + 10, PHASE.up, 1, DEVICE.pen, 10, 10, 0, 0];
      const frame = (time: number, page: number) => [time, 1, page, 0, 0, 400, 500];
      const { root } = playing({ ...RECORDING, pointer: [...contact(0), ...contact(100), ...contact(200)], pages: [...frame(0, 0), ...frame(200, 7)] });
      const page = root.appendChild(document.createElement('article'));
      page.setAttribute('data-page-index', '0');
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: (x: number) => x < 1000 ? root : null });
      root.getBoundingClientRect = () => ({ left: 5000, top: 0, width: 800, height: 600, right: 5800, bottom: 600, x: 5000, y: 0, toJSON: () => ({}) });
      page.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 500, right: 400, bottom: 500, x: 0, y: 0, toJSON: () => ({}) });
      await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
      expect(screen.getByRole('status')).toHaveTextContent(
        'Повтор закончен: 1 линия. Не попали на страницу: 1. Нажатий мимо страниц пропущено: 1. Рисует выбранным сейчас инструментом.');
    });

    it('stops with its button', async () => {
      const { seen, replay } = playing();
      await act(async () => { await vi.advanceTimersByTimeAsync(20); });
      press('Остановить повтор');
      expect(replay.current).toBeNull();
      expect(screen.getByRole('status')).toHaveTextContent('Повтор остановлен.');
      expect(seen.at(-1)).toBe('pointercancel');
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(seen.at(-1)).toBe('pointercancel');
    });

    it('says so when the page stops it because the board was replaced', async () => {
      const { seen, replay } = playing();
      await act(async () => { await vi.advanceTimersByTimeAsync(20); });
      // What "Очистить", "Лист в клетку", a new PDF and the fill buttons do.
      await act(async () => { replay.current!.stop(); });
      expect(screen.getByRole('status')).toHaveTextContent('Повтор остановлен: доска сменилась.');
      expect(replay.current).toBeNull();
      expect(seen.at(-1)).toBe('pointercancel');
      expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeInTheDocument();
    });

    it('tells a replay that failed from one that was stopped', async () => {
      const { replay } = playing();
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => { throw new Error('gone'); } });
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(screen.getByRole('alert')).toHaveTextContent('Повтор прерван: запись не удалось проиграть.');
      expect(replay.current).toBeNull();
    });

    it('ends with the panel', async () => {
      const { seen, replay, view } = playing();
      await act(async () => { await vi.advanceTimersByTimeAsync(20); });
      view.unmount();
      expect(replay.current).toBeNull();
      expect(seen.at(-1)).toBe('pointercancel');
    });
  });

  it('says when the two streams of an opened iPad recording disagree about the lines', async () => {
    const line = (time: number, id: number) => [time, PHASE.down, id, DEVICE.pen, 10, 10, 0.5, 0, time + 10, PHASE.up, id, DEVICE.pen, 10, 10, 0, 0];
    const torn: InkRecording = { ...RECORDING, pointer: line(0, 1), touch: [...line(1, 0), ...line(101, 0)] };
    mount();
    const input = document.querySelector<HTMLInputElement>('.board-lab__hud input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File([serializeRecording(torn)], 'torn.json')] } });
    expect(await screen.findByText('Запись открыта. Начал линий: pointer 1, touch 2; повтор возьмёт touch.')).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [new File([serializeRecording(RECORDING)], 'whole.json')] } });
    expect(await screen.findByText('Запись открыта.')).toBeInTheDocument();
    expect(state()).toBe('Запись готова: 3 точки, 0 с.');
    fireEvent.change(input, { target: { files: [new File(['{}'], 'other.json')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Это не файл записи почерка.');
  });

  it('asks the page for a busy board of the chosen size, says that this clears the board, and leaves a recording running', () => {
    const { onFill, recorder } = mount();
    press('Записать почерк');
    expect(screen.getByText(/Очистить и исписать:/)).toBeInTheDocument();
    press('Очистить доску и исписать страницу: 300 линий');
    expect(onFill).toHaveBeenCalledWith(300);
    expect(recorder.recording).toBe(true);
  });
});

describe('recording strip of the closed panel', () => {
  it('shows a running recording and stops it', () => {
    const root = document.body.appendChild(document.createElement('main'));
    const recorder = new InkRecorder({ root: () => root });
    recorder.start();
    render(<InkRecordingStrip recorder={recorder} />);
    expect(screen.getByRole('status')).toHaveTextContent('Идёт запись почерка.');
    write(root);
    press('Остановить запись');
    expect(recorder.recording).toBe(false);
    expect(screen.getByRole('status')).toHaveTextContent('Запись готова, но не сохранена. Откройте приборы, чтобы сохранить её.');
    // Still there, so that nothing moves: only switched off.
    expect(screen.getByRole('button', { name: 'Остановить запись' })).toBeDisabled();
  });

  it('follows a recording that ends by itself, and one that has nothing in it', () => {
    vi.useFakeTimers();
    const root = document.body.appendChild(document.createElement('main'));
    const recorder = new InkRecorder({ root: () => root });
    recorder.start();
    render(<InkRecordingStrip recorder={recorder} />);
    write(root);
    act(() => { vi.advanceTimersByTime(MAX_DURATION_MS); });
    expect(screen.getByRole('status')).toHaveTextContent('Запись готова, но не сохранена. Остановлена сама: прошло 5 минут. Откройте приборы, чтобы сохранить её.');
    act(() => { recorder.markSaved(); recorder.start(); });
    expect(screen.getByRole('status')).toHaveTextContent('Идёт запись почерка.');
    act(() => { recorder.stop(); });
    expect(screen.getByRole('status')).toHaveTextContent('Запись остановлена: на доске ничего не написали.');
  });
});
