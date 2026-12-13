import { createContext, useContext } from 'react';
import type { InkProbeSink } from './ink/inkProbe';

/**
 * "Новая доска": board changes that are still being checked ship behind this
 * switch. It is on in the board sandbox (/board-lab) and, if the owner turns it
 * on there, in the owner's own lessons. Everyone else keeps the released board.
 */
export const BOARD_PREVIEW_OWNER_IDS: readonly string[] = [
  '14e3c7c1-1fc8-41bd-858a-6c20efdd957a', // Nick, school owner
];
const LESSON_PREVIEW_KEY = 'mc.board.previewInLessons';

export const BoardPreviewContext = createContext(false);

/**
 * Measurement hook of the board sandbox. Nothing installs a sink in lessons, so
 * every call site there is one null check: `inkProbe.sink?.sample(true)`.
 * It lives here, in a module the lesson board already loads, so that the hook
 * adds no file of its own to a lesson.
 */
export const inkProbe: { sink: InkProbeSink | null } = { sink: null };

/** True where the unreleased board behaviour should be used. */
export function useBoardPreview(): boolean {
  return useContext(BoardPreviewContext);
}

export function canPreviewBoard(userId: string | null | undefined): boolean {
  return Boolean(userId && BOARD_PREVIEW_OWNER_IDS.includes(userId));
}

/** The light look of the lesson room, shown on the owner's own screen only while it is tried out. */
export function lightBoardTheme(userId: string | null | undefined): boolean {
  return canPreviewBoard(userId);
}

/** Whether the owner chose to use the new board in real lessons on this device. */
export function lessonBoardPreview(userId: string | null | undefined): boolean {
  if (!canPreviewBoard(userId)) return false;
  try { return localStorage.getItem(LESSON_PREVIEW_KEY) === '1'; } catch { return false; }
}

export function setLessonBoardPreview(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(LESSON_PREVIEW_KEY, '1');
    else localStorage.removeItem(LESSON_PREVIEW_KEY);
  } catch { /* private mode: the lesson keeps the released board */ }
}

/** Drawing on every pupil's board from "All students", for the owner while it is tried out. */
export function overviewDrawingEnabled(userId: string | null | undefined): boolean {
  return canPreviewBoard(userId);
}
