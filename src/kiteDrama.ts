/** Seconds of soft sand before the wheels bury themselves. */
export const KITE_SAND_SECONDS = .85;
export type KiteClose = 'clip' | 'kick' | 'lip' | 'sand' | 'landing' | 'dismount' | 'catch';
export type KiteFatal = 'wall' | 'trip' | 'scrape' | 'crush' | 'sand' | 'fall' | 'hit' | 'balance';

/** What the tow last survived, or did not. Written by the movement code, read by the pose. */
export class KiteDrama {
  closeKind: KiteClose | null = null; closeSide = 0; closeStrength = 0; closeAge = 0;
  fatalKind: KiteFatal | null = null; fatalSide = 0;
  sandDepth = 0; edgeSide = 0; edgeAge = 0; scrapeSide = 0; scrapeSeconds = 0;
  reset(): void {
    this.closeKind = this.fatalKind = null; this.closeSide = this.closeStrength = this.closeAge = this.fatalSide = 0;
    this.sandDepth = this.edgeSide = this.edgeAge = this.scrapeSide = this.scrapeSeconds = 0;
  }
  step(dt: number): void {
    this.closeAge += dt; this.edgeAge = this.edgeSide ? this.edgeAge + dt : 0;
    this.sandDepth = Math.max(0, this.sandDepth - dt * 3);
  }
  close(kind: KiteClose, side: number, strength: number): void {
    this.closeKind = kind; this.closeSide = side || 1; this.closeStrength = Math.min(1.5, strength); this.closeAge = 0;
  }
  fatal(kind: KiteFatal, side: number): void { this.fatalKind = kind; this.fatalSide = side; }
  sand(depth: number): void { this.sandDepth = depth; }
  edge(side: number): void { this.edgeSide = side; }
  scrape(side: number, seconds: number): void { this.scrapeSide = side; this.scrapeSeconds = side ? seconds : 0; }
}
