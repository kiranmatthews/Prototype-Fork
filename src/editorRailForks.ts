import { Vector3 } from "three";
import { CoursePath, validRailNavigation, type CourseKnot, type CoursePoint } from "./coursePath";
import { coursePoint } from "./editorCoursePath";
import type { ProjectRows } from "./editorMinefields";
import { inspectPath } from "./editorPaths";
import type { CustomComponent, CustomLevelData } from "./level";

// Files reference the names of real grind rails. Expose component indices
// to the editor so renumbering on a save never redirects a branch.
function railNames(d: CustomLevelData) {
  const byName = new Map<string,number>();
  d.components.forEach((c,i) => {
    if (c.t === "rail" && c.nm) byName.set(c.nm, byName.has(c.nm) ? -1 : i);
  });
  return byName;
}

export function readRailForks(d: CustomLevelData) {
  if (!d.railNavigation) return null;
  const names = railNames(d);
  return structuredClone({
    line: d.railNavigation.line,
    forks: d.railNavigation.railChoices!.map(({from,to,paths}) =>
      ({from,to,paths: paths.map(p => p.map(name => names.get(name) ?? -1))})),
  });
}

function fixedRail(c?: CustomComponent) {
  return c?.t === "rail" && !c.amp && !c.turning && !c.floating && !c.closed &&
    !c.dkind && !c.copies && !c.cue && !c.wreck;
}

function guideLine(d: CustomLevelData): CourseKnot[] {
  const nodes = d.components.filter(c => c.t === "camnode" && !c.cameraView);
  if (nodes.length >= 2) return nodes.map(c => [...c.p,12]);
  const [x,y,z] = d.spawn;
  const end = d.components.find(c => c.t === "gate")?.p ?? [x,y,z-100];
  return [[x,y,z,12],[...end,12]];
}

function coursePath(d: CustomLevelData) {
  return new CoursePath(d.railNavigation!.line, !!d.verticalLoop && !d.verticalLoop.twist);
}

/** A linked rail cannot quietly disappear, become ambiguous or start
 * moving out from under its fixed camera path during a component edit. */
export function railForkProblem(d: CustomLevelData): string | undefined {
  if (!d.railNavigation) return;
  if (!validRailNavigation(d.railNavigation)) return "Check the guide nodes, branch lengths and number of forks";
  if (d.downhill || d.kiteTow || d.encounter || d.skatepark) return "Rail forks need ordinary course steering";
  const course = coursePath(d);
  if (course.knots.some((p,i) => i && Math.hypot(p[0]-course.knots[i-1][0],p[2]-course.knots[i-1][2]) < .01))
    return "Space the guide nodes apart on the ground";
  const names = railNames(d), used = new Set<string>();
  for (const {from,to,paths} of d.railNavigation.railChoices!) {
    if (course.project(new Vector3(...to)).s - course.project(new Vector3(...from)).s < .1)
      return "Place the merge after the split along the camera line";
    for (const path of paths) for (const name of path) {
      if (used.has(name)) return "Use each rail on just one branch";
      used.add(name);
      const c = d.components[names.get(name) ?? -1];
      if (!fixedRail(c)) return "Unlink the rail in Project → Rail forks before deleting, closing or moving it with a motor";
    }
  }
}

export function forkRailNames(d: CustomLevelData) {
  return new Set(d.railNavigation?.railChoices?.flatMap(g => g.paths.flat()));
}

export function railForkDraft(d: CustomLevelData, change: unknown, locked: (index:number) => boolean): CustomLevelData {
  if (!change || typeof change !== "object" || Array.isArray(change)) throw new Error("Provide rail fork settings");
  const keys = Object.keys(change);
  if (!keys.length || keys.some(k => !["index","paths","from","to","line","fit","remove"].includes(k)))
    throw new Error("Unknown rail fork setting");
  const v = change as Record<string,unknown>;
  const forks = structuredClone(d.railNavigation?.railChoices ?? []);
  const i = v.index === undefined ? forks.length : v.index as number;
  if (keys.includes("index") && (!Number.isInteger(i) || !forks[i])) throw new Error("Choose an existing rail fork");
  const draft = {...d, components:d.components.slice()};
  if ("remove" in v) {
    if (v.remove !== true || !forks[i] || keys.length !== 2) throw new Error("Remove a rail fork with index and remove alone");
    forks.splice(i,1);
    if (!forks.length) delete draft.railNavigation;
    else draft.railNavigation = {line:d.railNavigation!.line,railChoices:forks};
    return draft;
  }
  const paths = v.paths;
  const old = forks[i];
  if (!old && !paths) throw new Error("Provide at least two branches for the fork");
  const group = forks[i] = old ?? {from:[0,0,0],to:[0,0,0],paths:[]};
  if ("paths" in v) {
    if (!Array.isArray(paths) || paths.length < 2 || paths.length > 12)
      throw new Error("Choose two to twelve branches");
    const names = railNames(d);
    group.paths = Array.from(paths, path => {
      if (!Array.isArray(path) || !path.length || path.length > 12) throw new Error("Choose one to twelve rails per branch");
      return Array.from(path, index => {
        const c = draft.components[index];
        if (!Number.isInteger(index) || !fixedRail(c) || locked(index))
          throw new Error("Choose unlocked, stationary open grind rails");
        if (c.nm) {
          if (names.get(c.nm) !== index) throw new Error("Give each branch rail a distinct name in Layers");
          return c.nm;
        }
        let name = "Fork rail " + index, suffix = 1;
        while (names.has(name)) name = "Fork rail " + index + " " + (++suffix);
        names.set(name,index);
        draft.components[index] = {...c,nm:name};
        return name;
      });
    });
  }
  if ("from" in v) group.from = structuredClone(v.from) as CoursePoint;
  if ("to" in v) group.to = structuredClone(v.to) as CoursePoint;
  if ("fit" in v && (v.fit !== true || "from" in v || "to" in v)) throw new Error("Fit the fork or set its endpoints");
  const line = v.line === "course" ? guideLine(d) : "line" in v ? structuredClone(v.line) as CourseKnot[] :
    d.railNavigation?.line ?? guideLine(d);
  draft.railNavigation = {line,railChoices:forks};
  if (!validRailNavigation(draft.railNavigation)) throw new Error("Invalid rail fork, endpoints or camera line");
  if (v.fit || !old && (!v.from || !v.to)) {
    const course = coursePath(draft), names = railNames(draft);
    let first = course.length, last = 0;
    for (const name of group.paths.flat()) {
      const rail = draft.components[names.get(name) ?? -1];
      const nodes = rail && inspectPath(rail)?.nodes;
      if (!nodes) throw new Error("Choose open grind rails");
      for (const node of [nodes[0], nodes[nodes.length-1]]) {
        const s = course.project(new Vector3(node.x,node.y,node.z)).s;
        first = Math.min(s,first); last = Math.max(s,last);
      }
    }
    if (!v.from) group.from = course.sample(first-4).toArray();
    if (!v.to) group.to = course.sample(last+4).toArray();
  }
  const problem = railForkProblem(draft);
  if (problem) throw new Error(problem);
  return draft;
}

export interface ForkActions {
  selected(): number[];
  apply(change: unknown): boolean;
  show(indices: number[]): void;
}

export class EditorRailForks {
  private index = 0;
  private branch = 0;
  render(rows: ProjectRows, actions: ForkActions) {
    const {data, heading, note, button, list} = rows;
    const forks = readRailForks(data())?.forks ?? [];
    heading("RAIL FORKS");
    if (!forks.length && (data().downhill || data().kiteTow || data().encounter || data().skatepark)) {
      note("Forks guide the camera and steering on a regular course.");
      return;
    }
    note("Select two or more stationary grind rails. Each becomes a different branch. The guide copies the camera nodes or joins spawn to finish.");
    if (forks.length < 16) button("fork selected rails", () => {
      this.index = forks.length;
      this.branch = 0;
      actions.apply({paths:actions.selected().map(i=>[i])});
    });
    if (!forks.length) return;
    const index = this.index = Math.min(this.index, forks.length-1);
    list("rail fork",forks.length,index,i => { this.index=i; this.branch=0; });
    const group = () => data().railNavigation!.railChoices![index];
    const paths = forks[index].paths, b = this.branch = Math.min(this.branch,paths.length-1);
    list("branch",paths.length,b,i=>{this.branch=i;},i=>"Line "+(i+1)+" · "+paths[i].map(j=>"#"+j).join(" → "));
    button("show branch rails", () => actions.show(paths[b]));
    button("use selection for branch", () => actions.apply({index,paths:paths.map((p,i)=>i===b?actions.selected():p)}));
    if (paths.length<12) button("add selected branch", () => {
      this.branch=paths.length;
      actions.apply({index,paths:[...paths,actions.selected()]});
    });
    if (paths.length>2) button("remove branch", () => actions.apply({index,paths:paths.filter((_,i)=>i!==b)}));
    note("Rails run in selection order. Set the split and merge on the camera line. The coloured paths show the steering through each choice.");
    button("fit fork to rails", () => actions.apply({index,fit:true}));
    button("refresh camera line", () => actions.apply({index,line:"course"}));
    coursePoint(rows,"split",()=>group().from);
    coursePoint(rows,"merge",()=>group().to);
    button("unlink fork", () => actions.apply({index,remove:true}));
  }
}
