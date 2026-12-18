import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { requestBlob } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { PostLessonHomeworkPdfCanvas } from './PostLessonHomeworkPdfCanvas';
import './post-lesson-homework-review.css';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

type PdfKind = 'workbook' | 'answers';
type SavedPdf = { url: string; blob: Blob };

/**
 * Stable school-site URL for an unpublished Mindcrafti workbook draft.
 * PDFs are fetched with the current staff session each time this page opens.
 * The link itself never expires and carries no public download capability.
 */
export function WorkbookDraftPreviewPage() {
  const { teacherId = '', draftId = '' } = useParams();
  const { user } = useAuth();
  const uk = useIsUkrainian();
  const [kind, setKind] = useState<PdfKind>('workbook');
  const [files, setFiles] = useState<Partial<Record<PdfKind, SavedPdf>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = user?.role === 'ADMIN';
  const allowed = Boolean(isAdmin || (user?.role === 'TEACHER' && user.id === teacherId));

  useEffect(() => {
    if (!allowed || !teacherId || !draftId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const urls: string[] = [];
    setLoading(true);
    setFiles({});
    setError(null);

    async function load() {
      try {
        const prefix = `/workbook-drafts/${encodeURIComponent(teacherId)}/${encodeURIComponent(draftId)}`;
        const workbookBlob = await requestBlob(`${prefix}/workbook`);
        if (cancelled) return;
        const workbookUrl = URL.createObjectURL(workbookBlob);
        urls.push(workbookUrl);
        setFiles({ workbook: { url: workbookUrl, blob: workbookBlob } });
        setLoading(false);
        try {
          const answersBlob = await requestBlob(`${prefix}/answers`);
          if (cancelled) return;
          const answersUrl = URL.createObjectURL(answersBlob);
          urls.push(answersUrl);
          setFiles(old => ({ ...old, answers: { url: answersUrl, blob: answersBlob } }));
        } catch {
          // A missing answers file does not prevent viewing the student PDF.
        }
      } catch {
        if (!cancelled) {
          setError((uk ? 'Зошит недоступний. Перевірте доступ до уроку або відкрийте посилання після входу в Mindcrafti.' : 'Тетрадь недоступна. Проверьте доступ к уроку или откройте ссылку после входа в Mindcrafti.'));
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [allowed, teacherId, draftId]);

  const current = files[kind];
  const filename = kind === 'workbook' ? 'Mindcrafti_Arbeitsheft.pdf' : 'Mindcrafti_Lehrerloesungen.pdf';
  const back = isAdmin ? '/admin/lessons' : '/teacher/lessons';

  if (!allowed) {
    return <div role="alert" className="panel" style={{ padding: 24 }}>
      {uk ? 'Ця чернетка доступна лише адміністраторові школи або викладачеві її уроку.' : 'Этот черновик доступен только администратору школы или преподавателю его урока.'}
    </div>;
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', flexDirection: 'column',
      background: '#fff', color: '#070a20', paddingTop: 'env(safe-area-inset-top)',
      paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <header style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center',
        justifyContent: 'space-between', flexWrap: 'wrap', borderBottom: '1px solid #e5e7eb' }}>
        <div>
          <div style={{ fontSize: 13, color: '#6b7280' }}>MINDCRAFTI SCHOOL · {uk ? 'збережена чернетка' : 'сохранённый черновик'}</div>
          <strong>{kind === 'workbook' ? (uk ? 'Робочий зошит' : 'Рабочая тетрадь') : (uk ? 'Відповіді для викладача' : 'Ответы для преподавателя')}</strong>
          <div style={{ fontSize: 12, color: '#6b7280' }}>{uk ? 'Чернетку не опубліковано для учня' : 'Черновик не опубликован ученику'}</div>
        </div>
        <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }} aria-label={uk ? 'Матеріали' : 'Материалы'}>
          <button className="btn btn--secondary" type="button" onClick={() => setKind('workbook')}
            aria-pressed={kind === 'workbook'}>{uk ? 'Зошит' : 'Тетрадь'}</button>
          <button className="btn btn--secondary" type="button" onClick={() => setKind('answers')}
            aria-pressed={kind === 'answers'} disabled={!files.answers}>{uk ? 'Відповіді' : 'Ответы'}</button>
          {current && <>
            <a className="btn btn--secondary" href={current.url} target="_blank" rel="noreferrer">{uk ? 'Відкрити PDF' : 'Открыть PDF'}</a>
            <a className="btn btn--secondary" href={current.url} download={filename}>{uk ? 'Завантажити PDF' : 'Скачать PDF'}</a>
          </>}
          <Link className="btn" to={back}>{uk ? 'До уроків' : 'К урокам'}</Link>
        </nav>
      </header>
      {loading ? <div role="status" style={{ padding: 24 }}>{uk ? 'Завантажуємо збережений PDF…' : 'Загружаем сохранённый PDF…'}</div>
        : error ? <div role="alert" style={{ padding: 24 }}>{error}</div>
          : current ? <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <PostLessonHomeworkPdfCanvas key={kind} blob={current.blob} />
            </main>
            : <div role="status" style={{ padding: 24 }}>{uk ? 'Матеріал поки недоступний.' : 'Материал пока недоступен.'}</div>}
    </div>
  );
}
