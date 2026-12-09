/**
 * Measurement hooks for the board sandbox (/board-lab): the contract only.
 *
 * The hook object itself is `inkProbe` in ../boardPreview.ts, a module the
 * lesson board loads anyway. Keep this file free of imports and of anything
 * that exists at run time: a value exported from here would become a separate
 * file that every lesson has to fetch before the board opens.
 *
 * A sink is called inline from the board's input handlers, so it must never
 * throw and must return at once.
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
