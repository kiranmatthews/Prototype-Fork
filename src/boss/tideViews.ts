import type * as THREE from 'three';
import { TideFx } from './tideFx';
import { TideGromView } from './tideGromView';
import { TideKing } from './tideKing';
import { TideMarks } from './tideMarks';
import { TideProps } from './tideProps';
import { TideSea } from './tideSea';
import type { TidePart } from './tideTypes';

/** Everything that is seen of King Tide's fight. The encounter steps them in this order, and draws them in it. */
export function tideParts(pads: readonly (THREE.Mesh | null)[]): TidePart[] {
  return [new TideSea(), new TideProps(pads), new TideKing(), new TideGromView(), new TideMarks(), new TideFx()];
}
