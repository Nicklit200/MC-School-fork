import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { kolinApi, type KolinWorksheet } from '../../api/kolin';
import { openPdf, type PdfDoc } from './pdfDocument';
import { InteractiveDialog, InteractiveTemplate } from './InteractiveTemplate';
import { useI18n } from '../../i18n/I18nContext';

function recipientName(name: string) {
  const first = name.trim().split(/\s+/)[0];
  if (!/^[А-ЯЁа-яё]+$/.test(first)) return first;
  if (/ия$/i.test(first)) return `${first.slice(0, -1)}и`;
  if (/а$/i.test(first)) return `${first.slice(0, -1)}е`;
  if (/я$/i.test(first)) return `${first.slice(0, -1)}е`;
  if (/[йь]$/i.test(first)) return `${first.slice(0, -1)}ю`;
  if (/[бвгджзклмнпрстфхцчшщ]$/i.test(first)) return `${first}у`;
  return first;
}

/** Ukrainian dative of a first name, e.g. Марія → Марії, Ольга → Ользі, Андрій → Андрію, Олег → Олегу. */
function ukRecipientName(name: string) {
  const first = name.trim().split(/\s+/)[0];
  if (!/^[А-ЩЬЮЯҐЄІЇа-щьюяґєіїЁёЫыЭэ'’]+$/.test(first)) return first;
  if (/ія$/i.test(first)) return `${first.slice(0, -1)}ї`;
  if (/га$/i.test(first)) return `${first.slice(0, -2)}зі`;
  if (/ка$/i.test(first)) return `${first.slice(0, -2)}ці`;
  if (/ха$/i.test(first)) return `${first.slice(0, -2)}сі`;
  if (/[ая]$/i.test(first)) return `${first.slice(0, -1)}і`;
  if (/[йь]$/i.test(first)) return `${first.slice(0, -1)}ю`;
  if (/о$/i.test(first)) return `${first.slice(0, -1)}у`;
  if (/[бвгґджзклмнпрстфхцчшщ]$/i.test(first)) return `${first}у`;
  return first;
}

function taskCountLabel(count: number, de: boolean, uk = false) {
  if (de) return `${count} ${count === 1 ? 'Aufgabe' : 'Aufgaben'}`;
  const last = count % 10, lastTwo = count % 100;
  if (uk) return `${count} ${lastTwo >= 11 && lastTwo <= 14 ? 'завдань' : last >= 1 && last <= 4 ? 'завдання' : 'завдань'}`;
  return `${count} ${lastTwo >= 11 && lastTwo <= 14 ? 'заданий' : last === 1 ? 'задание' : last >= 2 && last <= 4 ? 'задания' : 'заданий'}`;
}

function WorksheetPdfPreview({ classId, worksheet, de, onClose }: {
  classId: string; worksheet: KolinWorksheet; de: boolean; onClose: () => void;
}) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const dialog = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const previousFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    let pdf: PdfDoc | undefined;
    pages.current?.replaceChildren();
    setStatus('loading');
    const load = async () => {
      try {
        const blob = await kolinApi.worksheetPdf(classId, worksheet.id);
        const loaded = await openPdf(await blob.arrayBuffer());
        if (cancelled) { loaded.destroy(); return; }
        pdf = loaded;
        for (let index = 0; index < loaded.pageCount; index++) {
          const { canvas } = await loaded.renderPage(index, 720);
          if (cancelled) return;
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', `${de ? 'Seite' : uk ? 'Сторінка' : 'Страница'} ${index + 1}`);
          pages.current?.appendChild(canvas);
        }
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    };
    void load();
    return () => { cancelled = true; pdf?.destroy(); };
  }, [classId, worksheet.id, de, uk]);
  return createPortal(<div className="kolin-pdf-preview" data-testid="kolin-pdf-overlay"
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={`${de ? 'PDF-Vorschau für' : uk ? 'Попередній перегляд PDF для' : 'Предпросмотр PDF для'} ${worksheet.studentName}`}
      className="kolin-pdf-preview__dialog" onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); onClose(); }
        // The close control is the only focusable element in this read-only preview.
        if (event.key === 'Tab') { event.preventDefault(); dialog.current?.querySelector<HTMLButtonElement>('button')?.focus(); }
      }}>
      <header><strong>{worksheet.studentName} · PDF</strong><button type="button" onClick={onClose}
        aria-label={de ? 'Vorschau schließen' : uk ? 'Закрити попередній перегляд' : 'Закрыть предпросмотр'}>×</button></header>
      <div className="kolin-pdf-preview__pages" ref={pages} aria-busy={status === 'loading'} />
      {status === 'loading' && <p role="status">{de ? 'PDF wird geladen…' : uk ? 'Завантажуємо PDF…' : 'Загружаем PDF…'}</p>}
      {status === 'error' && <p role="alert">{de ? 'Die PDF-Vorschau konnte nicht geladen werden.' : uk ? 'Не вдалося завантажити попередній перегляд PDF.' : 'Не удалось загрузить предпросмотр PDF.'}</p>}
    </div>
  </div>, document.body);
}

export function KolinWorksheetCard({ classId, worksheet, appendStatus, de, onAdd }: {
  classId: string; worksheet: KolinWorksheet; appendStatus?: 'pending' | 'failed'; de: boolean; onAdd: () => void;
}) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const [thumbnail, setThumbnail] = useState<string>();
  const [preview, setPreview] = useState(false);
  const addLabel=worksheet.targetType==='group'?(de?'Zur gemeinsamen Tafel hinzufügen':uk ? 'На спільну дошку' : 'На общую доску')
    :de?`Für ${worksheet.studentName} hinzufügen`:uk ? `Додати ${ukRecipientName(worksheet.studentName)}` : `Добавить ${recipientName(worksheet.studentName)}`;
  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    setThumbnail(undefined);
    if (worksheet.interactive) return;
    void kolinApi.worksheetPreview(classId, worksheet.id).then(blob => {
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setThumbnail(url);
    }).catch(() => { /* The clickable PDF fallback still opens the authorized full preview. */ });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [classId, worksheet.id]);
  if (worksheet.interactive) return <div className="kolin-worksheet" data-worksheet-id={worksheet.id}>
    <button type="button" className="kolin-worksheet__interactive-thumbnail" onClick={()=>setPreview(true)} aria-label={`${de?'Vorschau für':uk ? 'Попередній перегляд для' : 'Предпросмотр для'} ${worksheet.studentName}`}>
      <InteractiveTemplate spec={worksheet.interactive[0]} disabled/>
    </button>
    <strong>{worksheet.studentName}</strong><p>{worksheet.interactive.length} {de?'interaktive Objekte':uk ? 'інтерактивних об’єктів' : 'интерактивных объектов'}</p>
    <button type="button" className="kolin-worksheet__add" disabled={worksheet.state==='ADDED'||appendStatus==='pending'} onClick={onAdd}>
      {worksheet.state==='ADDED'?de?'Hinzugefügt ✓':uk ? 'Додано ✓' : 'Добавлено ✓':appendStatus==='pending'?de?'Wird hinzugefügt…':uk ? 'Додаємо…' : 'Добавляем…':addLabel}
    </button>
    {appendStatus==='failed'&&<p role="alert">{de?'Hinzufügen fehlgeschlagen. Bitte erneut versuchen.':uk ? 'Не вдалося підтвердити додавання. Натисніть ще раз.' : 'Не удалось подтвердить добавление. Повторите нажатие.'}</p>}
    {preview&&<InteractiveDialog title={worksheet.studentName} onClose={()=>setPreview(false)}>
      {worksheet.interactive.map((spec,index)=><InteractiveTemplate key={index} spec={spec} disabled/>)}
    </InteractiveDialog>}
  </div>;
  const added = worksheet.state === 'ADDED';
  return <div className="kolin-worksheet" data-worksheet-id={worksheet.id}>
    <div className="kolin-worksheet__summary">
      <button type="button" className="kolin-worksheet__thumbnail" onClick={() => setPreview(true)}
        aria-label={`${de ? 'PDF-Vorschau für' : uk ? 'Попередній перегляд PDF для' : 'Предпросмотр PDF для'} ${worksheet.studentName}`}>
        {thumbnail ? <img src={thumbnail} alt={de ? 'Erste PDF-Seite' : uk ? 'Перша сторінка PDF' : 'Первая страница PDF'} /> : <span aria-hidden="true">PDF</span>}
      </button>
      <div><strong>{worksheet.studentName}</strong><span>{taskCountLabel(worksheet.taskCount, de, uk)} · {worksheet.pageCount} {de ? worksheet.pageCount === 1 ? 'Seite' : 'Seiten' : uk ? 'стор.' : 'стр.'}</span></div>
    </div>
    <button type="button" className="kolin-worksheet__add" disabled={added || appendStatus === 'pending'} onClick={onAdd}>
      {added ? de ? 'Hinzugefügt ✓' : uk ? 'Додано ✓' : 'Добавлено ✓' : appendStatus === 'pending' ? de ? 'Wird hinzugefügt…' : uk ? 'Додаємо…' : 'Добавляем…'
        : addLabel}
    </button>
    {appendStatus === 'failed' && <p className="kolin-worksheet__error" role="alert">{de
      ? 'Hinzufügen nicht bestätigt. Drücken Sie die Taste erneut, um es sicher zu wiederholen.'
      : uk ? 'Додавання не підтверджено. Натисніть кнопку ще раз, щоб безпечно повторити.' : 'Добавление не подтверждено. Нажмите кнопку ещё раз, чтобы безопасно повторить.'}</p>}
    {preview && <WorksheetPdfPreview classId={classId} worksheet={worksheet} de={de} onClose={() => setPreview(false)} />}
  </div>;
}
