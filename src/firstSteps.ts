/** The opening level, and whether this device has been through it. */
export const FIRST_LEVEL_ID = 'shore-thing';
/** Whether a first New Game opens on it. Off until the owner has played it: until then New Game goes to the map, as ever, and nobody is
 *  down as having been here, so that every visit is a first one. */
export const OPENS_NEW_GAME: boolean = false;
export const FIRST_STEPS_STORAGE_KEY = 'solProtoFirstStepsV1';
type StepStorage = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): StepStorage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export class FirstStepsLedger {
  private finished = false;
  constructor(private storage: StepStorage | null = browserStorage()) {
    try {
      const data = JSON.parse(this.storage?.getItem(FIRST_STEPS_STORAGE_KEY) ?? 'null');
      this.finished = data?.v === 1 && data.done === true;
    } catch { /* blocked storage or a malformed record: start fresh */ }
  }
  get done(): boolean { return OPENS_NEW_GAME && this.finished; }
  finish(): void {
    if (this.finished || !OPENS_NEW_GAME) return;
    this.finished = true;
    try { this.storage?.setItem(FIRST_STEPS_STORAGE_KEY, JSON.stringify({ v: 1, done: true })); } catch { /* this session still remembers */ }
  }
}
export const firstSteps = new FirstStepsLedger();
