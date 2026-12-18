import { useEffect, useState } from 'react';
import { onlineClassesApi, type ChatMessage } from '../../api/onlineClasses';
import { useI18n } from '../../i18n/I18nContext';

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * The file of a chat message. A picture is shown as a thumbnail that opens
 * full size; any other file is a button that downloads it. The bytes are
 * fetched with the lesson's own authorization, never from a public address.
 */
export function ChatAttachment({ classId, message }: { classId: string; message: ChatMessage }) {
  const { language } = useI18n();
  const file = message.attachment;
  const [picture, setPicture] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const image = Boolean(file?.image);

  useEffect(() => {
    if (!image) return;
    let active = true, url: string | null = null;
    onlineClassesApi.messageAttachment(classId, message.id)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setPicture(url);
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [classId, message.id, image]);

  if (!file) return null;
  const unavailable = language === 'DE' ? 'Datei nicht verfügbar' : language === 'UK' ? 'Файл недоступний' : 'Файл недоступен';

  if (image) {
    if (failed) return <span className="chat__file chat__file--failed">{unavailable}</span>;
    if (!picture) return <span className="chat__file chat__file--loading" aria-busy="true">{file.fileName}</span>;
    return (
      <a className="chat__picture" href={picture} target="_blank" rel="noreferrer"
        title={language === 'DE' ? 'In voller Größe öffnen' : language === 'UK' ? 'Відкрити в повному розмірі' : 'Открыть в полном размере'}>
        <img src={picture} alt={file.fileName} />
      </a>
    );
  }

  const download = async () => {
    setBusy(true); setFailed(false);
    try {
      const url = URL.createObjectURL(await onlineClassesApi.messageAttachment(classId, message.id));
      const link = document.createElement('a');
      link.href = url; link.download = file.fileName;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className="chat__file" disabled={busy} onClick={() => void download()}
      aria-label={`${language === 'DE' ? 'Herunterladen' : language === 'UK' ? 'Завантажити' : 'Скачать'}: ${file.fileName}`}>
      <span aria-hidden="true">📄</span> {file.fileName} <small>{failed ? unavailable : size(file.sizeBytes)}</small>
    </button>
  );
}
