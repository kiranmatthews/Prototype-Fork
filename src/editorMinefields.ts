import { CHARGE_COVERS, CHARGE_RULES, MAX_CHARGES, type ChargeData, type ChargeRules } from "./buriedCharges";
import type { CustomLevelData } from "./level";
import { validMinefields, type MinefieldData } from "./minefields";

type Point = [number, number, number];
type Course = Pick<CustomLevelData, "components" | "minefields">;

function nextId(fields: MinefieldData[]): number {
  let id = 1;
  while (fields.some(f => f.id === id)) id++;
  return id;
}

function wired(d: Course, id: number): number {
  return d.components.filter(c => c.minefieldTrap === id).length;
}

/** All children in the native file are in world space, including the lamps. */
function translate(f: MinefieldData, p: Point): void {
  const dx = p[0] - f.p[0], dy = p[1] - f.p[1], dz = p[2] - f.p[2];
  for (const a of [...f.spots ?? [], ...f.rectangles ?? []]) { a[0] += dx; a[1] += dz; }
  for (const a of f.lamps ?? []) { a[0] += dx; a[1] += dy; a[2] += dz; }
  for (const { p } of f.charges ?? []) { p[0] += dx; p[1] += dy; p[2] += dz; }
  f.p = p;
}

/** Use the same two field shapes as import/export. Omit the ID to create.
 * Array patches replace complete lists, so the caller can add, move, reorder
 * or remove several charges in a single validated transaction. */
export function planMinefieldChange(course: Course, change: unknown): { id: number; fields: MinefieldData[] } {
  if (!change || typeof change !== "object" || Array.isArray(change) || !Object.keys(change).length)
    throw new Error("Provide a minefield or a change with its id");
  const patch = structuredClone(change) as Partial<MinefieldData> & { remove?: boolean };
  const fields = course.minefields?.slice() ?? [];
  const index = fields.findIndex(f => f.id === patch.id);
  if ("id" in patch && index < 0) throw new Error("Unknown minefield id");
  if ("remove" in patch) {
    if (patch.remove !== true || index < 0 || Object.keys(patch).length !== 2)
      throw new Error("To remove a minefield provide only id and remove: true");
    if (wired(course, patch.id!)) throw new Error("Unlink the wired pieces first");
    fields.splice(index, 1);
    return { id: patch.id!, fields };
  }
  const id = patch.id ?? nextId(fields);
  const draft = index < 0 ? { id } : structuredClone(fields[index]);
  if (index >= 0 && patch.p && Array.isArray(patch.p) && patch.p.length === 3 && patch.p.every(Number.isFinite))
    translate(draft as MinefieldData, patch.p);
  const field = { ...draft, ...patch };
  // In a JSON patch, null restores a rule's default (including no landing override).
  for (const key of Object.keys(CHARGE_RULES) as (keyof ChargeRules)[])
    if (field[key] === null) delete field[key];
  if (index >= 0 && !!fields[index].charges !== !!field.charges)
    throw new Error("Create a separate field for the other trap type");
  fields[index < 0 ? fields.length : index] = field as MinefieldData;
  if (!validMinefields(fields)) throw new Error("Invalid minefield dimensions, safety areas, charge data or limits");
  return { id, fields };
}

export interface ProjectRows {
  data(): CustomLevelData;
  at(): Point;
  focus(point: readonly number[]): void;
  heading(text: string): void;
  note(text: string): void;
  change(action: () => void): void;
  button(label: string, action: () => void): void;
  choice(label: string, values: readonly string[], current: () => string, set: (value: string) => void): void;
  list(label: string, count: number, index: number, select: (i: number) => void, name?: (i: number) => string): void;
  color(label: string, get: () => string, set: (value: string) => void): void;
  num(label: string, get: () => number, set: (value: number) => void, step?: number): void;
}

function plate(p: Point): ChargeData {
  return { p: [...p], plate: [2.4, 2.4], cover: "hatch", show: .35 };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Project-owned traps. Keep only selection indices here. Undo, reload and
 * validation rollback replace the course and every nested data object. */
export class EditorMinefields {
  private index = 0;
  private spot = 0;
  private rect = 0;
  private charge = 0;

  structureKey(d: Course): string {
    const fs = d.minefields;
    if (!fs?.length) return "";
    const f = fs[Math.min(this.index, fs.length - 1)];
    const c = f.charges?.[Math.min(this.charge, f.charges.length - 1)];
    return [fs.map(f => f.id + (f.charges ? "c" : "p")), f.spots?.length, f.rectangles?.length,
      f.charges?.length, c?.kind, !!c?.plate, !!c?.deep, wired(d, f.id),
      fs.reduce((n, f) => n + (f.charges?.length ?? 0), 0) >= MAX_CHARGES].join("/");
  }

  private select(index: number): void {
    this.index = index;
    this.spot = this.rect = this.charge = 0;
  }

  render(rows: ProjectRows): void {
    const { data, heading, at, note, num, list, focus, button, change } = rows;
    const fields = data().minefields ?? [];
    const canCharge = fields.reduce((n, f) => n + (f.charges?.length ?? 0), 0) < MAX_CHARGES;
    const add = (explosive: boolean) => change(() => {
      const all = data().minefields ??= [];
      const p = at();
      const f: MinefieldData = { id: nextId(all), p, s: [6, 6] };
      if (explosive) f.charges = [plate(p)];
      this.select(all.push(f) - 1);
    });
    heading("MINED GROUND");
    note("Place on existing ground at camera focus or ahead of the rider. Wire a rail from its properties.");
    if (fields.length < 32) {
      button("add pressure field", () => add(false));
      if (canCharge) button("add explosive plate", () => add(true));
    }
    if (!fields.length) return;
    this.index = Math.min(this.index, fields.length - 1);
    const field = () => data().minefields![this.index];
    list("Minefield", fields.length, this.index, i => this.select(i), i =>
      "#" + fields[i].id + (fields[i].charges ? " · Charges" : " · Pressure"));
    const links = wired(data(), field().id);
    if (links) note("Wired pieces · " + links + ". Unlink before removing this field.");
    else button("remove field", () => change(() => {
      const d = data();
      d.minefields!.splice(this.index, 1);
      if (!d.minefields!.length) delete d.minefields;
      this.select(Math.max(0, this.index - 1));
    }));
    for (const [i, axis] of ["x", "y", "z"].entries())
      num("field " + axis, () => field().p[i], v => {
        const p: Point = [...field().p]; p[i] = v; translate(field(), p);
      });
    button("frame field", () => focus(field().p));
    button("move field here", () => change(() => translate(field(), at())));
    for (const [i, name] of ["width", "depth"].entries())
      num("field " + name, () => field().s[i], v => { field().s[i] = clamp(v, .1, 500); });
    if (field().charges) this.charges(rows, field, canCharge);
    else this.safety(rows, field);
  }

  private safety({ note, button, change, list, num, focus }: ProjectRows, field: () => MinefieldData): void {
    note("One step outside a safe area sets off the entire red field. Outlines only appear in work views.");
    for (const circle of [true, false]) {
      const name = circle ? "circle" : "rectangle";
      const key = circle ? "spot" : "rect";
      const items = () => circle ? field().spots : field().rectangles;
      const count = items()?.length ?? 0;
      if (count < 256) button("add safe " + name, () => change(() => {
        const f = field(), [x, , z] = f.p;
        if (circle) this.spot = (f.spots ??= []).push([x, z, 1]) - 1;
        else this.rect = (f.rectangles ??= []).push([x, z, 2, 2]) - 1;
      }));
      if (!count) continue;
      this[key] = Math.min(this[key], count - 1);
      list("Safe " + name, count, this[key], i => { this[key] = i; });
      const get = () => items()![this[key]];
      for (const [i, label] of (circle ? ["x", "z", "radius"] : ["x", "z", "width", "depth"]).entries())
        num(name + " " + label, () => get()[i], v => { get()[i] = i < 2 ? v : clamp(v, .05, 500); }, .25);
      button("frame " + name, () => focus([get()[0], field().p[1], get()[1]]));
      button("remove " + name, () => change(() => { items()!.splice(this[key], 1); }));
    }
  }

  private charges({ heading, button, list, change, choice, num, note, at, focus }: ProjectRows,
    field: () => MinefieldData, canAdd: boolean): void {
    note("Only charges fire. Field size tracks nearby deaths. A plate needs a supporting floor.");
    const count = field().charges!.length;
    if (canAdd) button("add charge here", () => change(() => {
      this.charge = field().charges!.push(plate(at())) - 1;
    }));
    if (!count) return;
    this.charge = Math.min(this.charge, count - 1);
    const charge = () => field().charges![this.charge];
    list("Charge", count, this.charge, i => { this.charge = i; });
    for (const [i, axis] of ["x", "y", "z"].entries())
      num("charge " + axis, () => charge().p[i], v => { charge().p[i] = v; }, .1);
    button("frame charge", () => focus(charge().p));
    button("move charge here", () => change(() => { charge().p = at(); }));
    button("remove charge", () => change(() => { field().charges!.splice(this.charge, 1); }));
    if (charge().deep) note("Buried wire. Only a patch or a nearby blast can ignite it.");
    else {
      const kinds = ["TNT", "nitro", "dud"];
      if (charge().kind === "rotten") kinds.push("rotten");
      choice("charge type", kinds, () => charge().kind ?? "TNT", value => {
        const c = charge();
        if (value === "TNT") delete c.kind;
        else c.kind = value as ChargeData["kind"];
        if (value !== "nitro") delete c.veil;
        if (value === "dud" || value === "rotten") {
          c.plate ??= [2.4, 2.4]; delete c.patch; delete c.wake;
        }
      });
      choice("plate cover", [...(charge().kind === "dud" || charge().kind === "rotten" ? [] : ["point"]),
        "earth", "bare", ...CHARGE_COVERS], () =>
        !charge().plate ? "point" : charge().cover ?? (charge().bare ? "bare" : "earth"), value => {
        const c = charge();
        delete c.bare;
        if (value === "point") delete c.plate;
        else c.plate ??= [2.4, 2.4];
        if (value === "bare") c.bare = true;
        if (CHARGE_COVERS.some(cover => cover === value)) c.cover = value as ChargeData["cover"];
        else { delete c.cover; delete c.lid; delete c.veil; }
      });
      if (charge().plate) for (const [i, label] of ["plate width", "plate depth"].entries())
        num(label, () => charge().plate![i], v => { charge().plate![i] = clamp(v, 1.2, 14); }, .1);
      num("exposed fraction", () => charge().show ?? 0, v => { charge().show = clamp(v, 0, 1); }, .05);
    }
    if (charge().kind !== "dud" && charge().kind !== "rotten") {
      num("patch ID · 0 off", () => charge().patch ?? 0, v => {
        if (v < .5) delete charge().patch;
        else charge().patch = Math.min(1000, Math.round(v));
      }, 1);
      if (!charge().deep) num("wake m · 0 off", () => charge().wake ?? 0, v => {
        if (v <= 0) delete charge().wake;
        else charge().wake = clamp(v, .01, 60);
      });
    }
    heading("CHARGE RULES");
    note("Shared patch IDs ignite together. Set landing to −1 to use the normal fuse.");
    const rule = (key: keyof ChargeRules, label: string, min: number, max: number, step = .1) =>
      num(label, () => field()[key] ?? (key === "land" ? -1 : CHARGE_RULES[key]), v => {
        if (key === "land" && v < 0) delete field().land;
        else field()[key] = clamp(v, min, max);
      }, step);
    rule("fuse", "fuse s", .2, 8);
    rule("land", "landing s", 0, 8);
    rule("stride", "stride m · 0 off", 0, 40);
    rule("ripple", "chain delay s", 0, 2, .05);
    rule("blast", "blast radius", .5, 7);
    rule("shove", "shove radius", 0, 4);
  }
}
