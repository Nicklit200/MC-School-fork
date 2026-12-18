import { useI18n } from '../../i18n/I18nContext';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { SHARED_BOARD_ID, personalBoardId } from './boards';
import type { RosterStudent } from './useStudentRoster';

/**
 * Picks which board is on screen.
 *
 * A student toggles between the shared board and their own. The teacher picks
 * the shared board or any student's personal board; looking at one does not move
 * anyone else, because personal boards take no part in follow mode.
 */
export const ALL_STUDENT_BOARDS_ID = 'all-student-boards';

export function BoardSwitcher({
  isHost,
  currentUserId,
  students,
  activeId,
  onChange,
  teacherAction,
  sliding = false,
}: {
  isHost: boolean;
  currentUserId: string;
  students: RosterStudent[];
  activeId: string;
  onChange: (boardId: string) => void;
  teacherAction?: ReactNode;
  /** One highlight that glides from the board left to the board picked. */
  sliding?: boolean;
}) {
  const { t, language } = useI18n();
  const group = useRef<HTMLDivElement>(null);
  const names = students.map(student => student.displayName).join('|');
  useLayoutEffect(() => {
    const element = group.current;
    if (!sliding || !element) return undefined;
    const place = () => {
      const picked = element.querySelector<HTMLElement>(':scope > button[aria-pressed="true"]');
      element.style.setProperty('--thumb-x', `${picked?.offsetLeft ?? 0}px`);
      element.style.setProperty('--thumb-w', `${picked?.offsetWidth ?? 0}px`);
      element.toggleAttribute('data-thumb', Boolean(picked));
    };
    place();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [sliding, activeId, names, language]);

  if (isHost) {
    return (
      <div ref={group} className={`board-switcher board-switcher--teacher${sliding ? ' board-switcher--sliding' : ''}`} role="group" aria-label={t('onlineClass.board.switch')}>
        {sliding && <span className="board-switcher__thumb" aria-hidden="true" />}
        <button type="button" aria-pressed={activeId === SHARED_BOARD_ID}
          className={activeId === SHARED_BOARD_ID ? 'is-active' : undefined}
          onClick={() => onChange(SHARED_BOARD_ID)}>
          {language === 'DE' ? 'Gemeinsame Tafel' : language === 'UK' ? 'Спільна група' : 'Общая группа'}
        </button>
        {students.map((student) => {
          const id = personalBoardId(student.userId);
          return <button key={student.userId} type="button" title={student.displayName}
            aria-label={t('onlineClass.board.studentBoard', { name: student.displayName })}
            aria-pressed={activeId === id} className={activeId === id ? 'is-active' : undefined}
            onClick={() => onChange(id)}>{student.displayName}</button>;
        })}
        <button type="button" className="board-switcher__overview" aria-pressed={activeId === ALL_STUDENT_BOARDS_ID}
          aria-label={language === 'DE' ? 'Alle Schüler (2×2)' : language === 'UK' ? 'Усі учні (2×2)' : 'Все ученики (2×2)'}
          title={language === 'DE' ? 'Alle Schüler (2×2)' : language === 'UK' ? 'Усі учні (2×2)' : 'Все ученики (2×2)'}
          onClick={() => onChange(ALL_STUDENT_BOARDS_ID)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          {language === 'DE' ? 'Alle' : language === 'UK' ? 'Усі' : 'Все'}
        </button>
        {teacherAction}
      </div>
    );
  }

  const mine = personalBoardId(currentUserId);
  return (
    <div ref={group} className={`board-switcher${sliding ? ' board-switcher--sliding' : ''}`} role="group" aria-label={t('onlineClass.board.switch')}>
      {sliding && <span className="board-switcher__thumb" aria-hidden="true" />}
      {([
        [SHARED_BOARD_ID, 'onlineClass.board.shared'],
        [mine, 'onlineClass.board.mine'],
      ] as const).map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={activeId === id}
          className={activeId === id ? 'is-active' : undefined}
          onClick={() => onChange(id)}
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
