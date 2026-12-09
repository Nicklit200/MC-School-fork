import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InkHud } from './InkHud';
import { type Capabilities, InkMeter } from './inkMeter';
import { type InkRecording, InkRecorder, PHASE, DEVICE } from './inkRecording';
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

const agent = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function mount() {
  const root = document.body.appendChild(document.createElement('main'));
  const meter = new InkMeter({ root: () => root, stages: () => [], requestFrame: () => 1, cancelFrame: () => {}, capabilities: CAPABILITIES });
  const recorder = new InkRecorder({ root: () => root });
  const onFill = vi.fn();
  const view = render(<InkHud meter={meter} recorder={recorder} board={() => root} onFill={onFill} />);
  return { root, meter, recorder, onFill, view };
}
const tile = (key: string) => document.querySelector(`[data-tile="${key}"] .board-lab__tile-value`)?.textContent;

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  if (agent) Object.defineProperty(navigator, 'userAgent', agent); else Reflect.deleteProperty(navigator, 'userAgent');
  if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard); else Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(window, 'ontouchstart');
});

describe('instrument panel', () => {
  it('says there is no data until a line has been drawn', () => {
    mount();
    for (const key of ['device', 'raw', 'accepted', 'fps', 'latency', 'penUp', 'points']) expect(tile(key)).toBe(NO_DATA);
    expect(screen.getByText('Записи почерка пока нет.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeDisabled();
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
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать замеры' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0][0]).split('\n')[0]).toBe(REPORT_HEADER);
    expect(await screen.findByText('Замеры скопированы. Вставьте их в сообщение.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Замеры' })).toBeNull();
  });

  it.each([
    ['the clipboard refuses', { writeText: () => Promise.reject(new Error('denied')) }],
    ['the clipboard throws', { writeText: () => { throw new Error('insecure'); } }],
    ['there is no clipboard', undefined],
  ])('offers the text to copy by hand when %s', async (_name, value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать замеры' }));
    const text = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Замеры' });
    expect(text.readOnly).toBe(true);
    expect(text.value.split('\n')[0]).toBe(REPORT_HEADER);
    expect(text.value.split('\n').at(-1)).toMatch(/^json: \{/);
    expect(screen.getByText('Скопировать само не получилось. Выделите текст ниже и скопируйте его.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByRole('textbox', { name: 'Замеры' })).toBeNull();
  });

  it('records, counts the samples and keeps the recording when stopped', () => {
    vi.useFakeTimers();
    const { root, recorder } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Записать почерк' }));
    expect(recorder.recording).toBe(true);
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      const event = new Event(type, { bubbles: true });
      Object.assign(event, { pointerId: 1, pointerType: 'pen', clientX: 5, clientY: 5, pressure: 0.5 });
      root.dispatchEvent(event);
    }
    act(() => { vi.advanceTimersByTime(250); });
    expect(screen.getByText(/^Идёт запись: 3 точек, 0 с$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Остановить запись' }));
    expect(recorder.recording).toBe(false);
    expect(screen.getByText('Запись остановлена.')).toBeInTheDocument();
    expect(screen.getByText(/^Запись готова: 3 точек/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeEnabled();
  });

  it('ends a recording when the panel closes and keeps it', () => {
    const { recorder, view } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Записать почерк' }));
    view.unmount();
    expect(recorder.recording).toBe(false);
    expect(recorder.current).not.toBeNull();
  });

  it('does not replay where the board takes the pen from native touch events', () => {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15' });
    Object.defineProperty(window, 'ontouchstart', { configurable: true, value: null });
    const { root, recorder } = mount();
    const seen = vi.fn();
    root.addEventListener('pointerdown', seen);
    act(() => { recorder.load(RECORDING); });
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить замеры' }));
    fireEvent.click(screen.getByRole('button', { name: 'Повторить запись' }));
    expect(screen.getByText('Повтор записи работает на компьютере')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeInTheDocument();
    expect(seen).not.toHaveBeenCalled();
  });

  it('asks the page for a busy board of the chosen size', () => {
    const { onFill } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Исписать страницу: 300 линий' }));
    expect(onFill).toHaveBeenCalledWith(300);
  });
});
