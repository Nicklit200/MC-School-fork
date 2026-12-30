import { useState } from 'react';
import { request } from '../api/client';
import type { HomeworkCheckResult, HomeworkMistake } from '../api/types';
import { HomeworkMathText } from '../pages/teacher/HomeworkMathText';
import './homework-result.css';

type Language = 'RU' | 'DE' | 'UK';
const words = (language: Language) => (ru: string, de: string, uk: string) => language === 'DE' ? de : language === 'UK' ? uk : ru;

/** A checked homework for the pupil and the parents: how much is right, each mistake explained, and a way to disagree. */
export function HomeworkResult({ homeworkId, check, language, own = false }: {
  homeworkId: string; check: HomeworkCheckResult; language: Language; /** The pupil's own homework, not a parent's view. */ own?: boolean;
}) {
  const t = words(language);
  if (check.running) return <p className="homework-result muted" role="status">{t('Проверяем решение…', 'Die Lösung wird geprüft…', 'Перевіряємо розв’язок…')}</p>;
  const correct = check.correct ?? 0, total = check.total ?? 0;
  if (!total) return null;
  const percent = Math.round(correct / total * 100);
  return <div className="homework-result" data-tone={percent >= 80 ? 'good' : percent >= 50 ? 'mid' : 'low'}>
    <p className="homework-result__score"><strong>{percent}%</strong>
      <span>{t(`Правильно ${correct} из ${total}`, `${correct} von ${total} richtig`, `Правильно ${correct} з ${total}`)}</span></p>
    <div className="homework-result__track" aria-hidden="true"><div style={{ width: `${percent}%` }} /></div>
    {check.mistakes.length > 0 && <details>
      <summary>{t('Показать ошибки', 'Fehler anzeigen', 'Показати помилки')} ({check.mistakes.length})</summary>
      <ul>{check.mistakes.map(task => <Mistake key={task.index} homeworkId={homeworkId} task={task} language={language} own={own} />)}</ul>
    </details>}
  </div>;
}

function Mistake({ homeworkId, task, language, own }: { homeworkId: string; task: HomeworkMistake; language: Language; own: boolean }) {
  const t = words(language);
  const [disputed, setDisputed] = useState(task.disputed);
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const send = async () => {
    setBusy(true); setFailed(false);
    try {
      await request<void>('POST', `/homeworks/${homeworkId}/disputes`, { task: task.index, comment: comment.trim() || null });
      setDisputed(true); setOpen(false);
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  // Topics are written in Russian only, explanations in Russian and German.
  const note = language === 'DE' ? task.noteDe : task.note;
  return <li>
    <strong>{t('Задание', 'Aufgabe', 'Завдання')} {task.number}</strong>{language !== 'DE' && task.topic && ` · ${task.topic}`}
    {task.task && <div className="homework-result__task"><HomeworkMathText value={task.task} /></div>}
    <dl>
      <div data-kind="given"><dt>{own ? t('Твой ответ', 'Deine Antwort', 'Твоя відповідь') : t('Ответ ребёнка', 'Antwort des Kindes', 'Відповідь дитини')}</dt>
        <dd>{task.missing ? t('нет ответа', 'keine Antwort', 'немає відповіді') : <HomeworkMathText value={task.studentAnswer || '?'} />}</dd></div>
      {task.correctAnswer && <div data-kind="right"><dt>{t('Правильно', 'Richtig', 'Правильно')}</dt>
        <dd><HomeworkMathText value={task.correctAnswer} /></dd></div>}
    </dl>
    {note && <p className="homework-result__note"><HomeworkMathText value={note} /></p>}
    {disputed ? <p className="homework-result__disputed" role="status">{t('Оспорено', 'Einspruch gespeichert', 'Оскаржено')}</p>
      : open ? <form onSubmit={event => { event.preventDefault(); void send(); }}>
        <label>{t('Почему ответ верный? Можно не писать.', 'Warum ist die Antwort richtig? Freiwillig.', 'Чому відповідь правильна? Можна не писати.')}
          <textarea className="input" rows={2} maxLength={500} value={comment} onChange={event => setComment(event.target.value)} /></label>
        <div><button type="submit" className="btn" disabled={busy}>{t('Отправить', 'Senden', 'Надіслати')}</button>
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => setOpen(false)}>{t('Отмена', 'Abbrechen', 'Скасувати')}</button></div>
        {failed && <p role="alert">{t('Не отправилось. Попробуйте ещё раз.', 'Nicht gesendet. Bitte erneut versuchen.', 'Не надіслалося. Спробуйте ще раз.')}</p>}
      </form>
      : <button type="button" className="btn btn--secondary homework-result__dispute" onClick={() => setOpen(true)}>{t('Оспорить', 'Einspruch', 'Оскаржити')}</button>}
  </li>;
}
