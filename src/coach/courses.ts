import type { Level } from '../level';
import { Coach, type CoachCourse } from './coach';
import type { Memory } from './brain';
import { SCRIPT, place } from './shore-thing';
import { LINES } from './shore-thing-lines';
import { RECORDINGS } from './shore-thing-recordings';
import { Sea } from './shore-thing-sea';

/** The levels with somebody to talk you through them. */
const COURSES: Readonly<Record<string, CoachCourse>> = {
  'shore-thing': { script: SCRIPT, lines: LINES, recordings: RECORDINGS, folder: 'voice/shore-thing', place, first: ['hello', 'run.ask', 'run.around', 'spin.ask', 'spin.bump', 'spin.yes', 'hop.ask'], around: () => new Sea() },
};

export function coachFor(level: Level, memory: Memory, base: string): Coach | null {
  const course = COURSES[level.id];
  return course ? new Coach(level, course, memory, base) : null;
}
