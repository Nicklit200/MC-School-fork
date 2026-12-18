import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useLessonPdf } from './useLessonPdf';

vi.mock('../../i18n/I18nContext', () => ({ useI18n: () => ({ language: 'RU' }) }));
vi.mock('./PostLessonHomeworkPdfCanvas', () => ({ PostLessonHomeworkPdfCanvas: () => <div>Page</div> }));

function Example({ load }: { load: (signal: AbortSignal) => Promise<Blob> }) {
  const pdf = useLessonPdf('event', false);
  return <>{pdf.viewer}<button onClick={() => pdf.open(load)}>Open</button></>;
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('aborts stalled downloads, retries in the same window and closes the preview', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const load = vi.fn((_signal: AbortSignal) => new Promise<Blob>(() => {}));
  render(<Example load={load} />);
  fireEvent.click(screen.getByText('Open'));
  act(() => vi.advanceTimersByTime(45001));
  expect(load.mock.calls[0][0].aborted).toBe(true);
  load.mockResolvedValueOnce(new Blob(['demo']));
  await act(async () => { fireEvent.click(screen.getByText('Повторить')); });
  expect(screen.getByText('Page')).toBeTruthy();
  fireEvent.click(screen.getByText('Закрыть'));
  expect(screen.queryByText('Page')).toBeNull();
});

it('does not intercept the browser viewer', () => {
  const load = vi.fn();
  render(<Example load={load} />);
  fireEvent.click(screen.getByText('Open'));
  expect(load).not.toHaveBeenCalled();
});
