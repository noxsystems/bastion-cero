const WHITE_MS = 50;
/** At least this long between two flashes: under constant fire the enemy would be a white shape. */
const EVERY_MS = 180;

/** Someone turns white for a moment when hit. */
export class HitFlash {
  private sinceMs = Infinity;

  get on(): boolean {
    return this.sinceMs < WHITE_MS;
  }

  hit(): void {
    if (this.sinceMs >= EVERY_MS) this.sinceMs = 0;
  }

  update(deltaMs: number): void {
    this.sinceMs += deltaMs;
  }
}
