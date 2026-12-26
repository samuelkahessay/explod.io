/** Takes something out of the picture and returns how to put it back, or null if it is gone already. */
export type QualityStep = () => (() => void) | null;

const SLOW_FPS = 45;
const WORTHWHILE = 1.1;

/**
 * Makes the picture simpler while a phone cannot keep up. A step that does not
 * help is taken back and is the last one, because then something else holds the
 * frame rate down. Low power mode, for example, stops an iPhone at 30.
 */
export class QualitySteps {
  private seconds: number[] = [];
  private tried: { undo: () => void; before: number } | null = null;
  private settling = false;

  constructor(private steps: QualityStep[]) {}

  /** Leave out the next second. New shaders and buffers slow it down, after a start and after a step. */
  public settle(): void {
    this.seconds = [];
    this.settling = true;
  }

  /** Call this once for every second of play, with its frame rate. */
  public second(fps: number): void {
    if (this.settling) {
      this.settling = false;
      return;
    }

    this.seconds = [...this.seconds, fps].slice(-2);
    if (this.seconds.length < 2) return;
    const rate = (this.seconds[0] + this.seconds[1]) / 2;

    if (this.tried && rate < this.tried.before * WORTHWHILE) {
      this.tried.undo();
      this.steps = [];
    }
    this.tried = null;
    if (Math.max(...this.seconds) < SLOW_FPS) this.stepDown(rate);
  }

  private stepDown(before: number): void {
    let undo: (() => void) | null = null;
    while (!undo && this.steps.length > 0) undo = this.steps.shift()!();
    if (!undo) return;
    this.tried = { undo, before };
    this.settle();
  }
}
