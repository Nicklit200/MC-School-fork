import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { driveApi, type DriveItem } from '../../api/drive';
import { useI18n } from '../../i18n/I18nContext';

type PathItem = DriveItem;
type FolderKind = 'cards' | 'homework' | 'transcript';

type Props = {
  studentId: string;
  savedFolderId?: string | null;
  kind: FolderKind;
};

export function DriveFolderPicker({ studentId, savedFolderId, kind }: Props) {
  const { language, t } = useI18n();
  const ru = language === 'RU';
  const uk = language === 'UK';
  const [drives, setDrives] = useState<DriveItem[]>([]);
  const [selectedDriveId, setSelectedDriveId] = useState('');
  const [folders, setFolders] = useState<DriveItem[]>([]);
  const [path, setPath] = useState<PathItem[]>([]);
  const [loadingDrives, setLoadingDrives] = useState(true);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savedId, setSavedId] = useState(savedFolderId ?? '');
  const [savedMessage, setSavedMessage] = useState(false);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testFileUrl, setTestFileUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setSavedId(savedFolderId ?? ''); }, [savedFolderId]);

  const currentFolderId = useMemo(() => path.length > 0 ? path[path.length - 1].id : selectedDriveId, [path, selectedDriveId]);
  const currentPathName = useMemo(() => {
    if (!selectedDriveId) return '';
    const driveName = drives.find((drive) => drive.id === selectedDriveId)?.name ?? '';
    return [driveName, ...path.map((item) => item.name)].filter(Boolean).join(' / ');
  }, [drives, path, selectedDriveId]);

  useEffect(() => {
    driveApi.listSharedDrives().then(setDrives).catch((e) => setError(e instanceof Error ? e.message : String(e))).finally(() => setLoadingDrives(false));
  }, []);

  async function loadFolders(driveId: string, parentId?: string) {
    setLoadingFolders(true); setError(null);
    try { setFolders(await driveApi.listFolders(driveId, parentId)); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoadingFolders(false); }
  }

  async function onDriveChange(driveId: string) {
    setSelectedDriveId(driveId); setPath([]); clearMessages();
    if (!driveId) { setFolders([]); return; }
    await loadFolders(driveId);
  }

  async function enterFolder(folder: DriveItem) { setPath([...path, folder]); clearMessages(); await loadFolders(selectedDriveId, folder.id); }
  async function jumpTo(index: number) {
    clearMessages();
    if (index < 0) { setPath([]); await loadFolders(selectedDriveId); return; }
    const nextPath = path.slice(0, index + 1); setPath(nextPath); await loadFolders(selectedDriveId, nextPath[nextPath.length - 1].id);
  }
  function clearMessages() { setSavedMessage(false); setTestMessage(null); setTestFileUrl(null); }

  async function saveFolder() {
    if (!currentFolderId) return;
    setSaving(true); clearMessages(); setError(null);
    try {
      if (kind === 'cards') await api.students.updateDriveFolder(studentId, currentFolderId);
      else if (kind === 'homework') await api.students.updateHomeworkDriveFolder(studentId, currentFolderId);
      else await api.students.updateTranscriptDriveFolder(studentId, currentFolderId);
      setSavedId(currentFolderId); setSavedMessage(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  }

  async function testFolder() {
    setTesting(true); setTestMessage(null); setTestFileUrl(null); setError(null);
    try {
      if (kind === 'cards') {
        const result = await api.students.testAutomaticExport(studentId);
        if (result.status === 'error') { setError(result.message || (uk ? 'Не вдалося створити тестову таблицю' : ru ? 'Не удалось создать тестовую таблицу' : 'Testtabelle konnte nicht erstellt werden')); return; }
        setTestMessage(uk ? `Тестову таблицю створено: ${result.fileName ?? ''}` : ru ? `Тестовая таблица создана: ${result.fileName ?? ''}` : `Testtabelle erstellt: ${result.fileName ?? ''}`); setTestFileUrl(result.fileUrl ?? null);
      } else {
        const result = kind === 'homework' ? await api.students.testHomeworkDriveFolder(studentId) : await api.students.testTranscriptDriveFolder(studentId);
        if (result.status === 'error') { setError(result.message || (uk ? 'Не вдалося перевірити папку' : ru ? 'Не удалось проверить папку' : 'Ordner konnte nicht geprüft werden')); return; }
        setTestMessage(kind === 'homework'
          ? (uk ? 'Папка для виконаних домашніх робіт доступна.' : ru ? 'Папка для выполненных домашних работ доступна.' : 'Ordner für abgegebene Hausaufgaben ist verfügbar.')
          : (uk ? 'Папка для транскрипцій доступна.' : ru ? 'Папка для транскрипций доступна.' : 'Ordner für Transkriptionen ist verfügbar.'));
        setTestFileUrl(result.fileUrl ?? null);
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setTesting(false); }
  }

  const title = kind === 'cards'
    ? (uk ? 'Картки → Google Drive' : ru ? 'Карточки → Google Drive' : 'Karten → Google Drive')
    : kind === 'homework'
      ? (uk ? 'Виконані домашні завдання → Google Drive' : ru ? 'Сделанные домашки → Google Drive' : 'Abgegebene Hausaufgaben → Google Drive')
      : (uk ? 'Транскрипції уроків → Google Drive' : ru ? 'Транскрипции уроков → Google Drive' : 'Unterrichtstranskriptionen → Google Drive');

  const description = kind === 'cards'
    ? (uk ? 'Виберіть папку, куди після завершення карток автоматично зберігається таблиця з результатами учня.' : ru ? 'Выберите папку, куда после завершения карточек автоматически сохраняется таблица с результатами ученика.' : 'Wähle den Ordner, in dem nach abgeschlossenen Karten-Sessions die Ergebnistabelle gespeichert wird.')
    : kind === 'homework'
      ? (uk ? 'Виберіть окрему папку, куди після здачі домашнього завдання автоматично зберігається готовий PDF учня з його позначками.' : ru ? 'Выберите отдельную папку, куда после сдачи домашки автоматически сохраняется готовый PDF ученика с его пометками.' : 'Wähle einen separaten Ordner, in dem nach der Abgabe automatisch das fertige PDF mit den Notizen des Schülers gespeichert wird.')
      : (uk ? 'Виберіть окрему папку учня, куди після уроку завантажуватиметься файл транскрипції Soniox.' : ru ? 'Выберите отдельную папку ученика, куда после урока будет загружаться файл транскрипции Soniox.' : 'Wähle den Ordner des Schülers, in den nach dem Unterricht die Soniox-Transkription hochgeladen wird.');

  return (
    <div className="panel">
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p className="muted">{description}</p>
      {savedId && <div className="banner banner--info">{uk ? 'Папку вже налаштовано для цього типу файлів.' : ru ? 'Папка уже настроена для этого типа файлов.' : 'Für diesen Dateityp ist bereits ein Ordner eingerichtet.'}</div>}
      {error && <div className="banner banner--error">{error}</div>}
      {savedMessage && <div className="banner banner--success">{uk ? `Папку збережено: ${currentPathName}` : ru ? `Папка сохранена: ${currentPathName}` : `Ordner gespeichert: ${currentPathName}`}</div>}
      {testMessage && <div className="banner banner--success">{testMessage}{testFileUrl && <> · <a href={testFileUrl} target="_blank" rel="noreferrer">{uk ? 'Відкрити файл' : ru ? 'Открыть файл' : 'Datei öffnen'}</a></>}</div>}

      <label className="field">
        <span className="field__label">{uk ? 'Спільний диск' : ru ? 'Общий диск' : 'Geteilte Ablage'}</span>
        <select className="select" value={selectedDriveId} onChange={(e) => void onDriveChange(e.target.value)} disabled={loadingDrives}>
          <option value="">{loadingDrives ? t('common.loading') : (uk ? 'Виберіть диск' : ru ? 'Выберите диск' : 'Ablage auswählen')}</option>
          {drives.map((drive) => <option key={drive.id} value={drive.id}>{drive.name}</option>)}
        </select>
      </label>

      {selectedDriveId && <>
        <div className="field">
          <span className="field__label">{uk ? 'Поточна папка' : ru ? 'Текущая папка' : 'Aktueller Ordner'}</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="btn btn--ghost" onClick={() => void jumpTo(-1)}>{drives.find((drive) => drive.id === selectedDriveId)?.name ?? (uk ? 'Корінь диска' : ru ? 'Корень диска' : 'Stammordner')}</button>
            {path.map((item, index) => <span key={item.id} className="row" style={{ gap: 6 }}><span className="muted">/</span><button type="button" className="btn btn--ghost" onClick={() => void jumpTo(index)}>{item.name}</button></span>)}
          </div>
        </div>
        <div className="field">
          <span className="field__label">{uk ? 'Підпапки' : ru ? 'Подпапки' : 'Unterordner'}</span>
          {loadingFolders ? <p className="muted">{t('common.loading')}</p> : folders.length === 0 ? <p className="muted">{uk ? 'У цій папці немає підпапок.' : ru ? 'В этой папке нет подпапок.' : 'Keine Unterordner.'}</p> : folders.map((folder) => <button type="button" key={folder.id} className="list-row" onClick={() => void enterFolder(folder)} style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}><div className="list-row__title">📁 {folder.name}</div></button>)}
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" type="button" onClick={() => void saveFolder()} disabled={!currentFolderId || saving || currentFolderId === savedId}>{saving ? (uk ? 'Зберігаю…' : ru ? 'Сохраняю…' : 'Speichern…') : currentFolderId === savedId ? (uk ? 'Цю папку вже вибрано' : ru ? 'Эта папка уже выбрана' : 'Dieser Ordner ist bereits gewählt') : (uk ? 'Використати цю папку' : ru ? 'Использовать эту папку' : 'Diesen Ordner verwenden')}</button>
          <button className="btn btn--secondary" type="button" onClick={() => void testFolder()} disabled={!savedId || testing}>{testing ? (uk ? 'Перевіряю…' : ru ? 'Проверяю…' : 'Prüfen…') : kind === 'cards' ? (uk ? 'Створити тестову таблицю' : ru ? 'Создать тестовую таблицу' : 'Testtabelle erstellen') : (uk ? 'Перевірити папку' : ru ? 'Проверить папку' : 'Ordner prüfen')}</button>
        </div>
      </>}
    </div>
  );
}
