import { projectChasePath, validBoulderChase, type BoulderChaseData } from "./boulderChase";
import type { CustomLevelData } from "./level";
import type { ProjectRows } from "./editorMinefields";

type Point = [number,number,number];
type Route = BoulderChaseData;
const stationOnPath = (path: Point[], p: Point) => projectChasePath(path,{x:p[0],z:p[2]});
const distance = (a: Point, b: Point) => Math.hypot(b[0]-a[0], b[2]-a[2]);
const between = (a: Point, b: Point, t: number): Point =>
  [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2])];

// The chase measures stations in plan, independently of road grade.
export function chaseLength(path: Point[]): number {
  return path.reduce((s,p,i) => i ? s + distance(path[i-1],p) : 0, 0);
}

function onPath(path: Point[], at: number): Point {
  for (let i=1;i<path.length;i++) {
    const length = distance(path[i-1],path[i]);
    if (at <= length) return between(path[i-1],path[i],at/length);
    at -= length;
  }
  return [...path[path.length-1]];
}

/** Start behind the spawn and aim at the exit. On a short platform leave
 * enough space beyond the exit for the stone to roll off. No floor is added. */
export function starterChase(d: CustomLevelData): Route {
  const [x,y,z] = d.spawn;
  const gate = d.components.find(c => c.t === "gate");
  const length = gate ? distance(d.spawn, gate.p) : 0;
  const target: Point = gate && length >= 1 ? gate.p : [x,y,z-60];
  const run = distance(d.spawn,target);
  const dx = (target[0]-x)/run, dz = (target[2]-z)/run;
  const end = Math.max(18, Math.min(9800, run));
  return { radius:2.5, speed:8, headStart:12, facing:"road",
    path:[[x-12*dx,y,z-12*dz], [x+end*dx,target[1],z+end*dz]] };
}

// These are the existing optional file fields. Null explicitly clears an
// override. Omitting a field leaves authored shots and releases untouched.
const removable = new Set<keyof Route>(["forks","cameraMode","cameraPath","drawDistance","paces",
  "openingDrop","shelters","brink","paceKeys","look","releases","shots","courseCamera","light","facing"]);

export function chaseDraft(d: CustomLevelData, change: unknown, selectedPath: () => Point[] | undefined): Route | undefined {
  if (!change || typeof change !== "object" || Array.isArray(change) || !Object.keys(change).length)
    throw new Error("Provide a boulder chase patch");
  const patch = structuredClone(change) as Record<string,unknown>;
  if ("remove" in patch) {
    if (patch.remove !== true || Object.keys(patch).length !== 1 || !d.boulderChase)
      throw new Error("Remove the existing chase with {remove:true} alone");
    return;
  }
  if (d.light !== undefined) throw new Error("This course already has a separate road lighting track");
  if ("fromSelection" in patch) {
    if (patch.fromSelection !== true || "path" in patch) throw new Error("Choose a path or use the selected route");
    const path = selectedPath();
    if (!path) throw new Error("Select a terrain, wood path or routed boulder first");
    patch.path = path;
    delete patch.fromSelection;
  }
  const draft = { ...(d.boulderChase ?? starterChase(d)), ...patch };
  for (const key of removable) if (patch[key] === null) delete draft[key];
  if (!validBoulderChase(draft)) throw new Error("Invalid chase route, speed, radius, staging or head start");
  return draft;
}

/** The course owns one chase. Keep indices here and read the current draft
 * through data() after every change, including undo and restored files. */
export class EditorChase {
  private node = 0;
  private refuge = 0;
  private leg = 0;

  structureKey(d: CustomLevelData) {
    const b = d.boulderChase;
    return b ? [b.path.length,b.shelters?.length,!!b.paces,!!b.paceKeys,!!b.brink,
      !!b.releases?.[0],!!b.shots,!!b.forks,!!this.nextRefuge(b)].join("/") : "none" + !!d.light;
  }

  render(rows: ProjectRows, fromSelection?: () => void) {
    const {data, heading, note, num, change, button, list, at, focus, choice} = rows;
    const course = () => data().boulderChase!;
    heading("BOULDER CHASE");
    if (!data().boulderChase) {
      if (data().light) {
        note("The road already has its own lighting track. Use a triggered boulder here.");
        return;
      }
      note("Roll a pursuit boulder from behind spawn toward the exit. Set the route at floor height. Or copy nodes from a terrain, wood path or triggered boulder. Supply the ground separately.");
      button("add chase", () => change(() => {
        this.node = this.leg = this.refuge = 0;
        data().boulderChase = starterChase(data());
      }));
      if (fromSelection) button("use selected path", fromSelection);
      return;
    }
    const b = course(), count = b.path.length, rooms = b.shelters?.length ?? 0;
    this.node = Math.min(this.node,count-1);
    this.refuge = Math.max(0,Math.min(this.refuge,rooms-1));
    this.leg = Math.min(this.leg,rooms);
    const path = () => course().path;
    const node = () => path()[this.node];
    const clip = (v:number,min:number,max:number) => Math.max(min, Math.min(max, v));
    const point = (label: string, get: () => Point) => {
      for (const [i,axis] of ["x","y","z"].entries())
        num(label+" "+axis, () => get()[i], v => { get()[i] = v; }, .5);
      button("focus "+label, () => focus(get()));
      button("move "+label+" here", () => change(() => {
        const p = at();
        for (let i=0;i<3;i++) get()[i] = p[i];
      }));
    };
    note("Orange arrows follow the rock. Teal marks refuges. The path must exceed twice the head start. Allow at least two radii plus 4 m for the head start. The stone falls off at the end.");
    num("rock radius (m)", () => course().radius, v => {
      course().radius = clip(v,1,12);
      course().headStart = Math.max(course().headStart,2*course().radius+4);
    }, .25);
    num("head start (m)", () => course().headStart, v => {
      course().headStart = clip(v,2*course().radius+4,100);
    });
    num("visible range (m)", () => course().drawDistance ?? 160, v => { course().drawDistance = clip(v,1,10000); }, 5);
    if (!b.releases?.[0]) choice("opening drop", ["off","on"], () => course().openingDrop ? "on" : "off",
      value => { if (value === "on") course().openingDrop = true; else delete course().openingDrop; });
    choice("spawn facing", ["north","road"], () => course().facing ?? "north",
      value => { if (value === "road") course().facing = "road"; else delete course().facing; });
    choice("pace per run", ["off","on"], () => course().paces ? "on" : "off",
      value => { if (value === "on") course().paces = Array(rooms+1).fill(course().speed); else delete course().paces; });
    if (b.paces) {
      list("run", rooms+1,this.leg,i => { this.leg = i; });
      num("run speed (m/s)", () => course().paces![this.leg], v => { course().paces![this.leg] = clip(v,2,35); });
    } else num("chase speed (m/s)", () => course().speed, v => { course().speed = clip(v,2,35); });
    if (b.paceKeys) note("Speed keys override the pace on their own runs.");
    if (b.brink || b.shots || b.releases || b.forks)
      note("This course has extra staging. Check its release, exit and camera positions when moving the route.");
    list("chase node",count,this.node,i => { this.node = i; });
    point("node",node);
    if (count < 1024) button(this.node+1<count ? "insert chase node" : "extend chase", () => change(() => {
      const i = this.node;
      const p = i+1<count ? between(node(),path()[i+1],.5) :
        between(path()[i-1],node(),1+12/distance(path()[i-1],node()));
      path().splice(++this.node,0,p);
    }));
    if (count>2) button("remove chase node", () => change(() => {
      path().splice(this.node,1);
      this.node = Math.min(this.node,path().length-1);
    }));
    // A refuge ends the incoming stone and releases a new one at its exit.
    // Leave authored per-run staging in place when adding a final run.
    if (rooms) {
      list("refuge",rooms,this.refuge,i => { this.refuge = i; });
      for (const which of ["entry","exit"] as const)
        point(which, () => course().shelters![this.refuge][which]);
      button("remove refuge", () => change(() => {
        const c = course();
        c.shelters!.splice(this.refuge,1);
        if (!c.shelters!.length) delete c.shelters;
        c.paces?.splice(this.refuge+1,1);
        c.releases?.splice(this.refuge+1,1);
      }));
    }
    if (rooms < 16) {
      const available = this.nextRefuge(b);
      if (available) button("add refuge", () => change(() => {
        const c = course(), room = this.nextRefuge(c);
        if (!room) return;
        this.refuge = (c.shelters ??= []).push(room)-1;
        c.paces?.push(c.speed);
        c.releases?.push(null);
      }));
      else note("Extend the route to leave room for a refuge and the next run.");
    }
    button("remove chase", () => change(() => { delete data().boulderChase; }));
  }

  private nextRefuge(b: Route) {
    const exit = b.shelters?.[b.shelters.length-1]?.exit;
    const start = exit ? stationOnPath(b.path,exit) : 0;
    const end = b.brink ? stationOnPath(b.path,b.brink) : chaseLength(b.path);
    const a = start + b.radius*3 + 31, z = end - b.radius*3 - 21;
    if (z-a < 20) return;
    const mid = (a+z)/2;
    return {entry:onPath(b.path,mid-10), exit:onPath(b.path,mid+10)};
  }
}
