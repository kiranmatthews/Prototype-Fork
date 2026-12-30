import type { ParkPlan } from '../../parkKit/plan';
import { Props } from './props/props';

/** What the districts share while the park is put down: the plan, and the props, of which each is built once at the end for everybody who asked for it. */
export class Site {
  readonly props = new Props();
  constructor(readonly plan: ParkPlan) {}
}
