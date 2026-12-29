import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CONST } from '../tuning';
import { fit, LOST, nudged, place, readLoose, still, type Fitted, type Loose, type Nudge, type Placed } from './tideFit';
import { archive, bindFile, bindName, measured, portraits, skinFile, together } from './tideHandoff';
import { rigPlan, tideGrey, type RigSpec } from './tideProxy';
import { GROM_SHEETS, KING_SHEETS, ReviewFight, SAYS, THING_SHEETS } from './tideReviewScenes';
import { PARTS, ReviewStage, VIEWS, whose, type Overlay, type PageShot, type PartName, type View } from './tideReviewStage';
import { handoff, LIMIT, role } from './tideRigNotes';
import { fitSkin, greyBody, readSkin, TIDE_SKINS, type SkinReport } from './tideSkin';
import { strain, type Moment } from './tideStrain';
import { shellOf } from './tideSurface';

// THE REVIEW PAGE (tools/king-tide/rig-review.html): every rig of King Tide's fight as it is bound and in all it does; its bind pose and its pictures to take out;
// and a model to put on it, with bones or without, worn at once by the same road the game takes. It is worked from its panels, from its address, and from
// tools/king-tide/shoot.mjs by way of `window.__tide`. What is seen is in tideReviewStage.ts.

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T, pick = (id: string): HTMLSelectElement => $<HTMLSelectElement>(id),
  tick = (id: string): HTMLInputElement => $<HTMLInputElement>(id), dt = CONST.fixedStep;
const stage = new ReviewStage($<HTMLCanvasElement>('view-canvas'), $('labels')), query = new URLSearchParams(location.search),
  num = (k: string): number | undefined => query.has(k) && Number.isFinite(Number(query.get(k))) ? Number(query.get(k)) : undefined;
/** Somebody else says what is to be seen (shoot.mjs): the panels keep out of it until they are touched. */
let driven = query.has('part');

interface Rig { readonly spec: RigSpec; readonly part: PartName }
let rigs: Rig[] = [], mine: Rig | null = null, chain: string[] = [], playing = false, last = 0, left = 0, busy = false;
/** The act a rig is best seen in, where it is not the first. */
const SHOWN: Readonly<Record<string, string>> = { staff: 'slamUp', heap: 'wake', band: 'crowned', hat_urchin: 'crouch', stool: 'struck', throne_log: 'spunOut', coconut: 'coconut' };
const GROUPS: Readonly<Record<string, string>> = { king: 'The king, and what is his', grom: 'His groms', props: 'What is stood on and thrown' };

const told = (what: string, stays = true): void => { const note = $('note'); note.textContent = what; note.hidden = !what; if (what && !stays) setTimeout(() => { if (note.textContent === what) note.hidden = true; }, 2600); };
const wrong = (error: unknown): string => {
  const said = String(error instanceof Error ? error.message : error);
  return /draco/i.test(said) ? 'It is packed with Draco: export it without.' : /ktx2/i.test(said) ? 'Its pictures are KTX2: export them as PNG or JPEG.'
    : /JSON|unexpected token/i.test(said) ? 'It is not a GLB, or a broken one.' : said;
};
const breath = (): Promise<void> => new Promise(done => requestAnimationFrame(() => setTimeout(done, 0)));
/** At work on a model: neither another one nor another rig is taken on till that is done. */
const works = (on: boolean): void => { busy = on; $('model').setAttribute('aria-busy', String(on)); $('model').inert = pick('rig').disabled = on; };
const save = (name: string, data: Blob): void => { const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(data); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
const line = (id: string): string => `${id}: 'enemies/king-tide/${id}.glb',`;

// ---- what is looked at

const sheets = (part: PartName): Readonly<Record<string, unknown>> => part === 'grom' ? GROM_SHEETS : part === 'props' ? THING_SHEETS : KING_SHEETS;
/** With everything there is round it, or by itself. */
const parts = (r: Rig): string => !tick('scenery').checked ? r.part : r.part === 'king' ? Object.keys(PARTS).join() : r.part === 'grom' ? 'grom,props,sea,marks,fx' : 'props,sea,marks,fx';
const asked = (): PageShot => {
  const view = pick('view').value as View, r = mine!;
  return { part: tick('bind').checked ? r.part : parts(r), act: pick('act').value, then: chain, view, bind: tick('bind').checked, rig: r.spec.id, on: view === 'game' ? undefined : r.spec.id,
    only: r.spec.id === 'hat_urchin' ? 'urchin' : 'grom',
    span: num('span'), count: num('count'), yaw: num('yaw'), round: num('round'), crown: num('crown'), side: num('side') === -1 ? -1 : 1, far: num('far'), fov: num('fov'),
    // (a log among logs is seen from above, or not at all)
    down: num('down') ?? (r.part === 'props' && view === 'close' ? 36 : undefined) };
};
async function go(t = 0, run = playing): Promise<void> {
  if (!mine) return; driven = false; stage.free = true; let said = ''; try { said = await stage.set({ ...asked(), t }); } catch (error) { said = wrong(error); } if (said === 'overtaken') return;
  told(said); plays(run && !tick('bind').checked); card(); clock();
}
function plays(on: boolean): void { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; last = performance.now(); left = 0; }
const clock = (): void => {
  const { fight, shot } = stage; $('clock').textContent = shot.bind ? 'bound' : `${fight.t.toFixed(2)} s`; const when = tick('when'); when.disabled = !!shot.bind; when.max = String(fight.length + .8);
  if (document.activeElement !== when || playing) when.value = String(Math.max(0, fight.t));
};
function card(): void {
  if (!mine) return; const { spec } = mine, { size, triangles } = measured(spec), guest = guests.get(spec.id); $('name').textContent = spec.name;
  $('facts').textContent = `${size.x.toFixed(2)} wide · ${size.y.toFixed(2)} high · ${size.z.toFixed(2)} deep (m) · ${guest?.worn ? guest.name : `grey, ${triangles.toLocaleString('en-US')} triangles`}`;
}

function about(): void {
  const { spec } = mine!, n = handoff(spec.id), count = (k: string): number => spec.joints.filter(j => role(j) === k).length, list = $('about'),
    many = (k: number, one: string, more = `${one}s`): string => k ? `${k} ${k === 1 ? one : more}` : '',
    rows: [string, string][] = [['Triangles', `${n.budget.toLocaleString('en-US')} is what to ask for; ${LIMIT.toLocaleString('en-US')} at the most`],
      ['Joints', [many(count('bone') + 1, 'bone'), many(count('leaf'), 'leaf', 'leaves'), many(count('socket'), 'socket')].filter(Boolean).join(', ')], ['Squashes', n.squash], ['Holds', n.holds],
      ['Seen', n.seen + (n.many > 1 ? ` Up to ${n.many} at once.` : '')]];
  if (n.own.length) rows.push(['By themselves', `${[...new Set(n.own.map(j => said(j).replace(/^(left|right) /, '')))].join(', ')}: they move only if they are separate things.`]);
  if (n.apart) rows.push(['Goes to pieces', n.apart.length ? 'A model of one piece is cut up for it; the raw faces inside are ours.' : 'Every thing on it falls by itself: model them apart.']);
  list.replaceChildren(...rows.flatMap(([a, b]) => { const term = document.createElement('dt'), dd = document.createElement('dd'); term.textContent = a; dd.textContent = b; return [term, dd]; }));
}
function acts(want?: string | null): void {
  const names = Object.keys(sheets(mine!.part)), says = SAYS[mine!.part as 'king'], own = SHOWN[mine!.spec.id] ?? (names.includes('idle') ? 'idle' : names[0]);
  pick('act').replaceChildren(...names.map(n => new Option(`${n} · ${says[n] ?? ''}`, n))); pick('act').value = want && names.includes(want) ? want : own; chain = []; links();
}
function links(): void {
  const box = $('chain'); box.hidden = !chain.length;
  box.replaceChildren(document.createTextNode(`${pick('act').value} →`), ...chain.map((name, i) => {
    const b = document.createElement('button'); b.textContent = name; b.title = 'Take it out of the row'; b.onclick = () => { chain.splice(i, 1); links(); void go(0, true); }; return b;
  }));
}
async function choose(id: string, act?: string | null): Promise<void> {
  mine = rigs.find(r => r.spec.id === id) ?? rigs[0]; pick('rig').value = mine.spec.id; about(); acts(act); guestShown(); await go(num('t') ?? 0, num('t') === undefined);
}

/** A joint's name as one would say it. */
const said = (id: string): string => {
  const side = /_l(_|$)/.test(id) ? 'left ' : /_r(_|$)/.test(id) ? 'right ' : '';
  return side
    + id.replace(/_(l|r)(?=_|$)|_vol|_twist|_\d+/g, '').replace(/squint/, 'lower lid').replace(/upperarm/, 'upper arm').replace(/lowerarm/, 'forearm').replace(/^chunk.*/, 'a wedge').replace(/^floats.*/, 'floats').replace(/_/g, ' ');
};

// ---- a model that is put on

/** One on its way on to a rig, or worn by it. */
interface Guest {
  readonly name: string; readonly gltf: GLTF;
  /** Without bones: what it is, where it was found to lie, how it has been helped, and what was made of it. */
  readonly loose: Loose | null; placed: Placed | null; nudge: Nudge; fitted: Fitted | null; bend: boolean; eyes: boolean;
  /** The file the game takes, and where the page keeps it. */ bytes: ArrayBuffer | null; url: string; worn: boolean;
  /** What is to be said of it. */ lines: Line[];
}
interface Line { readonly kind: '' | 'odd' | 'bad'; readonly text: string; /** Something that can be done about it, or looked at. */ readonly go?: { readonly name: string; readonly run: () => void } }
const guests = new Map<string, Guest>(), moments = new Map<string, readonly Moment[]>();

/** To where a model is spoken of, beside the picture; on a small screen that is under it, and nothing is moved about. */
const look = (): void => { if (innerWidth > 820) $('drop').scrollIntoView({ block: 'start' }); };
/** The parts a rig is seen in. */
const within = (r: Rig): PartName[] => r.spec.id === 'band' ? ['king', 'grom'] : [r.part];
async function bring(name: string, bytes: ArrayBuffer, asLoose = false): Promise<void> {
  if (!mine || busy) return; works(true); const { spec } = mine; ($('model').parentElement as HTMLDetailsElement).open = true; look(); if (guests.get(spec.id)?.worn) await stage.remake(within(mine));
  off(spec.id); report([{ kind: '', text: `Reading ${name} …` }]); await breath();
  try {
    const gltf = await readSkin(bytes.slice(0)), tried = fitSkin(rigPlan(spec), gltf); for (const m of tried.meshes) m.geometry.dispose();
    const { report: r } = tried, foreign = !r.ok && r.errors.every(e => /no skinned mesh|only \d+ of its joints/.test(e));
    if (!foreign && !asLoose) {
      const guest: Guest = { name, gltf, loose: null, placed: null, nudge: still(), fitted: null, bytes, url: '', worn: false, bend: false, eyes: false,
        lines: [...size(gltf, r.triangles, spec), ...tries(name, bytes, gltf, r)] };
      guests.set(spec.id, guest);
      if (r.ok) { guest.lines.unshift({ kind: '', text: 'It is rigged to these joints, and fits: the game takes it as it is.' }); await wear(guest); }
    } else {
      const loose = readLoose(gltf), triangles = loose.F.length / 3,
        guest: Guest = { name, gltf, loose, placed: null, nudge: still(), fitted: null, bytes: null, url: '', worn: false, bend: true, eyes: false, lines: size(gltf, triangles, spec) };
      guests.set(spec.id, guest);
      if (triangles <= LIMIT) { report([...guest.lines, { kind: '', text: 'Finding its place …' }]); await breath(); guest.placed = place(spec, loose); await dress(guest); }
    }
  } catch (error) { off(spec.id); guestShown(); report([{ kind: 'bad', text: `${name}: ${wrong(error)}` }]); look(); await go(0, true); works(false); return; }
  guestShown(); look(); if (!guests.get(spec.id)?.worn) await go(0, playing); works(false);
}
/** What came of trying one with bones on, said shortly. */
function tries(name: string, bytes: ArrayBuffer, gltf: GLTF, r: SkinReport): Line[] {
  const names = new Set<string>(), out: Line[] = []; gltf.scene.traverse(o => { if ((o as THREE.Bone).isBone) names.add(o.name); });
  const knows = (x: Rig): number => x.spec.joints.filter(j => names.has(j.id)).length, best = rigs.reduce((a, b) => knows(b) > knows(a) ? b : a, mine!);
  if (best !== mine) return [{ kind: 'bad', text: `Its joints are those of another rig: ${best.spec.name}. Choose that one, and give it this file again.`, go: { name: 'Go to it', run: () => { void choose(best.spec.id); } } }];
  const strange = r.warnings.filter(w => /is not one of ours/.test(w)); for (const text of r.errors) if (!/triangles/.test(text)) out.push({ kind: 'bad', text });
  for (const text of r.warnings) if (!strange.includes(text)) out.push({ kind: 'odd', text });
  if (strange.length) out.push({ kind: 'odd',
    text: `${r.extra.length} of its joints are not of this rig: each rides on whichever of ours it hangs from (${r.extra.slice(0, 4).join(', ')}${r.extra.length > 4 ? ' …' : ''}).` });
  if (!r.ok && r.triangles <= LIMIT) out.push({ kind: 'odd', text: 'Put that right where it was made. Or leave its bones out of it, and have it fitted here:',
    go: { name: 'Fit it without them', run: () => { void bring(name, bytes, true); } } });
  return out;
}
/** How much of it there is. */
function size(gltf: GLTF, triangles: number, spec: RigSpec): Line[] {
  const { budget } = handoff(spec.id), n = triangles.toLocaleString('en-US'),
    out: Line[] = [
      triangles > LIMIT ? { kind: 'bad', text: `${n} triangles: ${LIMIT.toLocaleString('en-US')} is the most the game takes. Make it again and ask for ${budget.toLocaleString('en-US')}.` }
        : triangles > budget * 1.25 ? { kind: 'odd', text: `${n} triangles: more than it is worth. ${budget.toLocaleString('en-US')} would do.` }
        : { kind: '', text: `${n} triangles of at most ${LIMIT.toLocaleString('en-US')}.` }],
    pictures = new Set<THREE.Texture>();
  gltf.scene.traverse(o => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const t of Object.values(m)) if (t instanceof THREE.Texture) pictures.add(t); });
  const sizes = [...pictures].map(t => t.image as { width: number; height: number }).filter(Boolean), most = Math.max(0, ...sizes.map(i => Math.max(i.width, i.height)));
  if (!sizes.length) out.push({ kind: 'odd', text: 'There is no picture on it: only what colour it has in its material or its points.' });
  else out.push({ kind: most > 2048 ? 'odd' : '',
    text: `${sizes.length === 1 ? 'One picture' : `${sizes.length} pictures`}, ${sizes[0].width} × ${sizes[0].height}${most > 2048 ? ': 2048 is as much as anybody will ever see of it' : ''}.` });
  return out;
}

/** Gives it its weights, and puts it on. */
async function dress(guest: Guest): Promise<void> {
  const { spec, part } = mine!, { loose, placed } = guest; if (!loose || !placed) return;
  const base = size(guest.gltf, loose.F.length / 3, spec), steps = (text: string): Promise<void> => { report([...base, { kind: '', text }]); return breath(); };
  const limbs = rigPlan(spec).limbs.length > 0; if (limbs && !moments.has(spec.id)) { await steps('Going through the acts once, to see what it will have to bear …'); moments.set(spec.id, await rehearse(spec, part)); }
  await steps('Giving it weights …'); const moved = Object.values(guest.nudge).some((v, i) => v !== (i ? 0 : 1)), seen = moments.get(spec.id), at = nudged(spec, placed.matrix, guest.nudge);
  guest.fitted = fit(spec, loose, at, { bend: guest.bend, fixed: moved || placed.miss > LOST, eyes: guest.eyes, moments: seen, colour: guest.eyes ? await painted(guest.gltf) : undefined });
  guest.bytes = skinFile(spec, guest.fitted, guest.gltf); guest.lines = [...base, ...findings(guest, spec, seen)]; await wear(guest);
}
function findings(guest: Guest, spec: RigSpec, seen?: readonly Moment[]): Line[] {
  const { report: r, sheets: [skin] } = guest.fitted!, { placed } = guest, cm = (m: number): string => m < .1 ? `${(m * 100).toFixed(1)} cm` : `${m.toFixed(2)} m`,
    percent = (k: number): string => `${(k * 100).toFixed(k < .1 ? 1 : 0)} %`, first = (text: string): string => text.replace(/^./, c => c.toUpperCase()), out: Line[] = r.warnings.map(text => ({ kind: 'odd', text }));
  if (placed!.miss > LOST) out.push({ kind: 'bad', text: 'It lies on hardly any of the grey body. Is it a model of this rig? Turn it by hand, then let it settle.' });
  else if (placed!.unsure) out.push({ kind: 'odd', text: 'It would lie nearly as well turned another way: look whether this is its front.' });
  const held = r.held.filter(h => h.off > 4 || Math.abs(h.longer) > .04), longer = (k: number): string => Math.abs(k) > .04 ? ` and ${percent(Math.abs(k))} ${k > 0 ? 'longer' : 'shorter'}` : '';
  if (held.length) out.push({ kind: held.some(h => h.off > 45) ? 'odd' : '',
    text: first(`${held.map(h => `${h.name} ${h.off.toFixed(0)}° off${longer(h.longer)}`).join(', ')}: ${guest.bend ? 'bent into place' : 'left as it is'}.`) });
  const where = [...new Set(r.far.map(f => said(f.joint)))].slice(0, 2).join(' and the ');
  out.push({ kind: r.astray > .04 ? 'odd' : '',
    text: `Half of it lies within ${cm(r.middle)} of the grey body, and nearly all within ${cm(r.most)}.${r.astray > .01 ? ` ${percent(r.astray)} stands well off it, mostly at the ${where}.` : ''}` });
  if (r.things > 1) out.push({ kind: '', text: `${r.things} things that do not touch${r.stiff ? `; ${r.stiff} small ones keep their shape` : ''}.` });
  if (r.cut) out.push({ kind: '',
    text: handoff(spec.id).apart!.length ? `Cut into the pieces it breaks into, which makes ${r.triangles.toLocaleString('en-US')} triangles of it. The raw faces inside are ours.`
      : 'Each triangle goes with the thing that is nearest to it.' });
  const face = r.still.filter(j => /^(eye|lid|squint)/.test(j)), rest = [...new Set(r.still.filter(j => !face.includes(j)).map(j => said(j).replace(/^(left|right) /, '')))];
  if (!guest.eyes && face.some(j => /^eye/.test(j))) out.push({ kind: 'odd', text: 'Its eyes are of one piece with its head, and will neither look nor blink. Model eyes and lids as things of their own; or',
    go: { name: 'put ours in', run: () => { void refit(guest, () => { guest.eyes = true; }); } } });
  else if (!guest.eyes && face.some(j => /^lid/.test(j))) out.push({ kind: 'odd', text: 'It has eyes of its own, and no lids to shut over them.' });
  if (rest.length) out.push({ kind: '', text: `Of one piece with what is behind it, and so it does not swing: ${rest.join(', ')}.` });
  if (seen) {
    const tears = strain(spec, skin, seen, shellOf(spec).size).tears.filter(t => t.edges > 2).slice(0, 3);
    for (const tear of tears) out.push({ kind: 'odd', text: `Drawn out to ${tear.times.toFixed(0)} times its length between ${said(tear.between[0])} and ${said(tear.between[1])}, in ${tear.act}.`,
      go: { name: 'Show me', run: () => {
        tick('bind').checked = false; chain = []; pick('act').value = tear.act; links(); if (pick('view').value === 'game') pick('view').value = 'close'; void go(tear.t, false);
      } } });
    if (tears.some(t => t.between.some(j => /arm|elbow/.test(j)))) out.push({ kind: 'odd',
      text: 'Under the arms that is because they lay on the body when it was made. From the pictures with the arms up it comes out better.' });
  }
  return out;
}
/** What a rig does in every act, a few moments of each. */
async function rehearse(spec: RigSpec, name: PartName): Promise<Moment[]> {
  const { part } = await stage.load(name), out: Moment[] = []; if (!part) return out;
  for (const act of Object.keys(sheets(name))) {
    const fight = new ReviewFight({ part: name, act, only: spec.id === 'hat_urchin' ? 'urchin' : 'grom' }), at = [.02, .3, .6, .95].map(u => u * fight.length); part.cut(fight.scene); let mesh: THREE.SkinnedMesh | null = null;
    for (let k = 0; k < at.length;) {
      fight.step(dt); part.update(dt, fight.scene); if (fight.t < at[k]) continue; k++; part.present(1, fight.scene); part.root.updateMatrixWorld(true);
      if (!mesh) part.root.traverseVisible(o => { if (!mesh && (o.name === `${spec.id}_proxy` || o.name === `${spec.id}_skin`)) mesh = o as THREE.SkinnedMesh; }); if (!mesh) continue;
      const { skeleton } = mesh as THREE.SkinnedMesh; skeleton.update(); out.push({ name: act, t: fight.t, moves: skeleton.boneMatrices!.slice(0, skeleton.bones.length * 16) });
    }
  }
  return out;
}

/** What colour the model has at a place on one of its pictures. */
async function painted(gltf: GLTF): Promise<NonNullable<Parameters<typeof fit>[3]>['colour']> {
  const count = (gltf.parser.json as { materials?: unknown[] }).materials?.length ?? 0, sheets: { data: Uint8ClampedArray | null; tint: THREE.Color }[] = [], n = 256;
  for (let i = 0; i < count; i++) {
    const m = await gltf.parser.getDependency('material', i) as THREE.MeshStandardMaterial, canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!;
    canvas.width = canvas.height = n; if (m.map?.image) c.drawImage(m.map.image as CanvasImageSource, 0, 0, n, n);
    sheets.push({ data: m.map?.image ? c.getImageData(0, 0, n, n).data : null, tint: m.color ?? new THREE.Color(1, 1, 1) });
  }
  return (material, u, v, out) => {
    const s = sheets[material]; if (!s) return false; out.setRGB(1, 1, 1);
    if (s.data) {
      const at = (Math.floor((v - Math.floor(v)) * n) * n + Math.floor((u - Math.floor(u)) * n)) * 4; out.setRGB(s.data[at] / 255, s.data[at + 1] / 255, s.data[at + 2] / 255, THREE.SRGBColorSpace);
    }
    out.multiply(s.tint); return true;
  };
}

/** On to the rig by the same road the game takes: a line in the table, and everything that wears it made anew. */
async function wear(guest: Guest): Promise<void> {
  const { spec } = mine!; if (guest.url) URL.revokeObjectURL(guest.url); guest.url = URL.createObjectURL(new Blob([guest.bytes!], { type: 'model/gltf-binary' })); TIDE_SKINS[spec.id] = guest.url; guest.worn = true;
  await stage.remake(within(mine!)); trial(guest); await go(tick('bind').checked ? 0 : Math.max(0, stage.fight.t), playing || !tick('bind').checked);
}
function off(id: string): void { const g = guests.get(id); if (!g) return; guests.delete(id); if (g.url) URL.revokeObjectURL(g.url); delete TIDE_SKINS[id]; g.loose?.surface.dispose(); trial(undefined); }

/** The model as it lies now, with our grey body to be seen through it: as it came while it is moved, as it was bent once it has been fitted. */
let trialled: THREE.Object3D | null = null;
function trial(guest: Guest | undefined, raw = false): void {
  if (trialled) trialled.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const k of [m.material].flat()) k.dispose(); } }); trialled = null;
  if (!guest?.loose || !guest.placed || !mine) { stage.try(null); return; }
  const { spec } = mine, group = new THREE.Group(), { loose, fitted } = guest, parser = guest.gltf.parser,
    made = (P: Float32Array, N: Float32Array, F: Uint32Array, more: Loose['more'], runs: Loose['runs'], ours: boolean, skin?: { J: Uint16Array; W: Float32Array }): void => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(F, 1));
    for (const e of more) g.setAttribute(e.name, new THREE.BufferAttribute(e.data, e.size));
    if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(skin.J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(skin.W, 4)); }
    const colours = pick('overlay').value === 'weights' && skin, shape = colours ? whose(g) : g,
      paint = runs.map((r, i) => {
        shape.addGroup(r.from, r.to - r.from, i); const m = new THREE.MeshLambertMaterial({ vertexColors: ours || !!colours || more.some(e => e.name === 'color') });
        if (!ours && !colours && r.material >= 0) void (parser.getDependency('material', r.material) as Promise<THREE.MeshStandardMaterial>).then(from => {
          m.map = from.map; if (from.color) m.color.copy(from.color); m.side = from.side; m.needsUpdate = true; stage.draw();
        });
        return m;
      });
    const mesh = new THREE.Mesh(shape, paint); mesh.castShadow = mesh.receiveShadow = true; if (raw) mesh.applyMatrix4(nudged(spec, guest.placed!.matrix, guest.nudge)); group.add(mesh);
  };
  if (raw || !fitted) made(loose.P, loose.N, loose.F, loose.more, loose.runs, false); else for (const s of fitted.sheets) made(s.P, s.N, s.F, s.more, s.runs, s.ours, s);
  if (tick('ghost').checked && pick('overlay').value !== 'weights') {
    const grey = tideGrey(new THREE.Vector4(.3, .95, .8, .75)); grey.transparent = true; grey.opacity = .3; grey.depthWrite = false; const ghost = new THREE.Mesh(greyBody(spec).geometry(), grey);
    ghost.renderOrder = 5; group.add(ghost);
  }
  trialled = group; stage.try(group);
}

// ---- its panel

function report(lines: readonly Line[]): void {
  $('report').replaceChildren(...lines.map(l => {
    const li = document.createElement('li'); li.className = l.kind; li.textContent = l.text;
    if (l.go) { const b = document.createElement('button'); b.textContent = l.go.name; b.onclick = l.go.run; li.append(' ', b); } return li;
  }));
}
const STEER: readonly (readonly [keyof Nudge, string, number, number, number, (v: number) => string])[] = [['size', 'Size', .7, 1.4, .005, v => `× ${v.toFixed(2)}`],
  ['turn', 'Turn', -180, 180, 1, v => `${v.toFixed(0)}°`], ['tilt', 'Tilt', -180, 180, 1, v => `${v.toFixed(0)}°`], ['roll', 'Roll', -180, 180, 1, v => `${v.toFixed(0)}°`],
  ['side', 'To its left', -1, 1, .005, v => `${v.toFixed(2)} m`], ['up', 'Up', -1, 1, .005, v => `${v.toFixed(2)} m`], ['front', 'Forward', -1, 1, .005, v => `${v.toFixed(2)} m`]];
function guestShown(): void {
  const spec = mine!.spec, g = guests.get(spec.id), n = handoff(spec.id); trial(g); $('fit').hidden = !g?.loose || !g.placed; $('done').hidden = !g?.worn; $('off').hidden = !g; $('save').hidden = !g?.loose; report(g?.lines ?? []);
  $('hint').textContent = g ? `${g.name}. Another one takes its place.`
    : `Or drop it anywhere on the page. With bones of these names it is tried on, without any it is fitted. It goes on the rig that is chosen: ${spec.name.replace(/^./, c => c.toLowerCase())}.`;
  $('source').textContent = g ? g.name : ''; tick('bend').checked = g?.bend ?? true; tick('eyes').checked = g?.eyes ?? false; $('eyes-label').hidden = !n.eyes.length;
  (tick('bend').parentElement as HTMLElement).hidden = !rigPlan(spec).limbs.length;
  if (g?.loose) { const long = shellOf(spec).size;
  $('steer').replaceChildren(...STEER.flatMap(([key, name, min, max, step, says]) => {
  const metres = says(1).endsWith('m'), label = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output'), k = metres ? long * .12 : 1;
  label.textContent = name; label.htmlFor = input.id = `steer-${key}`;
  Object.assign(input, { type: 'range', min: String(min * k), max: String(max * k), step: String(metres ? long * 5e-4 : step), value: String(g.nudge[key]) }); out.textContent = says(g.nudge[key]);
    input.oninput = () => {
      g.nudge[key] = Number(input.value); out.textContent = says(g.nudge[key]);
      if (!tick('bind').checked) { tick('bind').checked = true; void go(0, false).then(() => trial(g, true)); } else { trial(g, true); stage.draw(); }
    };
    input.onchange = () => { void refit(g); }; return [label, input, out]; })); }
  if (g?.worn) {
    const file = `${spec.id}.glb`,
      steps = [g.loose ? ['Save it as ', file, ' in ', 'public/enemies/king-tide/'] : ['Copy your file to ', `public/enemies/king-tide/${file}`],
        ['Write this line into ', 'TIDE_SKINS', ' in ', 'src/boss/tideSkin.ts', ': ', line(spec.id)], ['Run ', 'npm run check:tide-rigs', ', and play the fight.']];
    $('where').replaceChildren(...steps.map(words => {
      const li = document.createElement('li'); words.forEach((w, i) => { if (i % 2) { const c = document.createElement('code'); c.textContent = w; li.append(c); } else li.append(w); }); return li;
    }));
  }
  const others = [...guests].filter(([id, o]) => o.worn && id !== spec.id);
  $('worn').replaceChildren(...others.map(([id, o]) => {
    const row = document.createElement('div'), b = document.createElement('button'); row.textContent = `${rigs.find(r => r.spec.id === id)!.spec.name}: ${o.name}`; b.textContent = 'Go to it';
    b.onclick = () => { void choose(id); }; row.append(b); return row;
  }));
  card();
}
async function refit(g: Guest, before?: () => void): Promise<void> {
  if (busy || !g.loose) return; works(true); try { before?.(); await breath(); await dress(g); } catch (error) { g.lines = [{ kind: 'bad', text: wrong(error) }]; } guestShown(); stage.draw(); works(false);
}

// ---- the page itself

const tide = {
  /** Show exactly this; and from now on nothing but what is asked for here. */
  set: (want: PageShot): Promise<string> => { driven = true; stage.free = false; playing = false; $('card').hidden = true; return stage.set(want); }, step: (seconds: number): void => { stage.step(seconds); stage.draw(); clock(); },
  /** The picture as it stands (a PNG's address). */
  frame: (): string => { stage.draw(); return stage.canvas.toDataURL('image/png'); },
  /** Pixels; the page's own size again without them. */
  size: (w?: number, h?: number): void => { stage.renderer.setPixelRatio(w && h ? 1 : Math.min(window.devicePixelRatio || 1, 2)); if (w && h) stage.resize(w, h); else stage.resize(); },
  get now() { const { fight, renderer } = stage; return { t: fight.t, length: fight.length, scene: fight.scene, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
};
declare global { interface Window { __tide?: typeof tide } }

function wire(): void {
  for (const n of ['game', ...Object.keys(VIEWS)]) pick('view').add(new Option({ game: 'The game’s own lens', close: 'Close by', front: 'Front', side: 'Its left', back: 'Back', top: 'From above' }[n] ?? n, n));
  for (const id of ['act', 'view', 'bind', 'scenery']) $(id).addEventListener('change', () => {
    if (id === 'act') { chain = []; links(); } void go(id === 'act' || id === 'bind' ? 0 : Math.max(0, stage.fight.t), playing || id === 'act' || (id === 'bind' && !tick('bind').checked));
  });
  pick('rig').addEventListener('change', () => { void choose(pick('rig').value); });
  pick('overlay').addEventListener('change', () => { stage.mark(pick('overlay').value as Overlay); if (mine) trial(guests.get(mine.spec.id)); stage.draw(); });
  $('then').addEventListener('click', () => {
    const next = pick('act').cloneNode(true) as HTMLSelectElement, box = $('chain'); next.removeAttribute('id'); next.options[0].before(new Option('and then …', '')); next.value = '';
    next.setAttribute('aria-label', 'And then'); links(); box.hidden = false; box.append(next); next.focus(); next.onchange = () => { chain.push(next.value); links(); void go(0, true); };
  });
  $('play').addEventListener('click', () => { if (playing) plays(false); else if (tick('bind').checked) { tick('bind').checked = false; void go(0, true); } else plays(true); });
  $('step').addEventListener('click', () => { plays(false); if (tick('bind').checked) { tick('bind').checked = false; void go(0, false); } else tide.step(dt); });
  tick('when').addEventListener('input', () => { void go(Number(tick('when').value), false); });
  const out = async (button: string, name: string, make: () => Promise<ArrayBuffer | Uint8Array>, type: string): Promise<void> => {
    const b = $<HTMLButtonElement>(button), was = b.textContent; b.disabled = true;
    try { save(name, new Blob([await make() as BlobPart], { type })); } catch (error) { told(`Could not be made: ${wrong(error)}`); } b.disabled = false; b.textContent = was;
  };
  $('export').addEventListener('click', () => { void out('export', bindName(mine!.spec), () => bindFile(mine!.spec), 'model/gltf-binary'); });
  $('export-all').addEventListener('click', () => {
    void out('export-all', 'king-tide-rigs.zip', () => archive(rigs.map(r => r.spec), n => { $('export-all').textContent = `${n} of ${rigs.length}`; }), 'application/zip');
  });
  $('pictures').addEventListener('click', () => {
    const { spec } = mine!; void out('pictures', `${spec.id}-pictures.zip`, async () => together(await portraits(spec, pick('stance').value === 'open' && rigPlan(spec).limbs.length > 0)), 'application/zip');
  });
  const take = (files?: FileList | null): void => {
    const file = files?.[0]; if (!file) return; if (!/\.glb$/i.test(file.name)) { report([{ kind: 'bad', text: `${file.name} is not a GLB: export it as one, with its pictures inside.` }]); return; }
    void file.arrayBuffer().then(bytes => bring(file.name, bytes));
  };
  $('pick').addEventListener('click', () => tick('file').click()); tick('file').addEventListener('change', () => { take(tick('file').files); tick('file').value = ''; });
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); take(e.dataTransfer?.files); });
  const guest = (): Guest => guests.get(mine!.spec.id)!;
  $('settle').addEventListener('click', () => { const g = guest(); void refit(g, () => { g.placed = place(mine!.spec, g.loose!, nudged(mine!.spec, g.placed!.matrix, g.nudge)); g.nudge = still(); }); });
  $('again').addEventListener('click', () => { const g = guest(); void refit(g, () => { g.placed = place(mine!.spec, g.loose!); g.nudge = still(); }); });
  for (const id of ['bend', 'eyes'] as const) tick(id).addEventListener('change', () => { const g = guest(); void refit(g, () => { g[id] = tick(id).checked; }); });
  tick('ghost').addEventListener('change', () => { trial(guest()); stage.draw(); });
  $('save').addEventListener('click', () => { const g = guest(); if (g.bytes) save(`${mine!.spec.id}.glb`, new Blob([g.bytes], { type: 'model/gltf-binary' })); });
  $('off').addEventListener('click', () => { off(mine!.spec.id); void stage.remake(within(mine!)).then(() => { guestShown(); return go(0, true); }); });
  $('copy').addEventListener('click', () => { void navigator.clipboard.writeText(line(mine!.spec.id)).then(() => told('Copied.', false), () => told(line(mine!.spec.id))); });
  new ResizeObserver(() => { if (!driven) { stage.resize(); stage.draw(); } }).observe($('stage'));
}
function frame(now: number): void {
  requestAnimationFrame(frame); if (!playing || driven) return; const passed = Math.min(.1, (now - last) / 1000) * Number(pick('rate').value); last = now; for (left += passed; left >= dt; left -= dt) stage.step(dt);
  // Round again, a breath after the last act is over.
  if (stage.fight.t > stage.fight.length + .8) stage.again(); stage.draw(left / dt); clock();
}

/** (Not waited for out in the open: once this is built, the parts it asks for wait in their turn for this file to be done.) */
async function start(): Promise<void> {
  if (innerWidth <= 820) $('more').removeAttribute('open'); wire(); stage.resize(); await stage.begin();
  if (driven) {
    $('card').hidden = true;
    try {
      told(await stage.set({ part: query.get('part')!, act: query.get('act') ?? undefined, view: (query.get('view') ?? 'game') as View, bind: query.get('bind') === '1', bones: query.get('bones') === '1',
        rig: query.get('rig') ?? undefined, t: num('t') ?? 0 }));
    } catch (error) { told(wrong(error)); }
    window.__tide = tide;
  }
  rigs = await stage.rigs();
  for (const part of ['king', 'grom', 'props'] as const) {
    const group = document.createElement('optgroup'); group.label = GROUPS[part]; for (const r of rigs) if (r.part === part) group.append(new Option(r.spec.name, r.spec.id)); pick('rig').append(group);
  }
  $('export-all').textContent = `All ${rigs.length} rigs · ZIP`;
  if (driven) { mine = rigs.find(r => query.get('part')!.split(',').includes(r.part)) ?? rigs[0]; pick('rig').value = mine.spec.id; about(); acts(query.get('act')); }
  else { pick('view').value = query.get('view') ?? 'close'; tick('bind').checked = query.get('bind') === '1'; await choose(query.get('rig') ?? 'king', query.get('act')); window.__tide = tide; }
  requestAnimationFrame(frame);
}
void start();
