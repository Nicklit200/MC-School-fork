// Development-only fixture: the pilot board (page levels, tiles, forgiving pinch)
// with a real PDF rendered by pdf.js. Vite's production entry does not include this page.
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { RoomContext } from '@livekit/components-react';
import { Room } from 'livekit-client';
import Konva from 'konva';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { onlineClassesApi } from '../../src/api/onlineClasses';
import { kolinApi } from '../../src/api/kolin';
import { WhiteboardPanel } from '../../src/features/online-classes/WhiteboardPanel';
import { BoardPreviewContext } from '../../src/features/online-classes/boardPreview';
import { openPdf, openServerPages, type PdfDoc } from '../../src/features/online-classes/pdfDocument';
import '../../src/index.css';
import '../../src/online-classes.css';

const pilot = new URLSearchParams(location.search).get('pilot') !== '0';
// ?owner=1 opens the board as the school owner: the light room with its pilots.
const owner = new URLSearchParams(location.search).get('owner') === '1';
const actor = owner ? '14e3c7c1-1fc8-41bd-858a-6c20efdd957a' : 'levels-teacher';
localStorage.setItem('language', 'RU');
localStorage.setItem(`mc.board.pageLayout:${actor}`, new URLSearchParams(location.search).get('layout') === 'paged' ? 'paged' : 'continuous');
onlineClassesApi.listParticipants = async () => [{ userId: actor, classRole: 'HOST' } as never];
onlineClassesApi.listAnnotationDocuments = async () => [];
onlineClassesApi.openAnnotationDocument = async (classId, targetType, targetId, pageIndex = 0) => ({
  id: `page-${pageIndex}`, classId, targetType, targetId, pageIndex,
} as never);
onlineClassesApi.replayAnnotations = async () => [];
const saved: unknown[] = [];
onlineClassesApi.appendAnnotation = async (_classId, documentId, operationId, operationType, payload) => {
  saved.push({ documentId, operationType, payload });
  const delay = Number(new URLSearchParams(location.search).get('saveDelay')) || 0;
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  return { documentId, operationId, operationType, payload, sequence: saved.length, actorId: 'levels-teacher', layerOwnerId: 'levels-teacher' } as never;
};

/** A three-page A4 PDF written by hand: a ruled sheet with small print. */
function samplePdf(): ArrayBuffer {
  const pages = 3, objects: string[] = [];
  const kids = Array.from({ length: pages }, (_, index) => `${4 + index * 2} 0 R`).join(' ');
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  for (let index = 0; index < pages; index++) {
    let content = `BT /F1 28 Tf 50 780 Td (Arbeitsblatt, Seite ${index + 1}) Tj ET\n0.6 0.65 0.75 RG 0.5 w\n`;
    for (let y = 80; y <= 740; y += 30) {
      content += `50 ${y} m 545 ${y} l S\nBT /F1 7 Tf 52 ${y + 4} Td (Aufgabe ${Math.round((770 - y) / 30)}: \\(-3\\)^2 + 4 * 5 - 18 : 6 = ____   kleine Schrift 0123456789) Tj ET\n`;
    }
    objects[4 + index * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`;
    objects[5 + index * 2] = `<< /Length ${content.length} >>\nstream\n${content}endstream`;
  }
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) { offsets[id] = body.length; body += `${id} 0 obj\n${objects[id]}\nendobj\n`; }
  const start = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(body).buffer as ArrayBuffer;
}

const reviews = new URLSearchParams(location.search).get('reviews') === '1';
const longReviews = new URLSearchParams(location.search).get('longReviews') === '1';
kolinApi.savedPageAnalyses = async () => [] as never;
kolinApi.pageSolutions = async () => [1, 2, 3].map(pageNumber => ({ pageNumber,
  text: longReviews
    ? Array.from({ length: 60 }, (_, i) => `Шаг ${pageNumber}.${i + 1}: длинное решение задачи с объяснением.`).join('\n\n')
    : `## Задание ${pageNumber}\n1. $(-3)^2 = 9$\n2. $4 \\cdot 5 = 20$\n\n✅ Ответ: $\\frac{52}{2} = 26$` })) as never;
const renders: string[] = [];
Object.assign(window, { boardLevelsKonva: Konva, boardLevelsFixture: {
  saved,
  renders,
  /** Images on the page layer of each visible stage: the page itself plus its tiles. */
  images: () => Konva.stages.filter(stage => stage.container().getClientRects().length)
    .map(stage => stage.getLayers()[0].find('Image').map(image => (image as Konva.Image).image() as HTMLCanvasElement)
      .map(canvas => ({ width: canvas.width, height: canvas.height }))),
} });

function Fixture() {
  const [document, setDocument] = useState<PdfDoc | null>(null);
  useEffect(() => {
    const custom = new URLSearchParams(location.search).get('pdf');
    const bytes = () => custom ? fetch(custom).then(response => response.arrayBuffer()) : Promise.resolve(samplePdf());
    // ?server=<ms>: pages arrive as ready pictures (made here from a second
    // copy of the PDF, standing in for the server) while the PDF itself only
    // becomes usable after the given delay.
    const server = new URLSearchParams(location.search).get('server');
    if (server !== null) {
      void bytes().then(openPdf).then(pictures => {
        const local = (index: number, level: number) => { renders.push(`level:${index}:${level}`); };
        setDocument(openServerPages({
          pages: Array.from({ length: pictures.pageCount }, () => ({ width: 595, height: 842 })),
          image: async (index, width) => {
            renders.push(`server:${index}:${width}`);
            const { canvas } = await pictures.renderLevel!(index, width);
            return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('no picture')), 'image/png'));
          },
          pdf: async () => {
            await new Promise(resolve => setTimeout(resolve, Number(server) || 0));
            const doc = await openPdf(await bytes());
            return { ...doc, renderLevel: (index, level) => { local(index, level); return doc.renderLevel!(index, level); } };
          },
        }));
      });
      return;
    }
    void bytes().then(openPdf).then(doc => setDocument({
      ...doc,
      renderPage: (index, width) => { renders.push(`width:${index}:${Math.round(width)}`); return doc.renderPage(index, width); },
      renderLevel: (index, level) => { renders.push(`level:${index}:${level}`); return doc.renderLevel!(index, level); },
      renderTile: (index, col, row, request) => { renders.push(`tile:${index}:${col}:${row}`); return doc.renderTile!(index, col, row, request); },
    }));
  }, []);
  return <BoardPreviewContext.Provider value={pilot}>
    <div className={`online-class-room online-class-room--original-v3${owner ? ' online-class-room--light' : ''}`} style={{ position: 'fixed', inset: 0 }}>
      {document && <WhiteboardPanel classId="levels-fixture" actorId={actor} isHost document={document}
        {...(reviews ? { targetId: 'personal-workbook-pupil', automaticPageAnalysisEnabled: true } : {})} />}
    </div>
  </BoardPreviewContext.Provider>;
}

const room = new Room();
createRoot(window.document.getElementById('root')!).render(
  <RoomContext.Provider value={room}><I18nProvider><Fixture /></I18nProvider></RoomContext.Provider>,
);
