/**
 * Smoke run of a freshly generated app in the sandbox, before the teacher sees it as ready.
 *
 * This proves that the app starts, stays responsive and shows an interface. It does not prove that the
 * mathematics or the teaching idea are right: that is what the teacher's own preview is for.
 */
import type { AppSource } from './protocol';
import { SandboxSession, offscreenMount, waitUntilReady } from './sandbox';

export interface ValidationProblem { code: string; detail: string }
export interface ValidationOutcome { passed: boolean; problems: ValidationProblem[]; durationMs: number }

const OBSERVE_MS = 1500;
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

export async function validateApp(source: AppSource): Promise<ValidationOutcome> {
  const started = performance.now();
  const problems: ValidationProblem[] = [];
  const add = (code: string, detail: string) => { if (problems.length < 8 && !problems.some(item => item.code === code && item.detail === detail)) problems.push({ code, detail: detail.slice(0, 300) }); };
  const mount = offscreenMount(source.aspectRatio);
  let frozen = false;
  const { session, failure } = await waitUntilReady(callbacks => new SandboxSession(mount, source, source.initialState, false, callbacks), {
    onRuntimeError: (message, line) => add(/MC_LOOP_TIMEOUT/.test(message) ? 'LOOP_TIMEOUT' : 'RUNTIME_ERROR', line ? `${message} (line ${line})` : message),
    onStatus: status => { if (status === 'frozen') frozen = true; },
  });
  try {
    if (failure) add(failure.code, failure.detail || failure.code);
    else {
      await wait(OBSERVE_MS); // Lets first animation frames, timers and late errors happen.
      if (frozen || session.currentStatus !== 'ready') add('FROZEN', 'The app stopped responding after start');
      else {
        try {
          const report = await session.inspect(source.requiredSelectors ?? []);
          for (const selector of report.missing) add('MISSING_ELEMENT', `Required element not found: ${selector}`);
          if (report.elements < 1 || (report.controls < 1 && report.textLength < 1)) add('EMPTY_UI', 'The app rendered no visible interface');
          if (report.scrollHeight > report.height * 1.5 + 40) add('LAYOUT_OVERFLOW', `Content is ${report.scrollHeight}px high but the frame is ${report.height}px. Fit everything into the frame.`);
        } catch { add('FROZEN', 'The app did not answer an inspection request'); }
      }
    }
  } finally { session.destroy(); mount.remove(); }
  return { passed: problems.length === 0, problems, durationMs: Math.round(performance.now() - started) };
}
