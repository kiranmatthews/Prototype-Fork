// The road is washed out in two places between these fields. Each crossing
// starts with solid ground for a restart, and ends in time to see the next clue.
// Distances here are relative to the start of the extra stretch, along -Z.
type Guard = 'grunt' | 'spiker' | 'turtle';
type Step = [gap: number, x: number, rise: number, width?: number, boards?: number];
export interface Landing { from: number; to: number; x: number; rise: number; width: number; boards: number }
export interface JumpRun { kind: 'jumps'; length: number; decks: Landing[] }
export interface BambooRun {
  kind: 'bamboo'; length: number;
  // Across the road at regular intervals along the span. The way onto a
  // second pole, when present, is as safe as the first. Neither is wired.
  lines: number[][];
  crest: number;
  footbridge?: JumpRun;
}
type Run = JumpRun | BambooRun;
export interface Crossing {
  after: number; name: string; length: number;
  spans: { from: number; to: number; run: Run }[];
  patrols: { s: number; x: number; foe: Guard }[];
}

const cm = (v: number): number => Math.round(v * 100) / 100;

// The duckboards are 2 x 1.2 m. A pair makes a broad jump target. Rise is
// measured from the banks, so the last jump always lands at zero.
function jumps(out: number, ...steps: Step[]): JumpRun {
  let to = 0;
  const decks = steps.map(([gap, x, rise, width = 6, boards = 2]) => {
    const from = cm(to + gap);
    to = cm(from + width * .6 * boards);
    return { from, to, x, rise, width, boards };
  });
  return { kind: 'jumps', length: cm(to + out), decks };
}
const bamboo = (length: number, crest: number, ...lines: number[][]): BambooRun => ({ kind: 'bamboo', length, crest, lines });

function crossing(after: number, name: string, first: Run, clearing: number, last: Run, ...guards: Guard[]): Crossing {
  const start = 16, bank = cm(start + first.length);
  // A fast grind carries the rider several metres onto the bank. Keep
  // that landing clear even with a patrol at the near end of the clearing.
  const runOut = first.kind === 'bamboo' ? 22 : 0;
  const next = cm(bank + runOut + clearing), end = cm(next + last.length);
  const patrols = guards.map((foe, i) => ({
    foe, x: guards.length === 1 ? 0 : i % 2 ? 1.4 : -1.4,
    s: cm(bank + runOut + (i + 1) * clearing / (guards.length + 1)),
  }));
  return {
    after, name, length: cm(end + (last.kind === 'bamboo' ? 26 : 20)), patrols,
    spans: [{ from: start, to: bank, run: first }, { from: next, to: end, run: last }],
  };
}

const walkway = jumps(3.8, [3.2, -4.4, .3, 5], [3.5, -5, .9, 5], [3.5, -4, .55, 5]);

export const CROSSINGS: readonly Crossing[] = [
  // One broad step over the first washout, then climb the broken footbridge.
  crossing(1, 'Broken footbridge',
    jumps(3, [2.8, -.8, .35, 7.5, 3]), 22,
    jumps(3.8, [3, 1.6, .55, 7], [3.2, -1.6, 1.1, 7], [3.6, -2.2, .5]), 'grunt'),
  // The first pole has a slower route on the broken walkway beside it.
  crossing(2, 'The cane bridge',
    { ...bamboo(walkway.length, .45, [0, 0]), footbridge: walkway }, 26,
    jumps(4, [3.4, -2, .75], [3, 1.9, 1.35], [4.2, 3, .6, 5.5]), 'turtle'),
  crossing(3, 'Plantation steps',
    jumps(4.6, [3, 2.7, .65], [3.4, 3.5, 1.5], [3.6, -.9, 2.1, 6.5]), 32,
    jumps(3.8, [3.2, -3, .7, 6.5], [4, 1.8, .9], [4.4, 3, .45], [3.5, -1.4, .4]), 'grunt', 'grunt'),
  // Follow the dyke around the flooded banks. A longer outside line carries fruit.
  crossing(5, 'Floodgates',
    jumps(5.2, [3, -2.5, .8, 7], [4.3, 1.9, .85], [3.8, 3.4, 1.2]), 23,
    bamboo(44, 1.5, [-1.8, -4.8, -3.2, 0], [2, 1, 4.2, 3.6]), 'spiker'),
  crossing(7, 'The breach',
    bamboo(39, .9, [0, 3.7, -2.3, -3]), 33,
    jumps(5.6, [3.5, 2.9, .7], [4, -.8, 1.2, 5.5], [3.6, -3.3, 2], [4.8, 1.2, .85, 7]), 'grunt', 'spiker'),

  // The far side of the river. A long jump down from the loading dock,
  // then a climbing S over the drowned quarry.
  crossing(11, 'Drowned quarry',
    jumps(6.3, [3, 1.2, .8, 7], [3.6, 3.8, 1.6, 6], [4, -.8, 1.75, 7, 3]), 26,
    bamboo(48, 2.3, [-1.6, -4, 0, 4, 1.5]), 'turtle'),
  crossing(12, 'Loading docks',
    jumps(4.4, [3.5, -3, .6], [4.1, 1.4, .6], [5.5, 3.5, .45, 7]), 34,
    jumps(5.8, [3.8, 2.8, .55], [3.5, -1.6, 1.3], [3, -3.9, 2.2, 5.5], [4.5, .9, 1.35, 7]), 'spiker', 'grunt'),
  crossing(13, 'The millpond',
    bamboo(42, 1.2, [2.4, 4.8, .6, 2.1], [-2, -1.4, -4.8, -3.5]), 31,
    jumps(4.2, [4, -3.4, .4], [5.8, -.6, .4, 6.5], [3.8, 3.8, 1.2], [4.1, -.6, .7, 5.5]), 'grunt', 'turtle'),
  crossing(14, 'Charred trestles',
    jumps(5, [3, 3, .9], [3.6, 0, 1.8, 5.5], [4.2, -3.8, 2, 5], [5.8, -.5, 1, 6.5]), 24,
    jumps(5.6, [3.2, -3, .8], [4.4, 1.8, .7, 5.5], [3.4, 3.2, 1.55, 6.5]), 'spiker'),
  crossing(15, 'The causeway',
    jumps(6.4, [3.5, -1.4, .65], [3.8, 3.2, 1.1, 5.5], [4.2, -.8, 1.5, 7]), 34,
    bamboo(52, 2.1, [0, -4, -2.5, 3.8, 3, 0]), 'grunt', 'grunt'),
  // Gather speed on the last pole, with a long, empty run-out to the doors.
  crossing(17, 'The blast cut',
    jumps(6, [3.5, 3.4, .75], [3.7, -.5, 1.55, 5.5], [4, -3.5, 2.3], [5.7, 1.5, 1.15, 7]), 32,
    bamboo(56, 2.6, [0, 3, 4.6, -.4, 1.5, 0], [-3.6, -1.5, -.5, -4.8, -3.5, -3.6]), 'spiker', 'grunt'),
];

export const crossingAfter = (id: number): Crossing | undefined => CROSSINGS.find(c => c.after === id);
