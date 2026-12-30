import { createContext, useContext } from 'react';

const SCHOOL_OWNER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a'; // Nick

/**
 * Teachers who get the school owner's full version: the light cabinet and lesson
 * room, the board changes tried out first, AI lesson preparation, the screen
 * request. The server keeps the same list in FullVersionTeachers.java.
 * Everyone else keeps the released site.
 */
export const BOARD_PREVIEW_OWNER_IDS: readonly string[] = [
  SCHOOL_OWNER_ID,
  '9c263c24-fbfe-44bf-bb22-950609070b5e', // Matvei
  'b3609402-2c3b-499f-8adf-064a71e31e34', // Emili
  '956688de-5022-438d-a86e-c780ee30921d', // Jeyla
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

/** The games section exists for the school owner alone. The server checks the same in RacerController. */
export function canPlayGames(userId: string | null | undefined): boolean {
  return userId === SCHOOL_OWNER_ID;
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
