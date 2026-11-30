import type { RejectedCrystalTrial } from './types';
import { TRIAL_01 } from './01';
import { TRIAL_02 } from './02';
import { TRIAL_03 } from './03';
import { TRIAL_04 } from './04';
import { TRIAL_05 } from './05';
import { TRIAL_06 } from './06';
import { TRIAL_07 } from './07';
import { TRIAL_08 } from './08';
import { TRIAL_09 } from './09';
import { TRIAL_10 } from './10';
import { TRIAL_11 } from './11';
import { TRIAL_12 } from './12';
import { TRIAL_13 } from './13';
import { TRIAL_14 } from './14';
import { TRIAL_15 } from './15';
import { TRIAL_16 } from './16';
import { TRIAL_17 } from './17';
import { TRIAL_18 } from './18';
import { TRIAL_19 } from './19';
import { TRIAL_20 } from './20';
import { TRIAL_21 } from './21';
import { TRIAL_22 } from './22';
import { TRIAL_23 } from './23';
import { TRIAL_24 } from './24';
import { TRIAL_25 } from './25';

const streets = [
  TRIAL_01, TRIAL_02, TRIAL_03, TRIAL_04, TRIAL_05,
  TRIAL_06, TRIAL_07, TRIAL_08, TRIAL_09, TRIAL_10,
  TRIAL_11, TRIAL_12, TRIAL_13, TRIAL_14, TRIAL_15,
  TRIAL_16, TRIAL_17, TRIAL_18, TRIAL_19, TRIAL_20,
  TRIAL_21, TRIAL_22, TRIAL_23, TRIAL_24, TRIAL_25,
];

export const REJECTED_STREETS: RejectedCrystalTrial[] = streets.map(trial => ({
  ...trial,
  attempt: `${String(trial.id).padStart(2, '0')}-st`,
  reason: 'Removed from the numbered course in the November 30 layout review.',
}));
