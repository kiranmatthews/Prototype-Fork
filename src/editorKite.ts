import { KITE_SWING, KiteRoute, validKiteRoute, type KiteRouteData } from "./kiteRoute";
import { CourseNodes, planLength, planDistance, type CoursePoint } from "./editorCoursePath";
import type { ProjectRows } from "./editorMinefields";
import type { CustomLevelData } from "./level";

const clip = (v: number, min: number, max: number) => Math.max(min, Math.min(max,v));
type Kite = KiteRouteData | {straight: true} | null;

export function readKite(d: CustomLevelData): Kite {
  if (!d.kiteTow) return null;
  return d.kiteRoute ? structuredClone(d.kiteRoute) : {straight:true};
}

function starterPath(d: CustomLevelData): CoursePoint[] {
  const [x,y,z] = d.spawn;
  const gate = d.components.find(c => c.t === "gate");
  return [[x,y,z], gate && planDistance(d.spawn,gate.p) >= 6 ? [...gate.p] : [x,y,z-60]];
}

function starter(path: CoursePoint[]): KiteRouteData {
  const length = planLength(path);
  return {path, pickup:Math.min(8,length/4), release:length-Math.min(12,length/5)};
}

const optional = ["pickup","pulse","speeds","wind","fall","flights","shots","setPieces"] as const;

/** A moored kite is one continuous section of a normal course. The old
 * straight -Z tow has no route at all. Preserve that distinction on load. */
export function kiteDraft(d: CustomLevelData, change: unknown, selected: () => CoursePoint[] | undefined): Kite {
  if (d.encounter) throw new Error("The encounter controls this kite");
  if (!change || typeof change !== "object" || Array.isArray(change) || !Object.keys(change).length)
    throw new Error("Provide a kite route patch");
  const patch = structuredClone(change) as Record<string, unknown>;
  if ("remove" in patch || "straight" in patch) {
    if (Object.keys(patch).length === 1) {
      if (patch.remove === true && d.kiteTow) return null;
      if (patch.straight === true) return {straight:true};
    }
    throw new Error("Use {remove:true} to remove an existing kite or {straight:true} alone");
  }
  if ("fromSelection" in patch) {
    if (patch.fromSelection !== true || "path" in patch) throw new Error("Choose a path or use the selected route");
    const path = selected();
    if (!path) throw new Error("Select a terrain, wood path or routed boulder first");
    patch.path = path;
    delete patch.fromSelection;
  }
  // Validate the shape before deriving starter distances from a client path.
  if ("path" in patch && !validKiteRoute({path:patch.path,release:0})) throw new Error("Invalid kite path");
  const base = d.kiteRoute ?? starter((patch.path as CoursePoint[] | undefined) ?? starterPath(d));
  const draft = {...base, ...patch};
  for (const key of optional) if (patch[key] === null) delete draft[key];
  if (!validKiteRoute(draft)) throw new Error("Invalid kite pickup, release, pulse, flight or speed");
  return draft;
}

export function writeKite(d: CustomLevelData, next: Kite): void {
  if (next) d.kiteTow = true;
  else delete d.kiteTow;
  if (next && "path" in next) d.kiteRoute = next;
  else delete d.kiteRoute;
}

// Find a clear stretch between the pickup and release. Existing flights can
// start before the pickup and run past the dismount on an authored course.
function nextFlight(k: KiteRouteData): [number,number] | undefined {
  let from = k.pickup ?? 0;
  for (const {at:[a,b]} of [...k.flights ?? []].sort((a,b) => a.at[0]-b.at[0])) {
    if (Math.min(a,k.release)-from >= 2) break;
    from = Math.max(from,b);
  }
  const to = Math.min(k.release,...(k.flights ?? []).map(f=>f.at[0]).filter(x=>x>from));
  if (to-from < 2) return;
  const margin = Math.min(3,(to-from)/4);
  return [from+margin,Math.min(from+margin+30,to-margin)];
}

export class EditorKite {
  private nodes = new CourseNodes();
  private flight = 0;
  private speed = 0;

  structureKey(d: CustomLevelData): string {
    const k = d.kiteRoute;
    if (!k) return String(!!d.kiteTow);
    return [k.path.length,planLength(k.path).toFixed(2),k.pickup !== undefined,!!k.pulse,
      k.speeds?.length,k.speeds?.[this.speed]?.[0],k.flights?.length,!!nextFlight(k),!!k.shots,!!k.setPieces].join("/");
  }

  render(rows: ProjectRows, fromSelection?: () => void) {
    const {heading, data, note, num, button, choice, list, focus, change} = rows;
    if (data().encounter) return;
    heading("KITE TOW");
    const route = () => data().kiteRoute!;
    const k = route();
    const remove = () => button("remove kite", () => change(() => writeKite(data(),null)));
    if (!k) {
      if (data().kiteTow) note("The straight tow starts at spawn and heads down −Z. Replace it with a path for a pickup, bends and flight sections.");
      else note("Tow part of a course. Place a bar between spawn and the exit or follow a selected terrain, wood path or triggered boulder. Supply a floor except during flights.");
      button("add kite route", () => change(() => {
        this.nodes.index = this.speed = this.flight = 0;
        writeKite(data(),starter(starterPath(data())));
      }));
      if (fromSelection) button("use selection for kite", fromSelection);
      if (data().kiteTow) remove();
      else button("straight tow from spawn", () => change(() => writeKite(data(),{straight:true})));
      return;
    }
    const length = planLength(k.path);
    const locate = (at: number) => {
      const {x,y,z} = new KiteRoute(route()).sample(at);
      focus([x,y,z]);
    };
    note("The route runs "+length.toFixed(2)+" m in plan. Cyan marks the pickup, pink shows flight and gold marks release. Set distances from the first node. Shorten spans before shortening the route.");
    if (k.shots || k.setPieces) note("Check authored camera shots and scenery triggers after moving this route.");
    choice("kite start", ["pickup","spawn"], () => route().pickup === undefined ? "spawn" : "pickup", v => {
      if (v === "pickup") route().pickup = Math.min(8,route().release/4);
      else { delete route().pickup; delete route().pulse; }
    });
    if (k.pickup !== undefined) {
      num("pickup at (m)", () => route().pickup!, v => { route().pickup = clip(v,0,route().release-.01); }, .1);
      button("focus pickup", () => locate(route().pickup!));
      choice("wait for beat", ["off","on"], () => route().pulse ? "on" : "off", v => {
        if (v === "on") route().pulse = [2,0];
        else delete route().pulse;
      });
      if (k.pulse) {
        num("beat interval (s)", () => route().pulse![0], v => {
          const p = route().pulse!;
          p[0] = clip(v,.4,20);
          p[1] = Math.min(p[0],p[1]);
        },.1);
        num("launch offset (s)", () => route().pulse![1], v => { route().pulse![1] = clip(v,0,route().pulse![0]); },.1);
      }
    }
    num("release at (m)", () => route().release, v => { route().release = clip(v,(route().pickup ?? 0)+.01,planLength(route().path)); },.1);
    button("focus release", () => locate(route().release));
    num("kite wind", () => route().wind ?? .5, v => { route().wind = clip(v,0,1); },.05);
    num("fall below (m)", () => route().fall ?? 7, v => { route().fall = clip(v,2,60); });
    this.nodes.render(rows,"kite",() => route().path,4096);

    const speeds = k.speeds?.length ?? 0;
    this.speed = Math.max(0, Math.min(this.speed,speeds-1));
    const i = this.speed, key = () => route().speeds![i];
    if (speeds > 1) list("speed key",speeds,i,j => { this.speed = j; });
    if (speeds) num("speed at (m)", () => key()[0], v => {
      const keys = route().speeds!;
      key()[0] = clip(v,i ? keys[i-1][0]+.01 : 0, i+1<keys.length ? keys[i+1][0]-.01 : 20000);
    });
    num("cruise (m/s)", () => route().speeds?.[i]?.[1] ?? 16, v => {
      (route().speeds ??= [[0,16]])[i][1] = clip(v,6,30);
    });
    const canInsert = (k.speeds?.[i+1]?.[0] ?? length) - (k.speeds?.[i]?.[0] ?? 0) >= .02;
    if (speeds < 64 && canInsert) button("add speed key", () => change(() => {
      const c = route(), keys = (c.speeds ??= [[0,16]]);
      const start = key()[0], end = keys[i+1]?.[0] ?? planLength(c.path);
      if (end-start < .02) return;
      this.speed = i+1;
      const at = (start+end)/2;
      keys.splice(this.speed,0,[at,new KiteRoute(c).cruise(at)]);
    }));
    if (speeds) button("remove speed key", () => change(() => {
      const c = route();
      c.speeds!.splice(i,1);
      if (!c.speeds!.length) delete c.speeds;
    }));

    const count = k.flights?.length ?? 0;
    if (count) {
      this.flight = Math.min(this.flight,count-1);
      const flight = () => route().flights![this.flight];
      list("flight",count,this.flight,i => { this.flight = i; });
      num("flight from (m)", () => flight().at[0], v => { flight().at[0] = clip(v,0,flight().at[1]-.01); });
      num("flight to (m)", () => flight().at[1], v => { flight().at[1] = clip(v,flight().at[0]+.01,planLength(route().path)); });
      num("flight rope (m)", () => flight().rope ?? KITE_SWING.rope, v => { flight().rope = clip(v,3,20); });
      num("flight swing °", () => flight().swing ?? KITE_SWING.swing, v => { flight().swing = clip(v,10,75); },1);
      button("focus flight", () => locate(flight().at[0]));
      button("remove flight", () => change(() => {
        const c = route();
        c.flights!.splice(this.flight,1);
        if (!c.flights!.length) delete c.flights;
      }));
    }
    if (count < 16) {
      if (nextFlight(k)) button("add flight", () => change(() => {
        const c = route(), at = nextFlight(c);
        if (at) this.flight = (c.flights ??= []).push({at})-1;
      }));
      else note("Leave a clear 2 m stretch between pickup and release for another flight.");
    }
    remove();
  }
}
