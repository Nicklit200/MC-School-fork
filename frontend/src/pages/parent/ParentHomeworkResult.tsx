import type { ParentHomeworkCheck } from '../../api/types';
import { HomeworkMathText } from '../teacher/HomeworkMathText';

/** The checked result of one homework for parents: how much is right and, on request, which tasks are not. */
export function ParentHomeworkResult({ check, language }: { check: ParentHomeworkCheck; language: 'RU' | 'DE' | 'UK' }) {
  const t = (ru: string, de: string, uk: string) => language === 'DE' ? de : language === 'UK' ? uk : ru;
  if (check.running) return <p className="parent-result muted" role="status">{t('Проверяем решение…', 'Die Lösung wird geprüft…', 'Перевіряємо розв’язок…')}</p>;
  const correct = check.correct ?? 0, total = check.total ?? 0;
  if (!total) return null;
  const percent = Math.round(correct / total * 100);
  return <div className="parent-result" data-tone={percent >= 80 ? 'good' : percent >= 50 ? 'mid' : 'low'}>
    <p className="parent-result__score"><strong>{percent}%</strong>
      <span>{t(`Правильно ${correct} из ${total}`, `${correct} von ${total} richtig`, `Правильно ${correct} з ${total}`)}</span></p>
    <div className="parent-result__track" aria-hidden="true"><div style={{ width: `${percent}%` }} /></div>
    <p className="muted">{check.byTeacher ? t('Проверил учитель', 'Von der Lehrkraft geprüft', 'Перевірив учитель')
      : t('Проверено автоматически, возможны неточности', 'Automatisch geprüft, Fehler sind möglich', 'Перевірено автоматично, можливі неточності')}</p>
    {check.mistakes.length > 0 && <details>
      <summary>{t('Показать ошибки', 'Fehler anzeigen', 'Показати помилки')} ({check.mistakes.length})</summary>
      <ul>{check.mistakes.map((task, index) => <li key={index}>
        {/* Topics and explanations are written in Russian: German-speaking parents get the numbers and answers. */}
        <strong>{t('Задание', 'Aufgabe', 'Завдання')} {task.number}</strong>{language !== 'DE' && task.topic && ` · ${task.topic}`}
        {task.task && <div className="parent-result__task"><HomeworkMathText value={task.task} /></div>}
        <dl>
          <div data-kind="given"><dt>{t('Ответ ребёнка', 'Antwort des Kindes', 'Відповідь дитини')}</dt>
            <dd>{task.missing ? t('нет ответа', 'keine Antwort', 'немає відповіді') : <HomeworkMathText value={task.studentAnswer || '?'} />}</dd></div>
          {task.correctAnswer && <div data-kind="right"><dt>{t('Правильно', 'Richtig', 'Правильно')}</dt>
            <dd><HomeworkMathText value={task.correctAnswer} /></dd></div>}
        </dl>
        {language !== 'DE' && task.note && <div className="muted"><HomeworkMathText value={task.note} /></div>}
      </li>)}</ul>
    </details>}
  </div>;
}
