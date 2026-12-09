import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkProbe } from '../../features/online-classes/boardPreview';
import { openPdf, type PdfDoc } from '../../features/online-classes/pdfDocument';
import { INPUT_MODE_KEY, loadAutoInputMode, PEN_SEEN_KEY } from '../../features/online-classes/useAutoInputMode';
import { BoardLabPage, gridWorksheet, toolbarInputMode } from './BoardLabPage';
import { InkMeter } from './inkMeter';
import { DEVICE, type InkRecording, PHASE, serializeRecording } from './inkRecording';

const board = vi.hoisted(() => ({ mounts: 0, documents: [] as unknown[] }));
vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'admin-1', role: 'ADMIN' } }) }));
vi.mock('livekit-client', () => ({ Room: class { disconnect() { return Promise.resolve(); } } }));
vi.mock('../../features/online-classes/pdfDocument', () => ({ openPdf: vi.fn() }));
// The board itself is not under test here: a stand-in with a page to write on and the toolbar's input switch.
vi.mock('../../features/online-classes/DocumentWhiteboardPanel', async () => {
  const { useEffect } = await import('react');
  return {
    DocumentWhiteboardPanel: ({ sharedDocument }: { sharedDocument: unknown }) => {
      useEffect(() => { board.mounts += 1; }, []);
      board.documents.push(sharedDocument);
      return <div data-testid="board">
        <div className="board-toolbar__input-mode"><button aria-pressed="false">Стилус</button><button aria-pressed="true">Палец</button></div>
        <article data-page-index="0"><div className="whiteboard__surface" data-testid="surface" /></article>
      </div>;
    },
  };
});

const RECORDING: InkRecording = {
  format: 'mc-ink-recording', version: 1, createdAt: '2026-01-01T00:00:00.000Z', userAgent: 'test', devicePixelRatio: 2,
  board: { width: 800, height: 600 }, durationMs: 400,
  pointer: [0, PHASE.down, 1, DEVICE.pen, 10, 10, 0.5, 0, 200, PHASE.move, 1, DEVICE.pen, 20, 20, 0.5, 0, 400, PHASE.up, 1, DEVICE.pen, 20, 20, 0, 0],
  touch: [], pages: [],
};

let nativeFetch: typeof window.fetch;
const mount = () => render(<MemoryRouter><BoardLabPage /></MemoryRouter>);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pen = (target: Element, type: string) => {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, { pointerId: 1, pointerType: 'pen', clientX: 5, clientY: 5, pressure: 0.5 });
  target.dispatchEvent(event);
};

beforeEach(() => {
  board.mounts = 0;
  board.documents = [];
  localStorage.clear();
  nativeFetch = window.fetch = vi.fn(async () => new Response('{}'));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'elementFromPoint');
  document.body.innerHTML = '';
});

describe('board sandbox page', () => {
  it('answers the board from memory while it is open and gives window.fetch back when it is left', () => {
    const view = mount();
    expect(window.fetch).not.toBe(nativeFetch);
    expect(inkProbe.sink).not.toBeNull();
    press('Очистить');
    press('Лист в клетку');
    view.unmount();
    expect(window.fetch).toBe(nativeFetch);
    expect(inkProbe.sink).toBeNull();
  });

  it('does not put the sandbox backend back on window.fetch when a PDF finishes loading after the page was left', async () => {
    let finish: (value: ArrayBuffer) => void = () => {};
    const opened: PdfDoc = { pageCount: 1, destroy: vi.fn(), renderPage: vi.fn() };
    vi.mocked(openPdf).mockResolvedValue(opened);
    const view = mount();
    const input = document.querySelector<HTMLInputElement>('input[accept="application/pdf"]')!;
    // A large file on an iPad takes a second or more to read.
    const file = { name: 'big.pdf', arrayBuffer: () => new Promise<ArrayBuffer>(resolve => { finish = resolve; }) };
    fireEvent.change(input, { target: { files: [file] } });
    view.unmount();
    expect(window.fetch).toBe(nativeFetch);
    await act(async () => { finish(new ArrayBuffer(8)); await Promise.resolve(); await Promise.resolve(); });
    // The rest of the app, real lessons included, keeps the fetch it had.
    expect(window.fetch).toBe(nativeFetch);
    expect(opened.destroy).toHaveBeenCalledTimes(1);
  });

  it('opens a PDF that arrives in time on a fresh board, and frees it when the page is left', async () => {
    const opened: PdfDoc = { pageCount: 1, destroy: vi.fn(), renderPage: vi.fn() };
    vi.mocked(openPdf).mockResolvedValue(opened);
    const boardChanged = vi.spyOn(InkMeter.prototype, 'boardChanged');
    const view = mount();
    const mounts = board.mounts;
    const input = document.querySelector<HTMLInputElement>('input[accept="application/pdf"]')!;
    await act(async () => { fireEvent.change(input, { target: { files: [{ name: 'sheet.pdf', arrayBuffer: async () => new ArrayBuffer(8) }] } }); });
    expect(await screen.findByText('PDF: sheet.pdf')).toBeInTheDocument();
    expect(board.mounts).toBe(mounts + 1);
    expect(boardChanged).toHaveBeenCalledTimes(1);
    expect((board.documents.at(-1) as PdfDoc).pageCount).toBe(1);
    expect(opened.destroy).not.toHaveBeenCalled();
    view.unmount();
    expect(opened.destroy).toHaveBeenCalledTimes(1);
    expect(window.fetch).toBe(nativeFetch);
  });

  it('tells the meter about every new board, so that a line of the old one is not left open', () => {
    const boardChanged = vi.spyOn(InkMeter.prototype, 'boardChanged');
    mount();
    press('Приборы');
    press('Очистить');
    press('Лист в клетку');
    press('Очистить доску и исписать страницу: 100 линий');
    expect(boardChanged).toHaveBeenCalledTimes(3);
  });

  it('stops a running replay when the board is replaced, whichever button did it', async () => {
    vi.useFakeTimers();
    mount();
    press('Приборы');
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => screen.getByTestId('surface') });
    const seen: string[] = [];
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(type, () => seen.push(type));
    const input = document.querySelector<HTMLInputElement>('.board-lab__hud input[type="file"]')!;
    await act(async () => { fireEvent.change(input, { target: { files: [new File([serializeRecording(RECORDING)], 'r.json')] } }); await vi.advanceTimersByTimeAsync(10); });
    press('Повторить запись');
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(seen).toEqual(['pointerdown']);
    await act(async () => { press('Очистить'); });
    expect(seen).toEqual(['pointerdown', 'pointercancel']);
    expect(screen.getByRole('status')).toHaveTextContent('Повтор остановлен: доска сменилась.');
    // Nothing of the old recording lands on the new board.
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(seen).toEqual(['pointerdown', 'pointercancel']);
    expect(screen.getByRole('button', { name: 'Повторить запись' })).toBeInTheDocument();
  });

  it('keeps a recording running when the panel is closed, and shows it in one line above the board', () => {
    mount();
    expect(document.querySelector('.board-lab__rec')).toBeNull();
    press('Приборы');
    press('Записать почерк');
    const surface = screen.getByTestId('surface');
    pen(surface, 'pointerdown');
    press('Приборы');
    expect(document.querySelector('.board-lab__hud')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Идёт запись почерка.');
    pen(surface, 'pointermove');
    pen(surface, 'pointerup');
    press('Остановить запись');
    expect(screen.getByRole('status')).toHaveTextContent('Запись готова, но не сохранена. Откройте приборы, чтобы сохранить её.');
    press('Приборы');
    // All three events are in it, the two written on the full board included.
    expect(document.querySelector('.board-lab__hud-state')?.textContent).toBe('Запись готова: 3 точки, 0 с. Не сохранена.');
    expect(document.querySelector('.board-lab__rec')).toBeNull();
    // Closing the panel with no recording running shows nothing extra.
    press('Приборы');
    expect(document.querySelector('.board-lab__rec')).toBeNull();
  });

  it('hands every line to the meter with the conditions it was written under, and to the recorder with its tool', () => {
    const strokeStart = vi.spyOn(InkMeter.prototype, 'strokeStart');
    mount();
    press('Приборы');
    press('Очистить доску и исписать страницу: 300 линий');
    press('Записать почерк');
    const surface = screen.getByTestId('surface');
    pen(surface, 'pointerdown');
    act(() => { inkProbe.sink!.strokeStart('erase'); inkProbe.sink!.sample(true); inkProbe.sink!.strokeEnd(2); });
    expect(strokeStart).toHaveBeenCalledWith('erase');
    pen(surface, 'pointerup');
    press('Остановить запись');
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать замеры' }));
    const report = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Замеры' }).value;
    expect(report).toContain('Условия: готовых линий на странице 300, написано до этой 0, окно 1024×768');
    // The fill made the second board of this visit.
    expect(report).toContain('приборы открыты, новая доска: да, режим ввода: палец, доска № 2');
    expect(report).toContain('инструмент «Ластик»');
  });
});

describe('sandbox worksheet', () => {
  it('draws the sheet at screen resolution while that fits the limits of a lesson PDF', async () => {
    vi.stubGlobal('devicePixelRatio', 2);
    try {
      const { canvas, aspect } = await gridWorksheet().renderPage(0, 1000);
      expect(canvas.width).toBe(2000);
      expect(canvas.height).toBe(Math.round(2000 / aspect));
    } finally { vi.unstubAllGlobals(); }
  });

  it('never draws a larger image than a lesson PDF page gets, however far the sheet is zoomed in', async () => {
    vi.stubGlobal('devicePixelRatio', 2);
    try {
      for (const width of [1600, 3000, 6000, 12000]) {
        const { canvas, aspect } = await gridWorksheet().renderPage(0, width);
        expect(canvas.width).toBeLessThanOrEqual(3072);
        expect(canvas.height).toBeLessThanOrEqual(3072);
        expect(canvas.width * canvas.height).toBeLessThanOrEqual(6_010_000);
        expect(canvas.width / canvas.height).toBeCloseTo(aspect, 2);
      }
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('toolbar input mode', () => {
  it('reads which of the two buttons is pressed while a tool menu shows them', () => {
    const root = document.createElement('div');
    root.innerHTML = '<div class="board-toolbar__input-mode"><button aria-pressed="true"></button><button aria-pressed="false"></button></div>';
    localStorage.setItem(INPUT_MODE_KEY, 'finger');
    expect(toolbarInputMode(root)).toBe('stylus');
    root.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')));
    localStorage.setItem(INPUT_MODE_KEY, 'stylus');
    expect(toolbarInputMode(root)).toBe('finger');
  });

  it('agrees with the board about the mode while the buttons are not in the page', () => {
    const root = document.createElement('div');
    const cases: Array<[string | null, string | null]> = [
      [null, null], [null, '1'], [null, '0'], ['stylus', null], ['finger', '1'], ['finger', null], ['stylus', '1'], ['pencil', '1'], ['', null],
    ];
    for (const [manual, penSeen] of cases) {
      localStorage.clear();
      if (manual !== null) localStorage.setItem(INPUT_MODE_KEY, manual);
      if (penSeen !== null) localStorage.setItem(PEN_SEEN_KEY, penSeen);
      expect([manual, penSeen, toolbarInputMode(root)]).toEqual([manual, penSeen, loadAutoInputMode()]);
      expect(toolbarInputMode(null)).toBe(loadAutoInputMode());
    }
    expect(toolbarInputMode(root)).toBe('finger');
    localStorage.setItem(PEN_SEEN_KEY, '1');
    expect(toolbarInputMode(root)).toBe('stylus');
    localStorage.setItem(INPUT_MODE_KEY, 'finger');
    expect(toolbarInputMode(root)).toBe('finger');
  });

  it('answers finger where the storage cannot be read, as the board does', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    try {
      expect(toolbarInputMode(null)).toBe('finger');
      expect(loadAutoInputMode()).toBe('finger');
    } finally { getItem.mockRestore(); }
  });
});
