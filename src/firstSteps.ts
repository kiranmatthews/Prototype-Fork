/** The opening level, and what this device has already done and heard there. */
export const FIRST_LEVEL_ID = 'shore-thing';
/** Whether a first New Game opens on it. Off until the owner has played it: until then New Game goes to the map, as ever. */
export const OPENS_NEW_GAME: boolean = false;
export const FIRST_STEPS_STORAGE_KEY = 'solProtoFirstStepsV1';
type StepStorage = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): StepStorage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export class FirstStepsLedger {
  private lines = new Set<string>();
  private finished = false;
  constructor(private storage: StepStorage | null = browserStorage()) {
    try {
      const data = JSON.parse(this.storage?.getItem(FIRST_STEPS_STORAGE_KEY) ?? 'null');
      if (data?.v !== 1) return;
      this.finished = data.done === true;
      if (Array.isArray(data.heard)) for (const id of data.heard.slice(0, 256))
        if (typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id)) this.lines.add(id);
    } catch { /* blocked storage or a malformed record: start fresh */ }
  }
  private write(): void {
    try { this.storage?.setItem(FIRST_STEPS_STORAGE_KEY, JSON.stringify({ v: 1, done: this.finished, heard: [...this.lines] })); }
    catch { /* this session still remembers */ }
  }
  get done(): boolean { return this.finished; }
  heard(id: string): boolean { return this.lines.has(id); }
  markHeard(id: string): void { if (!this.lines.has(id)) { this.lines.add(id); this.write(); } }
  finish(): void { if (!this.finished) { this.finished = true; this.write(); } }
}
export const firstSteps = new FirstStepsLedger();
