/**
 * Measurement hooks for the board sandbox (/board-lab).
 *
 * In lessons nothing installs a sink, so every call site is one null check:
 * `inkProbe.sink?.sample(true)`. Keep this file free of imports and of any
 * work done at module load, so it can never affect the lesson bundle.
 */
export interface InkProbeSink {
  /** A contact started a pen, highlighter or eraser line. */
  strokeStart(tool: string): void;
  /**
   * One input sample reached the board during that line. `accepted` is false
   * when the board dropped it (sampling interval or minimum distance).
   */
  sample(accepted: boolean): void;
  /** The line ended; `points` is how many points were kept (0 if cancelled). */
  strokeEnd(points: number): void;
}

export const inkProbe: { sink: InkProbeSink | null } = { sink: null };
