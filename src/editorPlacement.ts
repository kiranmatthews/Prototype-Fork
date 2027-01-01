import { isPlatformPreset, placementOffset, platformPresets } from "./editorPlatforms";
import { elementPresets, elementType, isElementPreset } from "./editorElements";
import { liveCrates, type Placement } from "./editorPlaytest";
import type { CustomComponent } from "./level";
import { ENEMY_KINDS } from "./enemies/types";
import { ENEMY_NAMES, ENEMY_ROSTER } from "./enemies/catalog";

/** Small controls inside the existing selection inspector. No controller
 * bindings. The Editor owns the actual draft, history and scene helpers. */
export class PlacementControls {
  private readonly kind = document.createElement("select");
  private readonly foe = document.createElement("select");
  private readonly snap = document.createElement("input");
  private readonly coords: HTMLInputElement[] = [];
  private readonly aim = document.createElement("div");
  private readonly state = document.createElement("div");
  private readonly place = document.createElement("button");
  private readonly hint = document.createElement("div");
  private origin?: CustomComponent["p"];

  constructor(private readonly panel: HTMLElement, private readonly actions: {
    preview: (spec: Placement) => void;
    create: () => void;
    cancel: () => void;
    error: (message: string) => void;
  }) {
    const root = document.createElement("div");
    root.className = "ed-live";
    this.state.className = "ed-live-state";
    root.append(this.state);
    const button = (label: string, onClick: () => void, element = document.createElement("button")) => {
      element.type = "button";
      element.className = "ed-btn";
      element.textContent = label;
      element.addEventListener("click", () => {
        element.blur();
        this.run(onClick);
      });
      return element;
    };
    const add = button("+ Add object", () => this.suggest("near"));
    add.classList.add("ed-live-add");
    add.setAttribute("aria-label", "Add object");
    const form = document.createElement("div");
    form.className = "ed-live-form";
    this.kind.className = "ed-select";
    this.kind.setAttribute("aria-label", "Object to place");
    const group = (label: string) => {
      const items = document.createElement("optgroup");
      items.label = label;
      this.kind.add(items);
      return items;
    };
    const crates = group("Crates");
    for (const [key, name] of Object.entries(liveCrates))
      crates.appendChild(new Option(name, key));
    const decks = group("Platforms and ramps"), walls = group("Walls");
    const moving = group("Moving platforms"), timed = group("Timed and triggered");
    for (const [key, preset] of Object.entries(platformPresets)) {
      const section = ["wall","wallpath","invisibleWall","movingWall"].includes(key) ? walls :
        ["platform","ice","ramp","trampoline","speedpad"].includes(key) ? decks :
        ["phasepad","slotstep","crumble","spinbridge"].includes(key) ? timed : moving;
      section.appendChild(new Option(preset.label, key));
    }
    const sections = new Map<string, HTMLOptGroupElement>([['Walls', walls]]);
    for (const [key, preset] of Object.entries(elementPresets)) {
      if (!sections.has(preset.group)) sections.set(preset.group, group(preset.group));
      sections.get(preset.group)!.appendChild(new Option(preset.label, key));
    }
    this.foe.className = "ed-select";
    this.foe.setAttribute("aria-label", "Enemy to place");
    this.foe.hidden = true;
    for (const kind of ENEMY_KINDS) {
      const option = new Option(ENEMY_NAMES[kind], kind);
      option.title = ENEMY_ROSTER[kind].counter;
      this.foe.add(option);
    }
    this.foe.value = "grunt";
    this.hint.className = "ed-dim";
    const anchors = document.createElement("div");
    anchors.className = "ed-grid";
    anchors.append(button("Near rider", () => this.suggest("near")), button("At pointer", () => this.suggest("pointer")));
    const grid = document.createElement("label");
    this.snap.type = "checkbox";
    this.snap.checked = true;
    grid.append(this.snap, " Snap to floor + 0.5 m grid");
    this.snap.addEventListener("change", () => this.run(() => this.refreshAnchor(true)));
    const xyz = document.createElement("div");
    xyz.className = "ed-live-xyz";
    for (const axis of ["X", "Y", "Z"]) {
      const label = document.createElement("label"), input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.min = "-100000";
      input.max = "100000";
      input.required = true;
      input.setAttribute("aria-label", "Placement " + axis);
      label.append(axis, input);
      xyz.append(label);
      this.coords.push(input);
      input.addEventListener("input", () => {
        this.place.disabled = this.coords.some(field => !field.validity.valid);
        if (!this.place.disabled) this.run(() => this.reposition());
      });
    }
    for (const picker of [this.kind, this.foe])
      picker.addEventListener("change", () => this.run(() => this.refreshAnchor(false)));
    const confirm = document.createElement("div");
    confirm.className = "ed-grid";
    confirm.append(button("Place", actions.create, this.place), button("Cancel", actions.cancel));
    this.place.classList.add("ed-confirm");
    form.append(this.kind, this.foe, anchors, grid, xyz, this.hint, confirm);
    root.append(add, form);
    panel.append(root);
    this.aim.className = "ed-live-aim";
    this.aim.hidden = true;
    this.aim.setAttribute("aria-hidden", "true");
    document.body.append(this.aim);
  }

  private run(action: () => void): void {
    try { action(); }
    catch (error) { this.actions.error((error as Error).message); }
  }

  private spec(): Placement {
    const type = this.kind.value;
    if (type === "enemy") return { type, foe: this.foe.value as Placement["foe"], snap: this.snap.checked };
    if (isPlatformPreset(type) || isElementPreset(type)) return { type, snap: this.snap.checked };
    return { type: "crate", kind: type as keyof typeof liveCrates, snap: this.snap.checked };
  }

  private reposition(): void {
    const [x, y, z] = this.coords.map(field => field.valueAsNumber);
    this.actions.preview({ ...this.spec(), x, y, z });
  }

  // Retain the marked floor point across kind and grid changes, even as
  // the rider moves. Different pieces use different native origins.
  private refreshAnchor(toggleGrid: boolean): void {
    const origin = this.origin;
    if (!origin) return;
    const spec = this.spec();
    const axis = (i: 0 | 2) => !toggleGrid ? this.coords[i].valueAsNumber :
      spec.snap ? Math.round(origin[i] * 2) / 2 : origin[i];
    const y = origin[1] + placementOffset(spec.type, spec.foe);
    this.actions.preview({ ...spec, x: axis(0), y, z: axis(2) });
    this.origin = origin;
  }

  suggest(at: "near" | "pointer"): void {
    this.actions.preview({ ...this.spec(), at });
  }

  preview(c?: CustomComponent, snap = true, origin?: CustomComponent["p"], type?: Placement["type"]): void {
    if (!c || !type) { delete this.panel.dataset.placing; this.origin = undefined; return; }
    this.origin = origin && [origin[0], origin[1] - placementOffset(type, c.foe), origin[2]];
    this.panel.dataset.placing = "true";
    if (type === "crate") type = elementType(c) ?? type;
    this.kind.value = type === "crate" ? c.kind ?? "wood" : type;
    this.foe.hidden = type !== "enemy";
    if (type === "enemy") this.foe.value = c.foe ?? "grunt";
    this.hint.textContent = c.foe === "railRider" ? "Aim at one grindable rail, clear of its ends. Red means the enemy cannot bind here." :
      c.foe === "skimmer" ? "Mark the waterline. Check that the swim radius stays inside the pool." :
      c.t === "enemy" ? ENEMY_ROSTER[c.foe ?? "grunt"].counter :
      isElementPreset(type) ? elementPresets[type].hint :
      c.t === "spinbridge" ? "XYZ marks the hinge. Spin to lower the bridge toward +X." :
      c.t === "platform" ? "XYZ marks the centre of the block." :
      c.t === "wallpath" ? "XYZ marks the base. Double-click in a work view to edit the path." :
      c.t === "slotstep" ? "XYZ marks the extended top. The slot sits on the −Z side before yaw." :
      c.pickupLift ? "Click the loading floor. XYZ marks the midpoint. The low stop is 0.5 m above the floor." :
      c.t === "mover" && c.axis === "y" && !c.orbit ? "XYZ marks the midpoint. Click a floor to rest the low stop on it." :
      c.t === "mover" ? "XYZ marks the top at the centre of travel. Set motion after placing." :
      placementOffset(type) ? "XYZ marks the top of the deck." : "XYZ marks the base.";
    this.snap.checked = snap;
    this.coords.forEach((input, i) => {
      if (input.valueAsNumber !== c.p[i]) input.value = String(c.p[i]);
    });
    this.place.disabled = false;
  }

  updateAim(pos?: { x: number; y: number }, index?: number): void {
    if (!pos) { if (!this.aim.hidden) this.aim.hidden = true; return; }
    if (this.aim.hidden) this.aim.hidden = false;
    const transform = "translate(" + pos.x + "px, " + pos.y + "px)";
    if (this.aim.style.transform !== transform) this.aim.style.transform = transform;
    const label = index === undefined ? "" : "#" + index;
    if (this.aim.textContent !== label) this.aim.textContent = label;
  }

  updateStatus(applied: boolean, render: string, storage: string): void {
    const placing = !!this.panel.dataset.placing;
    const draw = !applied || placing ? "" : render === "none" ? "Draw unknown" : render[0].toUpperCase() + render.slice(1);
    const text = placing ? "Preview · Not placed" : [applied && "Applied", draw, storage].filter(Boolean).join(" · ");
    if (this.state.textContent === text) return;
    this.state.textContent = text;
    this.state.dataset.render = draw.toLowerCase();
    this.state.dataset.saved = String(!placing && storage === "Saved");
  }
}
