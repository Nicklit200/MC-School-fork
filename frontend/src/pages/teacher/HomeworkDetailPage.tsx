import { SkeletonText } from '../../components/Skeleton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, getAccessToken } from '../../api/client';
import type { Homework, StudentListItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { toErrorMessage } from '../../lib/errors';
import { GoogleDrivePdfPicker } from './GoogleDrivePdfPicker';

type OpenSection = 'edit' | 'preview' | null;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';

/** Teacher view of one PDF homework. Flashcards are managed on separate card pages. */
export function HomeworkDetailPage() {
  const { studentId = '', homeworkId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const requestedSection = searchParams.get('section');
  const { language, t } = useI18n();
  const [student, setStudent] = useState<StudentListItem | null>(null);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [openingChatGpt, setOpeningChatGpt] = useState(false);
  const [savingProjectUrl, setSavingProjectUrl] = useState(false);
  const [projectUrlInput, setProjectUrlInput] = useState('');
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submissionPreviewUrls, setSubmissionPreviewUrls] = useState<string[]>([]);
  const [submissionPreviewLoading, setSubmissionPreviewLoading] = useState(false);
  const [openSection, setOpenSection] = useState<OpenSection>(null);
  // The history menu opens either the real PDF preview or the existing
  // PDF replacement/ChatGPT editor. Nothing is editable in the list itself.
  useEffect(() => {
    if (requestedSection === 'preview' || requestedSection === 'edit') {
      setOpenSection(requestedSection);
    }
  }, [homeworkId, requestedSection]);
  const previewUrlsRef = useRef<string[]>([]);
  const submissionPreviewUrlsRef = useRef<string[]>([]);

  const homework = useMemo(
    () => homeworks.find((item) => item.id === homeworkId) ?? null,
    [homeworks, homeworkId],
  );

  const reload = useCallback(async () => {
    const [homeworkList, studentPayload] = await Promise.all([
      api.homeworks.listForStudent(studentId),
      api.students.get(studentId),
    ]);
    setHomeworks(homeworkList);
    setStudent(studentPayload);
    setLoading(false);
  }, [studentId]);

  useEffect(() => {
    setProjectUrlInput(student?.chatGptProjectUrl ?? '');
  }, [student?.chatGptProjectUrl]);

  const clearPreviewUrls = useCallback(() => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
    setPreviewUrls([]);
  }, []);

  const clearSubmissionPreviewUrls = useCallback(() => {
    submissionPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    submissionPreviewUrlsRef.current = [];
    setSubmissionPreviewUrls([]);
  }, []);

  const loadWorksheetPreview = useCallback(async (pageCount: number) => {
    setPreviewLoading(true);
    try {
      const blobs = await Promise.all(
        Array.from({ length: pageCount }, (_, pageIndex) => api.homeworks.worksheetPage(homeworkId, pageIndex)),
      );
      const nextUrls = blobs.map((blob) => URL.createObjectURL(blob));
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current = nextUrls;
      setPreviewUrls(nextUrls);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setPreviewLoading(false);
    }
  }, [homeworkId, t]);

  const loadSubmissionPreview = useCallback(async (worksheetPageCount: number) => {
    setSubmissionPreviewLoading(true);
    try {
      const totalPageCount = await fetchSubmissionPageCount(homeworkId);
      const firstSolutionPage = totalPageCount > worksheetPageCount ? worksheetPageCount : 0;
      const pageIndexes = Array.from(
        { length: Math.max(0, totalPageCount - firstSolutionPage) },
        (_, index) => firstSolutionPage + index,
      );
      const blobs = await Promise.all(pageIndexes.map((pageIndex) => fetchSubmissionPage(homeworkId, pageIndex)));
      const nextUrls = blobs.map((blob) => URL.createObjectURL(blob));
      submissionPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      submissionPreviewUrlsRef.current = nextUrls;
      setSubmissionPreviewUrls(nextUrls);
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setSubmissionPreviewLoading(false);
    }
  }, [homeworkId, t]);

  useEffect(() => {
    reload().catch((e) => {
      setError(toErrorMessage(e, t));
      setLoading(false);
    });
  }, [reload, t]);

  useEffect(() => {
    if (homework?.hasWorksheet && homework.worksheetPageCount) {
      void loadWorksheetPreview(homework.worksheetPageCount);
    } else {
      clearPreviewUrls();
    }
  }, [homework?.hasWorksheet, homework?.worksheetPageCount, loadWorksheetPreview, clearPreviewUrls]);

  useEffect(() => {
    if (homework?.submitted && homework.worksheetPageCount && openSection === 'preview') {
      void loadSubmissionPreview(homework.worksheetPageCount);
    } else if (!homework?.submitted) {
      clearSubmissionPreviewUrls();
    }
  }, [homework?.submitted, homework?.worksheetPageCount, openSection, loadSubmissionPreview, clearSubmissionPreviewUrls]);

  useEffect(() => () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    submissionPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadSubmission() {
    setError(null);
    try {
      const blob = await api.homeworks.submission(homeworkId);
      downloadBlob(blob, `${homework?.worksheetFilename?.replace(/\.pdf$/i, '') ?? 'homework'}-submitted.pdf`);
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function downloadWorksheet() {
    setError(null);
    try {
      const blob = await api.homeworks.worksheet(homeworkId);
      downloadBlob(blob, homework?.worksheetFilename ?? 'worksheet.pdf');
    } catch (e) {
      setError(toErrorMessage(e, t));
    }
  }

  async function saveProjectUrl() {
    if (savingProjectUrl) return;
    setSavingProjectUrl(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await api.students.updateChatGptProjectUrl(studentId, projectUrlInput.trim());
      setStudent(updated);
      setMessage(language === 'DE'
        ? 'ChatGPT-Projektlink wurde gespeichert.'
        : language === 'UK'
          ? (updated.chatGptProjectUrl ? 'Посилання на проєкт ChatGPT збережено.' : 'Посилання на проєкт ChatGPT видалено.')
          : updated.chatGptProjectUrl
            ? 'Ссылка на проект ChatGPT сохранена.'
            : 'Ссылка на проект ChatGPT удалена.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setSavingProjectUrl(false);
    }
  }

  async function editInChatGpt() {
    if (!homework?.hasWorksheet || openingChatGpt) return;
    setOpeningChatGpt(true);
    setError(null);
    setMessage(null);

    const chatUrl = student?.chatGptProjectUrl?.trim() || 'https://chatgpt.com/';
    const chatTab = window.open(chatUrl, '_blank');
    if (chatTab) chatTab.opener = null;

    try {
      const blob = await api.homeworks.worksheet(homeworkId);
      downloadBlob(blob, homework.worksheetFilename ?? 'worksheet.pdf');
      const instruction = language === 'DE'
        ? 'Bearbeite die angehängte PDF-Hausaufgabe für den Schüler. Ändere nur das, was ich dir im Chat sage. Behalte Seitenformat und Arbeitsblatt-Struktur bei und gib das Ergebnis wieder als PDF zurück.'
        : language === 'UK' ? 'Відредагуй прикріплене PDF-домашнє завдання для учня. Змінюй лише те, що я попрошу в чаті. Збережи формат сторінок і структуру робочого зошита та поверни результат знову PDF-файлом.' : 'Отредактируй прикреплённую PDF-домашку для ученика. Меняй только то, что я попрошу в чате. Сохрани формат страниц и структуру рабочей тетради и верни результат снова PDF-файлом.';
      try {
        await navigator.clipboard.writeText(instruction);
      } catch {
        // Clipboard permission may be unavailable.
      }
      setMessage(language === 'DE'
        ? 'PDF wurde heruntergeladen und ChatGPT geöffnet.'
        : language === 'UK' ? 'PDF завантажено, ChatGPT відкрито.' : 'PDF скачан и ChatGPT открыт.');
    } catch (e) {
      if (chatTab) chatTab.close();
      setError(toErrorMessage(e, t));
    } finally {
      setOpeningChatGpt(false);
    }
  }

  async function replaceWorksheet(file: File | null) {
    if (!file || !homework || homework.submitted || replacing) return;
    setReplacing(true);
    setError(null);
    setMessage(null);
    try {
      await api.homeworks.uploadWorksheet(homeworkId, file);
      await reload();
      const updatedList = await api.homeworks.listForStudent(studentId);
      setHomeworks(updatedList);
      const updatedHomework = updatedList.find((item) => item.id === homeworkId);
      if (updatedHomework?.worksheetPageCount) {
        await loadWorksheetPreview(updatedHomework.worksheetPageCount);
      }
      setMessage(language === 'DE'
        ? 'PDF wurde ersetzt.'
        : language === 'UK' ? 'Готово: PDF домашнього завдання замінено.' : 'Готово: PDF домашки заменён.');
    } catch (e) {
      setError(toErrorMessage(e, t));
    } finally {
      setReplacing(false);
    }
  }

  // While loading: the way back, the title and the first panel on their places.
  if (loading && !homework) return <div className="mc-skeleton-real" role="status" aria-label={t('common.loading')}>
    <p>
      <Link to={`/students/${studentId}/homeworks`} className="muted">
        ← {language === 'DE' ? 'Zu den Hausaufgaben' : language === 'UK' ? 'Назад до домашніх завдань' : 'Назад к домашкам'}
      </Link>
    </p>
    <h1><SkeletonText width={180} /></h1>
    <div className="panel row"><div><div className="muted" style={{ fontSize: 13 }}><SkeletonText width={60} /></div><strong><SkeletonText width={170} /></strong></div></div>
  </div>;

  const toggleSection = (section: Exclude<OpenSection, null>) => {
    setOpenSection((current) => current === section ? null : section);
  };

  return (
    <div>
      <p>
        <Link to={`/students/${studentId}/homeworks`} className="muted">
          ← {language === 'DE' ? 'Zu den Hausaufgaben' : language === 'UK' ? 'Назад до домашніх завдань' : 'Назад к домашкам'}
        </Link>
      </p>

      {error && <div className="banner banner--error">{error}</div>}
      {message && <div className="banner banner--success">{message}</div>}

      <h1>{homework ? formatHomeworkDate(homework.startDate, language) : t('homeworks.title')}</h1>

      {homework && (
        <div className="panel row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 20 }}>
          <div>
            <div className="muted" style={{ fontSize: 13 }}>{language === 'DE' ? 'Status' : language === 'UK' ? 'Статус' : 'Статус'}</div>
            <strong>
              {homework.submitted
                ? (language === 'DE' ? 'Abgegeben' : language === 'UK' ? 'Здано' : 'Сдано')
                : homework.startDate < localDateString(new Date())
                  ? (language === 'DE' ? 'Nicht erledigt' : language === 'UK' ? 'Не виконано' : 'Не сделано')
                  : homework.startDate === localDateString(new Date())
                    ? (language === 'DE' ? 'Heute zu erledigen' : language === 'UK' ? 'Потрібно зробити сьогодні' : 'Нужно сделать сегодня')
                    : (language === 'DE' ? 'Geplant' : language === 'UK' ? 'Заплановано' : 'Запланировано')}
            </strong>
          </div>
          {homework.submittedAt && (
            <div style={{ textAlign: 'right' }}>
              <div className="muted" style={{ fontSize: 13 }}>{language === 'DE' ? 'Abgegeben am' : language === 'UK' ? 'Здано' : 'Сдано'}</div>
              <strong>{new Date(homework.submittedAt).toLocaleString(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU')}</strong>
            </div>
          )}
        </div>
      )}

      <h2>{language === 'DE' ? 'PDF-Hausaufgabe' : language === 'UK' ? 'PDF-домашнє завдання' : 'PDF-домашка'}</h2>
      <div className="panel stack">
        {homework?.hasWorksheet ? (
          <div className="banner banner--info">
            <strong>{homework.worksheetFilename}</strong>
            {homework.worksheetPageCount ? ` · ${homework.worksheetPageCount} ${language === 'DE' ? 'Seiten' : language === 'UK' ? 'стор.' : 'стр.'}` : ''}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>{language === 'DE' ? 'Kein PDF hinterlegt.' : language === 'UK' ? 'PDF для цього домашнього завдання не завантажено.' : 'PDF для этой домашки не загружен.'}</p>
        )}

        {homework?.submitted && (
          <div className="panel" style={{ margin: 0, padding: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <strong>{language === 'DE' ? 'Hausaufgabe abgegeben' : language === 'UK' ? 'Домашнє завдання здано' : 'Домашка сдана'}</strong>
                {homework.submittedAt && (
                  <div className="muted" style={{ marginTop: 4 }}>
                    {new Date(homework.submittedAt).toLocaleString(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU')}
                  </div>
                )}
              </div>
              <button className="btn btn--secondary" type="button" onClick={downloadSubmission}>
                {language === 'DE' ? 'Abgegebenes PDF herunterladen' : language === 'UK' ? 'Завантажити виконане домашнє завдання' : 'Скачать выполненную домашку'}
              </button>
            </div>
          </div>
        )}

        {homework?.hasWorksheet && (
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn--secondary" type="button" onClick={() => toggleSection('preview')}>
              {openSection === 'preview'
                ? (language === 'DE' ? 'Vorschau schließen' : language === 'UK' ? 'Сховати домашнє завдання' : 'Скрыть домашку')
                : (language === 'DE' ? 'Hausaufgabe ansehen' : language === 'UK' ? 'Переглянути домашнє завдання' : 'Посмотреть домашку')}
            </button>
            <button className="btn btn--secondary" type="button" onClick={downloadWorksheet}>
              {language === 'DE' ? 'Original-PDF herunterladen' : language === 'UK' ? 'Завантажити початковий PDF' : 'Скачать исходный PDF'}
            </button>
            <button className="btn" type="button" onClick={() => toggleSection('edit')}>
              {openSection === 'edit'
                ? (language === 'DE' ? 'Bearbeitung schließen' : language === 'UK' ? 'Сховати редагування' : 'Скрыть редактирование')
                : (language === 'DE' ? 'Hausaufgabe bearbeiten' : language === 'UK' ? 'Редагувати домашнє завдання' : 'Редактировать домашку')}
            </button>
          </div>
        )}

        {homework?.hasWorksheet && openSection === 'edit' && (
          <div className="panel stack" style={{ margin: 0, padding: 18 }}>
            {!homework.submitted ? (
              <div>
                <strong>{language === 'DE' ? 'Bearbeitete PDF hochladen' : language === 'UK' ? 'Завантажити змінений PDF' : 'Загрузить изменённый PDF'}</strong>
                <p className="muted" style={{ margin: '6px 0 10px' }}>
                  {language === 'DE' ? 'Die neue Datei ersetzt die aktuelle PDF.' : language === 'UK' ? 'Новий файл замінить поточне домашнє завдання учня.' : 'Новый файл заменит текущую домашку у ученика.'}
                </p>
                <div className="row" style={{ alignItems: 'end', gap: 10, flexWrap: 'wrap' }}>
                  <label className="field" style={{ flex: '1 1 360px', margin: 0 }}>
                    <span className="field__label">{language === 'DE' ? 'PDF vom Computer' : language === 'UK' ? 'PDF з комп’ютера' : 'PDF с компьютера'}</span>
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={replacing}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        void replaceWorksheet(file);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <div style={{ paddingBottom: 1 }}>
                    <GoogleDrivePdfPicker disabled={replacing} onSelect={(file) => void replaceWorksheet(file)} />
                  </div>
                </div>
                {replacing && <div className="muted" style={{ marginTop: 8 }}>{language === 'DE' ? 'PDF wird ersetzt…' : language === 'UK' ? 'Замінюємо PDF…' : 'Заменяем PDF…'}</div>}
              </div>
            ) : (
              <div className="banner banner--info">
                {language === 'DE'
                  ? 'Diese Hausaufgabe wurde bereits abgegeben. Die PDF kann nicht mehr ersetzt werden.'
                  : language === 'UK' ? 'Це домашнє завдання вже здано, тому початковий PDF більше не можна замінити.' : 'Эта домашка уже сдана, поэтому исходный PDF больше нельзя заменить.'}
              </div>
            )}

            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <strong>{language === 'DE' ? 'ChatGPT-Projekt' : language === 'UK' ? 'Проєкт ChatGPT учня' : 'Проект ChatGPT ученика'}</strong>
              <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                <input
                  className="input"
                  type="url"
                  value={projectUrlInput}
                  placeholder="https://chatgpt.com/..."
                  onChange={(event) => setProjectUrlInput(event.target.value)}
                  disabled={savingProjectUrl}
                  style={{ flex: '1 1 480px' }}
                />
                <button className="btn btn--secondary" type="button" onClick={saveProjectUrl} disabled={savingProjectUrl}>
                  {savingProjectUrl
                    ? (language === 'DE' ? 'Speichern…' : language === 'UK' ? 'Зберігаємо…' : 'Сохраняем…')
                    : student?.chatGptProjectUrl
                      ? (language === 'DE' ? 'Link ändern' : language === 'UK' ? 'Змінити посилання' : 'Изменить ссылку')
                      : (language === 'DE' ? 'Link speichern' : language === 'UK' ? 'Зберегти посилання' : 'Сохранить ссылку')}
                </button>
              </div>
            </div>

            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <button className="btn" type="button" onClick={editInChatGpt} disabled={openingChatGpt}>
                {openingChatGpt
                  ? (language === 'DE' ? 'Öffnen…' : language === 'UK' ? 'Відкриваємо…' : 'Открываем…')
                  : (language === 'DE' ? 'In ChatGPT bearbeiten' : language === 'UK' ? 'Редагувати в ChatGPT' : 'Редактировать в ChatGPT')}
              </button>
            </div>
          </div>
        )}

        {homework?.hasWorksheet && openSection === 'preview' && (
          <div className="panel stack" style={{ margin: 0, padding: 16 }}>
            <div>
              <strong style={{ display: 'block', marginBottom: 10 }}>
                {language === 'DE' ? 'Aufgegebene Hausaufgabe' : language === 'UK' ? 'Задане завдання' : 'Заданное задание'}
              </strong>
              {previewLoading && previewUrls.length === 0 ? (
                <div className="muted" style={{ padding: '40px 0', textAlign: 'center' }}>
                  {language === 'DE' ? 'Vorschau wird geladen…' : language === 'UK' ? 'Завантажуємо попередній перегляд…' : 'Загружаем предпросмотр…'}
                </div>
              ) : previewUrls.length > 0 ? (
                <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
                  {previewUrls.map((url, index) => (
                    <div key={url} style={{ width: '100%', maxWidth: 1100 }}>
                      {previewUrls.length > 1 && (
                        <div className="muted" style={{ marginBottom: 6, fontSize: 13 }}>
                          {language === 'DE' ? `Seite ${index + 1}` : language === 'UK' ? `Сторінка ${index + 1}` : `Страница ${index + 1}`}
                        </div>
                      )}
                      <img
                        src={url}
                        alt={language === 'DE' ? `Hausaufgabe Seite ${index + 1}` : language === 'UK' ? `Домашнє завдання, сторінка ${index + 1}` : `Домашка, страница ${index + 1}`}
                        style={{ display: 'block', width: '100%', height: 'auto', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--teacher-surface, #fff)' }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="banner banner--info">
                  {language === 'DE' ? 'Die Vorschau konnte nicht geladen werden.' : language === 'UK' ? 'Не вдалося завантажити попередній перегляд.' : 'Не удалось загрузить предпросмотр.'}
                </div>
              )}
            </div>

            {homework.submitted && (
              <div style={{ paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                <strong style={{ display: 'block', marginBottom: 10 }}>
                  {language === 'DE' ? 'Lösung des Schülers' : language === 'UK' ? 'Розв’язок учня' : 'Решение ученика'}
                </strong>
                {submissionPreviewLoading && submissionPreviewUrls.length === 0 ? (
                  <div className="muted" style={{ padding: '40px 0', textAlign: 'center' }}>
                    {language === 'DE' ? 'Abgabe wird geladen…' : language === 'UK' ? 'Завантажуємо розв’язок учня…' : 'Загружаем решение ученика…'}
                  </div>
                ) : submissionPreviewUrls.length > 0 ? (
                  <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
                    {submissionPreviewUrls.map((url, index) => (
                      <div key={url} style={{ width: '100%', maxWidth: 1100 }}>
                        {submissionPreviewUrls.length > 1 && (
                          <div className="muted" style={{ marginBottom: 6, fontSize: 13 }}>
                            {language === 'DE' ? `Lösung ${index + 1}` : language === 'UK' ? `Розв’язок ${index + 1}` : `Решение ${index + 1}`}
                          </div>
                        )}
                        <img
                          src={url}
                          alt={language === 'DE' ? `Schülerlösung ${index + 1}` : language === 'UK' ? `Розв’язок учня ${index + 1}` : `Решение ученика ${index + 1}`}
                          style={{ display: 'block', width: '100%', height: 'auto', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--teacher-surface, #fff)' }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="banner banner--info">
                    {language === 'DE' ? 'Die Abgabe konnte nicht geladen werden.' : language === 'UK' ? 'Не вдалося завантажити розв’язок учня.' : 'Не удалось загрузить решение ученика.'}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

async function fetchSubmissionPageCount(homeworkId: string): Promise<number> {
  const response = await fetch(`${API_BASE_URL}/homeworks/${homeworkId}/submission/page-count`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error(`Could not load submission page count (${response.status})`);
  const payload = await response.json() as { pageCount: number };
  return payload.pageCount;
}

async function fetchSubmissionPage(homeworkId: string, pageIndex: number): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}/homeworks/${homeworkId}/submission/pages/${pageIndex}`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error(`Could not load submission page (${response.status})`);
  return response.blob();
}

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatHomeworkDate(date: string, language: 'DE' | 'RU' | 'UK') {
  return new Intl.DateTimeFormat(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(`${date}T00:00:00`));
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
