import { createContext, useContext } from 'react';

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

/** True where the unreleased board behaviour should be used. */
export function useBoardPreview(): boolean {
  return useContext(BoardPreviewContext);
}

export function canPreviewBoard(userId: string | null | undefined): boolean {
  return Boolean(userId && BOARD_PREVIEW_OWNER_IDS.includes(userId));
}

/** Visual-only rollout: the owner and pupils in the owner's lessons use the
 * light room. The optional teacher id is supplied only for a pupil, from
 * the authorized roster of this exact classroom. Never use this for host permissions. */
export function lightBoardTheme(userId: string | null | undefined, pupilLessonTeacherId?: string | null): boolean {
  return canPreviewBoard(userId) || Boolean(userId && canPreviewBoard(pupilLessonTeacherId));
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
