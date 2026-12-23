import { getLanguage, label, type GameLanguage } from '../i18n';
import type { PromptFamily } from '../inputPrompts';
import type { CoachLine, VoiceFamily } from './types';
import type { Clip } from './voice';

// WORDS AND THEIR RECORDINGS. A line names a button by what it is: {jump}, {grab}, {spin}, {grind}. What is
// written and what is heard are the same words, for the buttons that are really in the player's hands.

const FAMILY: Record<PromptFamily, VoiceFamily> = { keyboard: 'keys', xbox: 'xbox', steamdeck: 'xbox', ps4: 'ps', ps5: 'ps', switch: 'switch', touch: 'touch' };
export const voiceFamily = (family: PromptFamily): VoiceFamily => FAMILY[family];

/** Each button as a friend says it. */
export const BUTTON_WORDS: Record<VoiceFamily, Record<'jump' | 'grab' | 'spin' | 'grind', string>> = {
  keys: { jump: 'Space', grab: 'Q', spin: 'F', grind: 'E' },
  xbox: { jump: 'A', grab: 'B', spin: 'X', grind: 'Y' },
  ps: { jump: 'X', grab: 'Circle', spin: 'Square', grind: 'Triangle' },
  switch: { jump: 'B', grab: 'A', spin: 'Y', grind: 'X' },
  touch: { jump: 'Jump', grab: 'Grab', spin: 'Spin', grind: 'Grind' },
};
const TOKEN = /\{(jump|grab|spin|grind)\}/g;

/** The words for these hands, tokens and all. */
export function wording(line: CoachLine, family: VoiceFamily, language: GameLanguage = 'en'): string {
  const own = language === 'en' ? line : line.translations?.[language], set = typeof own === 'string' ? { text: own } : own ?? line;
  return (family === 'keys' ? set.keys : family === 'touch' ? set.touch : undefined) ?? set.text;
}
const named = (words: string, family: VoiceFamily, name: (word: string) => string): string =>
  words.replace(TOKEN, (_, key: 'jump' | 'grab' | 'spin' | 'grind') => name(BUTTON_WORDS[family][key]));

/** What stands in the caption, in the player's language: the buttons are still {jump} and so on, and are drawn. */
export const caption = (line: CoachLine, prompt: PromptFamily): string => wording(line, voiceFamily(prompt), getLanguage());
/** The same for somebody who has it read out. */
export function captionLabel(line: CoachLine, prompt: PromptFamily): string {
  const family = voiceFamily(prompt);
  return named(caption(line, prompt), family, family === 'touch' || family === 'keys' ? label : word => word);
}
/** What the voice says: always English. */
export const spoken = (line: CoachLine, family: VoiceFamily): string => named(wording(line, family), family, word => word);
/** The same as the voice is given it to read: how it is said, its own punctuation, and the button A in quotes (it would be an article). */
export function voiced(line: CoachLine, family: VoiceFamily): string {
  const own = line.voice && wording(line, family) === line.text ? line.voice : wording(line, family);
  return `${line.tone ? `${line.tone} ` : ''}${named(own, family, word => word === 'A' ? '“A”' : word)}`;
}

/** The recording's name: one per line, or one per set of buttons where the words differ. */
export function clipName(id: string, line: CoachLine, family: VoiceFamily): string {
  const words = wording(line, family);
  return words !== line.text || words.search(TOKEN) >= 0 ? `${id}.${family}` : id;
}

/** As long as he would take to say it, when there is nothing to hear: so many words, and a breath at every stop and comma. */
export const readingSeconds = (words: string): number => { const n = words.split(/\s+/).length, breaths = words.match(/[.,?!…]+(?=\s)/g)?.length ?? 0; return n < 2 ? .8 : Math.max(1.3, .35 + n * .27 + breaths * .3); };

/** Finds the recording for a line; `seconds` is the generated table of what has been recorded. */
export function clipFinder(lines: Readonly<Record<string, CoachLine>>, seconds: Readonly<Record<string, number>>, folder: string, family: () => PromptFamily): (id: string) => Clip {
  return id => {
    const line = lines[id];
    if (!line) return { file: null, seconds: .01 };
    const set = voiceFamily(family()), name = clipName(id, line, set), length = seconds[name];
    return length ? { file: `${folder}/${name}.m4a`, seconds: length } : { file: null, seconds: readingSeconds(spoken(line, set)) };
  };
}
