import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GroupLessonsPage } from './GroupLessonsPage';
import { useSubstitutionPreparations } from './SubstitutionPreparationsPanel';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function GroupLessonsWithDetailLinks() {
  const navigate = useNavigate();
  const uk = useIsUkrainian();
  const openLabel = uk ? 'Відкрити урок' : 'Открыть урок';
  const {incoming,outgoing}=useSubstitutionPreparations();

  useEffect(() => {
    const refresh = () => {
      const root = document.querySelector('.teacher-lessons-page');
      if (!root) return;

      root.querySelectorAll<HTMLButtonElement>('button[data-mindcrafti-lesson-id]').forEach((startButton) => {
        const eventId = startButton.dataset.mindcraftiLessonId;
        if (!eventId) return;

        const actions = startButton.parentElement;
        if (!actions) return;
        const existing = actions.querySelector(`[data-open-lesson-workspace="${CSS.escape(eventId)}"]`);
        if (existing) {
          if (existing.textContent !== openLabel) existing.textContent = openLabel;
          return;
        }

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn--secondary';
        button.textContent = openLabel;
        button.setAttribute('data-open-lesson-workspace', eventId);
        button.style.width = '100%';

        actions.insertBefore(button, startButton);
      });
    };

    const onClick = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('[data-open-lesson-workspace]');
      if (!button) return;
      const eventId = button.getAttribute('data-open-lesson-workspace');
      if (!eventId) return;
      event.preventDefault();
      event.stopPropagation();
      navigate(`/teacher/lessons/${encodeURIComponent(eventId)}`);
    };

    refresh();

    // The schedule is loaded asynchronously. Watch the document until the lesson cards appear,
    // instead of giving up when GroupLessonsPage is still showing its loading state.
    const observer = new MutationObserver(refresh);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', onClick);

    return () => {
      observer.disconnect();
      document.removeEventListener('click', onClick);
    };
  }, [navigate, openLabel]);

  return <GroupLessonsPage substitutions={outgoing} incomingSubstitutions={incoming}/>;
}
