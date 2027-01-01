import type { CustomLevelData, CustomOceanData } from "./level";
import { defaultStartWarpPad, resolveMedalTimes } from "./campaign";
import { canCopyAsPark, courseGoal, goalHint, goalLabels, goalOptions, ordinaryCourse, setCourseGoal } from "./editorGoals";
import { cameraNumbers, clampCamera, courseCameraSettings, editCourseCamera } from "./editorCourseCamera";
import { EditorMinefields, type ProjectRows } from "./editorMinefields";
import { EditorRailForks, type ForkActions } from "./editorRailForks";
import { EditorDownhill } from "./editorDownhill";
import type { DownhillRoad } from "./downhill/road";
import { EditorKite } from "./editorKite";
import { EditorChase } from "./editorChase";
import { ATMOSPHERE_NUMBERS, ATMOSPHERE_COLORS, SKY_PRESETS, atmosphereColorHex, resolveDataAtmosphere, usesNightworksAtmosphere, withPortableAtmosphere,
  type AtmosphereColor, type CustomAtmosphereData } from "./levelAtmosphere";

/** Enter node editing without changing any ocean geometry. */
export function editOceanShoreline(ocean: CustomOceanData): void {
  ocean.shore ??= [[0, ocean.length / 2, ocean.seaward, 0], [0, -ocean.length / 2, ocean.seaward, 0]];
}

/** Replace a curved shoreline with its endpoint chord, retaining its world
 * endpoints and seaward side. Closed/coincident endpoints have no chord. */
export function straightenOceanShoreline(ocean: CustomOceanData): boolean {
  if (!ocean.shore) return true;
  const a = ocean.shore[0], b = ocean.shore[ocean.shore.length - 1];
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  if (length < 1) return false;
  const localYaw = Math.atan2(-dx, -dz);
  const yaw = (ocean.yaw ?? 0) * Math.PI / 180;
  const midX = (a[0] + b[0]) / 2, midZ = (a[1] + b[1]) / 2;
  ocean.p = [ocean.p[0] + midX * Math.cos(yaw) + midZ * Math.sin(yaw), ocean.p[1],
    ocean.p[2] - midX * Math.sin(yaw) + midZ * Math.cos(yaw)];
  const nx = a[2] + b[2], nz = a[3] + b[3];
  const reference = Math.hypot(nx, nz) > 0.001 ? [nx, nz] : [a[2], a[3]];
  ocean.seaward = Math.cos(localYaw) * reference[0] - Math.sin(localYaw) * reference[1] < 0 ? -1 : 1;
  ocean.yaw = (yaw + localYaw) * 180 / Math.PI;
  ocean.length = length;
  delete ocean.shore;
  return true;
}

type Point = [number, number, number];
export const traversalSwitches = [
  ["gentle", "beginner rules"],
  ["startOnBoard", "start on board"],
  ["startWarpPad", "arrival pad at spawn"],
  ["ledgeGrabs", "automatic ledge grabs"],
  ["wallPlants", "wall plants"],
  ["allBalanceCrates", "crates on balance paths"],
  ["perfectGrindBoost", "perfect grind boost"],
  ["hugeDropBail", "bail on huge spring drops"],
  ["landingPool", "soft landing marker"],
] as const;

export function wrapForSpawn(y: number, height = 96) {
  return { minY: Math.max(-10000, Math.min(10000, y - height / 2)), height };
}

function canUseArrivalPad(d: CustomLevelData) {
  return !(d.skatepark || d.encounter || d.hudMode === "bonus" || d.hudMode === "hub");
}

/** Copies and shared files run under a new ID. Keep the campaign's arrival
 * platform even if the original file got it implicitly from its course ID. */
export function portableCourseCopy(data: CustomLevelData, sourceId: string): CustomLevelData {
  const copy = withPortableAtmosphere(data, sourceId);
  return copy.startWarpPad === undefined && canUseArrivalPad(copy) && defaultStartWarpPad(sourceId)
    ? { ...copy, startWarpPad: true } : copy;
}

export const effectSwitches = [
  ["jungleAtmosphere", "jungle atmosphere"],
  ["keepPlayFog", "keep authored fog"],
  ["gasTorches", "gas flames on torches"],
] as const;

function effects(d: CustomLevelData, id = "") {
  return {
    jungleAtmosphere: !!d.jungleAtmosphere,
    keepPlayFog: d.keepPlayFog ?? (id === "sky" || !!d.jungleAtmosphere || usesNightworksAtmosphere(d)),
    gasTorches: !!d.gasTorches,
  };
}

/** Reflect the play build's defaults without writing them into an untouched file. */
export function courseSettings(d: CustomLevelData, id = "") {
  const times = resolveMedalTimes(id, d);
  return {
    ...courseCameraSettings(d), ...effects(d,id),
    customMedals: d.medalTimes !== undefined || d.relicTime !== undefined,
    goldTime: times.gold, silverTime: times.silver, bronzeTime: times.bronze,
    objective: courseGoal(d), gentle: !!d.gentle,
    spawnX: d.spawn[0], spawnY: d.spawn[1], spawnZ: d.spawn[2], killY: d.killY,
    startOnBoard: !d.lostBoard && (d.alwaysSkate ?? !!d.skatepark),
    boardPickup: !!d.lostBoard,
    boardX: d.lostBoard?.[0], boardY: d.lostBoard?.[1], boardZ: d.lostBoard?.[2],
    hugeDropBail: d.hugeDropBail !== false, landingPool: d.landingMark === "pool",
    wrapHeight: d.verticalLoop?.height ?? 0, wrapBottom: d.verticalLoop?.minY,
    wrapCamera: d.verticalLoop?.launchCamera ?? false, wrapYaw: d.verticalLoop?.twist?.degrees ?? 0,
    wrapCenterX: d.verticalLoop?.twist?.center[0], wrapCenterZ: d.verticalLoop?.twist?.center[1],
    startWarpPad: canUseArrivalPad(d) ? d.startWarpPad ?? defaultStartWarpPad(id) : undefined,
    ledgeGrabs: d.ledgeGrabs !== false, wallPlants: d.wallPlants !== false,
    ledgeAssist: d.ledgeAssist ?? 0, fallRecoveryDrop: d.fallRecoveryDrop ?? 0,
    allBalanceCrates: !!d.allBalanceCrates, perfectGrindBoost: !!d.perfectGrindBoost,
  };
}

export function setTraversalSwitch(d: CustomLevelData, key: typeof traversalSwitches[number][0], on: boolean, id = ""): void {
  if (key === "landingPool") {
    if (on) d.landingMark = "pool";
    else delete d.landingMark;
    return;
  }
  const field = key === "startOnBoard" ? "alwaysSkate" : key;
  const normal = field === "alwaysSkate" ? !!d.skatepark : field === "startWarpPad"
    ? defaultStartWarpPad(id) : field === "ledgeGrabs" || field === "wallPlants" || field === "hugeDropBail";
  if (on === normal) delete d[field];
  else d[field] = on;
}

interface EnvironmentHooks {
  data: () => CustomLevelData;
  levelId?: () => string;
  number: (label: string, get: () => number, set: (v: number) => void, step?: number) => HTMLElement;
  commit: () => void;
  focus: (point: readonly number[]) => void;
  cameraFocus: () => Point;
  riderFeet?: () => Point | undefined;
  nearGround?: () => Point | undefined;
  copyAsPark?: () => void;
  forkActions?: ForkActions;
  road?: () => DownhillRoad | null;
  addRoad?: (fromSelection: boolean) => void;
  kiteFromSelection?: () => void;
  chaseFromSelection?: () => void;
}

/** Level-owned scenery has the same transactions as components. List selectors
 * keep hundreds of shoreline rings from creating thousands of input elements. */
export class EditorEnvironment {
  readonly element = document.createElement("details");
  private mines = new EditorMinefields();
  private forks = new EditorRailForks();
  private downhill = new EditorDownhill();
  private kite = new EditorKite();
  private chase = new EditorChase();
  private sandIndex = 0;
  private foamIndex = 0;
  private shoreIndex = 0;
  private structure = "";
  private headings = new Map<string, HTMLElement>();
  reveal(section: string): void {
    this.element.open = true;
    (this.headings.get(section) ?? this.element).scrollIntoView({ block: "start" });
  }
  private choices: { element: HTMLSelectElement | HTMLInputElement; get: () => string }[] = [];
  constructor(private hooks: EnvironmentHooks) {
    this.element.className = "ed-environment";
    this.render();
  }

  private structureKey(): string {
    const d = this.hooks.data();
    const goal = [courseGoal(d), ...goalOptions(d), canCopyAsPark(d), !!d.skatepark].join(",");
    return [
      d.railNavigation && JSON.stringify([d.components.length, d.railNavigation.railChoices?.map(g => g.paths)]),
      goal, this.chase.structureKey(d), this.kite.structureKey(d), this.downhill.structureKey(d), this.mines.structureKey(d),
      !!d.cameraRig, d.cameraAirLift !== undefined, !!d.trampolineCamera, !!d.verticalLoop, !!d.verticalLoop?.twist,
      !!d.lostBoard, !!this.hooks.riderFeet?.(), canUseArrivalPad(d), !!d.fallRecoveryDrop,
      d.components.some(c => c.t === "worldmap"), !!d.ocean, d.ocean?.shore?.length ?? 0,
      d.unitySand?.length ?? 0, d.shoreFoam?.length ?? 0, !!d.atmosphere, d.atmosphere?.fallbackSunColor === null,
      d.sky ?? "", !!d.jungleAtmosphere
    ].join(":");
  }

  sync(): void {
    if (this.structureKey() !== this.structure) this.render();
    else for (const choice of this.choices) choice.element.value = choice.get();
  }

  render(): void {
    this.structure = this.structureKey();
    const { data, number, focus, cameraFocus } = this.hooks;
    const d = data();
    this.element.replaceChildren();
    this.headings.clear();
    this.choices = [];
    const summary = document.createElement("summary");
    summary.textContent = "Traversal, hazards & environment";
    if (d.ocean || d.unitySand?.length || d.shoreFoam?.length)
      summary.textContent += ` · ${d.ocean ? 1 : 0} ocean · ${d.unitySand?.length ?? 0} sand · ${d.shoreFoam?.length ?? 0} foam`;
    this.element.append(summary);
    const jump = document.createElement("select");
    jump.className = "ed-select ed-jump";
    jump.setAttribute("aria-label","Jump to course settings");
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Jump to section…";
    jump.append(placeholder);
    jump.addEventListener("change", () => {
      if (jump.value) this.reveal(jump.value);
      jump.value = "";
      jump.blur();
    });
    this.element.append(jump);
    const heading = (text: string): void => {
      const h = document.createElement("div"); h.className = "ed-sect"; h.textContent = text;
      this.headings.set(text, h);
      const link = document.createElement("option");
      link.value = text;
      link.textContent = text[0] + text.slice(1).toLowerCase();
      jump.append(link);
      this.element.append(h);
    };
    const button = (text: string, action: () => void): void => {
      const b = document.createElement("button"); b.className = "ed-btn"; b.textContent = text;
      b.addEventListener("click", () => { action(); b.blur(); }); this.element.append(b);
    };
    const change = (action: () => void): void => { action(); this.hooks.commit(); this.render(); };
    const num = (label: string, get: () => number, set: (v: number) => void, step = 0.5): void => {
      this.element.append(number(label, get, set, step));
    };
    const choice = (label: string, values: readonly string[], current: () => string, set: (v: string) => void,
        names?: Record<string,string>): void => {
      const row = document.createElement("label"); row.className = "ed-row";
      const text = document.createElement("span"); text.textContent = label;
      const select = document.createElement("select"); select.setAttribute("aria-label", label);
      for (const v of values) { const o = document.createElement("option"); o.value = v; o.textContent = names?.[v] ?? v; select.append(o); }
      select.value = current(); this.choices.push({ element: select, get: current });
      select.addEventListener("change", () => change(() => set(select.value)));
      row.append(text, select); this.element.append(row);
    };
    const pointRows = (prefix: string, get: () => readonly number[], set: (p: Point) => void): void => {
      for (const [i, axis] of ["x", "y", "z"].entries())
        num(`${prefix} ${axis}`, () => get()[i], v => { const p = [...get()] as Point; p[i] = v; set(p); });
      button(`frame ${prefix}`, () => focus(get()));
      button(`${prefix} = camera focus`, () => change(() => set(cameraFocus())));
    };
    const list = (label: string, count: number, index: number, select: (i: number) => void, name?: (i: number) => string): void => {
      const input = document.createElement("select"); input.className = "ed-select";
      input.setAttribute("aria-label", label);
      for (let i = 0; i < count; i++) {
        const o = document.createElement("option"); o.value = String(i); o.textContent = name ? name(i) : `${label} ${i + 1}`; input.append(o);
      }
      input.value = String(index);
      input.addEventListener("change", () => { select(Number(input.value)); this.render(); });
      this.element.append(input);
    };

    heading("LEVEL BEHAVIOR");
    if (d.components.some(c => c.t === "worldmap")) {
      const note = document.createElement("div"); note.className = "ed-dim";
      note.textContent = "The campaign map uses the map HUD and navigation."; this.element.append(note);
    } else choice("collection HUD", ["standard", "bonus"], () => data().hudMode ?? "standard", v => {
      if (v === "bonus") data().hudMode = "bonus"; else delete data().hudMode;
    });
    for (const [key, label] of effectSwitches)
      choice(label, ["off", "on"], () => effects(data(), this.hooks.levelId?.())[key] ? "on" : "off",
        v => { data()[key] = v === "on"; });
    if (ordinaryCourse(d)) {
      heading("COURSE GOAL");
      choice("exit goal", goalOptions(d), () => courseGoal(data()), v => { setCourseGoal(data(), v); }, goalLabels);
      const hint = document.createElement("div");
      hint.className = "ed-dim";
      hint.textContent = goalHint(d);
      this.element.append(hint);
      if (this.hooks.copyAsPark && canCopyAsPark(d)) {
        button("Copy as skatepark", this.hooks.copyAsPark);
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = "Saves this course and opens a separate park. The park omits the trial clock and combo orb.";
        this.element.append(note);
      }
    }
    heading("TRAVERSAL");
    for (const [key, label] of traversalSwitches) {
      if (key === "startWarpPad" && !canUseArrivalPad(d)) continue;
      if (key === "startOnBoard" && d.lostBoard) continue;
      choice(label, ["off", "on"], () => courseSettings(data(), this.hooks.levelId?.())[key] ? "on" : "off",
        v => setTraversalSwitch(data(), key, v === "on", this.hooks.levelId?.()));
    }
    const gentle = document.createElement("div");
    gentle.className = "ed-dim";
    gentle.textContent = "Beginner rules give free retries and easier encounters. Trial clocks and the box gem are disabled.";
    this.element.append(gentle);
    num("ledge assist", () => data().ledgeAssist ?? 0, v => { data().ledgeAssist = Math.min(1, Math.max(0, v)); }, 0.05);
    if (!d.verticalLoop) choice("end void falls", ["off", "on"], () => data().fallRecoveryDrop ? "on" : "off", v => {
      if (v === "off") delete data().fallRecoveryDrop;
      else data().fallRecoveryDrop ??= 24;
    });
    if (!d.verticalLoop && d.fallRecoveryDrop) {
      num("fall limit (m)", () => data().fallRecoveryDrop ?? 24, v => {
        data().fallRecoveryDrop = Math.min(120, Math.max(8, v));
      }, 1);
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "End the fall after 8–120 m if the rider can no longer reach a landing.";
      this.element.append(note);
    }
    heading("FOLLOW CAMERA");
    const shot = (key: "cameraRig" | "holdJumpHeight" | "airLiftOverride" | "trampolineCamera", label: string) =>
      choice(label, ["off", "on"], () => courseCameraSettings(data())[key] ? "on" : "off",
        v => { editCourseCamera(data(), { [key]: v === "on" }); });
    const amount = (key: keyof typeof cameraNumbers) => {
      const [label,,,step] = cameraNumbers[key];
      num(label, () => courseCameraSettings(data())[key],
        v => { editCourseCamera(data(), { [key]: clampCamera(key, v) }); }, step);
    };
    shot("cameraRig", "custom framing");
    if (d.cameraRig) {
      for (const key of ["camDist","camHeight","camPitch","camFov"] as const) amount(key);
      shot("holdJumpHeight", "hold takeoff height");
    }
    amount("cameraLookAhead");
    shot("airLiftOverride", "custom jump follow");
    if (d.cameraAirLift !== undefined) amount("cameraAirLift");
    shot("trampolineCamera", "trampoline view");
    if (d.trampolineCamera) {
      amount("trampolineWeight");
      amount("trampolineSideTilt");
    }
    const cameraHelp = document.createElement("div");
    cameraHelp.className = "ed-dim";
    cameraHelp.textContent = "Look ahead follows a camera path. Jump follow rises with the rider. Trampolines can pull back farther on high launches.";
    this.element.append(cameraHelp);
    heading("VERTICAL WRAP");
    choice("repeat vertically", ["off", "on"], () => data().verticalLoop ? "on" : "off", v => {
      if (v === "off") delete data().verticalLoop;
      else data().verticalLoop ??= wrapForSpawn(data().spawn[1]);
    });
    if (d.verticalLoop) {
      const loop = () => data().verticalLoop!;
      const bound = (n: number) => Math.max(-10000, Math.min(10000, n));
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "Cross the top or bottom to enter the next copy. Keep both edges clear of solid ground. Normal fall limits pause while repeating.";
      this.element.append(note);
      num("wrap bottom y", () => loop().minY, v => { loop().minY = bound(v); });
      num("wrap height", () => loop().height, v => { loop().height = Math.max(32, Math.min(2048, v)); }, 1);
      choice("spring camera", ["off", "on"], () => loop().launchCamera ? "on" : "off", v => {
        if (v === "on") loop().launchCamera = true;
        else delete loop().launchCamera;
      });
      choice("rotate copies", ["off", "on"], () => loop().twist ? "on" : "off", v => {
        if (v === "off") delete loop().twist;
        else loop().twist ??= { degrees: 15, center: [bound(data().spawn[0]), bound(data().spawn[2])] };
      });
      if (d.verticalLoop.twist) {
        num("turn per copy °", () => loop().twist!.degrees, v => { loop().twist!.degrees = Math.max(-45, Math.min(45, v)); }, 1);
        for (const [i, axis] of ["x", "z"].entries())
          num("turn centre " + axis, () => loop().twist!.center[i], v => { loop().twist!.center[i] = bound(v); });
      }
    }
    heading("BOARD PICKUP");
    const placeBoard = () => change(() => {
      data().lostBoard = this.hooks.riderFeet?.() ?? cameraFocus();
    });
    const destination = this.hooks.riderFeet?.() ? "rider" : "focus";
    if (!d.lostBoard) button("add board at " + destination, placeBoard);
    else {
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "Start on foot. Pass through the light to unlock the board. Restart to test.";
      this.element.append(note);
      for (const [i, axis] of ["x", "y", "z"].entries()) {
        num("board " + axis, () => data().lostBoard?.[i] ?? 0, v => {
          const at = data().lostBoard;
          if (at) at[i] = v;
        }, .1);
      }
      button("move board to " + destination, placeBoard);
      button("focus board", () => { const at = data().lostBoard; if (at) focus(at); });
      button("remove board pickup", () => change(() => { delete data().lostBoard; }));
    }

    const colorRow = (name: string, get: () => string, set: (value: string) => void) => {
      const row = document.createElement("label"); row.className = "ed-row";
      const label = document.createElement("span"); label.textContent = name;
      const input = document.createElement("input"); input.type = "color";
      input.setAttribute("aria-label",name);
      input.value = get(); this.choices.push({element:input, get});
      input.addEventListener("change", () => {
        if (/^#[0-9a-fA-F]{6}$/.test(input.value) && input.value.toLowerCase() !== get())
          change(() => set(input.value));
        else input.value = get();
      });
      row.append(label,input); this.element.append(row);
    };
    const project: ProjectRows = {
      color: colorRow,
      data, heading, button, change, num, list, choice, focus,
      at: () => this.hooks.nearGround?.() ?? cameraFocus(),
      note: text => {
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = text;
        this.element.append(note);
      },
    };
    this.chase.render(project, this.hooks.chaseFromSelection);
    if (this.hooks.forkActions) this.forks.render(project, this.hooks.forkActions);
    if (!d.railNavigation || d.kiteTow) this.kite.render(project, this.hooks.kiteFromSelection);
    else {
      heading("KITE TOW");
      project.note("Unlink all rail forks before adding a kite.");
    }
    if (this.hooks.road && this.hooks.addRoad) {
      if (!d.railNavigation || d.downhill) this.downhill.render(project,this.hooks.road,this.hooks.addRoad);
      else {
        heading("DOWNHILL ROAD");
        project.note("Unlink all rail forks before adding a downhill road.");
      }
    }
    this.mines.render(project);

    heading("ATMOSPHERE");
    const resolved = () => resolveDataAtmosphere(data(), this.hooks.levelId?.());
    choice("atmosphere settings", ["level defaults", "custom"], () => data().atmosphere ? "custom" : "level defaults", value => {
      if (value === "custom") data().atmosphere = resolved(); else delete data().atmosphere;
    });
    const atmosphereNote = document.createElement("div"); atmosphereNote.className = "ed-dim";
    atmosphereNote.textContent = "Fog and draw distance apply in play; the editor keeps its clear inspection view. Custom values override sky and map lighting.";
    this.element.append(atmosphereNote);
    if (d.atmosphere) {
      const setAtmosphere = <K extends keyof CustomAtmosphereData>(key: K, value: CustomAtmosphereData[K]): void => {
        (data().atmosphere ??= {})[key] = value;
      };
      choice("backdrop", ["sky", "painted sky", "fog"], () => resolved().backdrop, value => setAtmosphere("backdrop", value as CustomAtmosphereData["backdrop"]));
      choice("scene fog", ["on", "off"], () => resolved().fogEnabled ? "on" : "off", value => setAtmosphere("fogEnabled", value === "on"));
      const color = (key: keyof typeof ATMOSPHERE_COLORS): void =>
        colorRow(ATMOSPHERE_COLORS[key],() => atmosphereColorHex(resolved()[key] as AtmosphereColor),
          value => setAtmosphere(key,value));
      const numeric = (key: keyof typeof ATMOSPHERE_NUMBERS): void => {
        const limits = ATMOSPHERE_NUMBERS[key];
        // Display round-off tails without changing the captured value. The
        // numeric editor compares against this same getter before committing.
        // (only a haze height can be left to the sky)
        const now = () => resolved()[key] ?? SKY_PRESETS[data().sky ?? "sunset"].hazeElevation ?? .26;
        num(limits.label, () => Number(now().toPrecision(12)), value => {
          let next = Math.min(limits.max, Math.max(limits.min, value));
          if (key === "fogNear") next = Math.min(next, resolved().fogFar - 0.01);
          if (key === "fogFar") next = Math.max(next, resolved().fogNear + 0.01);
          setAtmosphere(key, next);
        }, limits.step);
      };
      numeric("fogNear"); numeric("fogFar"); color("fogColor"); numeric("drawDistance"); numeric("hazeElevation");
      color("ambientSky"); color("ambientGround"); numeric("ambientIntensity");
      color("sunColor"); numeric("sunIntensity"); color("fillColor"); numeric("fillIntensity"); numeric("shadowStrength");
      heading("FALLBACK SKY");
      const fallbackNote = document.createElement("div"); fallbackNote.className = "ed-dim";
      fallbackNote.textContent = "These colors and sun settings are used only when the painted sky is unavailable.";
      this.element.append(fallbackNote);
      color("fallbackTop"); color("fallbackBottom"); color("fallbackFog");
      choice("fallback stars", ["off", "on"], () => resolved().fallbackStars ? "on" : "off", value => setAtmosphere("fallbackStars", value === "on"));
      choice("fallback sun", ["off", "on"], () => resolved().fallbackSunColor === null ? "off" : "on", value => setAtmosphere("fallbackSunColor", value === "off" ? null : "#fffdf2"));
      if (resolved().fallbackSunColor !== null) {
        color("fallbackSunColor"); numeric("fallbackSunU"); numeric("fallbackSunV");
      }
    }

    heading("OCEAN");
    if (d.components.some(c => c.t === "worldmap")) {
      const note = document.createElement("div"); note.className = "ed-dim";
      note.textContent = "The campaign map owns its ocean. Move the map component to move them together.";
      this.element.append(note);
    } else if (d.ocean) {
      const ocean = () => data().ocean!;
      pointRows("ocean", () => ocean().p, p => { ocean().p = p; });
      num("ocean length", () => ocean().length, v => {
        const length = Math.max(1, v), ratio = length / ocean().length;
        if (ocean().shore) ocean().shore = ocean().shore!.map(([x,z,nx,nz]) => [x * ratio,z * ratio,nx,nz]);
        ocean().length = length;
      });
      num("ocean width", () => ocean().width, v => { ocean().width = Math.max(1, v); });
      num("ocean yaw °", () => ocean().yaw ?? 0, v => { ocean().yaw = v; }, 15);
      num("shore overlap", () => ocean().overlap ?? 6, v => { ocean().overlap = Math.max(0, v); });
      num("length segments", () => ocean().longitudinalSegments ?? 128, v => { ocean().longitudinalSegments = Math.max(1, Math.round(v)); }, 1);
      num("width segments", () => ocean().lateralSegments ?? 128, v => { ocean().lateralSegments = Math.max(1, Math.round(v)); }, 1);
      choice("seaward side", ["left", "right"], () => ocean().seaward === -1 ? "left" : "right", v => {
        const next = v === "left" ? -1 : 1;
        if (next !== ocean().seaward && ocean().shore)
          ocean().shore = ocean().shore!.map(([x,z,nx,nz]) => [x,z,-nx,-nz]);
        ocean().seaward = next;
      });
      choice("wave coordinates", ["three", "unity"], () => ocean().sourceCoordinates ?? "three", v => { ocean().sourceCoordinates = v as "three" | "unity"; });
      choice("extend coast tails", ["off", "on"], () => ocean().extendTails ? "on" : "off", v => { ocean().extendTails = v === "on"; });
      if (ocean().shore) {
        const shore = () => ocean().shore!;
        this.shoreIndex = Math.min(this.shoreIndex, shore().length - 1);
        const index = document.createElement("input"); index.type = "number"; index.min = "1";
        index.max = String(shore().length); index.step = "1"; index.value = String(this.shoreIndex + 1);
        index.setAttribute("aria-label", "shore node");
        const indexRow = document.createElement("label"); indexRow.className = "ed-row";
        const label = document.createElement("span"); label.textContent = `shore node / ${shore().length}`;
        indexRow.append(label, index); this.element.append(indexRow);
        index.addEventListener("change", () => {
          this.shoreIndex = Math.min(shore().length - 1, Math.max(0, Math.round(Number(index.value) || 1) - 1)); this.render();
        });
        const knot = () => shore()[this.shoreIndex];
        num("shore local x", () => knot()[0], v => { knot()[0] = v; });
        num("shore local z", () => knot()[1], v => { knot()[1] = v; });
        num("shore normal °", () => Math.atan2(knot()[3], knot()[2]) * 180 / Math.PI, v => {
          const a = v * Math.PI / 180; knot()[2] = Math.cos(a); knot()[3] = Math.sin(a);
        }, 15);
        button("insert shore node", () => change(() => {
          const i = Math.min(this.shoreIndex, shore().length - 2), a = shore()[i], b = shore()[i + 1];
          const nx = a[2] + b[2], nz = a[3] + b[3], length = Math.hypot(nx,nz);
          shore().splice(i + 1, 0, [(a[0]+b[0])/2,(a[1]+b[1])/2,length > .001 ? nx/length : a[2],length > .001 ? nz/length : a[3]]);
          this.shoreIndex = i + 1;
        }));
        if (shore().length > 2) button("remove shore node", () => change(() => { shore().splice(this.shoreIndex,1); }));
        button("frame shore node", () => {
          const [x, z] = knot(), yaw = (ocean().yaw ?? 0) * Math.PI / 180;
          focus([ocean().p[0] + x * Math.cos(yaw) + z * Math.sin(yaw), ocean().p[1],
            ocean().p[2] - x * Math.sin(yaw) + z * Math.cos(yaw)]);
        });
        const a = shore()[0], b = shore()[shore().length - 1];
        // A straight ocean is at least one metre long in the interchange
        // contract; leave short/closed coasts editable as nodes.
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1)
          button("use straight shoreline", () => change(() => { straightenOceanShoreline(ocean()); }));
        else {
          const note = document.createElement("div"); note.className = "ed-dim";
          note.textContent = "Separate the first and last nodes by at least 1 m to use a straight shoreline.";
          this.element.append(note);
        }
      } else button("edit shoreline nodes", () => change(() => { editOceanShoreline(ocean()); }));
      button("remove ocean", () => change(() => { delete data().ocean; }));
    } else button("add ocean at focus", () => change(() => {
      data().ocean = { geometryVersion: 2, p: cameraFocus(), length: 100, width: 80, seaward: 1, sourceCoordinates: "three" };
    }));

    heading("SAND PATCHES");
    const sandCount = d.unitySand?.length ?? 0;
    if (sandCount) {
      this.sandIndex = Math.min(this.sandIndex, sandCount - 1);
      list("sand patch", sandCount, this.sandIndex, i => { this.sandIndex = i; });
      const sand = () => data().unitySand![this.sandIndex];
      pointRows("sand", () => sand().p, p => { sand().p = p; });
      for (const [i, label] of ["width", "height", "depth"].entries())
        num(`sand ${label}`, () => sand().s[i], v => { sand().s[i] = Math.max(0.1, v); });
      num("sand yaw °", () => sand().yaw ?? 0, v => { sand().yaw = v; }, 15);
      button("remove sand patch", () => change(() => {
        data().unitySand!.splice(this.sandIndex, 1); if (!data().unitySand!.length) delete data().unitySand;
      }));
    }
    button("add sand at focus", () => change(() => {
      (data().unitySand ??= []).push({ p: cameraFocus(), s: [12, 1, 12] });
      this.sandIndex = data().unitySand!.length - 1;
    }));

    heading("SHORE FOAM");
    const foamCount = d.shoreFoam?.length ?? 0;
    if (foamCount) {
      this.foamIndex = Math.min(this.foamIndex, foamCount - 1);
      list("foam ring", foamCount, this.foamIndex, i => { this.foamIndex = i; });
      const foam = () => data().shoreFoam![this.foamIndex];
      pointRows("foam", () => foam().center, p => { foam().center = p; });
      for (const [i, label] of ["half width", "half length"].entries())
        num(`foam ${label}`, () => foam().axes[i], v => { const a: [number, number] = [...foam().axes]; a[i] = Math.max(0.1, v); foam().axes = a; });
      num("foam yaw °", () => -Math.atan2(foam().right[2], foam().right[0]) * 180 / Math.PI, v => {
        const a = v * Math.PI / 180;
        foam().right = [Math.cos(a), 0, -Math.sin(a)]; foam().forward = [Math.sin(a), 0, Math.cos(a)];
      }, 15);
      num("foam phase", () => foam().phase, v => { foam().phase = v; }, 0.1);
      button("remove foam ring", () => change(() => {
        data().shoreFoam!.splice(this.foamIndex, 1); if (!data().shoreFoam!.length) delete data().shoreFoam;
      }));
    }
    button("add foam at focus", () => change(() => {
      (data().shoreFoam ??= []).push({ center: cameraFocus(), axes: [8, 12], right: [1, 0, 0], forward: [0, 0, 1], phase: 0 });
      this.foamIndex = data().shoreFoam!.length - 1;
    }));
  }
}
