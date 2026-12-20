import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useProductMode } from '../../product/productMode';
import { driveApi, type DriveItem } from '../../api/drive';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

type Props = {
  disabled?: boolean;
  onSelect: (file: File) => void;
  onSelectMany?: (files: File[]) => void;
  maxFiles?: number;
};

/** The base service has no Google Drive, so the picker is not shown there at all. */
export function GoogleDrivePdfPicker(props: Props) {
  if (useProductMode() === 'STUNDO') return null;
  return <DrivePdfPicker {...props} />;
}

function DrivePdfPicker({ disabled = false, onSelect, onSelectMany, maxFiles = 31 }: Props) {
  const uk = useIsUkrainian();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [selectionLimit, setSelectionLimit] = useState(1);
  const [drives, setDrives] = useState<DriveItem[]>([]);
  const [driveId, setDriveId] = useState('');
  const [folders, setFolders] = useState<DriveItem[]>([]);
  const [files, setFiles] = useState<DriveItem[]>([]);
  const [path, setPath] = useState<DriveItem[]>([]);
  const [loadingDrives, setLoadingDrives] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingMany, setDownloadingMany] = useState(false);
  const [selected, setSelected] = useState<DriveItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const multi = selectionLimit > 1;

  useEffect(() => {
    if (!open || drives.length > 0 || loadingDrives) return;
    setLoadingDrives(true);
    setError(null);
    driveApi.listSharedDrives()
      .then((items) => {
        setDrives(items);
        if (items.length === 0) setError(uk ? 'Google Drive підключено, але спільних дисків не знайдено.' : 'Google Drive подключён, но общие диски не найдены.');
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoadingDrives(false));
  }, [open, drives.length, loadingDrives]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !downloadingMany) {
        setSelected([]);
        setOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, downloadingMany]);

  function openPicker() {
    setSelected([]);
    setError(null);
    const currentCard = buttonRef.current?.closest('.group-day-card');
    if (currentCard) {
      const cards = Array.from(document.querySelectorAll('.group-day-card'));
      const startIndex = cards.indexOf(currentCard);
      const remaining = startIndex >= 0 ? cards.length - startIndex : 1;
      setSelectionLimit(Math.max(1, Math.min(maxFiles, remaining)));
    } else {
      setSelectionLimit(onSelectMany ? Math.max(1, maxFiles) : 1);
    }
    setOpen(true);
  }

  function togglePicker() {
    if (open) {
      if (downloadingMany) return;
      setSelected([]);
      setOpen(false);
    } else {
      openPicker();
    }
  }

  async function load(drive: string, parentId?: string) {
    setLoading(true);
    setError(null);
    try {
      const [nextFolders, nextFiles] = await Promise.all([
        driveApi.listFolders(drive, parentId),
        driveApi.listPdfFiles(drive, parentId),
      ]);
      setFolders(nextFolders);
      setFiles(nextFiles);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function chooseDrive(nextDriveId: string) {
    setDriveId(nextDriveId);
    setPath([]);
    setFolders([]);
    setFiles([]);
    setSelected([]);
    if (nextDriveId) await load(nextDriveId);
  }

  async function enterFolder(folder: DriveItem) {
    const nextPath = [...path, folder];
    setPath(nextPath);
    await load(driveId, folder.id);
  }

  async function jumpTo(index: number) {
    if (!driveId) return;
    if (index < 0) {
      setPath([]);
      await load(driveId);
      return;
    }
    const nextPath = path.slice(0, index + 1);
    setPath(nextPath);
    await load(driveId, nextPath[nextPath.length - 1].id);
  }

  function toggleFile(item: DriveItem) {
    setError(null);
    setSelected((current) => {
      const existingIndex = current.findIndex((selectedFile) => selectedFile.id === item.id);
      if (existingIndex >= 0) return current.filter((selectedFile) => selectedFile.id !== item.id);
      if (current.length >= selectionLimit) {
        setError(uk ? `Можна вибрати максимум ${selectionLimit} PDF.` : `Можно выбрать максимум ${selectionLimit} PDF.`);
        return current;
      }
      return [...current, item];
    });
  }

  async function selectFile(item: DriveItem) {
    setDownloadingId(item.id);
    setError(null);
    try {
      const file = await driveApi.downloadPdf(item.id, item.name);
      onSelect(file);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDownloadingId(null);
    }
  }

  function applyFilesToGroupDays(downloaded: File[]) {
    const currentCard = buttonRef.current?.closest('.group-day-card');
    if (!currentCard) {
      if (onSelectMany) onSelectMany(downloaded);
      else if (downloaded[0]) onSelect(downloaded[0]);
      return;
    }

    const cards = Array.from(document.querySelectorAll('.group-day-card'));
    const startIndex = cards.indexOf(currentCard);
    if (startIndex < 0) {
      if (downloaded[0]) onSelect(downloaded[0]);
      return;
    }

    downloaded.forEach((file, offset) => {
      const targetIndex = startIndex + offset;
      if (offset === 0) {
        onSelect(file);
        return;
      }
      const input = document.getElementById(`group-homework-pdf-${targetIndex}`) as HTMLInputElement | null;
      if (!input || typeof DataTransfer === 'undefined') return;
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  async function confirmMany() {
    if (selected.length === 0 || downloadingMany) return;
    setDownloadingMany(true);
    setError(null);
    try {
      const downloaded: File[] = [];
      for (const item of selected) downloaded.push(await driveApi.downloadPdf(item.id, item.name));
      applyFilesToGroupDays(downloaded);
      setSelected([]);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDownloadingMany(false);
    }
  }

  const picker = open ? createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={multi ? (uk ? 'Вибрати кілька PDF з Google Drive' : 'Выбрать несколько PDF из Google Drive') : (uk ? 'Вибрати PDF з Google Drive' : 'Выбрать PDF из Google Drive')}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !downloadingMany) {
          setSelected([]);
          setOpen(false);
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(15, 23, 42, .42)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(8px, 2vw, 20px)',
      }}
    >
      <div
        className="panel"
        onMouseDown={(event) => event.stopPropagation()}
        style={{
          width: 'min(820px, 100%)',
          maxHeight: 'calc(100vh - 24px)',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          margin: 0,
          padding: 'clamp(14px, 2vw, 20px)',
          background: 'var(--teacher-surface, #fff)',
          boxShadow: '0 24px 80px rgba(15, 23, 42, .26)',
        }}
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: '1 1 420px' }}>
            <strong style={{ fontSize: 18 }}>{multi ? (uk ? 'Вибрати кілька PDF з Google Drive' : 'Выбрать несколько PDF из Google Drive') : (uk ? 'Вибрати PDF з Google Drive' : 'Выбрать PDF из Google Drive')}</strong>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {multi
                ? uk ? `Натискай на PDF у потрібному порядку. Перший вибраний піде на поточний день, другий на наступний і так далі. Можна вибрати до ${selectionLimit}.` : `Нажимай на PDF в нужном порядке. Первый выбранный пойдёт на текущий день, второй — на следующий и так далее. Можно выбрать до ${selectionLimit}.`
                : uk ? 'Відкрий потрібну папку і натисни на PDF.' : 'Открой нужную папку и нажми на PDF.'}
            </p>
          </div>
          <button
            className="btn btn--ghost"
            type="button"
            disabled={downloadingMany}
            onClick={() => {
              setSelected([]);
              setOpen(false);
            }}
            style={{ flex: '0 0 auto' }}
          >
            {uk ? 'Закрити' : 'Закрыть'}
          </button>
        </div>

        {error && <div className="banner banner--error" style={{ marginTop: 14 }}>{error}</div>}

        <label className="field" style={{ marginTop: 16 }}>
          <span className="field__label">{uk ? 'Спільний диск' : 'Общий диск'}</span>
          <select
            className="select"
            value={driveId}
            onChange={(e) => void chooseDrive(e.target.value)}
            disabled={loadingDrives || downloadingMany}
          >
            <option value="">{loadingDrives ? (uk ? 'Завантажуємо диски…' : 'Загружаем диски…') : (uk ? 'Виберіть диск' : 'Выберите диск')}</option>
            {drives.map((drive) => <option key={drive.id} value={drive.id}>{drive.name}</option>)}
          </select>
        </label>

        {multi && selected.length > 0 && (
          <div className="banner banner--info" style={{ marginBottom: 14 }}>
            {uk ? 'Вибрано' : 'Выбрано'} {selected.length} {uk ? 'з' : 'из'} {selectionLimit}: {selected.map((item, index) => `${index + 1}. ${item.name}`).join(' · ')}
          </div>
        )}

        {driveId && (
          <>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              <button className="btn btn--ghost" type="button" disabled={downloadingMany} onClick={() => void jumpTo(-1)}>{uk ? 'Корінь' : 'Корень'}</button>
              {path.map((item, index) => (
                <span key={item.id} className="row" style={{ gap: 6 }}>
                  <span className="muted">/</span>
                  <button className="btn btn--ghost" type="button" disabled={downloadingMany} onClick={() => void jumpTo(index)}>{item.name}</button>
                </span>
              ))}
            </div>

            {loading ? <p className="muted">{uk ? 'Завантаження папки…' : 'Загрузка папки…'}</p> : (
              <div style={{ display: 'grid', gap: 8 }}>
                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    className="list-row"
                    disabled={downloadingMany}
                    onClick={() => void enterFolder(folder)}
                    style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                  >
                    <div className="list-row__title">📁 {folder.name}</div>
                  </button>
                ))}
                {files.map((file) => {
                  const selectedIndex = selected.findIndex((item) => item.id === file.id);
                  return (
                    <button
                      key={file.id}
                      type="button"
                      className="list-row"
                      onClick={() => multi ? toggleFile(file) : void selectFile(file)}
                      disabled={downloadingMany || (!multi && downloadingId === file.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderColor: selectedIndex >= 0 ? 'var(--teacher-selected-border, #ff9f6a)' : undefined,
                      }}
                    >
                      <div className="list-row__title">📄 {file.name}</div>
                      <div className="muted">
                        {multi
                          ? (selectedIndex >= 0 ? (uk ? `Вибрано ${selectedIndex + 1}-м` : `Выбран ${selectedIndex + 1}-м`) : (uk ? 'Натиснути, щоб додати в чергу' : 'Нажать, чтобы добавить в очередь'))
                          : (downloadingId === file.id ? (uk ? 'Завантажую PDF…' : 'Загружаю PDF…') : (uk ? 'Вибрати цей PDF' : 'Выбрать этот PDF'))}
                      </div>
                    </button>
                  );
                })}
                {folders.length === 0 && files.length === 0 && <p className="muted">{uk ? 'У цій папці немає PDF або підпапок.' : 'В этой папке нет PDF или подпапок.'}</p>}
              </div>
            )}
          </>
        )}

        {multi && (
          <div
            className="row"
            style={{
              justifyContent: 'flex-end',
              gap: 10,
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
              flexWrap: 'wrap',
            }}
          >
            <button className="btn btn--ghost" type="button" disabled={selected.length === 0 || downloadingMany} onClick={() => setSelected([])}>{uk ? 'Очистити' : 'Очистить'}</button>
            <button className="btn" type="button" disabled={selected.length === 0 || downloadingMany} onClick={() => void confirmMany()}>
              {downloadingMany ? (uk ? 'Завантажуємо PDF…' : 'Загружаем PDF…') : uk ? `Додати ${selected.length || ''} PDF` : `Добавить ${selected.length || ''} PDF`}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <div style={{ display: 'inline-block' }}>
      <button
        ref={buttonRef}
        className="btn btn--secondary"
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={togglePicker}
      >
        Google Drive
      </button>
      {picker}
    </div>
  );
}
