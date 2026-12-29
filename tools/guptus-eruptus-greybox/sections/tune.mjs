// The one tune of this mountain: long, long, short, short, long. On foot a beat is 14.4 m, and a stone is as long as its note less a gap of 4 m.
/** [from, to, note] in metres from the edge he leaves. */
export const TUNE = [[4, 14.4, 'long'], [18.4, 28.8, 'long'], [32.8, 36, 'short'], [40, 43.2, 'short'], [47.2, 57.6, 'long']];
/** Where he leaps, in metres from that edge, and how many seconds after the first leap each stone should stand at its highest: when he leaves it. */
export const LEAPS = [0, 14.4, 28.8, 36, 43.2, 57.6], TOPS = [1.6, 3.2, 4, 4.8, 6.4];
/** Every stone that beats with the mountain wears the same paint, from the sea to the crown. */
export const BEATS = { color: '#0e7284', top: '#3cc8d0', lip: '#9be6ff' };
/** The tune folded into one bar: the three moments on which every leap falls when the first one comes at `first`. Hidden hammers knock there, and a rest follows. */
export const KNOCKS = first => [first, first + .8, first + 1.6];
