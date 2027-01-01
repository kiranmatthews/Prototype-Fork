import { validDownhill, type DownhillData, type DownhillRoad } from "./downhill/road";
import { ROAD_TRAFFIC, type RoadMeeting } from "./downhill/traffic";
import type { CustomComponent, CustomLevelData } from "./level";
import type { ProjectRows } from "./editorMinefields";
import { between, planDistance, type CoursePoint } from "./editorCoursePath";

const clip = (v:number, min:number, max:number) => Math.min(max,Math.max(min,v));
const lane = (d: CustomLevelData) => d.components.filter(c => c.t === "camnode" && !c.cameraView);
const choices = ["cart","stones","cones"] as const;
const title = {cart:"Golf cart",stones:"Rockfall",cones:"Road cones"};
const optional = ["manuals","surface","earth","forgiving","fatalEdges","frameLaunches","traffic","freeSkate"] as const;

function meeting(kind: RoadMeeting["kind"], at: number): RoadMeeting {
  if (kind === "cart") return {kind,at,way:"up",speed:7};
  if (kind === "stones") return {kind,at,from:1};
  return {kind,at,side:-1,length:16};
}

// Do not append a second lane over an existing one. With no nodes, make
// a centreline of ordinary, selectable camera nodes. A width controls
// how far wheels can ride, independent of the player's actual road mesh.
function makeLane(d: CustomLevelData, selected?: CoursePoint[]): CustomComponent[] {
  const path = selected?.slice() ?? [];
  if (!selected) {
    const [x,y,z] = d.spawn;
    const gate = d.components.find(c => c.t === "gate");
    path.push([...d.spawn], gate && planDistance(d.spawn,gate.p)>=1 ? [...gate.p] : [x,y,z-100]);
  }
  if (path.length < 2 || path.some((p,i) => i>0 && planDistance(p,path[i-1]) < .01))
    throw new Error("Use distinct points along the ground to guide a downhill road");
  if (path.length === 2) path.splice(1,0,between(path[0],path[1],.5));
  return path.map(p => ({t:"camnode",p:[...p]}));
}

export function downhillDraft(d: CustomLevelData, change: unknown, selected: () => CoursePoint[] | undefined) {
  if (d.encounter) throw new Error("The encounter owns the road");
  if (!change || typeof change !== "object" || Array.isArray(change) || !Object.keys(change).length)
    throw new Error("Provide downhill road settings");
  const patch = structuredClone(change) as Record<string,unknown>;
  if ("remove" in patch) {
    if (patch.remove !== true || Object.keys(patch).length !== 1 || !d.downhill)
      throw new Error("Use {remove:true} alone to remove downhill rules");
    return {road:undefined, nodes:[]};
  }
  const existing = lane(d);
  let path: CoursePoint[] | undefined;
  if ("fromSelection" in patch) {
    if (patch.fromSelection !== true || existing.length) throw new Error("A selected path needs an empty camera lane");
    path = selected();
    if (!path) throw new Error("Select a terrain, wood path or routed boulder first");
    delete patch.fromSelection;
  }
  if (existing.length && existing.length < 3)
    throw new Error("Add at least three camera nodes in road order");
  const nodes = existing.length ? [] : makeLane(d,path);
  const road = {...(d.downhill ?? {halfWidth:5}), ...patch};
  for (const key of optional) if (patch[key] === null) delete road[key];
  if (!validDownhill(road)) throw new Error("Invalid road width, rules, traffic or free skate areas");
  if (patch.traffic && road.traffic?.some(m => Object.keys(m).some(key =>
    !["kind","at",...(m.kind==="cart" ? ["way","lane","speed"] : m.kind==="stones" ? ["from"] : ["side","length"])].includes(key))))
    throw new Error("Unknown setting for a road obstacle");
  if (existing.some(c => c.w !== undefined && (c.w < 3 || c.w > 40)))
    throw new Error("Road widths at camera nodes must be from 3 to 40 m");
  return {road,nodes};
}

export function writeDownhill(d: CustomLevelData, next: ReturnType<typeof downhillDraft>): void {
  if (next.road) d.downhill = next.road;
  else delete d.downhill;
  d.components.push(...next.nodes);
}

export class EditorDownhill {
  private index = 0;
  private area = 0;

  structureKey(d: CustomLevelData) {
    const road = d.downhill;
    if (!road) return Math.min(lane(d).length,3);
    const m = road.traffic?.[this.index];
    return [road.traffic?.length, m?.kind, m?.kind==="cart" && m.lane !== undefined, road.freeSkate?.length,
      !!road.forgiving, road.traffic?.map(x=>x.kind).join(",")].join("/");
  }

  render(rows: ProjectRows, road: () => DownhillRoad | null, add: (fromSelection: boolean) => void) {
    const {data, heading, note, button, change, choice, list, num, at, focus} = rows;
    if (data().encounter) return;
    heading("DOWNHILL ROAD");
    const settings = () => data().downhill!;
    const d = settings();
    if (!d) {
      const n = lane(data()).length;
      if (n && n<3) note("Add at least three camera nodes along the surface, in riding order. Camera volumes do not count.");
      else {
        note(n ? "Use the existing camera nodes for downhill skating and traffic. Match their heights to the road." :
          "Create three camera nodes from spawn to exit or copy a selected terrain, wood path or triggered boulder. Supply the riding surface separately.");
        button("add downhill road", () => add(false));
        if (!n) button("use selection for road", () => add(true));
      }
      return;
    }
    const project = () => {
      const [x,y,z] = at();
      return road()?.locate(x,z,-1,{s:0,u:0},45,y).s ?? 0;
    };
    const length = () => road()?.length ?? 0;
    const here = () => clip(project(),0,Math.min(100000,length()));
    const centre = (s:number) => {
      const p = road()?.place(s,0,{x:0,y:0,z:0});
      if (p) focus([p.x,p.y,p.z]);
    };
    note("Move camera nodes to shape the road. Green lines show wheel limits. Set a full width on a node for a local change. Ride the board downhill to tuck and slide.");
    num("road half width (m)", () => settings().halfWidth, v => { settings().halfWidth = clip(v,1.5,20); },.25);
    choice("road surface",["paved","dirt","cloud"], () => settings().surface ?? "paved", v => {
      if (v==="dirt" || v==="cloud") settings().surface=v;
      else delete settings().surface;
    });
    rows.color("earth colour", () => settings().earth ?? "#a07c5c", v => { settings().earth=v; });
    for (const [key,label] of [["manuals","allow manuals"],["frameLaunches","frame launches"],["fatalEdges","fatal edges"]] as const) {
      choice(label,["off","on"], () => settings()[key] ? "on" : "off", v => {
        if (v==="on") settings()[key]=true;
        else delete settings()[key];
      });
    }
    choice("help on bends",["off","on"], () => settings().forgiving ? "on" : "off", v => {
      if (v==="on") settings().forgiving=[0,clip(length()/2,1,100000)];
      else delete settings().forgiving;
    });
    if (d.forgiving) {
      num("full help until (m)", () => settings().forgiving![0],
        v => { settings().forgiving![0]=clip(v,0,settings().forgiving![1]-.01); });
      num("help ends (m)", () => settings().forgiving![1],
        v => { settings().forgiving![1]=clip(v,settings().forgiving![0]+.01,100000); });
    }
    note("A meeting is measured from the first camera node along the road. Allow more than 20 m from the start or restart to a cart. A short run may end before traffic arrives.");
    const count=d.traffic?.length ?? 0;
    this.index=Math.max(0,Math.min(this.index,count-1));
    if (count<64) for (const kind of choices) button("add "+title[kind].toLowerCase(), () => change(() => {
      const s = here();
      const position = s>20 ? s : Math.min(100000,length()*.65);
      this.index=(settings().traffic ??= []).push(meeting(kind,position))-1;
    }));
    if (count) {
      const current = () => settings().traffic![this.index];
      list("traffic",count,this.index,i => { this.index=i; },i => (i+1)+" · "+title[d.traffic![i].kind]);
      choice("obstacle",choices, () => current().kind,v => {
        if (v!==current().kind) settings().traffic![this.index]=meeting(v as RoadMeeting["kind"],current().at);
      });
      num("meet at (m)", () => current().at,v => { current().at=clip(v,0,100000); });
      button("place on road here", () => change(() => { current().at=here(); }));
      button("focus meeting", () => centre(current().at));
      const typed = <K extends RoadMeeting["kind"]>(kind: K) => {
        const m=current();
        if (m.kind!==kind) throw new Error("Choose the current road obstacle");
        return m as Extract<RoadMeeting,{kind:K}>;
      };
      if (current().kind==="cart") {
        const cart=() => typed("cart");
        choice("cart direction",["up","down"], () => cart().way,v => { cart().way=v==="up"?"up":"down"; });
        num("cart speed (m/s)", () => cart().speed,v => { cart().speed=clip(v,.1,25); },.25);
        choice("cart lane",["auto","custom"], () => cart().lane === undefined ? "auto" : "custom",v => {
          if (v==="custom") cart().lane=(cart().way==="up"?-1:1)*settings().halfWidth*ROAD_TRAFFIC.lane;
          else delete cart().lane;
        });
        if (cart().lane!==undefined)
          num("metres right", () => cart().lane!,v => { cart().lane=clip(v,-20,20); },.25);
      } else if (current().kind==="stones") {
        choice("fall from",["left","right"], () => typed("stones").from===1?"right":"left",
          v => { typed("stones").from=v==="right"?1:-1; });
      } else {
        choice("close side",["left","right"], () => typed("cones").side===1?"right":"left",
          v => { typed("cones").side=v==="right"?1:-1; });
        num("cone stretch (m)", () => typed("cones").length, v => { typed("cones").length=clip(v,10,200); });
      }
      button("remove obstacle", () => change(() => {
        const c = settings();
        c.traffic!.splice(this.index,1);
        if (!c.traffic!.length) delete c.traffic;
      }));
    }
    const areas=d.freeSkate?.length ?? 0;
    this.area=Math.max(0,Math.min(this.area,areas-1));
    if (areas<32) button("add free skate area", () => change(() => {
      const [x,,z]=at();
      this.area=(settings().freeSkate ??= []).push([x-6,z-6,x+6,z+6])-1;
    }));
    if (areas) {
      const rect=() => settings().freeSkate![this.area];
      list("free skate",areas,this.area,i => { this.area=i; });
      for (const [i,axis] of ["x","z"].entries()) {
        num("area "+axis, () => (rect()[i]+rect()[i+2])/2, v => {
          const delta=v-(rect()[i]+rect()[i+2])/2;
          rect()[i]+=delta;
          rect()[i+2]+=delta;
        });
        num(i ? "area depth" : "area width", () => rect()[i+2]-rect()[i], v => {
          const mid=(rect()[i]+rect()[i+2])/2,half=clip(v,.1,10000)/2;
          rect()[i]=mid-half;
          rect()[i+2]=mid+half;
        });
      }
      button("remove free skate area", () => change(() => {
        const c=settings();
        c.freeSkate!.splice(this.area,1);
        if (!c.freeSkate!.length) delete c.freeSkate;
      }));
    }
    note("Removing downhill rules keeps the camera nodes.");
    button("remove downhill road", () => change(() => { delete data().downhill; }));
  }
}
