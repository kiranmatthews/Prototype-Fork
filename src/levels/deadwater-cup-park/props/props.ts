import type { Stand, Zone } from '../../../parkKit/plan';

// DEADWATER'S PROPS. A prop is modelled once, about the origin: it stands on y 0 and looks SOUTH (+Z), its right hand to the west. Whoever wants one says only where:
//
//   site.props.stand(LAMP, [12, 0, -30, 90], [12, 0, -44, 90, 1.1]);      x, y, z, the bearing it looks to (0 north, 90 east), how many times its size
//
// The level keeps the first of a kind whole and some thirty characters for each paint of every other one, so a prop may be used as often as one likes. What is drawn of it is only seen
// (`solid: false`); what a rider runs into is a plain unseen block or two about it, so that nothing of a complicated shape can catch a wheel.

export type Prop = (z: Zone) => void;
/** Where a prop is modelled. */
export const HOME: Stand = [0, 0, 0, 180];
/** How a prop's parts are put down: what is seen of it, what is seen and throws no shadow, and what is felt of it. */
export const SEEN = { solid: false } as const, FLAT = { solid: false, shadow: false } as const, FELT = { solid: true, visible: false, shadow: false } as const;

export class Props {
  private readonly places = new Map<Prop, Stand[]>();
  /** One more of them at each of these places. */
  stand(prop: Prop, ...places: readonly Stand[]): void { const all = this.places.get(prop); if (all) all.push(...places); else this.places.set(prop, [...places]); }
  /** (once, when every district has said what it wants) */
  build(z: Zone): void { for (const [prop, places] of this.places) z.repeat(places, prop, HOME); }
}
