/** Converts elapsed frame time into whole simulation days, carrying the fraction. */
export function daysToAdvance(
  dtMs: number,
  daysPerSecond: number,
  carry: number,
): { days: number; carry: number } {
  const total = carry + (dtMs / 1000) * daysPerSecond;
  const days = Math.floor(total);
  return { days, carry: total - days };
}

export interface PlaybackOptions {
  advance: (days: number) => void;
  getSpeed: () => number;
  getDay: () => number;
  maxDays: number;
  /** Called once the horizon is reached, so the UI can leave its playing state. */
  onComplete?: () => void;
}

/** requestAnimationFrame driver for the simulation clock. */
export class PlaybackLoop {
  private frameHandle = 0;
  private last = 0;
  private carry = 0;
  private readonly options: PlaybackOptions;

  constructor(options: PlaybackOptions) {
    this.options = options;
  }

  start(): void {
    if (this.frameHandle) return;
    this.last = 0;
    this.frameHandle = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = 0;
  }

  private readonly frame = (now: number): void => {
    const dt = this.last ? now - this.last : 0;
    this.last = now;
    const { days, carry } = daysToAdvance(dt, this.options.getSpeed(), this.carry);
    this.carry = carry;
    if (days > 0) {
      if (this.options.getDay() >= this.options.maxDays) {
        this.stop();
        this.options.onComplete?.();
        return;
      }
      this.options.advance(days);
    }
    this.frameHandle = requestAnimationFrame(this.frame);
  };
}
