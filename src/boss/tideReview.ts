import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KING } from '../levels/king-tide';
import { CONST } from '../tuning';
import { fit, nudged, PAINTED, readLoose, still, type Fitted, type Loose, type Nudge, type Placed, type Sheet } from './tideFit';
import { archive, asks, bindFile, bindName, cut, draws, measured, pictures, plainFile, portraits, skinFile, together, type Picture, type Plain } from './tideHandoff';
import { rigPlan, tideGrey, type RigSpec } from './tideProxy';
import { GROM_SHEETS, KING_SHEETS, ReviewFight, SAYS, THING_SHEETS } from './tideReviewScenes';
import { PARTS, ReviewStage, VIEWS, whose, type Overlay, type PageShot, type PartName, type View } from './tideReviewStage';
import { amount, handoff, LIMIT, role } from './tideRigNotes';
import { HAND, TIDE_SET, tryPiece, WALKED, type SetReport } from './tideSet';
import { exportPiece, greyMesh, readAll, seat, seated, setPieces, type PieceInfo } from './tideSetNotes';
import { fitSkin, greyBody, readSkin, TIDE_SKINS, type SkinReport } from './tideSkin';
import { faults, lies, sheetOf, strain, tops, type Fault, type Moment } from './tideStrain';
import { shellOf } from './tideSurface';

// THE REVIEW PAGE (tools/king-tide/rig-review.html): every rig of King Tide's fight as it is bound and in all it does; its bind pose and its pictures to take out;
// and a model to put on it, with bones or without, worn at once by the same road the game takes. And every piece of the beach (tideSet.ts), which is no rig and has no acts:
// where it stands, at every height of the sea; the grey one and its pictures to take out; and a model to stand in its place. It is worked from its panels, from its address, and from
// tools/king-tide/shoot.mjs by way of `window.__tide`. What is seen is in tideReviewStage.ts. What can be reviewed is what `reviewed` lists.

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T, pick = (id: string): HTMLSelectElement => $<HTMLSelectElement>(id),
  tick = (id: string): HTMLInputElement => $<HTMLInputElement>(id), dt = CONST.fixedStep;
const stage = new ReviewStage($<HTMLCanvasElement>('view-canvas'), $('labels')), query = new URLSearchParams(location.search),
  num = (k: string): number | undefined => query.has(k) && Number.isFinite(Number(query.get(k))) ? Number(query.get(k)) : undefined;
/** Somebody else says what is to be seen (shoot.mjs): the panels keep out of it until they are touched. */
let driven = query.has('part');

interface Rig { readonly spec: RigSpec; readonly part: PartName; /** It is no rig: `spec` is only what a model of it is measured against. */ readonly piece?: PieceInfo }
/** Everything a model may take the place of, as it is offered in the list at the top of the page: every rig, and the part of the fight it is seen in; and every piece of the beach. */
const reviewed = async (): Promise<Rig[]> => [...await stage.rigs(), ...setPieces().map((piece): Rig => ({ spec: piece.body, part: 'props', piece }))];
/** Where one has been sent to look, till one goes elsewhere. */
let aim: Pick<PageShot, 'turn' | 'down' | 'far' | 'focus'> | null = null;
let rigs: Rig[] = [], mine: Rig | null = null, chain: string[] = [], playing = false, last = 0, left = 0, busy = false;
/** The act a rig is best seen in, where it is not the first. */
const SHOWN: Readonly<Record<string, string>> = { staff: 'slamUp', heap: 'wake', band: 'crowned', hat_urchin: 'crouch', stool: 'struck', throne_log: 'spunOut', coconut: 'coconut' };
const GROUPS: Readonly<Record<string, string>> = { king: 'The king, and what is his', grom: 'His groms', props: 'What is stood on and thrown', beach: 'The rock and the beach: no rigs, no bones' };

const told = (what: string, stays = true): void => { const note = $('note'); note.textContent = what; note.hidden = !what; if (what && !stays) setTimeout(() => { if (note.textContent === what) note.hidden = true; }, 2600); };
const wrong = (error: unknown): string => {
  const said = String(error instanceof Error ? error.message : error);
  return /draco/i.test(said) ? 'It is packed with Draco: export it without.' : /ktx2/i.test(said) ? 'Its pictures are KTX2: export them as PNG or JPEG.'
    : /JSON|unexpected token/i.test(said) ? 'It is not a GLB, or a broken one.' : said;
};
const breath = (): Promise<void> => new Promise(done => requestAnimationFrame(() => setTimeout(done, 0)));
/** At work on a model: neither another one nor another rig is taken on till that is done. */
const works = (on: boolean): void => { busy = on; $('model').setAttribute('aria-busy', String(on)); $('model').inert = pick('rig').disabled = on; };
/** So many of something, in words. */
const count = (n: number, one: string, more = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const save = (name: string, data: Blob): void => { const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(data); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
const lower = (text: string): string => text.replace(/^./, c => c.toLowerCase());
/** Its pictures are to be for a generator: with its arms up, if it has any, and without eyes. */
const opened = (): boolean => pick('stance').hidden || pick('stance').value === 'open';
const line = (id: string): string => `${id}: 'enemies/king-tide/${id}.glb',`;
/** The table the game looks it up in. */
const table = (r: Rig): Partial<Record<string, string>> => r.piece ? TIDE_SET : TIDE_SKINS;
/** What is written in the page, and what of it is there, by whether it is a rig or not. */
const words = (id: string, rig: string, piece: string): void => { $(id).textContent = mine!.piece ? piece : rig; };

// ---- what is looked at

const sheets = (part: PartName): Readonly<Record<string, unknown>> => part === 'grom' ? GROM_SHEETS : part === 'props' ? THING_SHEETS : KING_SHEETS;
/** The beach by the height of the sea: what a piece of it is looked at in, for it does nothing itself. */
const SEAS: Readonly<Record<string, { readonly says: string; readonly shot: PageShot }>> = {
  low: { says: 'Low tide: the first round', shot: { part: 'props,sea', act: 'rest', round: 1 } }, flood: { says: 'The flood: the second round', shot: { part: 'props,sea', act: 'rest', round: 2 } },
  race: { says: 'The race: the third round', shot: { part: 'props,sea', act: 'rest', round: 3 } }, end: { says: 'The ending: he sits far out', shot: { part: 'king,props,sea', act: 'marooned' } } };
/** (What lies on the sand is only there while the sea is out; and he sits on the bank in the end.) */
const seasOf = ({ id }: PieceInfo): string[] => id === 'bank' ? ['end', 'low'] : id === 'rock' || id === 'buoy' ? ['low', 'flood', 'race', 'end'] : ['low', 'end'];
/** A piece where it stands, and the rider by it for its size: on the ledge of the rock, or as near as he gets to it on the sand. The game's own lens shows it as it is seen in play, with him on the stool that is next to it. */
function onBeach(piece: PieceInfo): PageShot {
  const { rock, ring, sea, stool } = KING, { at: [x, , z], box: { min, max }, id } = piece, view = pick('view').value as View, { shot } = SEAS[pick('act').value], mid = id === 'buoy' ? [x, z] : [x + (min[0] + max[0]) / 2, z + (min[2] + max[2]) / 2],
    top = shot.round === 2 ? sea.flood + stool.out : stool.out, off = ([sx, sz]: readonly [number, number]): number => Math.abs(sx - mid[0]) + Math.abs(sz - mid[1]) / 2, [sx, sz] = [...ring].sort((a, b) => off(a) - off(b))[0], ledge = [rock.x, rock.top, rock.z + rock.r - 1] as const, near = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
  return { ...shot, piece: id, view, alone: !tick('scenery').checked, turn: num('turn'), down: num('down'), far: num('far'), fov: num('fov'), ...aim,
    rider: id === 'rock' || id === 'boulders' ? view !== 'game' || shot.round === 3 ? ledge : [sx, top, sz] : view === 'game' ? shot.round === 3 ? ledge : [sx, top, sz] : [near(mid[0], WALKED[0] - .4), 0, near(mid[1], WALKED[1] - .4)] };
}
/** With everything there is round it, or by itself. */
const parts = (r: Rig): string => !tick('scenery').checked ? r.part : r.part === 'king' ? Object.keys(PARTS).join() : r.part === 'grom' ? 'grom,props,sea,marks,fx' : 'props,sea,marks,fx';
const asked = (): PageShot => {
  if (mine!.piece) return onBeach(mine!.piece); const view = pick('view').value as View, r = mine!;
  return { part: tick('bind').checked ? r.part : parts(r), alone: !tick('scenery').checked, act: pick('act').value, then: chain, view, bind: tick('bind').checked, rig: r.spec.id, on: view === 'game' ? undefined : r.spec.id,
    only: r.spec.id === 'hat_urchin' ? 'urchin' : 'grom',
    span: num('span'), count: num('count'), yaw: num('yaw'), round: num('round'), crown: num('crown'), side: num('side') === -1 ? -1 : 1, far: num('far'), fov: num('fov'),
    // (a log among logs is seen from above, or not at all)
    down: num('down') ?? (r.part === 'props' && view === 'close' ? 36 : undefined), ...aim };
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
  if (mine!.piece) { aboutPiece(mine!.piece); return; } const { spec } = mine!, n = handoff(spec.id), of = (k: string): number => spec.joints.filter(j => role(j) === k).length, list = $('about'),
    rows: [string, string][] = [['Triangles', `${n.budget.toLocaleString('en-US')} is what to ask for; ${LIMIT.toLocaleString('en-US')} at the most`],
      ['Pictures', n.above ? 'One is enough: three-quarter, which looks down on it.' : 'Four, from its sheet: front, left, back, right.'],
      ['Joints', ([['bone', of('bone') + 1], ['leaf', of('leaf'), 'leaves'], ['socket', of('socket')]] as const).filter(([, k]) => k).map(([one, k, more]) => count(k, one, more)).join(', ')], ['Squashes', n.squash], ['Holds', n.holds],
      ['Seen', n.seen + (n.many > 1 ? ` Up to ${n.many} at once.` : '')]];
  if (n.own.length) rows.push(['By themselves', `${[...new Set(n.own.map(j => said(j).replace(/^(left|right) /, '')))].join(', ')}: they move only if they are separate things.${n.eyes.length ? ' A face without eyes is given ours.' : ''}`]);
  if (n.apart) rows.push(['Goes to pieces', n.apart.length ? 'A model of one piece is cut up for it; the raw faces inside are ours.' : 'Every thing on it falls by itself: model them apart.']);
  terms(list, rows);
}
const terms = (list: HTMLElement, rows: readonly (readonly [string, string])[]): void => { list.replaceChildren(...rows.flatMap(([a, b]) => { const term = document.createElement('dt'), dd = document.createElement('dd'); term.textContent = a; dd.textContent = b; return [term, dd]; })); };
function aboutPiece({ budget, draw, what, seen, rules }: PieceInfo): void {
  terms($('about'), [['Triangles', `${budget.toLocaleString('en-US')} is what to ask for; ${LIMIT.toLocaleString('en-US')} at the most`], ['What it is', what], ['Seen', seen],
    ['Made', draw ? 'By a generator, from one picture: three-quarter, which looks down on it. It has no bones: do not rig it.' : 'By hand, over the grey one, and without bones: a generator makes one thing at a time, and nothing thin. Or leave it grey.'], ...rules.map((r, i): [string, string] => [i ? '' : 'Rules', r])]);
}
function acts(want?: string | null): void {
  if (mine!.piece) { const names = seasOf(mine!.piece); pick('act').replaceChildren(...names.map(n => new Option(SEAS[n].says, n))); pick('act').value = want && names.includes(want) ? want : names[0]; chain = []; links(); return; }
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
  aim = null; mine = rigs.find(r => r.spec.id === id) ?? rigs[0]; pick('rig').value = mine.spec.id; kind(); about(); acts(act); guestShown(); await go(num('t') ?? 0, num('t') === undefined);
}

/** Whether our grey body is seen through a model. (Where a piece of the beach will not do it always is: that shows what is wrong.) */
const through = { rig: true, piece: false };
/** The page for a rig, or for a piece of the beach: that has no bones to show, no acts to play and no bind pose. */
function kind(): void {
  const piece = !!mine!.piece; for (const id of ['bones', 'then', 'step', 'when']) $(id).hidden = piece; if (piece) { tick('bind').checked = false; pick('overlay').value = 'none'; stage.mark('none'); }
  words('kind', 'Rig', 'Piece of the beach'); words('motion', 'Motion', 'The sea'); words('put', 'Put a model on it', 'Put a model in its place'); words('all-round', 'The sea, the logs and all the rest', 'The sea, the sand and all the rest');
  words('export', 'Bind pose · GLB', 'The grey one · GLB'); words('export-all', `All ${rigs.filter(r => !r.piece).length} rigs · ZIP`, `All ${rigs.filter(r => r.piece).length} pieces · ZIP`); words('settle', 'Settle from here', 'As its file has it');
  words('bend-says', 'Bend it into the rig’s pose', 'Level its top, and keep it clear'); words('ghost-says', 'Our grey body through it, in the bind pose', 'The grey one through it'); words('save', 'Download the skin', 'Download the model'); words('off', 'Take it off', 'Take it away'); tick('ghost').checked = through[piece ? 'piece' : 'rig']; pick('act').setAttribute('aria-label', piece ? 'The sea' : 'Act');
}

/** A joint's name as one would say it. */
const said = (id: string): string => {
  const side = /_l(_|$)/.test(id) ? 'left ' : /_r(_|$)/.test(id) ? 'right ' : '', name = id.replace(/_(l|r)(?=_|$)|_vol|_twist|_\d+/g, '');
  return side + (NAMED[name] ?? name.replace(/_/g, ' '));
};
const NAMED: Readonly<Record<string, string>> = { squint: 'lower lid', upperarm: 'upper arm', lowerarm: 'forearm', index: 'first finger', middle: 'middle finger', ring: 'last finger', ball: 'front of the foot', spine: 'trunk', chest: 'chest', neck: 'neck', sail_f: 'front of the sail', sail_s: 'side of the sail',
  sail_t: 'side of the sail', sail_b: 'back of the sail', floats_c: 'floats', brim_f: 'front of the brim', brim_b: 'back of the brim', brim: 'side of the brim', spines_b: 'spines', piece: 'middle of it', piece_root: 'foot of it', staff: 'pole', staff_root: 'foot of it', band_root: 'band', hat_root: 'middle of it', root: 'ground', tail: 'tail' };

// ---- a model that is put on

/** One on its way on to a rig, or worn by it. */
interface Guest {
  readonly name: string; readonly gltf: GLTF;
  /** Without bones: what it is, where it was found to lie, how it has been helped, and what was made of it. */
  readonly loose: Loose | null; placed: Placed | null; nudge: Nudge; fitted: Fitted | null; bend: boolean;
  /** Our eyes are to be in it, or not; not said, the fitting sees whether it has any. */ eyes?: boolean;
  /** Of a piece of the beach: the file as it came; whether it is to stand as that has it; and what was made of it otherwise. */ readonly came?: ArrayBuffer; whole?: boolean; sheet?: Plain | null;
  /** The file the game takes, and where the page keeps it. */ bytes: ArrayBuffer | null; url: string; worn: boolean;
  /** What is to be said of it. */ lines: Line[];
}
interface Line { readonly kind: '' | 'odd' | 'bad'; readonly text: string; /** Something that can be done about it, or looked at. */ readonly go?: { readonly name: string; readonly run: () => void } }
const asLine = ({ bad, text }: Fault): Line => ({ kind: bad ? 'bad' : 'odd', text });
const guests = new Map<string, Guest>(), moments = new Map<string, readonly Moment[]>();

/** Where a model belongs that came of some size and turned some way. (A log is stood on, as the rock is: it has to be as wide as that takes. The last hand's breadth of its top may be bark.) */
const found = ({ spec, piece }: Rig, model: Loose, from?: THREE.Matrix4): Placed => { const { stood } = handoff(spec.id); return seat(piece ?? { body: spec, piece: { stood: stood && { top: stood.top, reach: stood.reach - HAND } } }, model, from); };
/** To where a model is spoken of, beside the picture; on a small screen that is under it, and nothing is moved about. */
const look = (): void => { if (innerWidth <= 820) return; const drop = $('drop'), aside = drop.closest('aside')!; aside.scrollTop += drop.getBoundingClientRect().top - aside.getBoundingClientRect().top - 46; };
/** The parts a rig is seen in. */
const within = (r: Rig): PartName[] => r.spec.id === 'band' ? ['king', 'grom'] : [r.part];
async function bring(name: string, bytes: ArrayBuffer, asLoose = false): Promise<void> {
  if (!mine || busy) return; if (mine.piece) { await bringPiece(name, bytes, mine.piece); return; } works(true); const { spec, part } = mine; ($('model').parentElement as HTMLDetailsElement).open = true; look(); if (guests.get(spec.id)?.worn) await stage.remake(within(mine));
  off(spec.id); report([{ kind: '', text: `Reading ${name} …` }]); await breath();
  try {
    const gltf = await readSkin(bytes.slice(0)), tried = fitSkin(rigPlan(spec), gltf), sheets = tried.meshes.map(sheetOf); for (const m of tried.meshes) m.geometry.dispose(); const { report: r } = tried;
    if (!r.foreign && !asLoose) {
      const guest: Guest = { name, gltf, loose: null, placed: null, nudge: still(), fitted: null, bytes, url: '', worn: false, bend: false, lines: [...size(gltf, r.triangles, spec, ourselves(gltf, spec)), ...inGoes(sheets.length, 'each of its meshes and materials')] }; guests.set(spec.id, guest);
      if (r.ok) {
        const own = guest.lines, seen = await rehearsed(spec, part, text => { report([...own, { kind: '', text }]); }), lie = lies(spec, sheets), wrong = faults(spec, lie), whole = !r.stiff.length && !wrong.some(f => f.bad);
        guest.lines = [...(whole ? [{ kind: '' as const, text: lie.grey === 'alone' ? 'This is our own grey body, as it went out: the game takes it as it is.' : 'It is rigged to these joints, and fits: the game takes it as it is.' }] : []), ...own,
          ...wrong.map(asLine), ...tries(name, bytes, gltf, r),
          ...(whole && lie.grey !== 'alone' ? tears(spec, sheets, seen, 'Under the arms that is because some points of the arm go with the body, or the other way about: Data Transfer takes the nearest face, and there that is often the wrong one. Paint the inner side of the arm to the arm alone.') : [])]; await wear(guest);
      } else guest.lines.push(...tries(name, bytes, gltf, r));
    } else {
      const loose = readLoose(gltf), triangles = loose.F.length / 3, guest: Guest = { name, gltf, loose, placed: null, nudge: still(), fitted: null, bytes: null, url: '', worn: false, bend: true, lines: size(gltf, triangles, spec) }; guests.set(spec.id, guest);
      // (whoever has weighted it means to have it worn with his weights)
      if (r.unbound) guest.lines.push({ kind: 'bad', text: 'Our joints are in the file, but its mesh does not hang on them, and so the weights painted on it are lost: it has been fitted here as a model without bones. In Blender: select the mesh, then the armature, Ctrl+P, Armature Deform; and export again with Skinning on.' });
      if (triangles <= LIMIT) { report([...guest.lines, { kind: '', text: 'Finding its place …' }]); await breath(); guest.placed = found(mine, loose); await dress(guest); }
    }
  } catch (error) { off(spec.id); guestShown(); report([{ kind: 'bad', text: `${name}: ${wrong(error)}` }]); look(); await go(0, true); works(false); return; }
  guestShown(); look(); if (!guests.get(spec.id)?.worn) await go(0, playing); works(false);
}
/** What came of trying one with bones on, said shortly. */
function tries(name: string, bytes: ArrayBuffer, gltf: GLTF, r: SkinReport): Line[] {
  const names = new Set<string>(), out: Line[] = []; gltf.scene.traverse(o => { if ((o as THREE.Bone).isBone) names.add(o.name); });
  const knows = (x: Rig): number => x.piece ? 0 : x.spec.joints.filter(j => names.has(j.id)).length, best = rigs.reduce((a, b) => knows(b) > knows(a) ? b : a, mine!);
  if (best !== mine) return [{ kind: 'bad', text: `Its joints are those of another rig: ${best.spec.name}. Choose that one, and give it this file again.`, go: { name: 'Go to it', run: () => { void choose(best.spec.id); } } }];
  const strange = r.warnings.filter(w => /is not one of ours/.test(w)), first = (text: string): string => text.replace(/^./, c => c.toUpperCase()); for (const text of r.errors) if (!/triangles/.test(text)) out.push({ kind: 'bad', text: `${first(text)}.` });
  for (const text of r.warnings) if (!strange.includes(text)) out.push({ kind: /not bound to any joint/.test(text) ? 'bad' : 'odd', text: `${first(text)}.` });
  if (strange.length) out.push({ kind: 'odd', text: `${r.extra.length === 1 ? 'One of its joints is not of this rig: it rides on the one' : `${r.extra.length} of its joints are not of this rig: each rides on whichever`} of ours it hangs from (${r.extra.slice(0, 4).join(', ')}${r.extra.length > 4 ? ' …' : ''}).` });
  if (!r.ok && r.triangles <= LIMIT) out.push({ kind: 'odd', text: 'Put that right where it was made. Or leave its bones out of it, and have it fitted here:',
    go: { name: 'Fit it without them', run: () => { void bring(name, bytes, true); } } });
  return out;
}
/** How many triangles of a file that was made here are ours. */
function ourselves(gltf: GLTF, spec: RigSpec): number {
  let n = 0; gltf.scene.traverse(o => { const { isMesh, material, geometry: g } = o as THREE.Mesh; if (isMesh && [material].flat()[0].name === `${spec.id}_ours`) n += (g.index ?? g.getAttribute('position')).count / 3; }); return n;
}
/** How much of it there is; and how many triangles of it are our own: eyes, or raw faces. */
function size(gltf: GLTF, triangles: number, spec: RigSpec, eyes = 0): Line[] {
  const all = amount(spec.id, triangles, eyes, mine?.piece?.budget), out: Line[] = [{ ...all, ...(all.text.endsWith('; or') ? { go: { name: 'leave our eyes out of it', run: () => { const g = guests.get(spec.id); if (g) void refit(g, () => { g.eyes = false; }); } } } : {}) }], pictures = new Set<THREE.Texture>();
  gltf.scene.traverse(o => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const t of Object.values(m)) if (t instanceof THREE.Texture) pictures.add(t); });
  const sizes = [...pictures].map(t => t.image as { width: number; height: number }).filter(Boolean), widest = Math.max(0, ...sizes.map(i => Math.max(i.width, i.height)));
  if (!sizes.length) out.push({ kind: 'odd', text: 'There is no picture on it: only what colour it has in its material or its points.' });
  else out.push({ kind: widest > 2048 ? 'odd' : '',
    text: `${sizes.length === 1 ? 'One picture' : `${sizes.length} pictures`}, ${sizes[0].width} × ${sizes[0].height}${widest > 2048 ? ': 2048 is as much as anybody will ever see of it' : ''}.` });
  return out;
}

// ---- one that takes the place of a piece of the beach

async function bringPiece(name: string, bytes: ArrayBuffer, piece: PieceInfo): Promise<void> {
  works(true); const { spec } = mine!; ($('model').parentElement as HTMLDetailsElement).open = true; look(); if (guests.get(spec.id)?.worn) await stage.remake(['props']); off(spec.id); report([{ kind: '', text: `Reading ${name} …` }]); await breath();
  try {
    const gltf = await readSkin(bytes.slice(0)), own = tryPiece(piece.piece, gltf.scene), { triangles } = own.report, lines = size(gltf, triangles, spec), plain = !!triangles && triangles <= LIMIT && !own.report.errors.some(e => /bones|nowhere/.test(e));
    const guest: Guest = { name, gltf, loose: plain ? readLoose(gltf) : null, placed: null, nudge: still(), fitted: null, bytes, came: bytes, url: '', worn: false, bend: true, whole: true, lines }; guests.set(spec.id, guest);
    if (plain) {
      // (who has modelled it over the grey one has it where he wants it: it is only told what is wrong. What comes from a generator is of some size and lies anywhere.)
      const { box: { min, max }, size: grey } = piece, { box } = own.body, reach = Math.hypot(...grey) * .15, over = own.report.ok || [0, 1, 2].every(i => Math.abs(box.min.getComponent(i) - min[i]) < reach && Math.abs(box.max.getComponent(i) - max[i]) < reach);
      guest.placed = { matrix: new THREE.Matrix4(), miss: 0, unsure: false, lost: false }; if (!over) { report([...lines, { kind: '', text: 'Finding its place …' }]); await breath(); guest.placed = seat(piece, guest.loose!); guest.whole = false; }
      await stands(guest, piece);
    } else guest.lines.push(...refusals(own.report));
  } catch (error) { off(spec.id); guestShown(); report([{ kind: 'bad', text: `${name}: ${wrong(error)}` }]); look(); await go(0, true); works(false); return; }
  guestShown(); look(); works(false);
}
/** What is wrong with it where it stands, as the game would say it. (How many triangles there are has been said.) */
const refusals = ({ errors, warnings }: SetReport): Line[] => [...errors.filter(e => !/is the most a model may have/.test(e)).map((e): Line => ({ kind: 'bad', text: `${e.replace(/^./, c => c.toUpperCase())}.` })), ...warnings.map((w): Line => ({ kind: 'odd', text: `${w.replace(/^./, c => c.toUpperCase())}.` }))];
const metres = (v: number): string => v < .995 ? `${Math.round(v * 100)} cm` : `${v.toFixed(2)} m`;
/** (More than three are worth a word.) */
const inGoes = (n: number, of: string): Line[] => n > 3 ? [{ kind: '', text: `The game draws it in ${n} goes: one for ${of}. The fewer, the better: one picture for all of it is enough.` }] : [];
const levelled = (by: number, who = 'stands'): Line[] => by > .02 ? [{ kind: by > .2 ? 'odd' : '', text: `Its top was uneven by up to ${metres(by)}, and has been levelled: somebody ${who} on it.` }] : [];
/** It stands where it has been put: in the game's own way, if it keeps to the rules, and otherwise only here, with the grey one seen through it. */
async function stands(guest: Guest, piece: PieceInfo): Promise<void> {
  const { spec } = mine!, { gltf, placed } = guest, loose = guest.loose!, moved = Object.values(guest.nudge).some((v, i) => v !== (i ? 0 : 1)), lost = placed!.lost && !moved, asItIs = guest.whole && !moved, out = size(gltf, loose.F.length / 3, spec);
  const made = asItIs ? null : seated(piece, loose, nudged(spec, placed!.matrix, guest.nudge), guest.bend && !lost), r = made ? made.report : tryPiece(piece.piece, gltf.scene).report; guest.sheet = made?.sheet ?? null; guest.bytes = made ? plainFile(piece.id, made.sheet, gltf) : guest.came!;
  if (lost) out.push({ kind: 'bad', text: 'It lies on hardly any of the grey one. Is it a model of this piece? If it is, turn it and move it with the sliders till it does.' });
  else {
    if (r.ok) out.unshift({ kind: '', text: `It keeps to all of the rules, and stands there as the game will have it${asItIs ? ', from your file as it is' : ''}.` });
    if (made) out.push({ kind: '', text: `${moved ? 'It stands where you have put it' : 'It came in another size, or lay elsewhere: it has been brought to where the grey one stands'}${r.ok ? ', and the file from here has it so' : ''}.` });
    if (made) out.push(...crumbs(loose), ...levelled(made.evened, piece.id === 'bank' ? 'sits' : 'stands'));
    if (made && made.pressed > .02) out.push({ kind: made.pressed > .6 ? 'odd' : '', text: `What stood over the edge of its top, or out in front of it, has been pressed back, by ${metres(made.pressed)} at the most.` });
    if (made) out.push(...inGoes(draws([made.sheet], gltf), 'each of its materials')); out.push(...refusals(r)); if (!r.ok) out.push({ kind: 'odd', text: 'The game would not take it like that: it would leave the grey one there, and say the same. Have its place found again, move it with the sliders until no red is left, or put it right where it was made.' });
  }
  guest.lines = out; await (r.ok && !lost ? wear(guest) : bare(guest));
}

/** What a rig does, gone through once: whoever puts something on it has to know what that will have to bear. (Only what has arms and legs draws a skin out.) */
async function rehearsed(spec: RigSpec, part: PartName, told: (text: string) => void): Promise<readonly Moment[] | undefined> {
  if (!rigPlan(spec).limbs.length) return undefined;
  if (!moments.has(spec.id)) { told('Going through the acts once, to see what it will have to bear …'); await breath(); moments.set(spec.id, await rehearse(spec, part)); } return moments.get(spec.id);
}
/** Gives it its weights, and puts it on. */
async function dress(guest: Guest): Promise<void> {
  const { spec, part } = mine!, { loose, placed } = guest; if (!loose || !placed) return;
  const own = loose.F.length / 3, said = guest.lines.filter(l => /joints are in the file/.test(l.text)), base = [...size(guest.gltf, own, spec), ...said], tell = (text: string): void => { report([...base, { kind: '', text }]); }, seen = await rehearsed(spec, part, tell);
  tell('Giving it weights …'); await breath(); const moved = Object.values(guest.nudge).some((v, i) => v !== (i ? 0 : 1)), at = nudged(spec, placed.matrix, guest.nudge);
  const { sheets, report: r } = guest.fitted = fit(spec, loose, at, { bend: guest.bend, fixed: moved || placed.lost, eyes: guest.eyes, moments: seen, colour: handoff(spec.id).eyes.length ? await painted(guest.gltf) : undefined });
  const eyes = r.eyes ? sheets.filter(s => s.ours).reduce((sum, s) => sum + s.F.length / 3, 0) : 0;
  guest.bytes = skinFile(spec, guest.fitted, guest.gltf); guest.lines = [...size(guest.gltf, own + eyes, spec, eyes), ...inGoes(draws(eyes ? sheets : sheets.slice(0, 1), guest.gltf), `each of its materials${eyes ? ', and one for our eyes' : ''}`), ...said, ...findings(guest, spec, seen)]; await (amount(spec.id, own + eyes, eyes).kind === 'bad' ? bare(guest) : wear(guest));
}
function findings(guest: Guest, spec: RigSpec, seen?: readonly Moment[]): Line[] {
  const { report: r, sheets: [skin] } = guest.fitted!, { placed } = guest, cm = (m: number): string => m < .1 ? `${(m * 100).toFixed(1)} cm` : `${m.toFixed(2)} m`,
    percent = (k: number): string => `${(k * 100).toFixed(k < .1 ? 1 : 0)} %`, first = (text: string): string => text.replace(/^./, c => c.toUpperCase()), out: Line[] = r.warnings.map(text => ({ kind: 'odd', text }));
  if (placed!.lost) out.push({ kind: 'bad', text: 'It lies on hardly any of the grey body. Is it a model of this rig? Turn it by hand, then let it settle.' });
  else if (placed!.unsure) out.push({ kind: 'odd', text: 'It would lie nearly as well turned another way: look whether this is its front.' });
  const held = r.held.filter(h => h.off > 4 || Math.abs(h.longer) > .04), longer = (k: number): string => Math.abs(k) > .04 ? ` and ${percent(Math.abs(k))} ${k > 0 ? 'longer' : 'shorter'}` : '';
  if (held.length) out.push({ kind: held.some(h => h.off > 45) ? 'odd' : '',
    text: first(`${held.map(h => `${h.name} ${h.off.toFixed(0)}° off${longer(h.longer)}`).join(', ')}: ${guest.bend ? 'bent into place' : 'left as it is'}.`) });
  if (r.stretched && Math.abs(Math.log(r.stretched.times)) > .14) {
    const { axis, times } = r.stretched, much = times > 1.5 || times < .67, side = ['width', 'height', 'depth'][axis];
    out.push({ kind: much ? 'odd' : '', text: `${times > 1 ? `Pulled out to ${times.toFixed(1)} times its ${side}` : `Pressed to ${percent(times)} of its ${side}`}, to be as ${['wide', 'high', 'deep'][axis]} as the grey body.${much ? ' What is painted on it goes along. If that shows, have it made again in the proportions of the pictures.' : ''}` });
  }
  // (which piece of a thing that is cut up lies off tells nobody anything)
  const where = r.cut ? '' : [...new Set(r.far.map(f => said(f.joint)))].slice(0, 2).join(' and the ');
  // (a hand beside our hand is in the wrong place; a hat with another brim is only another hat)
  out.push({ kind: r.astray > (rigPlan(spec).limbs.length ? .04 : .5) ? 'odd' : '',
    text: `Half of it lies within ${cm(r.middle)} of the grey body, and nearly all within ${cm(r.most)}.${r.astray > .01 ? ` ${percent(r.astray)} stands well off it${where ? `, mostly at the ${where}` : ''}.` : ''}` });
  out.push(...crumbs(guest.loose!)); const top = tops(spec, [skin]);
  // (of the top of what is no log at all there is nothing to be said)
  if (!placed!.lost) out.push(...(top.some(t => t.bad) ? [] : levelled(r.evened)), ...(r.pressed > .02 ? [{ kind: '' as const, text: `Its bark has been pressed back by up to ${metres(r.pressed)} close under the top, for a light goes round the rim there.` }] : []), ...top.map(asLine));
  if (r.things > 1) out.push({ kind: '', text: `${r.things} things that do not touch${r.stiff ? `; ${r.stiff === 1 ? 'one of them is small and keeps its shape' : `${r.stiff} of them are small and keep their shape`}` : ''}.` });
  if (r.cut) out.push({ kind: '',
    text: handoff(spec.id).apart!.length ? `Cut into the pieces it breaks into, which makes ${r.triangles.toLocaleString('en-US')} triangles of it. The raw faces inside are ours.`
      : 'Each triangle goes with the thing that is nearest to it.' });
  const face = r.still.filter(j => /^(eye|lid|squint)/.test(j)), rest = [...new Set(r.still.filter(j => !face.includes(j)).map(j => said(j).replace(/^(left|right) /, '')))], made = !face.some(j => /^eye/.test(j)), drawn = r.painted >= PAINTED, put = { name: 'put ours in', run: () => { void refit(guest, () => { guest.eyes = true; }); } };
  if (handoff(spec.id).eyes.length) {
    if (r.eyes) out.push(drawn || made ? { kind: 'odd', text: 'Ours are in the place of its own eyes. Look at its face from close by: what is still seen of its own can only be cured by a model made from pictures without eyes.' } : { kind: '', text: `Our eyes are in it${r.lids ? ', and our lids have the colour of its skin' : ''}.` });
    else if (made) { if (face.some(j => /^lid/.test(j))) out.push({ kind: 'odd', text: 'It has eyes of its own, and no lids to shut over them. Or', go: put }); }
    else out.push({ kind: 'odd', text: drawn ? 'Its eyes are painted on, and will neither look nor blink. The pictures from here have none: make it again from those, or' : 'It has no eyes:', go: put });
    if (r.eyes && !r.lids) out.push({ kind: 'odd', text: 'Our lids have stayed grey: no skin with a colour was found round about our eyes. Look whether its face is where ours is.' });
  }
  if (rest.length) out.push({ kind: '', text: `Of one piece with what is behind it, and so it does not swing: ${rest.join(', ')}.` });
  out.push(...tears(spec, [skin], seen, 'Under the arms that is because they lay on the body when it was made. From the pictures with the arms up it comes out better.')); return out;
}
const crumbs = ({ crumbs: n }: Loose): Line[] => n ? [{ kind: '', text: `${n === 1 ? 'A crumb that hung in the air beside it has' : `${n} crumbs that hung in the air beside it have`} been left out.` }] : [];
/** Where it is drawn out, in what it has to do. `arms`: why that is, if it is under the arms. */
function tears(spec: RigSpec, sheets: readonly Sheet[], seen: readonly Moment[] | undefined, arms: string): Line[] {
  if (!seen) return []; const list = sheets.flatMap(s => strain(spec, s, seen, shellOf(spec).size).tears).sort((a, b) => b.edges * b.times - a.edges * a.times).slice(0, 3);
  const out: Line[] = list.map(tear => ({ kind: 'odd', text: `Drawn out to ${tear.times.toFixed(0)} times its length between the ${said(tear.between[0])} and the ${said(tear.between[1])}, in ${tear.act}.`,
    // (with nothing round it, for it may be under water then, or behind a log)
    go: { name: 'Show me', run: () => {
      // (from the side it looks to, but no further round than one can be in the fight)
      const way = tear.looks.clone().add(new THREE.Vector3(0, .6, .8)), deg = THREE.MathUtils.radToDeg; aim = { focus: tear.at.toArray(), turn: deg(Math.atan2(way.x, way.z)), down: THREE.MathUtils.clamp(deg(Math.atan2(way.y, Math.hypot(way.x, way.z))), 5, 75), far: shellOf(spec).size * .42 };
      tick('bind').checked = tick('scenery').checked = false; chain = []; pick('act').value = tear.act; links(); if (pick('view').value === 'game') pick('view').value = 'close'; void go(tear.t, false);
    } } }));
  if (list.some(t => t.between.some(j => /arm|elbow|shoulder/.test(j)))) out.push({ kind: 'odd', text: arms }); return out;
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

/** What colour the model has at a place on one of its pictures. Some files are black, or have no picture, and hold it in what they give out of light: then it is that which is seen. */
async function painted(gltf: GLTF): Promise<NonNullable<Parameters<typeof fit>[3]>['colour']> {
  const count = (gltf.parser.json as { materials?: unknown[] }).materials?.length ?? 0, n = 256, sheets: { own: Paint; glow: Paint | null }[] = [];
  for (let i = 0; i < count; i++) {
    const m = await gltf.parser.getDependency('material', i) as THREE.MeshStandardMaterial, paint = (map: THREE.Texture | null, tint = new THREE.Color(1, 1, 1)): Paint => {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!; canvas.width = canvas.height = n; if (map?.image) c.drawImage(map.image as CanvasImageSource, 0, 0, n, n); return { data: map?.image ? c.getImageData(0, 0, n, n).data : null, tint };
    };
    sheets.push({ own: paint(m.map, m.color), glow: m.emissiveMap?.image ? paint(m.emissiveMap, m.emissive) : null });
  }
  const read = ({ data, tint }: Paint, u: number, v: number, out: THREE.Color): void => {
    out.setRGB(1, 1, 1); if (data) { const at = (Math.floor((v - Math.floor(v)) * n) * n + Math.floor((u - Math.floor(u)) * n)) * 4; out.setRGB(data[at] / 255, data[at + 1] / 255, data[at + 2] / 255, THREE.SRGBColorSpace); } out.multiply(tint);
  };
  return (material, u, v, out) => {
    const s = sheets[material]; if (!s) return false; read(s.own, u, v, out); if (s.glow && (!s.own.data || Math.max(out.r, out.g, out.b) < .01)) read(s.glow, u, v, out); return true;
  };
}
/** A picture, small, and what it is multiplied by. */
interface Paint { readonly data: Uint8ClampedArray | null; readonly tint: THREE.Color }

/** On to the rig by the same road the game takes: a line in the table, and everything that wears it made anew. */
async function wear(guest: Guest): Promise<void> {
  const { spec } = mine!; if (guest.url) URL.revokeObjectURL(guest.url); guest.url = URL.createObjectURL(new Blob([guest.bytes!], { type: 'model/gltf-binary' })); table(mine!)[spec.id] = guest.url; guest.worn = true;
  await stage.remake(within(mine!)); trial(guest); await go(tick('bind').checked ? 0 : Math.max(0, stage.fight.t), playing || !tick('bind').checked);
}
/** Not on to it after all: it stands there in the grey. */
async function bare(guest: Guest): Promise<void> {
  if (guest.url) URL.revokeObjectURL(guest.url); guest.url = ''; guest.worn = false; delete table(mine!)[mine!.spec.id]; await stage.remake(within(mine!)); trial(guest); await go(tick('bind').checked ? 0 : Math.max(0, stage.fight.t), playing);
}
function off(id: string): void { const g = guests.get(id); if (!g) return; guests.delete(id); if (g.url) URL.revokeObjectURL(g.url); delete table(rigs.find(r => r.spec.id === id)!)[id]; g.loose?.surface.dispose(); trial(undefined); }

/** The model as it lies now, with our grey body to be seen through it: as it came while it is moved, as it was bent once it has been fitted. */
let trialled: THREE.Object3D | null = null;
function trial(guest: Guest | undefined, raw = false): void {
  if (trialled) trialled.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const k of [m.material].flat()) k.dispose(); } }); trialled = null;
  if (!guest?.loose || !guest.placed || !mine) { stage.try(null); return; }
  const { spec, piece } = mine, group = new THREE.Group(), { loose, fitted } = guest, parser = guest.gltf.parser,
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
  // (a piece of the beach that is in its place is seen there as the game has it)
  if (piece) { if (!raw && guest.sheet) { const { P, N, F, more, runs } = guest.sheet; if (!guest.worn) made(P, N, F, more, runs, false); } else if (raw || !guest.worn) made(loose.P, loose.N, loose.F, loose.more, loose.runs, false); }
  else if (raw || !fitted) made(loose.P, loose.N, loose.F, loose.more, loose.runs, false); else for (const s of fitted.sheets) made(s.P, s.N, s.F, s.more, s.runs, s.ours, s);
  if ((tick('ghost').checked || piece && (raw || !guest.worn)) && pick('overlay').value !== 'weights') {
    const grey = tideGrey(new THREE.Vector4(.3, .95, .8, .75)); grey.transparent = true; grey.opacity = .3; grey.depthWrite = false; const ghost = new THREE.Mesh(greyBody(spec).geometry(), grey);
    ghost.renderOrder = 5; group.add(ghost);
  }
  trialled = group; stage.try(group, !!piece && guest.worn && !raw);
}

// ---- its panel

/** What has to be put right comes first. */
function report(lines: readonly Line[]): void {
  $('report').replaceChildren(...[...lines.filter(l => l.kind === 'bad'), ...lines.filter(l => l.kind !== 'bad')].map(l => {
    const li = document.createElement('li'); li.className = l.kind; li.textContent = l.text;
    if (l.go) { const b = document.createElement('button'); b.textContent = l.go.name; b.onclick = l.go.run; li.append(' ', b); } return li;
  }));
}
const STEER: readonly (readonly [keyof Nudge, string, number, number, number, (v: number) => string])[] = [['size', 'Size', .7, 1.4, .005, v => `× ${v.toFixed(2)}`],
  ['turn', 'Turn', -180, 180, 1, v => `${v.toFixed(0)}°`], ['tilt', 'Tilt', -180, 180, 1, v => `${v.toFixed(0)}°`], ['roll', 'Roll', -180, 180, 1, v => `${v.toFixed(0)}°`],
  ['side', 'To its left', -1, 1, .005, v => `${v.toFixed(2)} m`], ['up', 'Up', -1, 1, .005, v => `${v.toFixed(2)} m`], ['front', 'Forward', -1, 1, .005, v => `${v.toFixed(2)} m`]];
function guestShown(): void {
  const { spec, piece } = mine!, g = guests.get(spec.id), n = handoff(spec.id); trial(g); $('fit').hidden = !g?.loose || !g.placed; $('done').hidden = !g?.worn; $('off').hidden = !g; $('save').hidden = !g?.worn || asCame(g); report(g?.lines ?? []);
  $('cut').hidden = n.above || !!piece; pick('stance').hidden = !rigPlan(spec).limbs.length && !n.eyes.length; $('hint').textContent = g ? `${g.name}. Another one takes its place.`
    : piece ? `Or drop it anywhere on the page. Of whatever size it is and wherever it lies in its file, it is brought to where the grey one stands. It takes the place of what is chosen: ${lower(spec.name)}.`
    : `Or drop it anywhere on the page. With bones of these names it is tried on, without any it is fitted. It goes on the rig that is chosen: ${lower(spec.name)}.`;
  $('source').textContent = g ? g.name : ''; tick('bend').checked = g?.bend ?? true; tick('eyes').checked = g?.eyes ?? g?.fitted?.report.eyes ?? false; $('eyes-label').hidden = !n.eyes.length;
  (tick('bend').parentElement as HTMLElement).hidden = piece ? !piece.piece.stood : !rigPlan(spec).limbs.length;
  if (g?.loose) { const long = shellOf(spec).size;
  $('steer').replaceChildren(...STEER.flatMap(([key, name, min, max, step, says]) => {
  const metres = says(1).endsWith('m'), label = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output'), k = metres ? long * .12 : 1;
  label.textContent = piece && key === 'side' ? 'To the right' : piece && key === 'front' ? 'To the front' : name; label.htmlFor = input.id = `steer-${key}`;
  Object.assign(input, { type: 'range', min: String(min * k), max: String(max * k), step: String(metres ? long * 5e-4 : step), value: String(g.nudge[key]) }); out.textContent = says(g.nudge[key]);
    input.oninput = () => {
      g.nudge[key] = Number(input.value); out.textContent = says(g.nudge[key]);
      if (!piece && !tick('bind').checked) { tick('bind').checked = true; void go(0, false).then(() => trial(g, true)); } else { trial(g, true); stage.draw(); }
    };
    input.onchange = () => { void refit(g); }; return [label, input, out]; })); }
  if (g?.worn) {
    const file = `${spec.id}.glb`,
      steps = [[...asCame(g) ? ['Copy your file to ', `public/enemies/king-tide/${file}`] : ['Save it as ', file, ' in ', 'public/enemies/king-tide/'], ' (the first time you have to make that folder)'],
        ['Write this line into ', ...piece ? ['TIDE_SET', ' in ', 'src/boss/tideSet.ts'] : ['TIDE_SKINS', ' in ', 'src/boss/tideSkin.ts'], ': ', line(spec.id)],
        ...(spec.id === 'king' ? [['Take the faces in his health bar again, for they are pictures of him: with ', 'npm run dev', ' running, ', 'node tools/king-tide/portraits.mjs', '; and then ', 'node tools/test-boss-hud.mjs']] : []), ['Run ', piece ? 'node tools/test-tide-set.mjs' : 'npm run check:tide-rigs', ', and play the fight.']];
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
/** The game takes its file as it came. */
const asCame = (g: Guest): boolean => g.came ? !g.sheet : !g.loose;
async function refit(g: Guest, before?: () => void): Promise<void> {
  if (busy || !g.loose) return; works(true); try { before?.(); await breath(); await (mine!.piece ? stands(g, mine!.piece) : dress(g)); } catch (error) { g.lines = [{ kind: 'bad', text: wrong(error) }]; } guestShown(); stage.draw(); works(false);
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
    aim = null; if (id === 'act') { chain = []; links(); } void go(id === 'act' || id === 'bind' ? 0 : Math.max(0, stage.fight.t), playing || id === 'act' || (id === 'bind' && !tick('bind').checked));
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
  $('export').addEventListener('click', () => { const { spec, piece } = mine!; void out('export', piece ? `${piece.id}-grey.glb` : bindName(spec), () => piece ? exportPiece(piece.id) : bindFile(spec), 'model/gltf-binary'); });
  $('export-all').addEventListener('click', () => {
    if (mine!.piece) { void out('export-all', 'king-tide-beach.zip', async () => together([...await Promise.all(setPieces().map(async ({ id }): Promise<Picture> => ({ name: `${id}-grey.glb`, picture: new Blob([await exportPiece(id)]) }))), { name: 'README.txt', picture: new Blob([readAll()]) }]), 'application/zip'); return; }
    const own = rigs.filter(r => !r.piece); void out('export-all', 'king-tide-rigs.zip', () => archive(own.map(r => r.spec), n => { $('export-all').textContent = `${n} of ${own.length}`; }), 'application/zip');
  });
  $('pictures').addEventListener('click', () => {
    const { spec, piece } = mine!; void out('pictures', `${spec.id}-pictures.zip`, async () => together(await (piece ? ofPiece(piece) : portraits(spec, opened()))), 'application/zip');
  });
  /** (With nothing to say to an image model where a generator is of no use.) */
  const ofPiece = async ({ id, piece, draw }: PieceInfo): Promise<Picture[]> => { const object = greyMesh(piece); try { return await pictures({ id, object, box: object.geometry.boundingBox!.clone(), above: true, say: draw && asks(draw, true) }); } finally { object.geometry.dispose(); object.material.dispose(); } };
  /** A sheet that somebody has drawn anew: its four sides, as a generator wants them. */
  const views = async (sheet: File): Promise<void> => {
    const { spec, piece } = mine!; if (piece || handoff(spec.id).above) { told(`There is no sheet of ${lower(spec.name)}: that one picture goes to the generator as it is.`); return; }
    try {
      const list = await cut(spec, opened(), sheet), { width } = await createImageBitmap(list[0].picture); save(`${spec.id}-views.zip`, new Blob([await together(list) as BlobPart], { type: 'application/zip' }));
      told(`Cut into ${list.map(v => v.name.replace(/^.*-|\.png$/g, '')).join(', ')}, each ${width} × ${width}: ${spec.id}-views.zip.${width < 900 ? ' That is little to make a face from: have each of them drawn once more, larger and sharper, with the whole sheet beside it.' : ''}`);
    } catch (error) { told(`It could not be cut: ${wrong(error)}.`); }
  };
  const take = (files?: FileList | null): void => {
    const file = files?.[0]; if (!file) return; if (/^image\//.test(file.type)) { void views(file); return; }
    if (!/\.glb$/i.test(file.name)) { report([{ kind: 'bad', text: `${file.name} is not a GLB: export it as one, with its pictures inside.` }]); return; }
    void file.arrayBuffer().then(bytes => bring(file.name, bytes));
  };
  $('cut').addEventListener('click', () => tick('sheet').click()); tick('sheet').addEventListener('change', () => { take(tick('sheet').files); tick('sheet').value = ''; });
  $('pick').addEventListener('click', () => tick('file').click()); tick('file').addEventListener('change', () => { take(tick('file').files); tick('file').value = ''; });
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); take(e.dataTransfer?.files); });
  const guest = (): Guest => guests.get(mine!.spec.id)!;
  $('settle').addEventListener('click', () => { const g = guest(); if (mine!.piece) { void refit(g, () => { g.whole = true; g.placed = { matrix: new THREE.Matrix4(), miss: 0, unsure: false, lost: false }; g.nudge = still(); }); return; } void refit(g, () => { g.placed = found(mine!, g.loose!, nudged(mine!.spec, g.placed!.matrix, g.nudge)); g.nudge = still(); }); });
  $('again').addEventListener('click', () => { const g = guest(); void refit(g, () => { if (mine!.piece) g.whole = false; g.placed = found(mine!, g.loose!); g.nudge = still(); }); });
  for (const id of ['bend', 'eyes'] as const) tick(id).addEventListener('change', () => { const g = guest(); void refit(g, () => { g[id] = tick(id).checked; }); });
  tick('ghost').addEventListener('change', () => { through[mine!.piece ? 'piece' : 'rig'] = tick('ghost').checked; trial(guest()); stage.draw(); });
  $('save').addEventListener('click', () => { const g = guest(); if (g.bytes) save(`${mine!.spec.id}.glb`, new Blob([g.bytes], { type: 'model/gltf-binary' })); });
  $('off').addEventListener('click', () => { off(mine!.spec.id); void stage.remake(within(mine!)).then(() => { guestShown(); return go(0, true); }); });
  $('copy').addEventListener('click', () => { void navigator.clipboard.writeText(line(mine!.spec.id)).then(() => told('Copied.', false), () => told(line(mine!.spec.id))); });
  new ResizeObserver(() => { if (!driven) { stage.resize(); stage.draw(); } }).observe($('stage'));
}
function frame(now: number): void {
  requestAnimationFrame(frame); if (!playing || driven) return; const passed = Math.min(.1, (now - last) / 1000) * Number(pick('rate').value); last = now; for (left += passed; left >= dt; left -= dt) stage.step(dt);
  // Round again, a breath after the last act is over.
  // (The beach at one height of the sea does nothing that is ever over.)
  if (stage.fight.t > stage.fight.length + .8 && !(stage.shot.piece && stage.shot.act === 'rest')) stage.again(); stage.draw(left / dt); clock();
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
  rigs = await reviewed();
  for (const part of ['king', 'grom', 'props', 'beach'] as const) {
    const group = document.createElement('optgroup'); group.label = GROUPS[part]; for (const r of rigs) if ((r.piece ? 'beach' : r.part) === part) group.append(new Option(r.spec.name, r.spec.id)); pick('rig').append(group);
  }
  if (driven) { mine = rigs.find(r => query.get('part')!.split(',').includes(r.part)) ?? rigs[0]; pick('rig').value = mine.spec.id; kind(); about(); acts(query.get('act')); }
  else { pick('view').value = query.get('view') ?? 'close'; tick('bind').checked = query.get('bind') === '1'; await choose(query.get('rig') ?? 'king', query.get('act')); window.__tide = tide; }
  requestAnimationFrame(frame);
}
void start();
