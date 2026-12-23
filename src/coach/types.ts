import type { GameLanguage } from '../i18n';
import type { InputAction } from '../inputBindings';

/** The five sets of buttons a line may have to name. */
export type VoiceFamily = 'keys' | 'xbox' | 'ps' | 'switch' | 'touch';

/** One thing the friend can say. `{jump}` and its kind are spoken and written as that button's own name. */
export interface CoachLine {
  text: string;
  /** Said instead where the hands are on a keyboard, or on the screen itself. */
  keys?: string;
  touch?: string;
  /** How it is performed: ElevenLabs tags put before the words. Never shown. */
  tone?: string;
  /** What the voice is given to read instead, where the written words do not make it sound right. */
  voice?: string;
  translations?: Partial<Record<OtherLanguage, Caption>>;
}
export type OtherLanguage = Exclude<GameLanguage, 'en'>;
/** The same line written in another language, with the same buttons in it. */
export type Caption = string | { text: string; keys?: string; touch?: string };

export interface CueKey {
  action: InputAction;
  /** tap: press and let go. hold: keep it down. off: let go of it, and leave it alone. lean: push the stick, and keep it there. */
  how: 'tap' | 'hold' | 'off' | 'lean';
}

/** What the thumbs should do right now, drawn beside him. The coach keeps `fill` and `close` moving while it is up. */
export interface Cue {
  keys: readonly CueKey[];
  /** '+' is together, '>' is one after the other. */
  join?: '+' | '>';
  /** One catalogue word beside the buttons. */
  word?: string;
  /** How much of the hold is done, 0..1: a ring fills round the held button. */
  fill?: number;
  /** A ring closing in on the button, 1 (far) to 0 (press now). */
  close?: number;
  /** Which of the keys is wanted this instant; the others stand back. */
  now?: number;
}

/** How much a line matters. Nothing cuts in on what is being said: where several wait, the one that matters most goes first. */
export const VOICE = { chat: 0, praise: 1, nudge: 2, fix: 3, teach: 4, live: 5 } as const;

export interface SayOptions {
  priority?: number;
  /** Seconds it may wait for its turn. 0 means now or never. */
  ttl?: number;
  /** Seconds before this very line may be said again. */
  cooldown?: number;
  /** Asked for as long as it waits, and just before he says it: is this still worth saying? What he has begun he says to the end. */
  still?: () => boolean;
  done?: (how: 'finished' | 'cut' | 'dropped') => void;
}

/** What the coach's head needs of a mouth (voice.ts; a stand-in with the same manners in tests). */
export interface Mouth {
  say(id: string, options?: SayOptions): boolean;
  readonly busy: boolean;
  readonly speaking: string | null;
  /** Seconds of silence so far. */
  readonly quietFor: number;
  /** Seconds until he could begin something new: what he is saying and what waits, with a breath after each. */
  readonly left: number;
  /** Seconds it would take to say this. */
  takes(id: string): number;
  /** These may be wanted soon, and at once. */
  warm(ids: readonly string[]): void;
}
