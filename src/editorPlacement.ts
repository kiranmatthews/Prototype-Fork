import { liveCrates, placementPlatformThickness, type Placement } from "./editorPlaytest";
import type { CustomComponent } from "./level";

/** Small controls inside the existing selection inspector. No controller
 * bindings. The Editor owns the actual draft, history and scene helpers. */
export class PlacementControls {
  private readonly kind = document.createElement("select");
  private readonly snap = document.createElement("input");
  private readonly coords: HTMLInputElement[] = [];
  private readonly aim = document.createElement("div");
  private readonly state = document.createElement("div");
  private readonly place = document.createElement("button");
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
    for (const [key, name] of Object.entries({ ...liveCrates, platform: "Platform", wall: "Wall", ramp: "Ramp" }))
      this.kind.add(new Option(name, key));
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
    this.kind.addEventListener("change", () => this.run(() => this.refreshAnchor(false)));
    const confirm = document.createElement("div");
    confirm.className = "ed-grid";
    confirm.append(button("Place", actions.create, this.place), button("Cancel", actions.cancel));
    this.place.classList.add("ed-confirm");
    form.append(this.kind, anchors, grid, xyz, confirm);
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
    if (type === "platform" || type === "wall" || type === "ramp") return { type, snap: this.snap.checked };
    return { type: "crate", kind: type as keyof typeof liveCrates, snap: this.snap.checked };
  }

  private reposition(): void {
    const [x, y, z] = this.coords.map(field => field.valueAsNumber);
    this.actions.preview({ ...this.spec(), x, y, z });
  }

  // Retain the marked floor point across kind and grid changes, even as
  // the rider moves. Only a platform stores its centre above that point.
  private refreshAnchor(toggleGrid: boolean): void {
    const origin = this.origin;
    if (!origin) return;
    const spec = this.spec();
    const axis = (i: 0 | 2) => !toggleGrid ? this.coords[i].valueAsNumber :
      spec.snap ? Math.round(origin[i] * 2) / 2 : origin[i];
    const y = origin[1] + (spec.type === "platform" ? placementPlatformThickness / 2 : 0);
    this.actions.preview({ ...spec, x: axis(0), y, z: axis(2) });
    this.origin = origin;
  }

  suggest(at: "near" | "pointer"): void {
    this.actions.preview({ ...this.spec(), at });
  }

  preview(c?: CustomComponent, snap = true, origin?: CustomComponent["p"]): void {
    this.origin = origin && c?.t === "platform" ? [origin[0], origin[1] - placementPlatformThickness / 2, origin[2]] : origin;
    if (!c) { delete this.panel.dataset.placing; return; }
    this.panel.dataset.placing = "true";
    this.kind.value = c.t === "crate" ? c.kind ?? "wood" : c.t;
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
