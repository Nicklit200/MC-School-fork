/** Local acceptance fixture: no accounts, no production API, no model calls. Synthetic data only. */
import { createRoot } from 'react-dom/client';
import { useCallback, useRef, useState } from 'react';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { WhiteboardCanvas } from '../../src/features/online-classes/WhiteboardCanvas';
import { DEFAULT_VIEW } from '../../src/features/online-classes/boardView';
import { foldOperations, type Operation, type Shape } from '../../src/features/online-classes/annotations';
import { BoardApp } from '../../src/features/online-classes/generatedApp/BoardApp';
import { GeneratedAppFrame, type GeneratedAppHandle } from '../../src/features/online-classes/generatedApp/GeneratedAppFrame';
import { parseState, type AppSource, type AppState } from '../../src/features/online-classes/generatedApp/protocol';
import { primeAppSource } from '../../src/features/online-classes/generatedApp/sourceCache';
import { validateApp } from '../../src/features/online-classes/generatedApp/validate';
import { drawAppSnapshot, prepareAppSnapshots, readAppSnapshot } from '../../src/features/online-classes/generatedApp/snapshot';
import { GOOD_APPS, HOSTILE, KIT_APPS } from './samples';

// Synthetic secrets that a hostile app will try to read.
localStorage.setItem('accessToken', 'SECRET-TOKEN-FIXTURE');
document.cookie = 'session=SECRET-COOKIE-FIXTURE; path=/';
import { parseSource } from '../../src/features/online-classes/generatedApp/protocol';
// Kolyn Quick scenes: the same files the backend validates in KolinQuickSceneSpecTest.
const SCENES = import.meta.glob('../../../backend/src/test/resources/kolyn-quick/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
/** Mirrors KolinQuickSceneSpec.source: one call of the trusted engine with the scene as a JSON literal. */
function sceneSource(scene: Record<string, unknown>, index: number): AppSource {
  // Mirrors the server: a scene with shapes and no function plot is drawn with equal axes.
  const kinds = (scene.items as { type: string; turn?: unknown }[]);
  if (kinds.some(item => ['polygon', 'circle', 'sector', 'ngon'].includes(item.type) || item.turn) && !kinds.some(item => item.type === 'plot')) scene = { ...scene, view: { ...(scene.view as object), equal: true } };
  const vars = scene.vars as { name: string; value: number; min: number; max: number }[], steps = (scene.steps as string[]).length;
  const stateSchema = vars.map(item => ({ key: item.name, type: 'number' as const, min: item.min, max: item.max, maxLength: 0 }));
  const initialState: AppState = Object.fromEntries(vars.map(item => [item.name, item.value]));
  if (steps) { stateSchema.push({ key: 'step', type: 'number', min: 0, max: steps - 1, maxLength: 0 }); initialState.step = 0; }
  return { versionId: `00000000-0000-4000-9000-${String(index).padStart(12, '0')}`, runtimeVersion: '1', sha256: '', title: String(scene.title), instructions: '',
    language: 'ru', html: '', css: '', js: `KolynScene.mount(Mindcrafti,${JSON.stringify(scene).replace(/</g, '\\u003c')});`, libraries: ['katex', 'scene'],
    initialState, stateSchema, aspectRatio: 1.2, requiredSelectors: [] };
}
import hostileScene from './hostile-scene.json';
// Not a scene the server would store: it feeds the engine what validation rejects, to prove the engine holds on its own.
const ALL: Record<string, AppSource> = { ...Object.fromEntries(GOOD_APPS.map((app, index) => ['good' + index, app])), ...HOSTILE, ...KIT_APPS,
  'scene-hostile': sceneSource(hostileScene as Record<string, unknown>, 99),
  ...Object.fromEntries(Object.entries(SCENES).map(([path, scene], index) => ['scene-' + path.split('/').pop()!.replace('.json', ''), sceneSource(scene, index + 1)])) };
// A source produced by the real backend (live model harness) is handed in by the test through a routed URL.
const externalReady = new URLSearchParams(location.search).get('app') !== 'external' ? Promise.resolve()
  : fetch('/__kolyn-external-source.json').then(response => response.json()).then(value => { const external = parseSource(value); if (external) { ALL.external = external; primeAppSource('fixture', external); } }, () => undefined);
for (const source of Object.values(ALL)) primeAppSource('fixture', source);
const TEACHER = 'teacher-fixture', PUPIL = 'pupil-fixture', ADD_ID = '11111111-1111-4111-8111-111111111111';
const params = new URLSearchParams(location.search);

/** In-memory stand-in for the annotation service: same revision and schema rules as the server. */
function useFakeServer(source: AppSource) {
  const [operations, setOperations] = useState<Operation[]>(() => [{ operationId: ADD_ID, sequence: 1, actorId: TEACHER, layerOwnerId: TEACHER, operationType: 'ADD',
    payload: JSON.stringify({ kind: 'app', x: 0.06, y: 0.05, w: 0.88, h: 0.5, app: { versionId: source.versionId, state: source.initialState } }) }]);
  const server = useRef({ operations, accepted: 0, refused: 0 });
  server.current.operations = operations;
  const [stats, setStats] = useState({ accepted: 0, refused: 0 });
  const append = useCallback(async (actor: string, operationId: string, shape: Shape, base: string, host: boolean) => {
    await new Promise(resolve => setTimeout(resolve, Number(params.get('latency') ?? 40)));
    const current = foldOperations(server.current.operations).find(entry => entry.operationId === operationId);
    const state = parseState(source.stateSchema, shape.app?.state);
    const sameFrame = current && ['x', 'y', 'w', 'h'].every(key => (current.shape as never)[key] === (shape as never)[key]);
    const ok = current && state && shape.app?.versionId === source.versionId && base === (current.interactionRevision ?? current.operationId) && (host || sameFrame);
    if (!ok) { server.current.refused++; setStats({ accepted: server.current.accepted, refused: server.current.refused }); return undefined; }
    const id = crypto.randomUUID();
    const next: Operation = { operationId: id, sequence: server.current.operations.length + 1, actorId: actor, layerOwnerId: actor, operationType: 'UPDATE',
      payload: JSON.stringify({ ...shape, targetOperationId: operationId, baseOperationId: base }) };
    server.current.operations = [...server.current.operations, next]; server.current.accepted++;
    setOperations(server.current.operations); setStats({ accepted: server.current.accepted, refused: server.current.refused });
    return id;
  }, [source]);
  const remove = useCallback(() => { server.current.operations = [...server.current.operations, { operationId: crypto.randomUUID(), sequence: server.current.operations.length + 1,
    actorId: TEACHER, layerOwnerId: TEACHER, operationType: 'UNDO', payload: JSON.stringify({ targetOperationId: ADD_ID }) }]; setOperations(server.current.operations); }, []);
  return { operations, append, remove, stats };
}

function Sheet({ who, host, readOnly, server }: { who: string; host: boolean; readOnly?: boolean; server: ReturnType<typeof useFakeServer> }) {
  const [view, setView] = useState(DEFAULT_VIEW);
  const [strokes, setStrokes] = useState(0);
  const tool = params.get('tool') === 'pan' ? 'pan' as const : 'pen' as const;
  return <article aria-label={who} data-strokes={strokes}><h2>{who}</h2>
    <div style={{ position: 'relative', height: 700, overflow: 'hidden', background: 'white' }}>
      <WhiteboardCanvas shapes={foldOperations(server.operations)} tool={tool} color="#172033" strokeWidth={2} sourceAspect={595 / 842} paperColor="white"
        view={view} onViewChange={setView} readOnly={readOnly} onCommit={() => setStrokes(count => count + 1)} actorId={host ? TEACHER : PUPIL}
        renderApp={(entry, rect, locked) => <BoardApp classId="fixture" entry={entry} rect={rect} readOnly={locked} isHost={host} de={false} inkOver={params.has('ink') && tool !== 'pan'}
          commit={(id, shape, base) => server.append(host ? TEACHER : PUPIL, id, shape, base, host)} remove={host ? server.remove : undefined} />} />
    </div></article>;
}

function Board({ source }: { source: AppSource }) {
  const server = useFakeServer(source);
  const pdf = useRef<HTMLCanvasElement>(null);
  const [exported, setExported] = useState('');
  const exportSnapshot = async () => {
    const shape = foldOperations(server.operations).find(entry => entry.shape.kind === 'app')?.shape;
    const context = pdf.current?.getContext('2d');
    if (!shape || !context) return;
    await prepareAppSnapshots('fixture', [shape]);
    context.fillStyle = '#fff'; context.fillRect(0, 0, 900, 640);
    drawAppSnapshot(context, readAppSnapshot(shape), 20, 20, 860, 600);
    setExported(readAppSnapshot(shape)?.image ? 'image' : 'placeholder');
  };
  return <><section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
    <Sheet who="Учитель" host server={server} /><Sheet who="Ученица" host={false} readOnly={params.has('pupilReadOnly')} server={server} /></section>
    <p role="status" id="stats" data-accepted={server.stats.accepted} data-refused={server.stats.refused} data-operations={server.operations.length}>
      Принято: {server.stats.accepted} · отклонено: {server.stats.refused} · операций: {server.operations.length} · AI-запросов: 0</p>
    <button id="export" onClick={() => void exportSnapshot()}>Снимок для PDF</button> <output id="exported">{exported}</output>
    <div><canvas ref={pdf} id="pdf" width={900} height={640} style={{ width: 450, border: '1px solid #ccc' }} /></div></>;
}

function Single({ source }: { source: AppSource }) {
  const [state, setState] = useState<AppState>(source.initialState);
  const [status, setStatus] = useState('loading');
  const [failure, setFailure] = useState('');
  const [validation, setValidation] = useState('');
  const frame = useRef<GeneratedAppHandle>(null);
  return <section><div style={{ width: 800, height: 800 / source.aspectRatio, border: '1px solid #ccc' }}>
    <GeneratedAppFrame ref={frame} source={source} state={state} onState={setState} onStatus={(next, problem) => { setStatus(next); setFailure(problem?.code ?? ''); }} /></div>
    <output id="status" data-status={status} data-failure={failure}>{status} {failure}</output>
    <pre id="state">{JSON.stringify(state)}</pre>
    <button id="validate" onClick={() => void validateApp(source).then(result => setValidation(JSON.stringify(result)))}>validate</button>
    <pre id="validation">{validation}</pre></section>;
}

function App() {
  const key = params.get('app') ?? 'good0', source = ALL[key];
  if (!source) return <p>unknown app</p>;
  return <main style={{ maxWidth: 1500, margin: 'auto', padding: 16, font: '15px/1.4 system-ui' }}>
    <h1 style={{ fontSize: 20 }}>{source.title}</h1>
    <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>{Object.keys(ALL).map(name =>
      <a key={name} href={`?app=${name}${params.has('single') ? '&single' : ''}`}>{name}</a>)}</nav>
    {params.has('single') ? <Single source={source} /> : <Board source={source} />}
  </main>;
}
const style = document.createElement('style');
style.textContent = 'body{margin:0;background:#f2f4f6;color:#172033}article{background:#fff;border:1px solid #dce3e9;border-radius:14px;padding:10px}h2{font-size:14px;margin:0 0 6px;color:#586579}.whiteboard__surface{position:absolute;inset:0;width:100%;height:100%}';
document.head.appendChild(style);
void externalReady.then(() => createRoot(document.getElementById('root')!).render(<I18nProvider><App /></I18nProvider>));
