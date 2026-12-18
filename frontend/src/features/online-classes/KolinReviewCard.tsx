import { useRef, useState } from 'react';
import type { KolinBoardContext } from '../../api/kolin';

function uiIsUkrainian() {
  try { return localStorage.getItem('language') === 'UK'; } catch { return false; }
}

export function KolinReviewCard({ context, preview, pages, de }: { context: KolinBoardContext; preview?: string;
  pages?: { pageNumber: number; imageDataUrl: string }[]; de: boolean }) {
  const uk = !de && uiIsUkrainian();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(context.pageNumber);
  const title = `${context.studentName}, ${de ? 'Seite' : uk ? 'сторінка' : 'страница'} ${selected}`;
  const image = pages?.find(page => page.pageNumber === selected)?.imageDataUrl ?? preview;
  const timestamp = new Date(context.capturedAt).toLocaleTimeString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return <div className="kolin-review">
    <strong>{context.scope === 'workbook' ? `${context.studentName}: ${context.totalPageCount} ${de ? 'Seiten' : uk ? 'сторінок зошита' : 'страниц тетради'}` : title}</strong>
    <span>{de ? 'Gespeicherter Stand' : uk ? 'Збережений стан' : 'Сохранённое состояние'}: {timestamp}</span>
    {preview && <button type="button" className="kolin-review__thumbnail" aria-label={`${de ? 'Geprüfte Seite öffnen' : uk ? 'Відкрити перевірену сторінку' : 'Открыть проверенную страницу'}: ${title}`}
      onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
      <img src={image} alt={title} />
    </button>}
    {preview && <dialog ref={dialog} className="kolin-review__dialog" aria-label={title}
      onKeyDown={event => event.stopPropagation()}
      onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <header><strong>{title}, {timestamp}</strong><button type="button" autoFocus onClick={() => dialog.current?.close()}>
        {de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}</button></header>
      {pages && pages.length > 1 && <select aria-label={de ? 'Geprüfte Seite' : uk ? 'Перевірена сторінка' : 'Проверенная страница'} value={selected} onChange={event => setSelected(Number(event.target.value))}>
        {pages.map(page => <option key={page.pageNumber} value={page.pageNumber}>{de ? 'Seite' : uk ? 'Сторінка' : 'Страница'} {page.pageNumber}</option>)}
      </select>}
      {open && <img src={image} alt={title} />}
    </dialog>}
    <small>{de ? 'Übermittelt wurden PDF und gespeicherte Notizen. Noch nicht gespeicherte Striche können fehlen.'
      : uk ? 'Передано PDF і збережені записи. Ще не збережені штрихи могли не потрапити до знімка.'
      : 'Переданы PDF и сохранённые записи. Ещё не сохранённые штрихи могли не попасть в снимок.'}</small>
  </div>;
}
