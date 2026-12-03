import { d as e, i as t, r as n, s as r, t as i } from "./react-XMpEB8Iu.js";
import {
  $ as a,
  C as o,
  D as s,
  E as c,
  I as l,
  J as u,
  L as d,
  N as f,
  O as p,
  P as m,
  Q as h,
  S as g,
  V as _,
  X as v,
  Y as y,
  Z as b,
  b as x,
  i as S,
  j as C,
  k as w,
  l as T,
  q as E,
  u as ee,
  w as D,
  x as O,
  y as k,
} from "./application-BIYaSSE-.js";
import {
  $r as A,
  $t as te,
  A as ne,
  Ai as re,
  Bn as ie,
  Ci as ae,
  Di as oe,
  Dr as se,
  Dt as ce,
  E as le,
  Ei as ue,
  Ft as de,
  G as fe,
  Hi as pe,
  Hn as me,
  Ht as he,
  J as ge,
  Ja as _e,
  Ji as ve,
  Kn as ye,
  Ni as be,
  Oi as xe,
  Qi as Se,
  Rn as Ce,
  Rt as we,
  U as j,
  V as Te,
  Wi as Ee,
  Wn as De,
  Wr as Oe,
  Xa as ke,
  Xi as Ae,
  Xr as je,
  Y as Me,
  Yi as Ne,
  Yr as Pe,
  Yt as Fe,
  Zi as Ie,
  Zr as Le,
  _i as Re,
  _r as ze,
  _t as Be,
  an as Ve,
  ar as He,
  bt as Ue,
  ca as We,
  di as Ge,
  ea as Ke,
  en as qe,
  eo as Je,
  fa as Ye,
  ft as Xe,
  gi as Ze,
  hi as Qe,
  in as $e,
  ir as et,
  j as tt,
  ja as nt,
  ji as rt,
  jr as it,
  jt as at,
  mr as ot,
  mt as st,
  no as M,
  on as ct,
  pn as lt,
  q as ut,
  qa as N,
  qr as dt,
  ro as ft,
  rr as pt,
  si as mt,
  sn as ht,
  to as gt,
  tr as _t,
  ut as vt,
  vi as yt,
  wr as bt,
  xi as xt,
  xr as St,
  yi as Ct,
  zi as wt,
} from "./three.core-BpIcZScr.js";
import {
  $n as Tt,
  $o as Et,
  Aa as Dt,
  Ao as Ot,
  Ar as kt,
  Ba as At,
  Br as jt,
  Ca as Mt,
  Cr as Nt,
  Ea as Pt,
  Eo as P,
  Er as Ft,
  Et as It,
  G as Lt,
  Ha as Rt,
  Ho as zt,
  Hr as F,
  Io as Bt,
  Ir as Vt,
  Jo as Ht,
  Jr as Ut,
  Kn as Wt,
  Kr as I,
  Mi as Gt,
  Ni as Kt,
  Or as qt,
  Pa as Jt,
  Pi as Yt,
  Pn as Xt,
  Qn as Zt,
  R as Qt,
  Ro as L,
  Si as $t,
  So as en,
  St as tn,
  Ta as nn,
  Ti as rn,
  To as an,
  Ua as on,
  Ur as sn,
  Wn as cn,
  Wo as ln,
  Wr as un,
  X as R,
  Xa as dn,
  Xr as fn,
  Ya as pn,
  Zr as mn,
  _r as hn,
  as as gn,
  ba as z,
  cn as _n,
  cr as vn,
  eo as yn,
  er as bn,
  fi as xn,
  fr as Sn,
  fs as B,
  hr as Cn,
  is as V,
  ja as wn,
  ji as Tn,
  jr as En,
  jt as Dn,
  ka as On,
  ko as kn,
  lo as An,
  ls as jn,
  mi as Mn,
  ms as H,
  ns as Nn,
  os as Pn,
  p as Fn,
  pi as In,
  pn as Ln,
  po as Rn,
  pr as zn,
  ps as U,
  rr as Bn,
  sn as Vn,
  tn as Hn,
  to as Un,
  ui as Wn,
  us as Gn,
  ut as Kn,
  vo as qn,
  wa as W,
  wo as Jn,
  xi as Yn,
  xo as Xn,
  yr as G,
  yt as Zn,
} from "./three.tsl-X92AfIIF.js";
import { i as Qn, n as $n, r as er } from "./three.webgpu-CvSfWbSx.js";
import { i as tr, s as nr } from "./webgpu-BzyOkmHO.js";
import { i as rr, o as ir } from "./slowMotion-Un9GlUE3.js";
import { t as ar } from "./hudStore-Cu_WVBb3.js";
var K = e(r()),
  or = {
    boost: { id: `boost.pad`, db: 0, pitch: 120 },
    fan: { id: `fan.lift`, db: 0, pitch: 150 },
    splash: { id: `splash`, db: 0, pitch: 200 },
    quest: { id: `quest.get`, db: 0, pitch: 50 },
    talk: { id: `talk.start`, db: 0, pitch: 50 },
    no: { id: `shop.no`, db: 0, pitch: 50 },
    done: { id: `shop.done`, db: 0, pitch: 100 },
    scratch: { id: `shop.done`, db: 3.5, pitch: 100 },
    swoosh: { id: `menu.swoosh`, db: 0, pitch: 150, overPause: !0 },
    fail: { id: `quest.fail`, db: 0, pitch: 0 },
  };
function sr(e, t = D, n = Math.random) {
  let r = or[e];
  t.play(r.id, {
    gain: s(r.db),
    detune: (n() * 2 - 1) * r.pitch,
    overPause: r.overPause,
  });
}
var cr = { id: `rattle`, takes: 6, db: 8 },
  lr = new p(cr.takes);
function ur(e = D) {
  e.play(cr.id, { bus: `ui`, variant: lr.next(), gain: s(cr.db) });
}
var dr = { id: `shop.trail`, semitones: [0, 1, 2, 3], db: 1.5 },
  fr = new p(dr.semitones.length);
function pr(e = D, t = Math.random) {
  e.play(dr.id, {
    detune: dr.semitones[fr.next()] * 100,
    gain: s((t() * 2 - 1) * dr.db),
  });
}
var mr = (e, t) => (e === `menu`) != (t === `menu`);
function hr(e = D) {
  return m.subscribe((t, n) => {
    mr(t.mode, n.mode) && sr(`swoosh`, e);
  });
}
var gr = {
  0: [`.###.`, `#...#`, `#...#`, `#...#`, `#...#`, `#...#`, `.###.`],
  1: [`..#..`, `.##..`, `..#..`, `..#..`, `..#..`, `..#..`, `.###.`],
  2: [`.###.`, `#...#`, `....#`, `..##.`, `.#...`, `#....`, `#####`],
  3: [`.###.`, `#...#`, `....#`, `..##.`, `....#`, `#...#`, `.###.`],
  4: [`...#.`, `..##.`, `.#.#.`, `#..#.`, `#####`, `...#.`, `...#.`],
  5: [`#####`, `#....`, `####.`, `....#`, `....#`, `#...#`, `.###.`],
  6: [`.###.`, `#....`, `####.`, `#...#`, `#...#`, `#...#`, `.###.`],
  7: [`#####`, `....#`, `...#.`, `..#..`, `.#...`, `.#...`, `.#...`],
  8: [`.###.`, `#...#`, `#...#`, `.###.`, `#...#`, `#...#`, `.###.`],
  9: [`.###.`, `#...#`, `#...#`, `.####`, `....#`, `...#.`, `.##..`],
  A: [`.###.`, `#...#`, `#...#`, `#####`, `#...#`, `#...#`, `#...#`],
  B: [`####.`, `#...#`, `#...#`, `####.`, `#...#`, `#...#`, `####.`],
  C: [`.###.`, `#...#`, `#....`, `#....`, `#....`, `#...#`, `.###.`],
  D: [`####.`, `#...#`, `#...#`, `#...#`, `#...#`, `#...#`, `####.`],
  E: [`#####`, `#....`, `#....`, `####.`, `#....`, `#....`, `#####`],
  F: [`#####`, `#....`, `#....`, `####.`, `#....`, `#....`, `#....`],
  G: [`.###.`, `#...#`, `#....`, `#..##`, `#...#`, `#...#`, `.###.`],
  H: [`#...#`, `#...#`, `#...#`, `#####`, `#...#`, `#...#`, `#...#`],
  I: [`.###.`, `..#..`, `..#..`, `..#..`, `..#..`, `..#..`, `.###.`],
  J: [`..###`, `...#.`, `...#.`, `...#.`, `#..#.`, `#..#.`, `.##..`],
  K: [`#...#`, `#..#.`, `#.#..`, `##...`, `#.#..`, `#..#.`, `#...#`],
  L: [`#....`, `#....`, `#....`, `#....`, `#....`, `#....`, `#####`],
  M: [`#...#`, `##.##`, `#.#.#`, `#...#`, `#...#`, `#...#`, `#...#`],
  N: [`#...#`, `##..#`, `#.#.#`, `#..##`, `#...#`, `#...#`, `#...#`],
  O: [`.###.`, `#...#`, `#...#`, `#...#`, `#...#`, `#...#`, `.###.`],
  P: [`####.`, `#...#`, `#...#`, `####.`, `#....`, `#....`, `#....`],
  Q: [`.###.`, `#...#`, `#...#`, `#...#`, `#.#.#`, `#..#.`, `.##.#`],
  R: [`####.`, `#...#`, `#...#`, `####.`, `#.#..`, `#..#.`, `#...#`],
  S: [`.####`, `#....`, `#....`, `.###.`, `....#`, `....#`, `####.`],
  T: [`#####`, `..#..`, `..#..`, `..#..`, `..#..`, `..#..`, `..#..`],
  U: [`#...#`, `#...#`, `#...#`, `#...#`, `#...#`, `#...#`, `.###.`],
  V: [`#...#`, `#...#`, `#...#`, `#...#`, `.#.#.`, `.#.#.`, `..#..`],
  W: [`#...#`, `#...#`, `#...#`, `#.#.#`, `#.#.#`, `##.##`, `#...#`],
  X: [`#...#`, `#...#`, `.#.#.`, `..#..`, `.#.#.`, `#...#`, `#...#`],
  Y: [`#...#`, `#...#`, `.#.#.`, `..#..`, `..#..`, `..#..`, `..#..`],
  Z: [`#####`, `....#`, `...#.`, `..#..`, `.#...`, `#....`, `#####`],
  ",": [`..`, `..`, `..`, `..`, `..`, `.#`, `.#`, `#.`],
  ".": [`.`, `.`, `.`, `.`, `.`, `.`, `#`],
  "—": [`.....`, `.....`, `.....`, `#####`, `.....`, `.....`, `.....`],
  "•": [`..`, `..`, `##`, `##`, `..`, `..`, `..`],
  "/": [`....#`, `...#.`, `...#.`, `..#..`, `.#...`, `.#...`, `#....`],
};
function _r(e) {
  let t = 0,
    n = 0;
  for (let r of e) {
    if (r === ` `) {
      t += 3;
      continue;
    }
    let e = gr[r];
    e && ((t += e[0].length + 1), n++);
  }
  return n ? t - 1 : 0;
}
function vr(e, t, n, r, i) {
  let a = t;
  for (let t of e) {
    if (t === ` `) {
      a += 3;
      continue;
    }
    let e = gr[t];
    if (!e) continue;
    let o = r(t),
      s = a;
    (e.forEach((e, t) => {
      for (let r = 0; r < e.length; r++) e[r] === `#` && i(s + r, n + t, o);
    }),
      (a += e[0].length + 1));
  }
  return a;
}
var yr = i((e) => ({
  levels: {},
  collected: new Set(),
  collect: (t) =>
    e((e) =>
      e.collected.has(t) ? e : { collected: new Set(e.collected).add(t) },
    ),
  collectMany: (t) =>
    e((e) =>
      t.every((t) => e.collected.has(t))
        ? e
        : { collected: new Set([...e.collected, ...t]) },
    ),
  uncollect: (t) =>
    e((e) => {
      if (!t.some((t) => e.collected.has(t))) return e;
      let n = new Set(e.collected);
      for (let e of t) n.delete(e);
      return { collected: n };
    }),
  reset: () => e({ collected: new Set() }),
}));
typeof window < `u` && (window.collect = yr);
function br(e, t) {
  return (
    yr.setState((n) => ({ levels: { ...n.levels, [e]: t } })),
    () => {
      let { levels: n } = yr.getState();
      if (n[e] !== t) return;
      let r = { ...n };
      (delete r[e], yr.setState({ levels: r }));
    }
  );
}
function xr(e) {
  return Object.values(e).flat();
}
var Sr = 1700,
  Cr = 2600,
  wr = 3600,
  Tr = 4200,
  Er = Cr / 1e3;
function Dr(e) {
  return e.durationMs === void 0
    ? e.kind === `alert`
      ? Sr
      : e.kind === `progress`
        ? Cr
        : e.kind === `prize`
          ? Tr
          : wr
    : e.durationMs;
}
var Or = i(() => ({ slips: [] })),
  kr = 0;
function Ar(e) {
  let [t, ...n] = Or.getState().slips,
    r = { ...e, key: ++kr };
  if (r.kind === `alert`) {
    if (t && t.kind !== `alert`) return;
    Or.setState({ slips: [r, ...n] });
  } else Or.setState({ slips: t ? [t, ...[...n, r].slice(-2)] : [r] });
}
function jr(e) {
  let { slips: t } = Or.getState();
  t[0]?.key === e && Or.setState({ slips: t.slice(1) });
}
function Mr() {
  let { slips: e } = Or.getState(),
    t = e.filter((e) => e.kind !== `alert`);
  t.length !== e.length && Or.setState({ slips: t });
}
function Nr() {
  Or.getState().slips.length > 0 && Or.setState({ slips: [] });
}
var Pr = (e) => () => (t, n) => (e(t) ? 1 : n),
  Fr = `booster_grind_crane_boom`,
  Ir = `grind_globe`,
  Lr = (e, t) => e !== null && (e.name === t || e.name.startsWith(`${t}.`)),
  Rr = 3e3,
  zr = () => {
    let e = new Set();
    return (t, n) => (
      t.grind?.rope === `bunting`
        ? e.add(t.grind.name)
        : (t.grind === null && t.air) || e.clear(),
      Math.max(n, e.size)
    );
  },
  Br = () => {
    let e = !1;
    return (t, n) => {
      t.air || (e = t.onWaterfall);
      let r = t.somersault;
      return e && r !== null && r.back && r.turns >= 2 ? 1 : n;
    };
  },
  Vr = () => {
    let e = !1,
      t = 0,
      n = !1;
    return (r, i) =>
      r.manual?.nose
        ? ((e = !0), (t = r.pops), (n = !1), i)
        : (e && r.pops > t && (n = !0),
          (e = !1),
          n && r.grind ? 1 : (r.air || (n = !1), i));
  },
  Hr = () => {
    let e = null;
    return (t, n) => ((e ??= t.goals), t.goals > e ? 1 : n);
  },
  Ur = Pr((e) => e.grind !== null && e.grind.coping && e.grind.length >= 30),
  Wr = [
    {
      id: `flagRun`,
      text: `Grind five strings of flags in a row`,
      of: 5,
      watch: zr,
    },
    {
      id: `craneArm`,
      text: `Grind the crane's arm`,
      watch: Pr((e) => Lr(e.grind, Fr)),
    },
    {
      id: `globeArc`,
      text: `Grind the arc over the globe`,
      watch: Pr((e) => Lr(e.grind, Ir)),
    },
    {
      id: `casperSpin`,
      text: `Spin 3,000° in a casper or primo on the teal bump`,
      of: Rr,
      watch: () => (e, t) => Math.max(t, e.casper?.spin ?? 0),
    },
    {
      id: `waterfallBackflip`,
      text: `Do a double backflip off the waterfall`,
      watch: Br,
    },
    {
      id: `noseManualGrind`,
      text: `Nose manual into a grind`,
      keysOnly: !0,
      watch: Vr,
    },
    {
      id: `copingGrind`,
      text: `Grind 30 meters of coping in one go`,
      watch: Ur,
    },
    { id: `soccerGoal`, text: `Score a goal with the soccer ball`, watch: Hr },
  ],
  Gr = ((e) => (e ? Wr.filter((e) => !e.keysOnly) : Wr))(S),
  Kr = (e) => Math.max(1, e.of ?? 1),
  qr = `skate.challenges`,
  Jr = `skate.quest.challenges`,
  Yr = new Map(Wr.map((e) => [e.id, e]));
function Xr() {
  let e = {};
  try {
    let t = JSON.parse(localStorage.getItem(qr) ?? `null`);
    if (t && typeof t == `object`)
      for (let [n, r] of Object.entries(t)) {
        let t = Yr.get(n);
        t && typeof r == `number` && r > 0 && (e[t.id] = Math.min(r, Kr(t)));
      }
  } catch {}
  try {
    localStorage.removeItem(Jr);
  } catch {}
  return e;
}
function Zr(e) {
  try {
    localStorage.setItem(qr, JSON.stringify(e));
  } catch {}
}
var Qr = (e) =>
    new Set(Gr.filter((t) => (e[t.id] ?? 0) >= Kr(t)).map((e) => e.id)),
  $r = i(() => {
    let e = Xr();
    return { have: e, done: Qr(e) };
  });
function ei(e) {
  ($r.setState({ have: e, done: Qr(e) }), Zr(e));
}
function ti(e, t) {
  let n = Gr.length;
  (w(`challenge_completed`, { challenge: e.id, done: t, of: n }),
    Ar({ kicker: `Challenge complete`, count: `${t}/${n}`, text: e.text }));
}
function ni(e, t) {
  let n = Yr.get(e);
  if (!n) return;
  let r = Kr(n),
    { have: i } = $r.getState(),
    a = i[e] ?? 0,
    o = Math.min(r, t);
  if (!(o > a)) return;
  let s = { ...i, [e]: o };
  (ei(s), o >= r && ti(n, Qr(s).size));
}
var ri = [
    `off`,
    `fire`,
    `rainbow`,
    `laser`,
    `ice`,
    `confetti`,
    `cherry blossoms`,
    `nature`,
  ],
  ii = [
    { id: 0, style: `off` },
    { id: 1, style: `fire` },
    { id: 2, style: `rainbow` },
    { id: 3, style: `laser` },
    { id: 4, style: `ice` },
    { id: 5, style: `confetti` },
    { id: 6, style: `cherry blossoms` },
    { id: 7, style: `nature` },
  ],
  ai = ii.length,
  oi = (e) =>
    typeof e == `number` && Number.isInteger(e) && e >= 0 && e < ai ? e : 0,
  si = (e) => ii[oi(e)].style,
  ci = (e) => {
    let t = si(e);
    return t === `off` ? null : t;
  },
  li = (e) => (ri.includes(e) ? (ii.find((t) => t.style === e)?.id ?? 0) : 0),
  ui = {
    version: 1,
    mesh: `board.glb`,
    variants: [
      `Board_v1.glb`,
      `Board_v2.glb`,
      `Board_v3.glb`,
      `Board_v4.glb`,
      `Board_v5.glb`,
      `Board_v6.glb`,
      `Board_v7.glb`,
      `Board_v8.glb`,
    ],
    islands: [
      `deck`,
      `front wheel`,
      `front wheel`,
      `back wheel`,
      `front wheel`,
      `back wheel`,
      `back wheel`,
      `front wheel`,
      `back wheel`,
    ],
    boxes: [
      [0.755077, 0.577538, 0.863493, 0.987305],
      [0.012451, 0.382177, 0.121111, 0.494011],
      [0.011718, 0.384618, 0.117205, 0.492546],
      [0.011963, 0.383886, 0.120867, 0.495476],
      [0.009521, 0.382909, 0.118182, 0.4945],
      [0.012695, 0.382909, 0.1216, 0.494988],
      [0.010742, 0.381933, 0.121844, 0.495232],
      [0.010986, 0.382177, 0.120867, 0.494255],
      [0.137727, 0.385107, 0.242726, 0.493035],
    ],
    decks: [
      {
        id: 0,
        name: `Purple Wave`,
        colours: [
          `#3f4244`,
          `#543c5e`,
          `#a1a1a3`,
          `#8e65b3`,
          `#606466`,
          `#c288f7`,
          `#606466`,
          `#a1a1a3`,
        ],
        graphics: [
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [1, 1, 0, 0],
          [0, 0, 0.04004, 0.037354],
        ],
      },
      {
        id: 1,
        name: `Blue Marble`,
        colours: [
          `#3f4244`,
          `#f4e9c2`,
          `#a1a1a3`,
          `#333638`,
          `#606466`,
          `#d1c9ad`,
          `#606466`,
          `#a1a1a3`,
        ],
        graphics: [
          [1.021687, 1.022052, 0.106259, -0.026835],
          [0.981365, 0.980102, 0.124466, 0.009011],
          [1.00408, 1.00402, 0.125497, -0.001671],
          [0.967134, 0.967128, 0.124979, 0.013901],
          [-0.98313, -0.981272, 0.252941, 0.869556],
          [-0.953551, -0.952206, 0.253838, 0.856913],
          [-0.980081, -0.979626, 0.25483, 0.868807],
          [0.975559, 0.980395, 0.125301, 0.008469],
          [1, 1, 0, 0],
        ],
      },
      {
        id: 2,
        name: `Steps`,
        colours: [
          `#3f4244`,
          `#fb6b58`,
          `#a1a1a3`,
          `#a44437`,
          `#606466`,
          `#fb6b58`,
          `#333638`,
          `#fb6b58`,
        ],
        graphics: [
          [0.999908, 1.000413, -0.248142, -0.002733],
          [-0.957134, -0.956135, 0.379612, 0.856275],
          [-0.977495, -0.978017, 0.378342, 0.867989],
          [0.993487, 0.994451, 0.250114, 0.001602],
          [0.960483, 0.959325, 0.253758, 0.017791],
          [0.942286, 0.941731, 0.252425, 0.025827],
          [0.975302, 0.975506, 0.252038, 0.011045],
          [0.949131, 0.94963, 0.252907, 0.023421],
          [1.003861, 1.002993, 0.12493, -0.001693],
        ],
      },
      {
        id: 3,
        name: `Slash`,
        colours: [
          `#3f4244`,
          `#d74f19`,
          `#a1a1a3`,
          `#b34114`,
          `#606466`,
          `#f55b1c`,
          `#333638`,
          `#d74f19`,
        ],
        graphics: [
          [1.000788, 1.000811, -0.372053, -0.006913],
          [0.949847, 0.948788, 0.250797, 0.021688],
          [0.99596, 0.996176, 0.24962, 42e-6],
          [0.985346, 0.985715, 0.249312, 0.004578],
          [0.980098, 0.978468, 0.251192, 0.007144],
          [0.967953, 0.967297, 0.249526, 0.012309],
          [0.962649, 0.963255, 0.249988, 0.014837],
          [-0.960217, -0.960063, 0.377646, 0.858174],
          [1.013772, 1.013461, 0.120416, -0.008133],
        ],
      },
      {
        id: 4,
        name: `Chevron`,
        colours: [
          `#3f4244`,
          `#3d6b53`,
          `#a1a1a3`,
          `#305442`,
          `#606466`,
          `#457a5e`,
          `#333638`,
          `#3d6b53`,
        ],
        graphics: [
          [0.992341, 0.992813, -0.117112, 0.004105],
          [0.577424, 0.577097, 0.522604, 0.18716],
          [0.598267, 0.596994, 0.522582, 0.177954],
          [0.569638, 0.570479, 0.523602, 0.189211],
          [0.568811, 0.56787, 0.52495, 0.19086],
          [0.572037, 0.571101, 0.522666, 0.189055],
          [0.568917, 0.569941, 0.523627, 0.189492],
          [0.574563, 0.57465, 0.523389, 0.188279],
          [0.60856, 0.608781, 0.445866, 0.172565],
        ],
      },
      {
        id: 5,
        name: `BFCM Orange/Lilac`,
        colours: [
          `#3f4244`,
          `#fb6b58`,
          `#a1a1a3`,
          `#a44437`,
          `#606466`,
          `#fb6b58`,
          `#333638`,
          `#fb6b58`,
        ],
        graphics: [
          [0.999873, 1.000413, -0.494467, -0.002733],
          [-0.957134, -0.956135, 0.379612, 0.856275],
          [-0.977495, -0.978017, 0.378342, 0.867989],
          [0.993487, 0.994451, 0.250114, 0.001602],
          [0.960483, 0.959325, 0.253758, 0.017791],
          [0.942286, 0.941731, 0.252425, 0.025827],
          [0.975302, 0.975506, 0.252038, 0.011045],
          [0.949131, 0.94963, 0.252907, 0.023421],
          [1.003861, 1.002993, 0.12493, -0.001693],
        ],
      },
      {
        id: 6,
        name: `BFCM Robot Bear`,
        colours: [
          `#3f4244`,
          `#f4e9c2`,
          `#a1a1a3`,
          `#333638`,
          `#606466`,
          `#d1c9ad`,
          `#606466`,
          `#a1a1a3`,
        ],
        graphics: [
          [1.021655, 1.022052, -0.63624, -0.026835],
          [0.981365, 0.980102, 0.124466, 0.009011],
          [1.00408, 1.00402, 0.125497, -0.001671],
          [0.967134, 0.967128, 0.124979, 0.013901],
          [-0.98313, -0.981272, 0.252941, 0.869556],
          [-0.953551, -0.952206, 0.253838, 0.856913],
          [-0.980081, -0.979626, 0.25483, 0.868807],
          [-0.964449, -0.967325, 0.252589, 0.86248],
          [1, 1, 0, 0],
        ],
      },
      {
        id: 7,
        name: `BFCM Globe Checker`,
        colours: [
          `#3f4244`,
          `#3d6b53`,
          `#a1a1a3`,
          `#305442`,
          `#606466`,
          `#457a5e`,
          `#333638`,
          `#3d6b53`,
        ],
        graphics: [
          [0.992487, 0.992813, -0.735843, 0.004105],
          [0.577424, 0.577097, 0.522604, 0.18716],
          [0.598267, 0.596994, 0.522582, 0.177954],
          [0.569638, 0.570479, 0.523602, 0.189211],
          [0.568811, 0.56787, 0.52495, 0.19086],
          [0.572037, 0.571101, 0.522666, 0.189055],
          [0.568917, 0.569941, 0.523627, 0.189492],
          [0.574563, 0.57465, 0.523389, 0.188279],
          [0.60856, 0.608781, 0.445866, 0.172565],
        ],
      },
    ],
  },
  di = ui.decks[0]?.colours.length ?? 0,
  fi = ui.islands.length + 1,
  pi = {
    version: 3,
    step: 0.87,
    palette: [
      { id: `c1`, name: `Dark blue`, hex: `#2b3a73` },
      { id: `c2`, name: `Green`, hex: `#457a5e` },
      { id: `c3`, name: `Light orange`, hex: `#ff7038` },
      { id: `c4`, name: `Green 2`, hex: `#005740` },
      { id: `c5`, name: `Dusty sky blue`, hex: `#3e5665` },
      { id: `c6`, name: `Grey`, hex: `#6b6b6b` },
      { id: `c7`, name: `Dusty teal`, hex: `#647d82` },
      { id: `c8`, name: `Blue`, hex: `#2c5bb1` },
      { id: `c9`, name: `Dark grey`, hex: `#474747` },
      { id: `c10`, name: `Beige`, hex: `#b5ae97` },
      { id: `c11`, name: `Light teal`, hex: `#9ed7df` },
      { id: `c12`, name: `Dark purple`, hex: `#400052` },
      { id: `c13`, name: `Pale yellow`, hex: `#ffe9ad` },
      { id: `c14`, name: `Light purple`, hex: `#d8adff` },
      { id: `c15`, name: `Cream`, hex: `#fff6d6` },
      { id: `c16`, name: `Dark green`, hex: `#003e2d` },
      { id: `c17`, name: `Orange`, hex: `#f55b1c` },
      { id: `c18`, name: `Dark grey 2`, hex: `#494351` },
      { id: `c19`, name: `Beige 2`, hex: `#d1c9ad` },
      { id: `c20`, name: `Red`, hex: `#d8747e` },
      { id: `c21`, name: `Dusty sky blue 2`, hex: `#486475` },
      { id: `c22`, name: `Purple`, hex: `#694578` },
      { id: `c23`, name: `Dark grey 3`, hex: `#292929` },
      { id: `c24`, name: `Pale yellow 2`, hex: `#fdd35a` },
      { id: `c25`, name: `Dark green 2`, hex: `#21362b` },
      { id: `c26`, name: `Light purple 2`, hex: `#c288f7` },
      { id: `c27`, name: `Pale lime`, hex: `#c2dc74` },
      { id: `c28`, name: `Dark grey 4`, hex: `#333638` },
      { id: `c29`, name: `White`, hex: `#f5f5f3` },
      { id: `c30`, name: `Pale green`, hex: `#cae5d7` },
      { id: `c31`, name: `Dark blue 2`, hex: `#1a3466` },
      { id: `c32`, name: `Dusty green`, hex: `#305442` },
      { id: `c33`, name: `Grey 2`, hex: `#918c7e` },
      { id: `c34`, name: `Light lime`, hex: `#a8c062` },
      { id: `c35`, name: `Dark blue 3`, hex: `#202d4b` },
      { id: `c36`, name: `Dark grey 5`, hex: `#212e36` },
      { id: `c37`, name: `Pale purple`, hex: `#dac5fa` },
      { id: `c38`, name: `Dark grey 6`, hex: `#3f4244` },
      { id: `c39`, name: `Dark purple 2`, hex: `#1b0123` },
      { id: `c40`, name: `White 2`, hex: `#ece5f5` },
      { id: `c41`, name: `Light orange 2`, hex: `#f9936f` },
      { id: `c42`, name: `Lime`, hex: `#82974c` },
      { id: `c43`, name: `Purple 2`, hex: `#8e65b3` },
      { id: `c44`, name: `Green 3`, hex: `#5b967c` },
      { id: `c45`, name: `Purple 3`, hex: `#ac7bdb` },
      { id: `c46`, name: `Lime 2`, hex: `#6c7e3e` },
      { id: `c47`, name: `Grey 3`, hex: `#8f9e96` },
      { id: `c48`, name: `Red 2`, hex: `#d55948` },
      { id: `c49`, name: `Dark grey 7`, hex: `#636054` },
      { id: `c50`, name: `Dark green 3`, hex: `#011e15` },
      { id: `c51`, name: `Grey 4`, hex: `#a7abae` },
      { id: `c52`, name: `Red 3`, hex: `#a95b63` },
      { id: `c53`, name: `Red 4`, hex: `#933d34` },
      { id: `c54`, name: `Black`, hex: `#000000` },
      { id: `c55`, name: `Grey 5`, hex: `#606466` },
      { id: `c56`, name: `Brown`, hex: `#a13d12` },
      { id: `c57`, name: `Dark green 4`, hex: `#284335` },
      { id: `c58`, name: `Dusty lime`, hex: `#515e31` },
      { id: `c59`, name: `Dark blue 4`, hex: `#28385c` },
      { id: `c60`, name: `Dark green 5`, hex: `#023627` },
      { id: `c61`, name: `Orange 2`, hex: `#d74f19` },
      { id: `c62`, name: `Dusty purple`, hex: `#5b5266` },
      { id: `c63`, name: `Grey 6`, hex: `#a1a1a3` },
      { id: `c64`, name: `Dusty purple 2`, hex: `#a594bc` },
      { id: `c65`, name: `Dusty purple 3`, hex: `#9081a2` },
      { id: `c66`, name: `White 3`, hex: `#f0fff7` },
      { id: `c67`, name: `Dusty purple 4`, hex: `#746882` },
      { id: `c68`, name: `Dark sky blue`, hex: `#314450` },
      { id: `c69`, name: `Dark purple 3`, hex: `#462d51` },
      { id: `c70`, name: `Dusty sky blue 3`, hex: `#5b7b8f` },
      { id: `c71`, name: `Blue 2`, hex: `#394ea2` },
      { id: `c72`, name: `Blue 3`, hex: `#4f6be0` },
      { id: `c73`, name: `Light purple 3`, hex: `#c3b1dd` },
      { id: `c74`, name: `Light orange 3`, hex: `#e88b69` },
      { id: `c75`, name: `Pale purple 2`, hex: `#d7c7ed` },
      { id: `c76`, name: `Grey 7`, hex: `#7a7a7a` },
      { id: `c77`, name: `Grey 8`, hex: `#838181` },
      { id: `c78`, name: `Purple 4`, hex: `#740792` },
      { id: `c79`, name: `Grey 9`, hex: `#898d90` },
      { id: `c80`, name: `Lime 3`, hex: `#5e6d37` },
      { id: `c81`, name: `Dusty green 2`, hex: `#51856f` },
      { id: `c82`, name: `Pale purple 3`, hex: `#ede0ff` },
      { id: `c83`, name: `Pale yellow 3`, hex: `#ffe38f` },
      { id: `c84`, name: `Green 4`, hex: `#62a783` },
      { id: `c85`, name: `Dusty sky blue 4`, hex: `#547183` },
      { id: `c86`, name: `Light red`, hex: `#ff958a` },
      { id: `c87`, name: `Blue 4`, hex: `#4056b0` },
      { id: `c88`, name: `Black 2`, hex: `#18261e` },
      { id: `c89`, name: `Black 3`, hex: `#141414` },
      { id: `c90`, name: `Red 5`, hex: `#7d342c` },
      { id: `c91`, name: `Black 4`, hex: `#1c1c1c` },
      { id: `c92`, name: `Dark purple 4`, hex: `#2b0037` },
      { id: `c93`, name: `Black 5`, hex: `#121c16` },
      { id: `c94`, name: `Blue 5`, hex: `#3363d7` },
      { id: `c95`, name: `Pale teal`, hex: `#d1faff` },
      { id: `c96`, name: `Light red 2`, hex: `#fb6b58` },
      { id: `c97`, name: `Purple 5`, hex: `#890cac` },
      { id: `c98`, name: `Black 6`, hex: `#121b21` },
      { id: `c99`, name: `Blue 6`, hex: `#5675f0` },
      { id: `c100`, name: `Red 6`, hex: `#a44437` },
      { id: `c101`, name: `Yellow`, hex: `#917c40` },
      { id: `c102`, name: `Dark purple 5`, hex: `#4f0264` },
      { id: `c103`, name: `Blue 7`, hex: `#33468e` },
      { id: `c104`, name: `Orange 3`, hex: `#b34114` },
    ],
    garments: [
      {
        id: `hoodie`,
        slot: `top`,
        name: `Hoodie`,
        mesh: `top_hoodie.glb`,
        variants: [
          `Tops_Hoodie_Green.glb`,
          `Tops_Hoodie_Blue.glb`,
          `Tops_Hoodie_DarkBlue.glb`,
        ],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: {
              "13,2|14,2|8,9": 0,
              "13,4|14,4|8,11": 3,
              "13,3|14,3|8,10": 1,
            },
          },
          { id: `p2`, name: `Secondary`, cells: { "12,5|12,5|12,5": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "13,8|14,8|8,15": 0 } },
          {
            id: `p4`,
            name: `Detail 1`,
            cells: { "13,0|14,0|8,7": 0, "13,1|14,1|8,8": 1 },
          },
          { id: `p5`, name: `Detail 2`, cells: { "12,3|12,3|8,12": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "12,1|12,1|12,1": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "12,3|12,3|12,3": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "13,6|13,6|13,6": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "13,7|14,7|8,14": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "14,7|14,7|14,7": 0 } },
          { id: `p11`, name: `Robot grey`, cells: { "1,13|1,13|1,13": 0 } },
          { id: `p12`, name: `Robot grey`, cells: { "12,13|12,13|12,13": 0 } },
          { id: `p13`, name: `Robot grey`, cells: { "14,8|14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 0,
            name: `Green`,
            variant: `Tops_Hoodie_Green.glb`,
            print: `Tops_Hoodie_Green.glb`,
            colours: {
              p1: `c2`,
              p2: `c29`,
              p3: `c93`,
              p4: `c84`,
              p5: `c38`,
              p6: `c79`,
              p7: `c38`,
              p8: `c25`,
              p9: `c88`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `blue`,
            wire: 1,
            name: `Blue`,
            variant: `Tops_Hoodie_Blue.glb`,
            print: `Tops_Hoodie_Blue.glb`,
            colours: {
              p1: `c11`,
              p2: `c29`,
              p3: `#455659`,
              p4: `c95`,
              p5: `c38`,
              p6: `c79`,
              p7: `c38`,
              p8: `c25`,
              p9: `#53666a`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `dark-blue`,
            wire: 2,
            name: `Dark Blue`,
            variant: `Tops_Hoodie_DarkBlue.glb`,
            print: `Tops_Hoodie_DarkBlue.glb`,
            colours: {
              p1: `c8`,
              p2: `c29`,
              p3: `c94`,
              p4: `c1`,
              p5: `c31`,
              p6: `c79`,
              p7: `c38`,
              p8: `c25`,
              p9: `c35`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `custom-1`,
            wire: 15,
            name: `Purple`,
            print: `Tops_Hoodie_Blue.glb`,
            colours: {
              p1: `c102`,
              p2: `c29`,
              p3: `c26`,
              p4: `c100`,
              p5: `c3`,
              p6: `c79`,
              p7: `c38`,
              p8: `c92`,
              p9: `c97`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `custom-2`,
            wire: 18,
            name: `Brown`,
            print: `Tops_Hoodie_Blue.glb`,
            colours: {
              p1: `c49`,
              p2: `c29`,
              p3: `c24`,
              p4: `c19`,
              p5: `c24`,
              p6: `c79`,
              p7: `c38`,
              p8: `c3`,
              p9: `c24`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
        ],
      },
      {
        id: `jeans-jacket`,
        slot: `top`,
        name: `Jeans Jacket`,
        mesh: `top_jeans-jacket.glb`,
        variants: [`Tops_JeansJacket.glb`, `Tops_JeansJacket_Purple.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: {
              "9,11|6,11": 0,
              "9,13|6,13": -1,
              "9,10|6,10": 1,
              "9,12|6,12": -1,
            },
          },
          { id: `p2`, name: `Secondary`, cells: { "9,0|6,1": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "12,0|7,4": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "9,9|6,9": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "15,1|7,9": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "1,10|1,10": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "2,2|6,0": 0 } },
          { id: `p8`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
          { id: `p9`, name: `Robot grey`, cells: { "1,13|1,13": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "12,13|12,13": 0 } },
          { id: `p11`, name: `Robot grey`, cells: { "14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `original`,
            wire: 3,
            name: `Original`,
            variant: `Tops_JeansJacket.glb`,
            print: `Tops_JeansJacket.glb`,
            colours: {
              p1: `c21`,
              p2: `c15`,
              p3: `c51`,
              p4: `c68`,
              p5: `c83`,
              p6: `c79`,
              p7: `c17`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `purple`,
            wire: 4,
            name: `Purple`,
            variant: `Tops_JeansJacket_Purple.glb`,
            print: `Tops_JeansJacket_Purple.glb`,
            colours: {
              p1: `c22`,
              p2: `c12`,
              p3: `c43`,
              p4: `c69`,
              p5: `c75`,
              p6: `c79`,
              p7: `c102`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `custom-1`,
            wire: 14,
            name: `Red Denim`,
            print: `Tops_JeansJacket.glb`,
            colours: {
              p1: `c90`,
              p2: `c15`,
              p3: `c51`,
              p4: `c68`,
              p5: `c18`,
              p6: `c79`,
              p7: `c101`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
        ],
      },
      {
        id: `puffer-jacket`,
        slot: `top`,
        name: `Puffer Jacket`,
        mesh: `top_puffer-jacket.glb`,
        variants: [`Tops_PufferJacketBlue.glb`, `Tops_PufferJacketPurple.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "8,7|6,1": 0, "8,8|6,2": 1, "8,6|6,0": -2 },
          },
          {
            id: `p2`,
            name: `Secondary`,
            cells: { "9,0|7,2": 0, "9,1|7,3": 0 },
          },
          {
            id: `p3`,
            name: `Tertiary`,
            cells: { "5,11|6,4": 0, "5,11|6,2": 0 },
          },
          { id: `p4`, name: `Detail 1`, cells: { "8,14|6,5": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "9,4|7,4": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "9,0|5,9": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "5,11|5,9": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "8,6|6,6": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "9,4|6,2": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
          { id: `p11`, name: `Robot grey`, cells: { "1,13|1,13": 0 } },
          { id: `p12`, name: `Robot grey`, cells: { "12,13|12,13": 0 } },
          { id: `p13`, name: `Robot grey`, cells: { "14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `blue`,
            wire: 5,
            name: `Blue`,
            variant: `Tops_PufferJacketBlue.glb`,
            print: `Tops_PufferJacketBlue.glb`,
            colours: {
              p1: `c1`,
              p2: `c15`,
              p3: `c19`,
              p4: `c35`,
              p5: `c10`,
              p6: `c15`,
              p7: `c19`,
              p8: `c103`,
              p9: `c10`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `purple`,
            wire: 6,
            name: `Purple`,
            variant: `Tops_PufferJacketPurple.glb`,
            print: `Tops_PufferJacketPurple.glb`,
            colours: {
              p1: `c12`,
              p2: `c26`,
              p3: `c39`,
              p4: `c78`,
              p5: `c43`,
              p6: `c15`,
              p7: `c15`,
              p8: `c97`,
              p9: `c92`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
          {
            id: `custom-1`,
            wire: 13,
            name: `Green`,
            print: null,
            colours: {
              p1: `c57`,
              p2: `c44`,
              p3: `c93`,
              p4: `c2`,
              p5: `c2`,
              p6: `c15`,
              p7: `c15`,
              p8: `c16`,
              p9: `c44`,
              p10: `#53666a`,
              p11: `#c2c2c2`,
              p12: `#a3a3a3`,
              p13: `#455659`,
            },
          },
        ],
      },
      {
        id: `shirt`,
        slot: `top`,
        name: `Shirt`,
        mesh: `top_shirt.glb`,
        variants: [
          `Tops_ShirtGreen.glb`,
          `Tops_ShirtLightGreen.glb`,
          `Tops_ShirtOrange.glb`,
        ],
        parts: [
          { id: `p1`, name: `Primary`, cells: { "5,1|10,1|2,1": 0 } },
          {
            id: `p2`,
            name: `Secondary`,
            cells: { "5,5|10,5|2,5": 0, "5,5|10,6|2,6": 0 },
          },
          {
            id: `p3`,
            name: `Tertiary`,
            cells: { "5,3|10,3|2,3": 0, "5,4|10,4|2,4": 2, "5,2|10,2|2,2": -1 },
          },
          { id: `p4`, name: `Detail 1`, cells: { "4,2|4,2|4,2": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "0,10|0,10|0,10": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "12,9|12,9|12,9": 0 } },
          { id: `p7`, name: `Robot grey`, cells: { "14,7|14,7|14,7": 0 } },
          { id: `p8`, name: `Robot grey`, cells: { "1,13|1,13|1,13": 0 } },
          { id: `p9`, name: `Robot grey`, cells: { "12,13|12,13|12,13": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "14,8|14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 7,
            name: `Green`,
            variant: `Tops_ShirtGreen.glb`,
            print: `Tops_ShirtGreen.glb`,
            colours: {
              p1: `c4`,
              p2: `c50`,
              p3: `c60`,
              p4: `c30`,
              p5: `c9`,
              p6: `c6`,
              p7: `#53666a`,
              p8: `#c2c2c2`,
              p9: `#a3a3a3`,
              p10: `#455659`,
            },
          },
          {
            id: `light-green`,
            wire: 8,
            name: `Light Green`,
            variant: `Tops_ShirtLightGreen.glb`,
            print: `Tops_ShirtLightGreen.glb`,
            colours: {
              p1: `c27`,
              p2: `c46`,
              p3: `c42`,
              p4: `c30`,
              p5: `c9`,
              p6: `c6`,
              p7: `#53666a`,
              p8: `#c2c2c2`,
              p9: `#a3a3a3`,
              p10: `#455659`,
            },
          },
          {
            id: `orange`,
            wire: 9,
            name: `Orange`,
            variant: `Tops_ShirtOrange.glb`,
            print: `Tops_ShirtOrange.glb`,
            colours: {
              p1: `c3`,
              p2: `c56`,
              p3: `c61`,
              p4: `c30`,
              p5: `c9`,
              p6: `c6`,
              p7: `#53666a`,
              p8: `#c2c2c2`,
              p9: `#a3a3a3`,
              p10: `#455659`,
            },
          },
        ],
      },
      {
        id: `work-shirt`,
        slot: `top`,
        name: `Work Shirt`,
        mesh: `top_work-shirt.glb`,
        variants: [
          `Tops_WorkShirtGreen.glb`,
          `Tops_WorkShirtOrange.glb`,
          `Tops_WorkShirtYellow.glb`,
        ],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: {
              "5,2|2,2|15,2": 0,
              "5,2|2,1|15,2": 0,
              "5,4|2,4|15,4": 3,
              "5,3|2,3|15,3": 1,
            },
          },
          {
            id: `p2`,
            name: `Secondary`,
            cells: { "10,2|0,2|2,9": 0, "10,5|0,5|2,12": 3 },
          },
          {
            id: `p3`,
            name: `Tertiary`,
            cells: { "10,3|0,3|2,10": 0, "10,4|0,4|2,11": 1 },
          },
          { id: `p4`, name: `Detail 1`, cells: { "12,3|12,3|12,3": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "4,2|4,2|4,2": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "5,5|3,4|15,5": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "12,5|12,5|12,5": 0 } },
          { id: `p8`, name: `Robot grey`, cells: { "14,7|14,7|14,7": 0 } },
          { id: `p9`, name: `Robot grey`, cells: { "1,13|1,13|1,13": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "12,13|12,13|12,13": 0 } },
          { id: `p11`, name: `Robot grey`, cells: { "14,8|14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 10,
            name: `Green`,
            variant: `Tops_WorkShirtGreen.glb`,
            print: `Tops_WorkShirtGreen.glb`,
            colours: {
              p1: `c16`,
              p2: `c34`,
              p3: `c42`,
              p4: `c38`,
              p5: `c30`,
              p6: `c50`,
              p7: `c29`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `orange`,
            wire: 11,
            name: `Orange`,
            variant: `Tops_WorkShirtOrange.glb`,
            print: `Tops_WorkShirtOrange.glb`,
            colours: {
              p1: `c17`,
              p2: `c37`,
              p3: `c73`,
              p4: `c38`,
              p5: `c30`,
              p6: `c100`,
              p7: `c29`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `yellow`,
            wire: 12,
            name: `Yellow`,
            variant: `Tops_WorkShirtYellow.glb`,
            print: `Tops_WorkShirtYellow.glb`,
            colours: {
              p1: `c24`,
              p2: `c41`,
              p3: `c74`,
              p4: `c38`,
              p5: `c30`,
              p6: `c101`,
              p7: `c29`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `custom-1`,
            wire: 16,
            name: `Purple`,
            print: `Tops_WorkShirtYellow.glb`,
            colours: {
              p1: `c75`,
              p2: `c96`,
              p3: `c48`,
              p4: `c38`,
              p5: `c30`,
              p6: `c12`,
              p7: `c29`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
          {
            id: `custom-2`,
            wire: 17,
            name: `Black`,
            print: `Tops_WorkShirtYellow.glb`,
            colours: {
              p1: `c89`,
              p2: `c28`,
              p3: `c28`,
              p4: `c38`,
              p5: `c30`,
              p6: `c50`,
              p7: `c29`,
              p8: `#53666a`,
              p9: `#c2c2c2`,
              p10: `#a3a3a3`,
              p11: `#455659`,
            },
          },
        ],
      },
      {
        id: `baggy`,
        slot: `bottom`,
        name: `Baggy`,
        mesh: `bottom_baggy.glb`,
        variants: [`Bottoms_BaggyBlue.glb`, `Bottoms_BaggyGrey.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "8,7|14,6": 0, "8,8|14,7": 1 },
          },
          {
            id: `p2`,
            name: `Secondary`,
            cells: { "8,14|14,8": 0, "8,14|14,7": 0 },
          },
          { id: `p3`, name: `Tertiary`, cells: { "9,14|9,14": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "12,6|7,10": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "8,9|3,2": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "12,5|7,9": 0 } },
        ],
        colourways: [
          {
            id: `blue`,
            wire: 0,
            name: `Blue`,
            variant: `Bottoms_BaggyBlue.glb`,
            print: `Bottoms_BaggyBlue.glb`,
            colours: {
              p1: `c1`,
              p2: `c35`,
              p3: `c36`,
              p4: `c63`,
              p5: `c8`,
              p6: `c29`,
            },
          },
          {
            id: `grey`,
            wire: 1,
            name: `Grey`,
            variant: `Bottoms_BaggyGrey.glb`,
            print: `Bottoms_BaggyGrey.glb`,
            colours: {
              p1: `c7`,
              p2: `#455659`,
              p3: `c36`,
              p4: `c73`,
              p5: `c96`,
              p6: `c75`,
            },
          },
          {
            id: `custom-1`,
            wire: 11,
            name: `Green`,
            print: `Bottoms_BaggyGrey.glb`,
            colours: {
              p1: `c80`,
              p2: `#455659`,
              p3: `c36`,
              p4: `c57`,
              p5: `c3`,
              p6: `c33`,
            },
          },
        ],
      },
      {
        id: `baggy-shorts`,
        slot: `bottom`,
        name: `Baggy Shorts`,
        mesh: `bottom_baggy-shorts.glb`,
        variants: [
          `Bottoms_BaggyShortsBeige.glb`,
          `Bottoms_BaggyShortsOrange.glb`,
        ],
        parts: [
          { id: `p1`, name: `Primary`, cells: { "15,0|2,1": 0 } },
          { id: `p2`, name: `Secondary`, cells: { "12,4|3,5": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "9,4|2,2": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "12,3|3,3": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "12,0|3,0": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "0,14|3,6": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "10,4|3,5": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "12,2|2,1": 0 } },
          { id: `p9`, name: `Robot grey`, cells: { "14,8|14,8": 0 } },
          { id: `p10`, name: `Robot grey`, cells: { "1,13|1,13": 0 } },
        ],
        colourways: [
          {
            id: `beige`,
            wire: 2,
            name: `Beige`,
            variant: `Bottoms_BaggyShortsBeige.glb`,
            print: `Bottoms_BaggyShortsBeige.glb`,
            colours: {
              p1: `c13`,
              p2: `c28`,
              p3: `c10`,
              p4: `c38`,
              p5: `c51`,
              p6: `c89`,
              p7: `c46`,
              p8: `c55`,
              p9: `#455659`,
              p10: `#c2c2c2`,
            },
          },
          {
            id: `orange`,
            wire: 3,
            name: `Orange`,
            variant: `Bottoms_BaggyShortsOrange.glb`,
            print: `Bottoms_BaggyShortsOrange.glb`,
            colours: {
              p1: `c3`,
              p2: `c53`,
              p3: `c17`,
              p4: `c48`,
              p5: `c86`,
              p6: `c90`,
              p7: `c53`,
              p8: `c3`,
              p9: `#455659`,
              p10: `#c2c2c2`,
            },
          },
          {
            id: `custom-1`,
            wire: 12,
            name: `Purple`,
            print: null,
            colours: {
              p1: `c69`,
              p2: `c97`,
              p3: `c92`,
              p4: `c12`,
              p5: `c97`,
              p6: `c78`,
              p7: `c72`,
              p8: `c78`,
              p9: `#455659`,
              p10: `#c2c2c2`,
            },
          },
        ],
      },
      {
        id: `jogger`,
        slot: `bottom`,
        name: `Jogger`,
        mesh: `bottom_jogger.glb`,
        variants: [
          `Bottoms_JoggerBeige.glb`,
          `Bottoms_JoggerGreen.glb`,
          `Bottoms_JoggerPink.glb`,
        ],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "9,1|5,1|7,1": 0, "9,0|5,0|7,0": -3 },
          },
          { id: `p2`, name: `Secondary`, cells: { "9,6|11,9|7,3": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "9,4|5,2|7,2": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "9,4|11,10|7,4": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "12,5|12,5|12,5": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "12,6|12,6|12,6": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "10,5|2,2|6,6": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "10,4|2,4|6,5": 0 } },
        ],
        colourways: [
          {
            id: `beige`,
            wire: 4,
            name: `Beige`,
            variant: `Bottoms_JoggerBeige.glb`,
            print: `Bottoms_JoggerBeige.glb`,
            colours: {
              p1: `c15`,
              p2: `c33`,
              p3: `c10`,
              p4: `c10`,
              p5: `c29`,
              p6: `c63`,
              p7: `c46`,
              p8: `c46`,
            },
          },
          {
            id: `green`,
            wire: 5,
            name: `Green`,
            variant: `Bottoms_JoggerGreen.glb`,
            print: `Bottoms_JoggerGreen.glb`,
            colours: {
              p1: `c4`,
              p2: `c44`,
              p3: `c16`,
              p4: `c81`,
              p5: `c29`,
              p6: `c63`,
              p7: `c17`,
              p8: `c104`,
            },
          },
          {
            id: `pink`,
            wire: 6,
            name: `Pink`,
            variant: `Bottoms_JoggerPink.glb`,
            print: `Bottoms_JoggerPink.glb`,
            colours: {
              p1: `c14`,
              p2: `c45`,
              p3: `c26`,
              p4: `c43`,
              p5: `c29`,
              p6: `c63`,
              p7: `c97`,
              p8: `c78`,
            },
          },
          {
            id: `custom-1`,
            wire: 16,
            name: `Rock`,
            print: `Bottoms_JoggerBeige.glb`,
            colours: {
              p1: `c10`,
              p2: `c49`,
              p3: `c79`,
              p4: `c10`,
              p5: `c29`,
              p6: `c63`,
              p7: `c3`,
              p8: `c56`,
            },
          },
        ],
      },
      {
        id: `shorts`,
        slot: `bottom`,
        name: `Shorts`,
        mesh: `bottom_shorts.glb`,
        variants: [`Bottoms_ShortsBeige.glb`, `Bottoms_ShortsBlue.glb`],
        parts: [
          { id: `p1`, name: `Primary`, cells: { "9,3|8,7": 0, "9,4|8,8": 1 } },
          { id: `p2`, name: `Secondary`, cells: { "12,2|8,14": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "12,1|12,5": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "10,3|8,9": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "12,9|12,9": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "0,10|0,10": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "5,2|12,7": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "5,1|12,5": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "12,2|12,5": 0 } },
          { id: `p10`, name: `Detail 7`, cells: { "10,3|8,12": 0 } },
          { id: `p11`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
          { id: `p12`, name: `Robot grey`, cells: { "14,8|14,8": 0 } },
          { id: `p13`, name: `Robot grey`, cells: { "1,13|1,13": 0 } },
        ],
        colourways: [
          {
            id: `beige`,
            wire: 7,
            name: `Beige`,
            variant: `Bottoms_ShortsBeige.glb`,
            print: `Bottoms_ShortsBeige.glb`,
            colours: {
              p1: `c19`,
              p2: `c55`,
              p3: `c79`,
              p4: `c42`,
              p5: `c6`,
              p6: `c9`,
              p7: `c16`,
              p8: `c4`,
              p9: `c55`,
              p10: `c42`,
              p11: `#53666a`,
              p12: `#455659`,
              p13: `#c2c2c2`,
            },
          },
          {
            id: `blue`,
            wire: 8,
            name: `Blue`,
            variant: `Bottoms_ShortsBlue.glb`,
            print: `Bottoms_ShortsBlue.glb`,
            colours: {
              p1: `c1`,
              p2: `c35`,
              p3: `c29`,
              p4: `c8`,
              p5: `c6`,
              p6: `c9`,
              p7: `c6`,
              p8: `c29`,
              p9: `c29`,
              p10: `c31`,
              p11: `#53666a`,
              p12: `#455659`,
              p13: `#c2c2c2`,
            },
          },
          {
            id: `custom-1`,
            wire: 13,
            name: `Pink`,
            print: null,
            colours: {
              p1: `c20`,
              p2: `c86`,
              p3: `c29`,
              p4: `c104`,
              p5: `c6`,
              p6: `c9`,
              p7: `c6`,
              p8: `c29`,
              p9: `c29`,
              p10: `c31`,
              p11: `#53666a`,
              p12: `#455659`,
              p13: `#c2c2c2`,
            },
          },
        ],
      },
      {
        id: `skinny`,
        slot: `bottom`,
        name: `Skinny`,
        mesh: `bottom_skinny.glb`,
        variants: [`Bottoms_SkinnyGreen.glb`, `Bottoms_SkinnyGrey.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "13,2|9,10": 0, "13,3|9,9": 1, "13,4|9,9": 3 },
          },
          { id: `p2`, name: `Secondary`, cells: { "13,6|9,13": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "13,5|9,12": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "10,1|12,6": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 9,
            name: `Green`,
            variant: `Bottoms_SkinnyGreen.glb`,
            print: `Bottoms_SkinnyGreen.glb`,
            colours: { p1: `c2`, p2: `c25`, p3: `c57`, p4: `c27` },
          },
          {
            id: `grey`,
            wire: 10,
            name: `Grey`,
            variant: `Bottoms_SkinnyGrey.glb`,
            print: `Bottoms_SkinnyGrey.glb`,
            colours: { p1: `c5`, p2: `c70`, p3: `c85`, p4: `c63` },
          },
          {
            id: `custom-1`,
            wire: 14,
            name: `Purple`,
            print: `Bottoms_SkinnyGreen.glb`,
            colours: { p1: `c22`, p2: `c12`, p3: `c4`, p4: `c63` },
          },
          {
            id: `custom-2`,
            wire: 15,
            name: `Black`,
            print: null,
            colours: { p1: `c89`, p2: `c89`, p3: `c23`, p4: `c58` },
          },
        ],
      },
      {
        id: `boots`,
        slot: `feet`,
        name: `Boots`,
        mesh: `feet_boots.glb`,
        variants: [`Feet_BootsGreen.glb`, `Feet_BootsPurple.glb`],
        parts: [
          { id: `p1`, name: `Primary`, cells: { "12,4|0,10": 0 } },
          {
            id: `p2`,
            name: `Secondary`,
            cells: { "5,14|5,14": 0, "5,12|5,12": -2 },
          },
          {
            id: `p3`,
            name: `Tertiary`,
            cells: { "10,7|0,7": 0, "10,7|0,9": 0 },
          },
          { id: `p4`, name: `Detail 1`, cells: { "0,15|0,8": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "9,8|9,8": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "12,9|12,9": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "9,0|9,0": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "0,12|0,5": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "0,13|0,6": 0 } },
          { id: `p10`, name: `Detail 7`, cells: { "9,0|7,1": 0 } },
          { id: `p11`, name: `Detail 8`, cells: { "4,4|4,4": 0 } },
          { id: `p12`, name: `Detail 9`, cells: { "5,9|5,9": 0 } },
          { id: `p13`, name: `Detail 10`, cells: { "5,11|5,11": 0 } },
          { id: `p14`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 0,
            name: `Green`,
            variant: `Feet_BootsGreen.glb`,
            print: `Feet_BootsGreen.glb`,
            colours: {
              p1: `c28`,
              p2: `c33`,
              p3: `c58`,
              p4: `c54`,
              p5: `c49`,
              p6: `c6`,
              p7: `c15`,
              p8: `c23`,
              p9: `c91`,
              p10: `c15`,
              p11: `c47`,
              p12: `c15`,
              p13: `c19`,
              p14: `#53666a`,
            },
          },
          {
            id: `purple`,
            wire: 1,
            name: `Purple`,
            variant: `Feet_BootsPurple.glb`,
            print: `Feet_BootsPurple.glb`,
            colours: {
              p1: `c9`,
              p2: `c33`,
              p3: `c62`,
              p4: `c18`,
              p5: `c49`,
              p6: `c6`,
              p7: `c15`,
              p8: `c65`,
              p9: `c67`,
              p10: `c14`,
              p11: `c47`,
              p12: `c15`,
              p13: `c19`,
              p14: `#53666a`,
            },
          },
          {
            id: `custom-1`,
            wire: 10,
            name: `Orange`,
            print: `Feet_BootsPurple.glb`,
            colours: {
              p1: `c96`,
              p2: `c101`,
              p3: `c56`,
              p4: `c104`,
              p5: `c90`,
              p6: `c66`,
              p7: `c15`,
              p8: `c101`,
              p9: `c81`,
              p10: `c56`,
              p11: `c47`,
              p12: `c15`,
              p13: `c19`,
              p14: `#53666a`,
            },
          },
        ],
      },
      {
        id: `converse`,
        slot: `feet`,
        name: `Converse`,
        mesh: `feet_converse.glb`,
        variants: [
          `Feet_ConverseBlueOrange.glb`,
          `Feet_ConverseGreenWhite.glb`,
        ],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: {
              "8,12|13,4": 0,
              "8,9|13,1": -4,
              "8,11|13,3": -2,
              "8,14|13,6": 2,
            },
          },
          { id: `p2`, name: `Secondary`, cells: { "0,12|0,12": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "5,9|5,9": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "0,8|0,8": 0 } },
          {
            id: `p5`,
            name: `Detail 2`,
            cells: { "2,2|10,2": 0, "2,3|10,3": 1 },
          },
          { id: `p6`, name: `Detail 3`, cells: { "12,9|12,9": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "0,10|0,10": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "12,5|12,5": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "1,9|1,9": 0 } },
          { id: `p10`, name: `Detail 7`, cells: { "8,8|13,0": 0 } },
          {
            id: `p11`,
            name: `Detail 8`,
            cells: { "4,6|4,6": 0, "4,7|4,7": 2 },
          },
          { id: `p12`, name: `Detail 9`, cells: { "0,15|0,15": 0 } },
          { id: `p13`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
        ],
        colourways: [
          {
            id: `blue-orange`,
            wire: 2,
            name: `Blue Orange`,
            variant: `Feet_ConverseBlueOrange.glb`,
            print: `Feet_ConverseBlueOrange.glb`,
            colours: {
              p1: `c31`,
              p2: `c23`,
              p3: `c15`,
              p4: `c18`,
              p5: `c17`,
              p6: `c6`,
              p7: `c9`,
              p8: `c29`,
              p9: `c77`,
              p10: `c31`,
              p11: `c55`,
              p12: `c54`,
              p13: `#53666a`,
            },
          },
          {
            id: `green-white`,
            wire: 3,
            name: `Green White`,
            variant: `Feet_ConverseGreenWhite.glb`,
            print: `Feet_ConverseGreenWhite.glb`,
            colours: {
              p1: `c32`,
              p2: `c23`,
              p3: `c15`,
              p4: `c18`,
              p5: `c34`,
              p6: `c6`,
              p7: `c9`,
              p8: `c29`,
              p9: `c77`,
              p10: `c84`,
              p11: `c55`,
              p12: `c54`,
              p13: `#53666a`,
            },
          },
          {
            id: `custom-1`,
            wire: 11,
            name: `White`,
            print: `Feet_ConverseGreenWhite.glb`,
            colours: {
              p1: `c47`,
              p2: `c18`,
              p3: `c66`,
              p4: `c18`,
              p5: `c47`,
              p6: `c6`,
              p7: `c9`,
              p8: `c27`,
              p9: `c77`,
              p10: `c40`,
              p11: `c55`,
              p12: `c34`,
              p13: `#53666a`,
            },
          },
        ],
      },
      {
        id: `runners`,
        slot: `feet`,
        name: `Runners`,
        mesh: `feet_runners.glb`,
        variants: [`Feet_RunnersBlue.glb`, `Feet_RunnersGreenOrange.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "8,8|13,6": 0, "8,4|13,4": -4 },
          },
          { id: `p2`, name: `Secondary`, cells: { "0,8|13,6": 0 } },
          {
            id: `p3`,
            name: `Tertiary`,
            cells: { "8,13|3,3": 0, "8,14|3,4": 1 },
          },
          { id: `p4`, name: `Detail 1`, cells: { "0,4|4,4": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "0,0|4,0": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "8,5|13,5": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "12,9|12,9": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "0,10|13,6": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "0,2|4,2": 0 } },
          { id: `p10`, name: `Detail 7`, cells: { "0,5|4,5": 0 } },
          { id: `p11`, name: `Detail 8`, cells: { "8,7|13,7": 0 } },
          { id: `p12`, name: `Detail 9`, cells: { "8,2|13,2": 0 } },
          { id: `p13`, name: `Detail 10`, cells: { "8,1|13,1": 0 } },
          { id: `p14`, name: `Detail 11`, cells: { "12,9|13,6": 0 } },
          { id: `p15`, name: `Detail 12`, cells: { "8,8|13,2": 0 } },
          { id: `p16`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
        ],
        colourways: [
          {
            id: `blue`,
            wire: 4,
            name: `Blue`,
            variant: `Feet_RunnersBlue.glb`,
            print: `Feet_RunnersBlue.glb`,
            colours: {
              p1: `c31`,
              p2: `c18`,
              p3: `c59`,
              p4: `c64`,
              p5: `c40`,
              p6: `c71`,
              p7: `c6`,
              p8: `c9`,
              p9: `c37`,
              p10: `c65`,
              p11: `c1`,
              p12: `c72`,
              p13: `c99`,
              p14: `c6`,
              p15: `c31`,
              p16: `#53666a`,
            },
          },
          {
            id: `green-orange`,
            wire: 5,
            name: `Green Orange`,
            variant: `Feet_RunnersGreenOrange.glb`,
            print: `Feet_RunnersGreenOrange.glb`,
            colours: {
              p1: `c25`,
              p2: `c25`,
              p3: `c48`,
              p4: `c47`,
              p5: `c66`,
              p6: `c57`,
              p7: `c6`,
              p8: `c25`,
              p9: `c30`,
              p10: `c76`,
              p11: `c88`,
              p12: `c2`,
              p13: `c44`,
              p14: `c25`,
              p15: `c2`,
              p16: `#53666a`,
            },
          },
          {
            id: `custom-1`,
            wire: 12,
            name: `Purple`,
            print: `Feet_RunnersGreenOrange.glb`,
            colours: {
              p1: `c56`,
              p2: `c79`,
              p3: `c43`,
              p4: `c47`,
              p5: `c66`,
              p6: `c90`,
              p7: `c6`,
              p8: `c51`,
              p9: `c30`,
              p10: `c76`,
              p11: `c88`,
              p12: `c61`,
              p13: `c48`,
              p14: `c38`,
              p15: `c90`,
              p16: `#53666a`,
            },
          },
        ],
      },
      {
        id: `slippers`,
        slot: `feet`,
        name: `Slippers`,
        mesh: `feet_slippers.glb`,
        variants: [`Feet_SlippersPink.glb`, `Feet_SlippersBeige.glb`],
        parts: [
          {
            id: `p1`,
            name: `Primary`,
            cells: { "3,10|9,4": 0, "3,13|9,7": 3, "3,9|9,3": -1 },
          },
          { id: `p2`, name: `Secondary`, cells: { "3,12|9,6": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "12,9|12,9": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "0,10|0,10": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "12,10|12,10": 0 } },
          { id: `p6`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
          { id: `p7`, name: `Robot grey`, cells: { "14,8|14,8": 0 } },
        ],
        colourways: [
          {
            id: `pink`,
            wire: 6,
            name: `Pink`,
            variant: `Feet_SlippersPink.glb`,
            print: `Feet_SlippersPink.glb`,
            colours: {
              p1: `c20`,
              p2: `c52`,
              p3: `c6`,
              p4: `c9`,
              p5: `c76`,
              p6: `#53666a`,
              p7: `#455659`,
            },
          },
          {
            id: `beige`,
            wire: 7,
            name: `Beige`,
            variant: `Feet_SlippersBeige.glb`,
            print: `Feet_SlippersBeige.glb`,
            colours: {
              p1: `c10`,
              p2: `c33`,
              p3: `c6`,
              p4: `c9`,
              p5: `c76`,
              p6: `#53666a`,
              p7: `#455659`,
            },
          },
          {
            id: `custom-1`,
            wire: 13,
            name: `Blue`,
            print: `Feet_SlippersBeige.glb`,
            colours: {
              p1: `c94`,
              p2: `c103`,
              p3: `c63`,
              p4: `c51`,
              p5: `c23`,
              p6: `#53666a`,
              p7: `#455659`,
            },
          },
          {
            id: `custom-2`,
            wire: 14,
            name: `Green`,
            print: `Feet_SlippersBeige.glb`,
            colours: {
              p1: `c42`,
              p2: `c42`,
              p3: `c63`,
              p4: `c51`,
              p5: `c47`,
              p6: `#53666a`,
              p7: `#455659`,
            },
          },
        ],
      },
      {
        id: `vans`,
        slot: `feet`,
        name: `Vans`,
        mesh: `feet_vans.glb`,
        variants: [`Feet_VansGreen.glb`, `Feet_VansPurple.glb`],
        parts: [
          { id: `p1`, name: `Primary`, cells: { "0,12|6,4": 0 } },
          { id: `p2`, name: `Secondary`, cells: { "9,14|7,2": 0 } },
          { id: `p3`, name: `Tertiary`, cells: { "5,9|0,0": 0 } },
          { id: `p4`, name: `Detail 1`, cells: { "0,8|0,8": 0 } },
          { id: `p5`, name: `Detail 2`, cells: { "12,9|12,9": 0 } },
          { id: `p6`, name: `Detail 3`, cells: { "0,10|0,10": 0 } },
          { id: `p7`, name: `Detail 4`, cells: { "5,9|0,6": 0 } },
          { id: `p8`, name: `Detail 5`, cells: { "10,6|6,1": 0 } },
          { id: `p9`, name: `Detail 6`, cells: { "5,12|0,1": 0 } },
          { id: `p10`, name: `Detail 7`, cells: { "3,10|8,4": 0 } },
          { id: `p11`, name: `Detail 8`, cells: { "0,15|8,2": 0 } },
          { id: `p12`, name: `Detail 9`, cells: { "10,7|6,2": 0 } },
          { id: `p13`, name: `Detail 10`, cells: { "9,15|7,4": 0 } },
          { id: `p14`, name: `Robot grey`, cells: { "14,7|14,7": 0 } },
        ],
        colourways: [
          {
            id: `green`,
            wire: 8,
            name: `Green`,
            variant: `Feet_VansGreen.glb`,
            print: `Feet_VansGreen.glb`,
            colours: {
              p1: `c23`,
              p2: `c36`,
              p3: `c15`,
              p4: `c18`,
              p5: `c6`,
              p6: `c9`,
              p7: `c15`,
              p8: `c80`,
              p9: `c10`,
              p10: `c20`,
              p11: `c54`,
              p12: `c58`,
              p13: `c98`,
              p14: `#53666a`,
            },
          },
          {
            id: `purple`,
            wire: 9,
            name: `Purple`,
            variant: `Feet_VansPurple.glb`,
            print: `Feet_VansPurple.glb`,
            colours: {
              p1: `c39`,
              p2: `c26`,
              p3: `c40`,
              p4: `c18`,
              p5: `c6`,
              p6: `c9`,
              p7: `c67`,
              p8: `c12`,
              p9: `c82`,
              p10: `c87`,
              p11: `c72`,
              p12: `c92`,
              p13: `c43`,
              p14: `#53666a`,
            },
          },
          {
            id: `custom-1`,
            wire: 15,
            name: `Black`,
            print: `Feet_VansPurple.glb`,
            colours: {
              p1: `c89`,
              p2: `c91`,
              p3: `c89`,
              p4: `c18`,
              p5: `c6`,
              p6: `c9`,
              p7: `c67`,
              p8: `c54`,
              p9: `c89`,
              p10: `c3`,
              p11: `c54`,
              p12: `c54`,
              p13: `c54`,
              p14: `#53666a`,
            },
          },
        ],
      },
    ],
  },
  mi = [`head`, `top`, `bottom`, `feet`, `board`],
  hi = pi;
function gi(e) {
  let t = [];
  for (let n of hi.garments)
    if (n.slot === e)
      for (let e of n.colourways)
        t[e.wire] = {
          id: e.wire,
          name: `${n.name} ${e.name}`,
          file: n.mesh,
          garment: n.id,
          colourway: e.id,
        };
  let n = t[0];
  if (!n) throw Error(`wearables: no ${e} has the id 0`);
  for (let e = 0; e < t.length; e++)
    t[e] ??= { ...n, id: e, name: `(gone ${e})`, gone: !0 };
  return t;
}
var _i = {
    head: [
      { id: 0, name: `Antenna`, file: `Head_Antenna.glb` },
      { id: 1, name: `Cat`, file: `Head_Cat.glb` },
      { id: 2, name: `Punk`, file: `Head_Punk.glb` },
      { id: 3, name: `Shark`, file: `Head_Shark.glb` },
      { id: 4, name: `Spire`, file: `Head_Spire.glb` },
      { id: 5, name: `Cap`, file: `Head_Cap.glb` },
      { id: 6, name: `Bear`, file: `Head_Bear.glb` },
      { id: 7, name: `Round`, file: `Head_Round.glb` },
    ],
    top: gi(`top`),
    bottom: gi(`bottom`),
    feet: gi(`feet`),
    board: ui.decks.map((e, t) => ({
      id: e.id,
      name: e.name,
      file: ui.mesh,
      deck: t,
    })),
  },
  vi = { head: 0, top: 0, bottom: 0, feet: 0, board: 0 },
  yi = (e, t) =>
    typeof t == `number` && Number.isInteger(t) && t >= 0 && t < _i[e].length
      ? t
      : vi[e],
  bi = (e) => mi.map((t) => e[t]);
function xi(e) {
  let t = { ...vi };
  if (Array.isArray(e))
    mi.forEach((n, r) => {
      t[n] = yi(n, e[r]);
    });
  else if (e && typeof e == `object`) for (let n of mi) t[n] = yi(n, e[n]);
  return t;
}
var Si = (e, t) => mi.every((n) => e[n] === t[n]),
  Ci = (e) => Si(e, vi);
function wi(e = Math.random) {
  let t = { ...vi };
  for (let n of mi) {
    let r = _i[n].filter((e) => !e.gone);
    t[n] = r[Math.min(r.length - 1, Math.floor(e() * r.length))].id;
  }
  return t;
}
var Ti = (e, t) => x(_i[e][yi(e, t)].file),
  Ei = {
    logos: x(`Logos_and_Patterns.webp`),
    scratch: x(`Skratchmask_1k.webp`),
    logosKtx2: x(`Logos_and_Patterns.ktx2`),
    scratchKtx2: x(`Skratchmask_1k.ktx2`),
  },
  Di = `letters`,
  Oi = `trial`,
  ki = `chef`,
  Ai = `milestones`,
  ji = `delivery`,
  Mi = li(`cherry blossoms`),
  Ni = {
    board: {
      6: { quest: Di, how: `Find the BFCM letters` },
      7: { quest: Oi, how: `Beat the time trial` },
      5: { quest: Ai, how: `Find the milestone bags` },
    },
    head: {},
    top: { 3: { quest: ji, how: `Deliver the package` } },
    bottom: {},
    feet: {},
    trail: { [Mi]: { quest: ki, how: `Beat the food truck points challenge` } },
  },
  Pi = Object.keys(Ni).flatMap((e) =>
    Object.entries(Ni[e]).map(([t, n]) => ({
      kind: e,
      id: Number(t),
      quest: n.quest,
    })),
  ),
  Fi = [...new Set(Pi.map((e) => e.quest))],
  Ii = i(() => ({ done: new Set(Fi.filter((e) => T(e).done)) }));
function Li(e, t) {
  let n = Ii.getState().done;
  if (n.has(e) === t) return;
  let r = new Set(n);
  (t ? r.add(e) : r.delete(e), Ii.setState({ done: r }));
}
function Ri(e, t) {
  let n = Ni[e][t];
  return n && !Ii.getState().done.has(n.quest) ? n.how : null;
}
var zi = (e, t) => Ri(e, t) !== null;
function Bi(e, t = Math.random) {
  let n = _i[e].filter((t) => !t.gone && !zi(e, t.id));
  return n[Math.min(n.length - 1, Math.floor(t() * n.length))].id;
}
function Vi(e = Math.random) {
  let t = wi(e);
  for (let n of mi) zi(n, t[n]) && (t[n] = Bi(n, e));
  return t;
}
function Hi(e) {
  let t = e;
  for (let n of mi) zi(n, e[n]) && (t = { ...t, [n]: Bi(n) });
  return t;
}
var Ui = (e) => (zi(`trail`, e) ? 0 : e),
  Wi = 0.49,
  Gi = 0.12,
  Ki = 0.61 + 0.3,
  qi = 0.8,
  Ji = 3.5,
  Yi = class {
    phase = `idle`;
    course = null;
    goal = null;
    t = 0;
    next = 0;
    timeLeft = 0;
    total = 0;
    points = 0;
    best = null;
    newBest = !1;
    rematch = !1;
    get held() {
      return this.phase === `wipeIn` || this.phase === `countdown`;
    }
    get count() {
      return this.phase !== `countdown` || this.t < 0.9099999999999999
        ? 0
        : Math.max(1, 3 - Math.floor(this.t - Ki));
    }
    get on() {
      return this.phase !== `idle`;
    }
    get over() {
      return this.phase === `done` || this.phase === `failed`;
    }
    get marked() {
      let { goal: e, points: t, best: n } = this;
      return e ? (this.rematch ? t > n : t >= e.target) : !1;
    }
    start(e) {
      return this.phase !== `idle` || e.checkpoints.length === 0
        ? !1
        : (this.begin(e, null, `wipeIn`),
          (this.timeLeft = e.checkpoints[0].time),
          !0);
    }
    startPoints(e) {
      return (
        this.phase === `idle` &&
        (this.begin(null, e, `wipeIn`), (this.timeLeft = e.seconds), !0)
      );
    }
    cancel() {
      this.enter(`idle`);
    }
    tick(e) {
      switch (this.phase) {
        case `idle`:
          return;
        case `wipeIn`:
          ((this.t += e), this.t >= 0.49 && this.enter(`countdown`));
          return;
        case `countdown`:
          ((this.t += e), this.t >= 3.91 && this.enter(`running`));
          return;
        case `running`:
          ((this.t += e),
            (this.total += e),
            (this.timeLeft -= e),
            this.timeLeft <= 0 &&
              ((this.timeLeft = 0),
              this.goal ? this.endPoints(this.goal) : this.end(`failed`)));
          return;
        case `done`:
        case `failed`:
          ((this.t += e), this.t >= 3.5 && this.enter(`idle`));
      }
    }
    finish(e, t) {
      return (
        this.phase === `idle` &&
          e.checkpoints.length > 0 &&
          (this.begin(e, null, `running`), (this.total = t)),
        this.phase !== `running` || !this.course
          ? !1
          : ((this.next = this.course.checkpoints.length - 1),
            this.reach(this.next))
      );
    }
    finishPoints(e, t) {
      return (
        this.phase === `idle` &&
          (this.begin(null, e, `running`), (this.points = t)),
        this.phase !== `running` || !this.goal
          ? !1
          : ((this.points = Math.max(this.points, this.goal.target)),
            (this.timeLeft = 0),
            this.endPoints(this.goal),
            !0)
      );
    }
    reach(e) {
      let t = this.course;
      return this.phase !== `running` || !t || e !== this.next
        ? !1
        : (this.next++,
          this.next >= t.checkpoints.length
            ? ((this.newBest = this.best === null || this.total < this.best),
              this.newBest &&
                ((this.best = this.total), $i(t.name, this.total)),
              this.end(`done`))
            : (this.timeLeft = t.checkpoints[this.next].time),
          !0);
    }
    endPoints(e) {
      let t = this.marked;
      ((this.newBest = this.best === null || this.points > this.best),
        this.newBest && ((this.best = this.points), $i(e.name, this.points)),
        this.end(t ? `done` : `failed`));
    }
    end(e) {
      (ia((this.course ?? this.goal).name, this.newBest ? `best` : `short`),
        this.enter(e));
    }
    begin(e, t, n) {
      ((this.course = e),
        (this.goal = t),
        this.enter(n),
        (this.next = 0),
        (this.best = Qi((e ?? t).name)),
        (this.newBest = !1),
        (this.rematch =
          t !== null && this.best !== null && this.best >= t.target),
        (this.total = 0),
        (this.points = 0));
    }
    enter(e) {
      let t = this.phase;
      ((this.phase = e), (this.t = 0), this.tell(t));
    }
    tell(e) {
      let { phase: t, course: n, goal: r } = this;
      if (t === e || !(n || r)) return;
      let i = r ? `points` : `course`,
        a = (n ?? r).name,
        o = r ? this.points : Math.round(this.total * 100) / 100;
      t === `wipeIn`
        ? w(`trial_started`, { kind: i, name: a, best: Qi(a) ?? -1 })
        : t === `done`
          ? w(`trial_finished`, {
              kind: i,
              name: a,
              result: o,
              best: this.best ?? -1,
              new_best: this.newBest,
            })
          : t === `failed`
            ? w(`trial_failed`, {
                kind: i,
                name: a,
                checkpoint: this.next,
                of: n?.checkpoints.length ?? 0,
                result: o,
              })
            : t === `idle` &&
              e !== `done` &&
              e !== `failed` &&
              w(`trial_quit`, { kind: i, name: a, phase: e });
    }
  },
  Xi = new Map(),
  Zi = (e) => `skate.best.${e}`;
function Qi(e) {
  let t = Xi.get(e);
  if (t === void 0) {
    t = null;
    try {
      let n = JSON.parse(localStorage.getItem(Zi(e)) ?? `null`);
      typeof n == `number` && Number.isFinite(n) && n >= 0 && (t = n);
    } catch {}
    Xi.set(e, t);
  }
  return t;
}
function $i(e, t) {
  Xi.set(e, t);
  try {
    localStorage.setItem(Zi(e), JSON.stringify(t));
  } catch {}
}
var ea = Qi,
  ta = Qi,
  na = new Map(),
  ra = (e) => na.get(e) ?? null;
function ia(e, t) {
  t ? na.set(e, t) : na.delete(e);
}
var aa = new Yi(),
  oa = (e) => e.time;
function sa(e, t) {
  return e >= 0 && e < t ? e : e - Math.floor(e / t) * t;
}
function ca(e, t, n) {
  let r = typeof t == `number` ? () => t : t,
    i = r(),
    a = 0;
  return V(0)
    .setGroup(Rn)
    .onRenderUpdate((t) => {
      let o = e(t),
        s = r();
      return (
        s !== i && ((a = sa(a + o * (i - s), n)), (i = s)),
        sa(o * s + a, n)
      );
    });
}
function la(e) {
  return {
    n: V(0)
      .setGroup(Rn)
      .onRenderUpdate((t) => Math.floor(e(t) / 256)),
    r: V(0)
      .setGroup(Rn)
      .onRenderUpdate((t) => sa(e(t), 256)),
  };
}
var ua = 4294967296,
  da = 1 / ua;
function fa(e, t, n = 0) {
  let r = t.mul(256),
    i = Ut(r),
    a = r.sub(i),
    o = Nn(e.n),
    s = I(o.mul(Nn(a.mul(ua)))).mul(da),
    c = qn(e.n.mul(a).sub(s)),
    l = s.add(e.r.mul(t)).add(n),
    u = Ut(l);
  return { frac: l.sub(u), whole: o.mul(Nn(i)).add(Nn(c)).add(Nn(u)) };
}
var pa = 1024,
  ma = 65536;
function ha(e) {
  let t = (e) => Math.abs(e - Math.round(e)) < 1e-9,
    n = Math.max(...e);
  for (let r = 1; r * n <= ma; r++) {
    let i = r * n;
    if ((t(i) && (i = Math.round(i)), e.every((e) => t(i / e)))) return i;
  }
  return 1 / 0;
}
var ga = class {
  elapsed = 0;
  epoch = 0;
  period;
  constructor(e) {
    ((this.period = ha(e)),
      Number.isFinite(this.period) &&
        (this.epoch = Math.floor(0 / this.period) * this.period));
  }
  get time() {
    return this.elapsed - this.epoch;
  }
  at(e) {
    return e - this.epoch;
  }
  step(e) {
    this.elapsed += e;
    let t = this.elapsed - this.epoch;
    if (t < pa || !Number.isFinite(this.period)) return 0;
    let n = Math.floor(t / this.period) * this.period;
    return ((this.epoch += n), n);
  }
};
function _a(e, t) {
  let n = e - t;
  return n >= pa ? Math.floor(n / pa) * pa : 0;
}
var va = (22 * Math.PI) / 180,
  ya = 0.3,
  ba = 0.095,
  xa = 9,
  Sa = ca(oa, 0.25, 1),
  Ca = 0.49,
  wa = (e) => (e < 0.5 ? 4 * e * e * e : 1 - (-2 * e + 2) ** 3 / 2),
  Ta = {
    sweep: V(new gt(0, 0)),
    sweep3: V(0),
    mode: V(0),
    tanHalf: V(new gt(1, 1)),
  };
function Ea(e, t) {
  Ta.mode.value = t ? 1 : -1;
  let n = (t) => wa(Math.min(1, Math.max(0, (e - t * ba) / ya)));
  (Ta.sweep.value.set(n(0), n(1)), (Ta.sweep3.value = n(2)));
}
function Da() {
  ((Ta.mode.value = 1), Ta.sweep.value.set(1, 1), (Ta.sweep3.value = 1));
}
function Oa() {
  ((Ta.mode.value = 0), Ta.sweep.value.set(0, 0), (Ta.sweep3.value = 0));
}
var ka = null,
  Aa = !1,
  ja = Promise.resolve(),
  Ma = (e, t = Ca) =>
    new Promise((n) => {
      ka = { kind: e, t: 0, length: t, done: n };
    }),
  Na = (e) => {
    let t = ja.then(e, e);
    return ((ja = t.catch(() => {})), t);
  },
  Pa = () => Na(() => (Aa ? Promise.resolve() : Ma(`in`))),
  Fa = () => Na(() => (Aa ? Ma(`out`) : Promise.resolve())),
  Ia = (e, { hold: t = 0.12 } = {}) =>
    Na(async () => {
      Aa || (await Ma(`in`));
      try {
        await e?.();
      } finally {
        (t > 0 && (await Ma(`hold`, t)), await Ma(`out`));
      }
    }),
  La = () => Aa && ka?.kind !== `out`,
  Ra = {
    transition: Ia,
    cover: Pa,
    uncover: Fa,
    get on() {
      return Ta.mode.value !== 0;
    },
    tick(e) {
      let t = ka;
      t &&
        ((t.t += e),
        t.kind === `hold` ? Da() : Ea(t.t, t.kind === `in`),
        t.t < t.length ||
          ((ka = null),
          t.kind === `out` ? ((Aa = !1), Oa()) : ((Aa = !0), Da()),
          t.done()));
    },
    update(e) {
      let t = Math.tan((e.fov * Math.PI) / 360);
      Ta.tanHalf.value.set(t * e.aspect, t);
    },
  };
typeof window < `u` && (window.screenWipe = Ra);
var za = () => {
    let e = an,
      t = e
        .mul(B(Jn.x.div(Jn.y), 1))
        .mul(xa)
        .add(Sa),
      n = Ut(t.x).add(Ut(t.y)).mod(2),
      r = e.mul(2).sub(1).mul(Ta.tanHalf),
      i = L(0.6, 1, I(1).div(zt(F(r, r).add(1))));
    return W(
      W(U(0.965, 0.96, 0.98), U(0.905, 0.895, 0.935), n),
      U(0.985, 0.98, 0.995),
      i.mul(0.5),
    );
  },
  Ba = (e) =>
    Lt(() => {
      let t = H(e, 0).toVar();
      return (
        R(Ta.mode.notEqual(0), () => {
          let n = Va();
          t.assign(H(W(e, za(), n), n));
        }),
        t
      );
    })();
function Va() {
  let e = Jn,
    t = jn().mul(e),
    n = Math.cos(va),
    r = Math.sin(va),
    i = t.x.mul(n).add(t.y.mul(r)),
    a = t.x.mul(-r).add(t.y.mul(n)),
    o = e.x.mul(n).add(e.y.mul(r)),
    s = e.x.mul(-r),
    c = e.y.mul(n).sub(s).div(3),
    l = [Ta.sweep.x, Ta.sweep.y, Ta.sweep3],
    u = I(1).div(o),
    d = I(0);
  for (let e = 0; e < 3; e++) {
    let t = s.add(c.mul(e)),
      n = t.add(c),
      r = (e === 0 ? I(1) : L(t.sub(0.5), t.add(0.5), a)).mul(
        e === 2 ? I(1) : I(1).sub(L(n.sub(0.5), n.add(0.5), a)),
      ),
      f = (e === 1 ? o.sub(i) : i).div(o),
      p = l[e].mul(1.04).sub(0.02);
    d = d.add(r.mul(I(1).sub(L(p.sub(u), p.add(u), f))));
  }
  return Ta.mode.greaterThan(0.5).select(d, I(1).sub(d));
}
var Ha = `Root`,
  Ua = [`Spine1`, `Spine2`, `Chest`],
  Wa = `Board`,
  Ga = `Deck`,
  Ka = `Front_Axle`,
  qa = `Back_Axle`,
  Ja = `Board_mesh`,
  Ya = [`L`, `R`].map((e) => ({
    upper: `Leg_Upper${e}`,
    lower: `Leg_Lower${e}`,
    end: `Leg_IK${e}`,
    pole: `Leg_Target${e}`,
  })),
  Xa = [`L`, `R`].map((e) => ({
    upper: `Arm_Upper${e}`,
    lower: `Arm_Lower${e}`,
    end: `Hand_IK${e}`,
    pole: `Arm_IK${e}`,
  })),
  Za = new WeakSet();
function Qa(e) {
  Za.has(e) ||
    (Za.add(e),
    e.traverse((e) => {
      if (e instanceof He) {
        ((e.castShadow = !0), (e.receiveShadow = !1), (e.frustumCulled = !1));
        let t = e.material;
        t instanceof ot &&
          t.vertexColors &&
          ((t.vertexColors = !1), (t.metalness = 0), (t.needsUpdate = !0));
      }
    }));
}
var $a = () => {};
function eo(e) {
  e.traverse((t) => {
    t !== e && t.isBone && t.quaternion._onChange($a);
  });
}
var to = `riderFade`,
  no = `wear:`,
  ro = { amount: 0 },
  io = 0.8,
  ao = 0.06,
  oo = 0.55,
  so = 1.7,
  co = 0.14,
  lo = new j(`#7cf7ff`).multiplyScalar(5),
  uo = V(0).onObjectUpdate(({ object: e }) => e?.userData.riderFade ?? 0),
  fo = Lt(() => {
    let e = I(1).toVar(`riderFadeReveal`);
    return (
      R(uo.greaterThan(0), () => {
        let t = Ut(pn.div(ao)),
          n = fn(Bt(F(t, U(127.1, 311.7, 74.7))).mul(43758.5453)),
          r = Xn(yn.y.sub(Pt.y).div(so));
        e.assign(W(n, r, oo));
      }),
      e
    );
  })(),
  po = uo.mul(1.142).sub(co),
  mo = Lt(() => {
    let e = I(1).sub(L(0, co, fo.sub(po)));
    return U(lo.r, lo.g, lo.b).mul(e.mul(e));
  })(),
  ho = new WeakSet();
function go(e, t) {
  if (ho.has(e)) return;
  ho.add(e);
  let n = e;
  ((n.maskNode = fo.greaterThanEqual(po)),
    (n.emissiveNode = n.emissiveNode ? n.emissiveNode.add(mo) : mo),
    t && !n.mrtNode && (n.mrtNode = t),
    (e.needsUpdate = !0));
}
function _o(e, t) {
  let n = e.getObjectByName(Ja);
  for (let e of n?.parent?.children ?? [])
    e.name.startsWith(no) && (e.userData[to] = t);
}
var vo = null,
  yo = 0;
function bo(e) {
  ((vo = { from: ro.amount, to: e, t0: performance.now() }),
    cancelAnimationFrame(yo));
  let t = () => {
    if (!vo) return;
    let e = Math.abs(vo.to - vo.from) * io * 1e3,
      n = e > 0 ? Math.min((performance.now() - vo.t0) / e, 1) : 1,
      r = n * n * (3 - 2 * n);
    ((ro.amount = vo.from + (vo.to - vo.from) * r),
      n < 1 ? (yo = requestAnimationFrame(t)) : (vo = null));
  };
  yo = requestAnimationFrame(t);
}
var xo = () => bo(1),
  So = () => bo(0),
  Co = () => (vo ? vo.to : ro.amount) >= 0.5,
  wo = 0.3,
  To = () => m.getState().mode === `skating` && !aa.on,
  Eo = () => m.getState().mode === `skating` && (!aa.on || aa.over),
  Do = 0.9,
  Oo = 0.2,
  ko = 0.5,
  Ao = 0.45,
  jo = new (class {
    phase = `idle`;
    t = 0;
    scene = null;
    cued = !1;
    gone = !1;
    get taken() {
      return this.phase === `leaving` || this.shot !== null;
    }
    get shot() {
      let e = this.phase;
      return e === `arriving` || e === `holding` || e === `returning`
        ? this.scene.shot
        : null;
    }
    get blend() {
      if (this.phase !== `returning`) return 1;
      let e = Math.min(1, this.t / this.scene.shot.back);
      return 1 - e * e * (3 - 2 * e);
    }
    play(e) {
      (this.end(), (this.scene = e), (this.cued = !1), this.enter(`slowed`));
    }
    tick(e) {
      let t = this.scene;
      if (!t) return;
      this.t += e;
      let n = To(),
        r = this.phase;
      if (r === `slowed`) {
        if ((ir(n ? wo : 1), this.t < t.after || !n || Ra.on)) return;
        (Pa().catch(() => {}), this.enter(`covering`));
      } else if (r === `covering`)
        n
          ? La() &&
            (this.enter(`leaving`),
            (this.gone = !0),
            f(`cutscene`),
            xo(),
            D.fadeGame(`cutscene`, 0))
          : (Fa().catch(() => {}), this.enter(`slowed`));
      else if (r === `leaving`) {
        if (this.t < Do) return;
        (ir(1),
          window.dispatchEvent(
            new CustomEvent(`skate-teleport`, { detail: t.spot }),
          ),
          this.enter(`arriving`));
      } else if (r === `arriving`) {
        let e = ar.riderPosition.x - t.spot.x,
          n = ar.riderPosition.z - t.spot.z;
        if (!(e * e + n * n < Oo * Oo) && this.t < ko) return;
        (Fa().catch(() => {}), this.enter(`holding`));
      } else
        r === `holding`
          ? (t.cue && this.t >= t.cue.at && this.cue(),
            this.t >= t.shot.hold && this.enter(`returning`))
          : (this.t >= t.shot.back * Ao && this.resolve(),
            this.t >= t.shot.back && this.end());
    }
    end() {
      if (!this.scene) return;
      this.cue();
      let e = this.phase,
        t = e === `covering` || e === `leaving` || e === `arriving`;
      ((this.scene = null),
        this.enter(`idle`),
        ir(1),
        this.resolve(),
        t && Fa().catch(() => {}),
        m.getState().mode === `cutscene` && f(`skating`));
    }
    enter(e) {
      ((this.phase = e), (this.t = 0));
    }
    cue() {
      this.cued || ((this.cued = !0), this.scene?.cue?.run());
    }
    resolve() {
      this.gone && ((this.gone = !1), So(), D.fadeGame(`cutscene`, 1));
    }
  })();
m.subscribe((e) => {
  jo.taken && e.mode !== `cutscene` && jo.end();
});
var Mo = (e) => (e ? `${e[1]} ${e[2]}`.toLowerCase() : ``),
  No = Tr / 1e3;
function Po(e) {
  sr(`quest`);
  let [t, n, r] = e;
  Ar({ kind: `prize`, kicker: t, count: ``, text: n, sub: r, durationMs: Tr });
}
function Fo(e, t = Er) {
  let n = rr(wo, t + No, Eo),
    r = setTimeout(() => Po(e), t * 1e3);
  return () => {
    (clearTimeout(r), n());
  };
}
var Io = (e) => Fo(e, Ji);
function Lo(e, t, n = Io) {
  let r = i(() => ({ done: T(e).done })),
    a;
  function o(t) {
    r.getState().done !== t &&
      (r.setState({ done: t }), ee(e, { found: [], done: t, told: !1 }));
  }
  return {
    use: r,
    finish() {
      r.getState().done ||
        (o(!0), w(`quest_completed`, { quest: e, prize: Mo(t) }), (a = n(t)));
    },
    reset() {
      (a?.(), (a = void 0), o(!1));
    },
  };
}
var Ro = {
    name: ki,
    seconds: 60,
    target: 1e4,
    start: { x: 6, y: 7, z: 55.6, yawDeg: -74 },
  },
  zo = Lo(Ro.name, [
    `Points challenge complete`,
    `Trail unlocked`,
    `AT THE DECK SHOP!`,
  ]);
zo.use.subscribe(({ done: e }, t) => {
  e !== t.done && Li(ki, e);
});
var Bo = zo.use,
  Vo = zo.finish;
zo.reset;
var Ho = ji,
  Uo = [`Package delivered`, `New item unlocked`, `AT THE CLOTHING SHOP!`],
  Wo = i(() => ({ carrying: !1, done: T(Ho).done }));
function Go(e, t) {
  let n = Wo.getState();
  (Wo.setState({ carrying: e, done: t }),
    t !== n.done && (ee(Ho, { found: [], done: t, told: !1 }), Li(Ho, t)));
}
function Ko() {
  let e = Wo.getState();
  e.done || (e.carrying || w(`delivery_accepted`), Go(!0, !1));
}
function qo() {
  (Wo.getState().done || w(`quest_completed`, { quest: Ho, prize: Mo(Uo) }),
    Go(!1, !0));
}
var Jo = () => Po(Uo),
  Yo = [`bricks`, `wavycheck`, `scurve`, `diagonal`],
  Xo = [
    [`#076C01`, `#FB6B58`],
    [`#003E2D`, `#CAE5D7`],
    [`#2B0037`, `#C288F7`],
    [`#F55706`, `#DCCBF5`],
    [`#4F6BE0`, `#F4E9C2`],
  ],
  Zo = { amp: 0.26 },
  Qo = {
    Ht: 1.836074,
    Hs: 1.272209,
    gW: 0.464811,
    kT: 0.378243,
    kS: 0.544937,
    PT: 1.22968,
    PS: 1.22852,
  },
  $o = {
    h: 0.6605,
    amp: 0.389,
    period: 4,
    tileH: 2.642,
    rowOff: -0.05284,
    phase0: 0.126,
  },
  es = {
    bricks: { channel: 0, tileCols: 2, tileRows: 2 },
    wavycheck: { channel: 1, tileCols: 2, tileRows: $o.tileH },
    scurve: {
      channel: 2,
      tileCols: 1,
      tileRows: { colW: 31.9128, period: 66.3851, tileH: 66.3851 / 31.9128 }
        .tileH,
    },
    diagonal: { channel: 3, tileCols: 1, tileRows: Qo.Ht + Qo.Hs },
  },
  ts = k(`bfcm_letters.glb`),
  ns = [`B`, `F`, `C`, `M`],
  rs = (e) => ns.includes(e),
  is = (e) => `bubble-${e}`,
  as = (e) => (e <= 0.04045 ? e / 12.92 : ((e + 0.055) / 1.055) ** 2.4);
function os(e) {
  let t = parseInt(e.replace(`#`, ``), 16);
  return [
    as(((t >> 16) & 255) / 255),
    as(((t >> 8) & 255) / 255),
    as((t & 255) / 255),
  ];
}
var ss = (e) => 0.2126 * e[0] + 0.7152 * e[1] + 0.0722 * e[2],
  cs = ([e, t]) =>
    ss(os(e)) <= ss(os(t)) ? { face: e, glow: t } : { face: t, glow: e },
  ls = { B: 4, F: 1, C: 2, M: 3 },
  us = Object.fromEntries(ns.map((e) => [e, cs(Xo[ls[e]])])),
  ds = (e) => e.userData.name ?? e.name,
  fs = /^bush_/i,
  ps = (e) => e.replace(/\.\d+$/, ``);
function ms(e, t) {
  let n = [];
  return (
    e.traverse((r) => {
      r !== e && ps(ds(r)) === t && n.push(r);
    }),
    n
  );
}
var hs = [`letter_`, `collect_`],
  gs = `POWER`,
  _s = `MILESTONE`,
  vs = `LETTERS`,
  ys = `letter`,
  bs = 1.25,
  xs = (e) => e.set !== `POWER` && e.set !== `MILESTONE`,
  Ss = (e) => hs.some((t) => e.startsWith(t));
function Cs(e, t) {
  for (let n = e; n && n !== t; n = n.parent) if (Ss(ds(n))) return !0;
  return !1;
}
function ws(e) {
  return (
    e
      .replace(/\.\d+$/, ``)
      .split(`_`)
      .pop() ?? ``
  )
    .slice(0, 1)
    .toUpperCase();
}
var Ts = (e) =>
    (e ?? ``)
      .split(/[\s,]+/)
      .map((e) => e.trim().toUpperCase())
      .filter(Boolean),
  Es = new et(),
  Ds = new et(),
  Os = new le();
function ks(e, t, n) {
  let r = e.clone(!0);
  return (
    t.decompose(r.position, r.quaternion, r.scale),
    r.position.sub(n),
    r.traverse((e) => {
      e.visible = !0;
    }),
    r
  );
}
function As(e, t) {
  for (let n of t) {
    let t = n.left.indexOf(e);
    if (!(t < 0)) return (n.left.splice(t, 1), n.word);
  }
  return vs;
}
function js(e, t, n, r = []) {
  (e.updateWorldMatrix(!0, !0), Es.copy(e.matrixWorld).invert());
  let i = r.map((e) => ({ word: e, left: [...e] })),
    a = [],
    o = (r) => {
      let s = ds(r);
      if (r !== e && Ss(s)) {
        let e = r.userData,
          o =
            typeof e.letter == `string` && e.letter
              ? e.letter.slice(0, 1).toUpperCase()
              : ws(s);
        if (!o) {
          console.warn(`[collect] ${s}: no letter in the name or props`);
          return;
        }
        Ds.multiplyMatrices(Es, r.matrixWorld);
        let c = !1;
        r.traverse((e) => {
          e.isMesh && (c = !0);
        });
        let l = new M();
        c
          ? Os.setFromObject(r).getCenter(l).applyMatrix4(Es)
          : l.setFromMatrixPosition(Ds);
        let u = c ? ks(r, Ds, l) : void 0,
          d =
            typeof e.set == `string` && e.set ? e.set.toUpperCase() : As(o, i);
        a.push({
          id: `${n}:${s}`,
          letter: o,
          set: d,
          position: l.add(new M(...t)),
          radius: typeof e.radius == `number` && e.radius > 0 ? e.radius : bs,
          ...(u ? { visual: u } : {}),
        });
      } else for (let e of r.children) o(e);
    };
  return (o(e), a);
}
function Ms(e, t, n) {
  let r = Math.max(0, t - n);
  return Array.from({ length: e }, (e, n) => {
    let i = `empty`;
    return (n < r ? (i = `filled`) : n < t && (i = `new`), { state: i });
  });
}
function Ns(e, t) {
  let n = T(e.name),
    r = i(() => ({ done: n.done, told: n.told, ...t?.(n) })),
    a = r.setState,
    o = new Set(n.found),
    s;
  function c() {
    let { done: t, told: n } = r.getState();
    ee(e.name, { found: [...o], done: t, told: n });
  }
  yr.getState().collectMany(n.found);
  let l = (t) => xr(t.levels).filter(e.has);
  function u(e) {
    let t = l(e);
    return {
      have: t.filter((t) => e.collected.has(t.id)).length,
      of: t.length,
    };
  }
  function d(t) {
    let n = l(t);
    if (n.length === 0) return;
    if (r.getState().done) {
      let e = n.filter((e) => !t.collected.has(e.id));
      e.length > 0 && t.collectMany(e.map((e) => e.id));
      return;
    }
    let i = n.filter((e) => t.collected.has(e.id)),
      u = i.filter((e) => !o.has(e.id));
    if (u.length === 0 && i.length === o.size) return;
    o = new Set(i.map((e) => e.id));
    let d = i.length === n.length;
    if ((d && a({ done: d }), c(), u.length === 0)) return;
    for (let t of u)
      w(`quest_piece_collected`, {
        quest: e.name,
        piece: t.id,
        have: i.length,
        of: n.length,
      });
    d && w(`quest_completed`, { quest: e.name, prize: Mo(e.prize) });
    let f = new Set(i.map((e) => e.id)),
      p = new Set(u.map((e) => e.id)),
      m = e.badges ? e.badges(n, f, p) : Ms(n.length, i.length, u.length);
    (Ar({
      kind: `progress`,
      kicker: e.kicker(u),
      count: `${i.length}/${n.length}`,
      text: d ? e.allFound : `${n.length - i.length} TO GO`,
      badges: m,
      durationMs: Cr,
    }),
      d && (e.onDone?.(), e.prize && (s = Fo(e.prize))));
  }
  return (
    yr.subscribe(d),
    {
      use: r,
      pieces: l,
      progress: u,
      finish() {
        let e = yr.getState();
        e.collectMany(l(e).map((e) => e.id));
      },
      tell() {
        (a({ told: !0 }), c());
      },
      reset() {
        (s?.(), (o = new Set()), a({ done: !1, told: !1 }), c());
        let e = yr.getState();
        e.uncollect(l(e).map((e) => e.id));
      },
    }
  );
}
var Ps = (e) => {
    let t = ns.indexOf(e);
    return t >= 0 ? t : ns.length;
  },
  Fs = Ns({
    name: Di,
    has: xs,
    kicker: (e) => (e.length === 1 ? `Letter ${e[0].letter}` : `Letters`),
    badges: (e, t, n) =>
      [...e]
        .sort((e, t) => Ps(e.letter) - Ps(t.letter))
        .map((e) => {
          let r = rs(e.letter) ? us[e.letter] : void 0,
            i = `empty`;
          return (
            n.has(e.id) ? (i = `new`) : t.has(e.id) && (i = `filled`),
            { label: e.letter || `?`, state: i, fill: r?.face, ink: r?.glow }
          );
        }),
    allFound: `ALL LETTERS FOUND`,
    prize: [`Letters complete`, `Deck unlocked`, `AT THE DECK SHOP!`],
  });
Fs.use.subscribe(({ done: e }, t) => {
  e !== t.done && Li(Di, e);
});
var Is = Fs.use;
Fs.pieces;
var Ls = Fs.progress;
(Fs.finish, Fs.reset);
var Rs = Ns({
  name: Ai,
  has: (e) => e.set === _s,
  kicker: (e) => {
    let t = e.length === 1 ? e[0].tier : void 0;
    return t
      ? `${t[0].toUpperCase()}${t.slice(1)} Milestone bag`
      : `Milestone bag`;
  },
  allFound: `ALL MILESTONES FOUND`,
  prize: [`Milestones complete`, `Deck unlocked`, `AT THE DECK SHOP!`],
});
Rs.use.subscribe(({ done: e }, t) => {
  e !== t.done && Li(Ai, e);
});
var zs = Rs.use,
  Bs = Rs.progress;
(Rs.finish, Rs.reset);
var Vs = { hold: 2.8, at: 0.9, back: 2.2 },
  Hs = null,
  Us = Ns(
    {
      name: `power`,
      has: (e) => e.set === gs,
      kicker: () => `Power icon`,
      allFound: `GLOBE RAMP POWERING UP`,
      onDone: () => {
        Hs
          ? jo.play({
              after: Er,
              spot: Hs.spot,
              shot: { ...Hs.shot, hold: Vs.hold, back: Vs.back },
              cue: { at: Vs.at, run: Js },
            })
          : Js();
      },
    },
    (e) => ({ on: e.done }),
  ),
  Ws = Us.use,
  Gs = Us.progress,
  Ks = () => Ws.getState().on;
function qs(e) {
  return (
    (Hs = e),
    () => {
      Hs === e && (Hs = null);
    }
  );
}
function Js() {
  (Ws.setState({ on: !0 }), sr(`quest`));
}
var Ys = Us.tell;
Us.finish;
var Xs = Lo(Oi, [`Time trial complete`, `Deck unlocked`, `AT THE DECK SHOP!`]);
Xs.use.subscribe(({ done: e }, t) => {
  e !== t.done && Li(Oi, e);
});
var Zs = Xs.use,
  Qs = Xs.finish;
Xs.reset;
var $s = (e) => [`${e} visited`, `Quest complete`, `COME BACK ANYTIME!`],
  ec = Lo(`outfitVisit`, $s(`Clothing shop`), Po),
  tc = Lo(`deckVisit`, $s(`Deck shop`), Po),
  nc = ec.use,
  rc = ec.finish;
ec.reset;
var ic = tc.use,
  ac = tc.finish;
tc.reset;
var oc = (e, t, n, { have: r, of: i }) => ({
    id: e,
    text: t,
    done: n,
    have: n ? i : r,
    of: i,
  }),
  sc = (e, t, n, r = 1) => ({ id: e, text: t, done: n >= r, have: n, of: r });
function cc() {
  let e = yr.getState(),
    t = Wo.getState();
  return [
    oc(`letters`, `Collect B-F-C-M`, Is.getState().done, Ls(e)),
    oc(`power`, `Find all infra zone power icons`, Ws.getState().done, Gs(e)),
    oc(
      `milestones`,
      `Track down hidden milestone bags`,
      zs.getState().done,
      Bs(e),
    ),
    sc(`trial`, `Beat the time trial at the beach`, Number(Zs.getState().done)),
    sc(
      `chef`,
      `Beat the food truck points challenge`,
      Number(Bo.getState().done),
    ),
    sc(
      `delivery`,
      `Deliver the package to the infra zone`,
      (t.done && 2) || Number(t.carrying),
      2,
    ),
    sc(`outfitVisit`, `Change your outfit`, Number(nc.getState().done)),
    sc(`deckVisit`, `Customize your deck`, Number(ic.getState().done)),
  ];
}
function lc() {
  let { have: e } = $r.getState();
  return Gr.map((t) => sc(t.id, t.text, e[t.id] ?? 0, Kr(t)));
}
var uc = (e, t) =>
    e !== void 0 &&
    e.id === t.id &&
    e.text === t.text &&
    e.done === t.done &&
    e.have === t.have &&
    e.of === t.of,
  dc = (e, t) =>
    e.length === t.length && t.every((t, n) => uc(e[n], t))
      ? e
      : t.map((t, n) => (uc(e[n], t) ? e[n] : t)),
  fc = (e, t) => (e.size === t.size && [...t].every((t) => e.has(t)) ? e : t);
function pc(e, t, n) {
  n.forEach((n, r) => {
    let i = t[r];
    i?.id === n.id &&
      i.of === n.of &&
      ((!i.done && n.done) || (i.have === 0 && n.have > 0)
        ? e.add(n.id)
        : n.have === 0 && e.delete(n.id));
  });
}
var mc = i(() => ({
  quests: cc(),
  challenges: lc(),
  fresh: new Set(),
  open: !1,
}));
function hc() {
  let e = mc.getState(),
    t = dc(e.quests, cc()),
    n = dc(e.challenges, lc());
  if (t === e.quests && n === e.challenges) return;
  let r = new Set(e.fresh);
  (pc(r, e.quests, t),
    pc(r, e.challenges, n),
    mc.setState({ quests: t, challenges: n, fresh: fc(e.fresh, r) }));
}
var gc = [yr, Is, Ws, zs, Zs, Wo, Bo, nc, ic, $r];
for (let e of gc) e.subscribe(hc);
function _c() {
  m.getState().mode === `skating` && mc.setState({ open: !0 });
}
function vc() {
  let { open: e, fresh: t } = mc.getState();
  e && mc.setState({ open: !1, fresh: t.size > 0 ? new Set() : t });
}
var yc = () => (mc.getState().open ? vc() : _c());
m.subscribe(({ mode: e }) => {
  e !== `skating` && vc();
});
var bc = {
    bfcm: `B-F-C-M - J3N2000`,
    jenny: `FEEL LIKE JENNY - J3N2000`,
    "kick-it": `KICK IT! - J3N2000`,
    chaching: `CHACHING! - J3N2000`,
    "slow-cuttah": `SLOW CUTTAH! - J3N2000`,
  },
  xc = `bfcm.radio.musicVolume`,
  Sc = 0.005,
  Cc = -60,
  wc = 20;
function Tc(e, t, n) {
  let r = n.length;
  if (r === 0 || e.length < 4) return;
  let i = Math.max(16, Math.min(e.length - 1, Math.floor(e.length * 0.25))),
    a = Math.max(1, i - 1);
  for (let o = 0; o < r; o++) {
    let s = o / Math.max(1, r - 1),
      l = Math.min(1, (o + 1) / Math.max(1, r - 1)),
      u = 1 + s ** 1.65 * a,
      d = 1 + l ** 1.65 * a,
      f,
      p = Math.min(i, Math.floor(u)),
      m = Math.min(i, Math.floor(d));
    if (m <= p) {
      let t = u - p,
        n = Number.isFinite(e[p]) ? e[p] : -120,
        r = Number.isFinite(e[Math.min(i, p + 1)])
          ? e[Math.min(i, p + 1)]
          : -120;
      f = n * (1 - t) + r * t;
    } else {
      f = -120;
      for (let t = p; t <= m; t++) {
        let n = e[t];
        Number.isFinite(n) && n > f && (f = n);
      }
    }
    let h = f + t + s * wc,
      g = c((h - Cc) / 37) ** 1.2,
      _ = g > n[o] ? 0.65 : 0.42;
    n[o] = n[o] * (1 - _) + g * _;
  }
}
function Ec() {
  try {
    let e = localStorage.getItem(xc);
    if (e === null) return null;
    let t = Number(e);
    return Number.isFinite(t) ? c(t) : null;
  } catch {
    return null;
  }
}
function Dc(e) {
  try {
    localStorage.setItem(xc, e.toFixed(2));
  } catch {}
}
var Oc = new (class {
    open = !1;
    lastOn = 1;
    listeners = new Set();
    snapshot;
    analyser = null;
    bins = null;
    tapped = null;
    constructor() {
      let e = typeof localStorage > `u` ? null : Ec();
      (e !== null &&
        (e <= Sc ? D.setMuted(!0) : ((this.lastOn = e), o.setVolume(e))),
        (this.snapshot = this.build()),
        D.subscribe(this.emit),
        o.subscribe(this.emit));
    }
    build() {
      let e = D.getSnapshot(),
        t = o.song;
      return {
        open: this.open,
        playing: !o.paused && !e.muted,
        muted: e.muted,
        volume: e.muted ? 0 : o.volume,
        track: { id: t, title: bc[t] ?? t.toUpperCase() },
      };
    }
    emit = () => {
      let e = this.build(),
        t = this.snapshot;
      if (
        e.open !== t.open ||
        e.playing !== t.playing ||
        e.muted !== t.muted ||
        e.volume !== t.volume ||
        e.track.id !== t.track.id
      ) {
        this.snapshot = e;
        for (let e of this.listeners) e();
      }
    };
    subscribe = (e) => (
      this.listeners.add(e),
      () => {
        this.listeners.delete(e);
      }
    );
    getSnapshot = () => this.snapshot;
    setOpen(e) {
      e !== this.open && ((this.open = e), this.syncTap(), this.emit());
    }
    toggleOpen() {
      this.setOpen(!this.open);
    }
    togglePlay() {
      this.snapshot.playing
        ? o.setPaused(!0)
        : (D.getSnapshot().muted &&
            (D.setMuted(!1), o.setVolume(this.lastOn), Dc(this.lastOn)),
          o.setPaused(!1));
    }
    nextTrack() {
      o.skip();
    }
    setVolume(e) {
      let t = c(e);
      t <= Sc
        ? (D.setMuted(!0), Dc(0))
        : ((this.lastOn = t),
          o.setVolume(t),
          D.getSnapshot().muted && D.setMuted(!1),
          Dc(t));
    }
    syncTap() {
      let e = D.ctx,
        t = D.busInput(`music`),
        n = this.open && e && t ? t : null;
      if (n !== this.tapped) {
        if (this.tapped && this.analyser)
          try {
            this.tapped.disconnect(this.analyser);
          } catch {}
        ((this.tapped = null),
          n &&
            e &&
            ((this.analyser && this.analyser.context === e) ||
              ((this.analyser = e.createAnalyser()),
              (this.analyser.fftSize = 512),
              (this.analyser.smoothingTimeConstant = 0.62),
              (this.bins = new Float32Array(this.analyser.frequencyBinCount))),
            n.connect(this.analyser),
            (this.tapped = n)));
      }
    }
    sampleLevels(e, t) {
      let n = e.length;
      this.open && !this.tapped && this.syncTap();
      let r = this.analyser,
        i = this.bins;
      if (!this.snapshot.playing || !r || !i || !this.tapped)
        for (let t = 0; t < n; t++) e[t] *= 0.78;
      else (r.getFloatFrequencyData(i), Tc(i, g(O, o.lufs), e));
    }
  })(),
  kc = 0.78,
  Ac = 0.7275,
  jc = {
    " ": 0.159,
    "\xA0": 0.159,
    0: 0.516,
    1: 0.31,
    2: 0.475,
    3: 0.484,
    4: 0.522,
    5: 0.474,
    6: 0.472,
    7: 0.437,
    8: 0.487,
    9: 0.472,
    A: 0.57,
    B: 0.504,
    C: 0.567,
    D: 0.55,
    E: 0.481,
    F: 0.46,
    G: 0.582,
    H: 0.562,
    I: 0.208,
    J: 0.445,
    K: 0.546,
    L: 0.439,
    M: 0.706,
    N: 0.569,
    O: 0.583,
    P: 0.497,
    Q: 0.583,
    R: 0.511,
    S: 0.518,
    T: 0.501,
    U: 0.55,
    V: 0.562,
    W: 0.788,
    X: 0.556,
    Y: 0.549,
    Z: 0.5,
    a: 0.443,
    b: 0.474,
    c: 0.441,
    d: 0.474,
    e: 0.444,
    f: 0.304,
    g: 0.474,
    h: 0.465,
    i: 0.201,
    j: 0.201,
    k: 0.439,
    l: 0.223,
    m: 0.7,
    n: 0.465,
    o: 0.46,
    p: 0.474,
    q: 0.474,
    r: 0.303,
    s: 0.416,
    t: 0.301,
    u: 0.465,
    v: 0.442,
    w: 0.654,
    x: 0.426,
    y: 0.442,
    z: 0.418,
    $: 0.518,
    ",": 0.196,
    ".": 0.196,
    "%": 0.753,
    "/": 0.293,
    "+": 0.517,
    "-": 0.351,
    ":": 0.196,
    "!": 0.199,
    "?": 0.453,
    "&": 0.513,
    "'": 0.216,
    "—": 0.78,
    "–": 0.39,
    "·": 0.196,
    "●": 0.516,
  };
typeof document < `u` &&
  document.fonts &&
  document.fonts.load(`750 16px "ShopifyInterOrganic"`, `$0,123456789`);
var Mc = Ac,
  Nc = 0.045,
  Pc = 0.46,
  Fc = 0.03,
  Ic = 2.2,
  Lc = [3, 7, 11],
  Rc = kc,
  zc = { soft: Nc, puff: Pc, track: 0.01 },
  Bc = (e, t, n = zc) => {
    let r = Mc * e,
      i = n.soft * r,
      a = (i * t) / 0.4;
    return {
      cap: r,
      freq: Ic / r,
      warp: 2 * Fc * r,
      sd: i,
      slope: a,
      intercept: 0.5 - n.puff * a,
    };
  },
  Vc = (e) => e * e * (3 - 2 * e);
function Hc(e, t, n) {
  let r = e === `\xA0` ? ` ` : e,
    i = n / kc,
    a = t && r >= `0` && r <= `9` ? jc[0] : jc[r];
  return a === void 0 ? (r === ` ` ? 0.24 * i : 0.5 * i) : a * i;
}
var Uc = [0, 0.52, 0.8, 1],
  Wc = [0.68, 1.045, 0.995, 1],
  Gc = 0.12,
  Kc = [
    0, 0.101, 0.336, 0.612, 0.863, 1.051, 1.162, 1.204, 1.192, 1.148, 1.092,
    1.039, 0.997, 0.97, 0.959, 0.959, 0.967, 0.979, 0.99, 0.999, 1,
  ];
function qc(e) {
  if (e <= 0) return 0;
  if (e >= 1) return 1;
  let t = e * (Kc.length - 1),
    n = Math.floor(t),
    r = t - n,
    i = Kc[n];
  return i + (Kc[Math.min(Kc.length - 1, n + 1)] - i) * r;
}
function Jc(e) {
  let t = 0,
    n = 1;
  for (let r = 0; r < 16; r++) {
    let r = (t + n) * 0.5,
      i = 1 - r;
    3 * i * i * r * 0.22 + 3 * i * r * r * 0.36 + r * r * r < e
      ? (t = r)
      : (n = r);
  }
  let r = (t + n) * 0.5,
    i = 1 - r;
  return 3 * i * i * r * 1 + 3 * i * r * r * 1 + r * r * r;
}
function Yc(e) {
  if (e <= 0) return Wc[0];
  if (e >= 1) return 1;
  let t = Jc(e);
  for (let e = 1; e < Uc.length; e++)
    if (t <= Uc[e]) {
      let n = (t - Uc[e - 1]) / (Uc[e] - Uc[e - 1]);
      return Wc[e - 1] + (Wc[e] - Wc[e - 1]) * n;
    }
  return 1;
}
function Xc(e) {
  let t = Gc * (1 - qc(e)),
    n = Yc(e);
  return `translate3d(0, ${t.toFixed(4)}em, 0) scale(${n.toFixed(4)})`;
}
function Zc(e) {
  if (e <= 0) return 0.46;
  if (e >= 1) return 0.56;
  if (e < 0.45) return 0.46 + 0.18 * Jc(e / 0.45);
  let t = (e - 0.45) / 0.55;
  return 0.64 - t * t * (0.64 - 0.56);
}
function Qc(e) {
  return `translate3d(0, ${(Gc * (0.95 - 0.15 * Math.min(1, Math.max(0, e)))).toFixed(4)}em, 0) scale(${Zc(e).toFixed(4)})`;
}
var $c = new Map(),
  el = new Map(),
  tl = new Map(),
  nl = 0;
function rl() {
  nl ||= requestAnimationFrame(ll);
}
function il() {
  nl &&
    $c.size === 0 &&
    el.size === 0 &&
    tl.size === 0 &&
    (cancelAnimationFrame(nl), (nl = 0));
}
function al(e, t = performance.now()) {
  ((e.style.transform = Xc(0)), el.set(e, { t0: t }), rl());
}
function ol(e) {
  el.delete(e) && ((e.style.transform = ``), il());
}
function sl(e, t, n = performance.now()) {
  ((e.style.transform = `translate3d(${t.toFixed(4)}em, 0, 0)`),
    tl.set(e, { t0: n, dx: t }),
    rl());
}
function cl(e) {
  tl.delete(e) && ((e.style.transform = ``), il());
}
function ll(e) {
  nl = 0;
  for (let [t, n] of $c) {
    if (
      (n.phase === 0 &&
        e >= n.shrinkAt &&
        ((n.phase = n.fromEl ? 1 : 2),
        n.phase === 2 && (n.dotEl.style.visibility = `visible`)),
      n.phase === 1)
    ) {
      if (e >= n.dotAt)
        (n.fromEl &&
          ((n.fromEl.style.visibility = ``), (n.fromEl.style.transform = ``)),
          (n.dotEl.style.visibility = `visible`),
          (n.dotEl.style.transform = Qc(0)),
          (n.phase = 2));
      else if (n.fromEl) {
        let t = Math.max(0, Math.min(1, (e - n.shrinkAt) / 88)),
          r = t * t * (3 - 2 * t),
          i = 1 - 0.35 * r,
          a = 0.09 * r;
        n.fromEl.style.transform = `translate3d(0, ${a.toFixed(4)}em, 0) scale(${i.toFixed(4)})`;
      }
    }
    if (n.phase === 2) {
      if (e >= n.endAt)
        (n.fromEl &&
          ((n.fromEl.style.visibility = ``), (n.fromEl.style.transform = ``)),
          (n.dotEl.style.visibility = ``),
          (n.dotEl.style.transform = ``),
          (n.toEl.style.visibility = ``),
          $c.delete(t),
          al(n.toEl, e));
      else {
        let t = Math.max(0, Math.min(1, (e - n.dotAt) / 105));
        n.dotEl.style.transform = Qc(t);
      }
    }
  }
  for (let [t, n] of el) {
    let r = (e - n.t0) / 300;
    r >= 1
      ? ((t.style.transform = ``), el.delete(t))
      : (t.style.transform = Xc(r));
  }
  for (let [t, n] of tl) {
    let r = (e - n.t0) / 340;
    if (r >= 1) ((t.style.transform = ``), tl.delete(t));
    else {
      let e = n.dx * (1 - Vc(r));
      t.style.transform = `translate3d(${e.toFixed(4)}em, 0, 0)`;
    }
  }
  ($c.size > 0 || el.size > 0 || tl.size > 0) &&
    (nl = requestAnimationFrame(ll));
}
function ul(e) {
  let t = $c.get(e);
  (t &&
    (t.fromEl &&
      ((t.fromEl.style.visibility = ``), (t.fromEl.style.transform = ``)),
    (t.dotEl.style.visibility = ``),
    (t.dotEl.style.transform = ``),
    (t.toEl.style.visibility = ``),
    $c.delete(e)),
    ol(e),
    il());
}
function dl(e, t, n, r) {
  let i = performance.now(),
    a = Math.max(0, r),
    o = i + a,
    s = o + (e ? 88 : 0),
    c = s + 105;
  (e
    ? ((e.style.visibility = `visible`),
      (e.style.transform = ``),
      (t.style.visibility = `hidden`),
      (t.style.transform = ``),
      (n.style.visibility = `hidden`))
    : a > 0
      ? ((t.style.visibility = `hidden`),
        (t.style.transform = ``),
        (n.style.visibility = `hidden`))
      : ((t.style.visibility = `visible`),
        (t.style.transform = `scale(${Zc(0).toFixed(4)})`),
        (n.style.visibility = `hidden`)),
    $c.set(n, {
      fromEl: e,
      dotEl: t,
      toEl: n,
      shrinkAt: o,
      dotAt: s,
      endAt: c,
      phase: a > 0 ? 0 : e ? 1 : 2,
    }),
    rl());
}
var fl = (e, t, n = !1) => {
    let r = document.createElement(`span`);
    return (
      (r.className = e),
      n && r.setAttribute(`aria-hidden`, `true`),
      t.appendChild(r),
      r
    );
  },
  pl = (e, t) => (t && /[0-9]/.test(e) ? `0` : e),
  ml = (e) =>
    typeof e.getAnimations == `function` &&
    typeof CSSAnimation < `u` &&
    e
      .getAnimations()
      .some((e) => e instanceof CSSAnimation && e.playState === `running`),
  hl = class {
    line;
    squeeze;
    tabular;
    plain;
    cooldownMs;
    digitsOnly;
    staggerMs;
    slots = [];
    value = ``;
    constructor(e, t = {}, n = ``) {
      ((this.line = e),
        (this.squeeze = t.squeeze ?? Rc),
        (this.tabular = !!t.tabular),
        (this.plain = !!t.plain),
        (this.cooldownMs = t.cooldownMs ?? 0),
        (this.digitsOnly = !!t.digitsOnly),
        (this.staggerMs = t.staggerMs ?? 42),
        n && this.setValue(n, !1));
    }
    destroy() {
      for (let e of this.slots) this.cleanupSlot(e);
      ((this.slots.length = 0),
        (this.line.textContent = ``),
        (this.value = ``));
    }
    cleanupSlot(e) {
      (ul(e.to), cl(e.slot));
    }
    createSlot(e, t) {
      let n = fl(`on-ch`, this.line);
      n.style.setProperty(`--i`, String(t));
      let r = fl(`on-g`, n),
        i = fl(`on-w`, r, !0),
        a = fl(`on-to`, r),
        o = fl(`on-from`, r, !0),
        s = document.createElement(`i`);
      return (
        (s.className = `on-dot`),
        s.setAttribute(`aria-hidden`, `true`),
        (s.textContent = `●`),
        r.appendChild(s),
        (i.textContent = pl(e, this.tabular)),
        (a.textContent = e),
        (o.textContent = e),
        { ch: e, slot: n, group: r, w: i, to: a, from: o, dot: s, at: -340 }
      );
    }
    setValue(e, t = !0) {
      if (e === this.value) return;
      let n = this.value;
      ((this.value = e),
        this.line.getAttribute(`aria-label`) !== e &&
          this.line.setAttribute(`aria-label`, e));
      let r = [...e.replace(/ /g, `\xA0`)],
        i = this.slots.length,
        a = t && n.length > 0;
      for (; this.slots.length > r.length;) {
        let e = this.slots.pop();
        (this.cleanupSlot(e), e.slot.remove());
      }
      let o = performance.now(),
        s = a && !this.tabular,
        c = Math.min(i, r.length),
        l = 0,
        u = 0,
        d = 0,
        f = [];
      for (let e = 0; e < r.length; e++) {
        let t = r[e];
        if (e >= i) {
          let n = this.createSlot(t, e);
          (i > 0 &&
            ((n.slot.dataset.live = ``),
            a &&
              t !== `\xA0` &&
              (this.plain ? al(n.to, o) : dl(null, n.dot, n.to, 0))),
            this.slots.push(n));
          continue;
        }
        let n = this.slots[e],
          p = n.ch,
          m = 0;
        if (s && e < c) {
          let e = Hc(p, !1, this.squeeze),
            n = Hc(t, !1, this.squeeze);
          ((m = l + e * 0.5 - (u + n * 0.5)), (l += e), (u += n));
        }
        let h = a && (ml(n.group) || ml(n.to));
        if (p !== t) {
          n.ch = t;
          let e = pl(t, this.tabular);
          (n.w.textContent !== e && (n.w.textContent = e),
            (n.from.textContent = p),
            (n.to.textContent = t),
            ul(n.to));
          let r = this.cooldownMs <= 0 || o - n.at > this.cooldownMs;
          n.at = o;
          let i = t !== `\xA0` && (!this.digitsOnly || /\d/.test(t));
          if (a && r && i && !h) {
            let e = Math.min(d, 6) * this.staggerMs;
            (d++, this.plain ? al(n.to, o) : dl(n.from, n.dot, n.to, e));
          }
        }
        s && !h && Math.abs(m) >= 0.025 && f.push({ s: n, dx: m });
      }
      if (f.length > 0 && (this.cooldownMs <= 0 || d > 0))
        for (let { s: e, dx: t } of f) sl(e.slot, t, o);
    }
  },
  gl = new WeakMap();
function _l(e, t, n = Rc, r = zc, i = !1) {
  let a = gl.get(e);
  if ((a && a.root.parentNode !== e && (a.ctrl.destroy(), (a = void 0)), !a)) {
    let t = document.createElement(`span`),
      o = Math.abs(n - kc) > 0.001;
    ((t.className = `mm-num${i ? ` is-tabular` : ``}${o ? ` has-sx` : ``}`),
      t.style.setProperty(`--squeeze`, String(n)),
      r !== zc && (t.style.letterSpacing = `${r.track}em`));
    let s = fl(`on-line`, t);
    s.setAttribute(`role`, `img`);
    let c = fl(`mm-num-sizer`, t, !0);
    (e.replaceChildren(t),
      (a = {
        root: t,
        sizer: c,
        ctrl: new hl(s, {
          squeeze: n,
          tabular: i,
          cooldownMs: 340,
          digitsOnly: !0,
        }),
        text: ``,
      }),
      gl.set(e, a));
  }
  a.text !== t &&
    ((a.text = t),
    (a.sizer.textContent = i ? t.replace(/[0-9]/g, `0`) : t),
    a.ctrl.setValue(t, !0));
}
var q = n(),
  vl = (0, K.memo)(function ({
    value: e,
    squeeze: t = Rc,
    instant: n,
    tabular: r,
    sizer: i,
    plain: a,
  }) {
    let o = (0, K.useRef)(null),
      s = (0, K.useRef)(null),
      c = (0, K.useRef)(e);
    ((c.current = e),
      (0, K.useLayoutEffect)(() => {
        let e = o.current;
        if (!e) return;
        let n = new hl(e, { squeeze: t, tabular: !!r, plain: !!a }, c.current);
        return (
          (s.current = n),
          () => {
            (n.destroy(), (s.current = null));
          }
        );
      }, [a, r, t]),
      (0, K.useLayoutEffect)(() => {
        s.current?.setValue(e, !n);
      }, [e, n]));
    let l = !a && Math.abs(t - 0.78) > 0.001;
    return (0, q.jsxs)(`span`, {
      className: `mm-num${a ? ` is-plain` : ``}${r ? ` is-tabular` : ``}${l ? ` has-sx` : ``}`,
      style: { "--squeeze": t },
      children: [
        (0, q.jsx)(`span`, {
          className: `on-line`,
          ref: o,
          role: `img`,
          "aria-label": e,
        }),
        (0, q.jsx)(`span`, {
          className: `mm-num-sizer`,
          "aria-hidden": !0,
          children: (i ?? e).replace(/[0-9]/g, `0`),
        }),
      ],
    });
  });
function yl(e) {
  let [t, n] = (0, K.useState)(!e);
  return (
    !e && !t && n(!0),
    { hidden: e && !t, cls: e && t ? ` hud-off` : `` }
  );
}
var bl = 2048,
  xl = 1024,
  Sl = {
    AC: 0,
    AD: 1,
    AE: 2,
    AF: 3,
    AG: 4,
    AI: 5,
    AL: 6,
    AM: 7,
    AN: 8,
    AO: 9,
    AQ: 10,
    AR: 11,
    AS: 12,
    AT: 13,
    AU: 14,
    AW: 15,
    AX: 16,
    AZ: 17,
    BA: 18,
    BB: 19,
    BD: 20,
    BE: 21,
    BF: 22,
    BG: 23,
    BH: 24,
    BI: 25,
    BJ: 26,
    BL: 27,
    BM: 28,
    BN: 29,
    BO: 30,
    BQ: 31,
    BR: 32,
    BS: 33,
    BT: 34,
    BV: 35,
    BW: 36,
    BY: 37,
    BZ: 38,
    CA: 39,
    CC: 40,
    CD: 41,
    CF: 42,
    CG: 43,
    CH: 44,
    CI: 45,
    CK: 46,
    CL: 47,
    CM: 48,
    CN: 49,
    CO: 50,
    CP: 51,
    CR: 52,
    CU: 53,
    CV: 54,
    CW: 55,
    CX: 56,
    CY: 57,
    CZ: 58,
    DE: 59,
    DG: 60,
    DJ: 61,
    DK: 62,
    DM: 63,
    DO: 64,
    DZ: 65,
    EA: 66,
    EC: 67,
    EE: 68,
    EG: 69,
    EH: 70,
    ER: 71,
    ES: 72,
    ET: 73,
    EU: 74,
    FI: 75,
    FJ: 76,
    FK: 77,
    FM: 78,
    FO: 79,
    FR: 80,
    GA: 81,
    GB: 82,
    GD: 83,
    GE: 84,
    GF: 85,
    GG: 86,
    GH: 87,
    GI: 88,
    GL: 89,
    GM: 90,
    GN: 91,
    GP: 92,
    GQ: 93,
    GR: 94,
    GS: 95,
    GT: 96,
    GU: 97,
    GW: 98,
    GY: 99,
    HK: 100,
    HM: 101,
    HN: 102,
    HR: 103,
    HT: 104,
    HU: 105,
    IC: 106,
    ID: 107,
    IE: 108,
    IL: 109,
    IM: 110,
    IN: 111,
    IO: 112,
    IQ: 113,
    IR: 114,
    IS: 115,
    IT: 116,
    JE: 117,
    JM: 118,
    JO: 119,
    JP: 120,
    KE: 121,
    KG: 122,
    KH: 123,
    KI: 124,
    KM: 125,
    KN: 126,
    KP: 127,
    KR: 128,
    KW: 129,
    KY: 130,
    KZ: 131,
    LA: 132,
    LB: 133,
    LC: 134,
    LI: 135,
    LK: 136,
    LR: 137,
    LS: 138,
    LT: 139,
    LU: 140,
    LV: 141,
    LY: 142,
    MA: 143,
    MC: 144,
    MD: 145,
    ME: 146,
    MF: 147,
    MG: 148,
    MH: 149,
    MK: 150,
    ML: 151,
    MM: 152,
    MN: 153,
    MO: 154,
    MP: 155,
    MQ: 156,
    MR: 157,
    MS: 158,
    MT: 159,
    MU: 160,
    MV: 161,
    MW: 162,
    MX: 163,
    MY: 164,
    MZ: 165,
    NA: 166,
    NC: 167,
    NE: 168,
    NF: 169,
    NG: 170,
    NI: 171,
    NL: 172,
    NO: 173,
    NP: 174,
    NR: 175,
    NU: 176,
    NZ: 177,
    OM: 178,
    PA: 179,
    PE: 180,
    PF: 181,
    PG: 182,
    PH: 183,
    PK: 184,
    PL: 185,
    PM: 186,
    PN: 187,
    PR: 188,
    PS: 189,
    PT: 190,
    PW: 191,
    PY: 192,
    QA: 193,
    RE: 194,
    RO: 195,
    RS: 196,
    RU: 197,
    RW: 198,
    SA: 199,
    SB: 200,
    SC: 201,
    SD: 202,
    SE: 203,
    SG: 204,
    SH: 205,
    SI: 206,
    SJ: 207,
    SK: 208,
    SL: 209,
    SM: 210,
    SN: 211,
    SO: 212,
    SR: 213,
    SS: 214,
    ST: 215,
    SV: 216,
    SX: 217,
    SY: 218,
    SZ: 219,
    TA: 220,
    TC: 221,
    TD: 222,
    TF: 223,
    TG: 224,
    TH: 225,
    TJ: 226,
    TK: 227,
    TL: 228,
    TM: 229,
    TN: 230,
    TO: 231,
    TR: 232,
    TT: 233,
    TV: 234,
    TW: 235,
    TZ: 236,
    UA: 237,
    UG: 238,
    UM: 239,
    UN: 240,
    US: 241,
    UY: 242,
    UZ: 243,
    VA: 244,
    VC: 245,
    VE: 246,
    VG: 247,
    VI: 248,
    VN: 249,
    VU: 250,
    WF: 251,
    WS: 252,
    XK: 253,
    YE: 254,
    YT: 255,
    ZA: 256,
    ZM: 257,
    ZW: 258,
    XX: 259,
  },
  Cl = /^[A-Z]{2}$/;
function wl(e) {
  if (typeof e != `string`) return null;
  let t = e.trim().toUpperCase();
  return Cl.test(t) ? t : null;
}
function Tl(e) {
  let t = wl(e);
  if (!t) return null;
  let n = Sl[t],
    r = typeof n == `number` ? n : Sl.XX;
  return typeof r == `number`
    ? { col: r % 20, row: Math.floor(r / 20), index: r }
    : null;
}
var El =
    typeof document > `u` ||
    typeof document.getElementById != `function` ||
    document.getElementById(`root`)?.dataset.multiplayer !== `false`,
  Dl =
    typeof document > `u` ||
    typeof document.getElementById != `function` ||
    document.getElementById(`root`)?.dataset.playerFlags !== `false`;
El || (document.documentElement.dataset.multiplayer = `off`);
var Ol = new URL(`flags-atlas-bF-6i3a6.webp`, import.meta.url).href,
  kl = class {
    source;
    onLeft;
    seats = Array.from({ length: 7 }, () => null);
    epochs = Array.from({ length: 7 }, () => 0);
    freedAt = Array.from({ length: 7 }, () => -1 / 0);
    listeners = new Set();
    warned = !1;
    constructor(e, t = () => {}) {
      ((this.source = e), (this.onLeft = t));
    }
    start() {
      this.update();
      let e = this.source.subscribe(() => this.update());
      return () => {
        e();
        for (let e = 0; e < 7; e++) this.free(e);
      };
    }
    update() {
      let e = this.source.peers,
        t = this.source.level ?? `beach`,
        n = (n) => {
          let r = e.get(n);
          return r !== void 0 && (r.level ?? `beach`) === t;
        };
      for (let e = 0; e < 7; e++) {
        let t = this.seats[e];
        t !== null && !n(t) && this.free(e);
      }
      for (let t of e.keys()) {
        if (!n(t) || this.seats.includes(t)) continue;
        let e = this.longestFree();
        if (e < 0) {
          (this.warned ||
            console.warn(
              `[roster] more than 7 others in the room: the rest aren't drawn`,
            ),
            (this.warned = !0));
          break;
        }
        ((this.seats[e] = t), this.epochs[e]++);
      }
      for (let e of this.listeners) e();
    }
    subscribe = (e) => (
      this.listeners.add(e),
      () => {
        this.listeners.delete(e);
      }
    );
    longestFree() {
      let e = -1;
      for (let t = 0; t < 7; t++)
        this.seats[t] === null &&
          (e < 0 || this.freedAt[t] < this.freedAt[e]) &&
          (e = t);
      return e;
    }
    free(e) {
      let t = this.seats[e];
      t !== null &&
        ((this.seats[e] = null),
        this.epochs[e]++,
        (this.freedAt[e] = performance.now()),
        this.onLeft(t));
    }
  },
  Al = 7,
  jl = 1.14,
  Ml = 0.49,
  Nl = Array.from({ length: Al }, () => ({
    active: !1,
    country: null,
    x: 0,
    y: 0,
    z: 0,
    riderFade: 1,
    anchored: !1,
  })),
  Pl = Array.from({ length: Al }, (e, t) => ({
    seat: t,
    inRange: !1,
    country: null,
    x: 0,
    y: 0,
    z: 0,
    dist: 0,
  }));
function Fl(e, t) {
  if (e < 0 || e >= Al) return;
  let n = Nl[e];
  ((n.active = t.active),
    (n.country = wl(t.country)),
    (n.x = t.x),
    (n.y = t.y),
    (n.z = t.z),
    (n.riderFade = t.riderFade),
    (n.anchored = !!t.anchored));
}
function Il(e) {
  if (e < 0 || e >= Al) return;
  let t = Nl[e];
  ((t.active = !1),
    (t.country = null),
    (t.x = 0),
    (t.y = 0),
    (t.z = 0),
    (t.riderFade = 1),
    (t.anchored = !1),
    (Pl[e].inRange = !1));
}
var Ll = !1;
function Rl(e) {
  Ll = e;
}
function zl() {
  return Ll;
}
function Bl(e, t) {
  return e && Number.isFinite(t) && t <= 0.55;
}
function Vl(e, t, n) {
  let r = t.x - n.x,
    i = t.y - n.y,
    a = t.z - n.z,
    o = Math.sqrt(r * r + i * i + a * a),
    s = t.active && t.country !== null;
  ((e.inRange = Bl(s, t.riderFade)),
    (e.dist = o),
    s &&
      ((e.country = t.country),
      (e.x = t.x),
      (e.y = t.anchored ? t.y : t.y + jl),
      (e.z = t.z)));
}
function Hl(e, t) {
  if (t) {
    for (let e = 0; e < Al; e++) Pl[e].inRange = !1;
    return Pl;
  }
  for (let t = 0; t < Al; t++) Vl(Pl[t], Nl[t], e);
  return Pl;
}
var Ul = `SKATEDEV`,
  Wl = `BCDFGHJKMNPQRSTVWXZ256789`,
  Gl =
    `KKK.NGG.NGR.N66.FCK.FK.FGT.FG.CNT.KNT.SHT.DCK.DK.CK.PSS.SS.HH.88.WTF.STFU.NZ.JZZ.TWT.PRN.SX.XXX.CM.KMS.KYS.RP`.split(
      `.`,
    ),
  Kl = RegExp(`^[${Wl}]{6}$`);
function ql(e) {
  return /^[A-Z0-9]{1,16}$/.test(e);
}
function Jl(e) {
  return e === `SKATEDEV` || (Kl.test(e) && !Gl.some((t) => e.includes(t)));
}
function Yl() {
  for (;;) {
    let e = new Uint32Array(6);
    crypto.getRandomValues(e);
    let t = Array.from(e, (e) => Wl[e % 25]).join(``);
    if (Jl(t)) return t;
  }
}
function Xl(e) {
  let t = new URLSearchParams(e).get(`code`);
  if (t === null) return Ul;
  let n = t
    .split(`?`)[0]
    .normalize(`NFD`)
    .replace(/[^A-Za-z0-9]/g, ``)
    .toUpperCase()
    .slice(0, 16);
  return ql(n) ? n : null;
}
var Zl = (0, K.createContext)(null);
function Ql() {
  let e = (0, K.useContext)(Zl);
  if (!e) throw Error(`Multiplayer hooks require MultiplayerProvider`);
  return e;
}
var $l = (0, K.memo)(function () {
    return (0, q.jsxs)(`svg`, {
      className: `skn-icon`,
      viewBox: `0 0 24 24`,
      fill: `none`,
      stroke: `currentColor`,
      strokeWidth: 2.1,
      strokeLinecap: `round`,
      strokeLinejoin: `round`,
      "aria-hidden": `true`,
      children: [
        (0, q.jsx)(`circle`, { cx: `9`, cy: `7`, r: `4` }),
        (0, q.jsx)(`path`, { d: `M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2` }),
        (0, q.jsx)(`path`, { d: `M16 3.13a4 4 0 0 1 0 7.75` }),
        (0, q.jsx)(`path`, { d: `M22 21v-2a4 4 0 0 0-3-3.87` }),
      ],
    });
  }),
  eu = (0, K.memo)(function () {
    return (0, q.jsxs)(`svg`, {
      className: `skn-link`,
      viewBox: `0 0 24 24`,
      fill: `none`,
      stroke: `currentColor`,
      strokeWidth: 2.4,
      strokeLinecap: `round`,
      strokeLinejoin: `round`,
      "aria-hidden": `true`,
      children: [
        (0, q.jsx)(`path`, {
          d: `M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2`,
        }),
        (0, q.jsx)(`path`, {
          d: `M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2`,
        }),
      ],
    });
  }),
  tu = (0, K.memo)(function () {
    return (0, q.jsx)(`svg`, {
      viewBox: `0 0 24 24`,
      fill: `none`,
      stroke: `currentColor`,
      strokeWidth: 2.6,
      strokeLinecap: `round`,
      strokeLinejoin: `round`,
      "aria-hidden": `true`,
      children: (0, q.jsx)(`path`, { d: `M5 12h13M13 6l6 6-6 6` }),
    });
  });
function nu(e, t = !1) {
  let n = new URL(location.href),
    r = [`live`, `external`].flatMap((e) => {
      let t = n.searchParams.get(e);
      return t === null ? [] : [[e, t]];
    });
  if ((t && (n.search = ``), t)) for (let [e, t] of r) n.searchParams.set(e, t);
  return (
    t && ((n.pathname = d), (n.hash = ``)),
    e ? n.searchParams.set(`code`, e) : n.searchParams.delete(`code`),
    n.toString()
  );
}
var ru = [
    `#f55706`,
    `#4f6be0`,
    `#076c01`,
    `#c288f7`,
    `#fb6b58`,
    `#003e2d`,
    `#2b0037`,
    `#dccbf5`,
    `#cae5d7`,
    `#000000`,
  ],
  iu = `${((bl / 96) * 100).toFixed(4)}% ${((xl / 70) * 100).toFixed(4)}%`,
  au = bl - 96,
  ou = xl - 70,
  su =
    typeof Intl < `u` && typeof Intl.DisplayNames == `function`
      ? new Intl.DisplayNames([`en`], { type: `region` })
      : null;
function cu(e, t) {
  let n = wl(e),
    r;
  if (n && n !== `XX` && su)
    try {
      r = su.of(n);
    } catch {
      r = void 0;
    }
  return t ? (r ? `You · ${r}` : `You`) : (r ?? `Skater`);
}
function lu(e) {
  let t = Tl(e) ?? Tl(`XX`);
  if (!t) return {};
  let n = t.col * 100 + 2,
    r = t.row * 76 + 3;
  return {
    backgroundImage: `url("${Ol}")`,
    backgroundSize: iu,
    backgroundPosition: `${((n / au) * 100).toFixed(4)}% ${((r / ou) * 100).toFixed(4)}%`,
  };
}
var uu = (0, K.memo)(function ({ skaters: e, seatKey: t, status: n }) {
  let r = n === `connected`,
    i = t ? t.split(`,`) : [];
  return (0, q.jsxs)(`div`, {
    className: `skn-seats`,
    children: [
      (0, q.jsxs)(`div`, {
        className: Dl ? `skn-dots is-flags` : `skn-dots`,
        children: [
          Array.from({ length: 8 }, (t, n) => {
            let r = n < e;
            if (!Dl)
              return (0, q.jsx)(
                `i`,
                {
                  className: r ? `is-in` : void 0,
                  style: r ? { background: ru[n] } : void 0,
                },
                n,
              );
            let a = r ? (i[n] ?? `XX`) : ``,
              o = r ? cu(a, n === 0) : void 0;
            return (0, q.jsx)(
              `i`,
              {
                className: r
                  ? n === 0
                    ? `is-flag is-in is-self`
                    : `is-flag is-in`
                  : `is-flag`,
                style: r ? lu(a) : void 0,
                title: o,
                "aria-label": o,
              },
              n,
            );
          }),
          r && !Dl
            ? (0, q.jsx)(`span`, { className: `skn-of`, children: `${e}/8` })
            : null,
        ],
      }),
      n === `connecting` || n === `offline`
        ? (0, q.jsx)(`div`, {
            className: `skn-state`,
            children: (0, q.jsxs)(`span`, {
              className: `skn-status-pill is-${n}`,
              children: [
                (0, q.jsx)(`span`, {
                  className: `skn-lamp is-${n}`,
                  "aria-hidden": `true`,
                }),
                (0, q.jsx)(`b`, { children: yu[n] }),
              ],
            }),
          })
        : null,
    ],
  });
});
function du({ children: e }) {
  return (0, q.jsxs)(q.Fragment, {
    children: [
      e,
      (0, q.jsx)(`span`, {
        className: `skn-fill`,
        "aria-hidden": `true`,
        children: e,
      }),
    ],
  });
}
var fu = (0, K.memo)(function ({
    isPrivate: e,
    code: t,
    skaters: n,
    seatKey: r,
    status: i,
    copied: a,
    copy: o,
    move: s,
    className: c = ``,
    out: l = !1,
  }) {
    return (0, q.jsxs)(`div`, {
      className: `skn-face${e ? ` is-private` : ``}${c}`,
      "aria-hidden": l || void 0,
      inert: l,
      children: [
        (0, q.jsx)(`div`, {
          className: `skn-label`,
          children: e
            ? Jl(t)
              ? (0, q.jsxs)(q.Fragment, {
                  children: [
                    `Private room · `,
                    (0, q.jsx)(`b`, { children: t }),
                  ],
                })
              : `Private room`
            : `Multiplayer · Public room`,
        }),
        e
          ? (0, q.jsxs)(`div`, {
              className: `skn-title`,
              "aria-label": `Skate with friends`,
              children: [
                (0, q.jsx)(vl, { value: `skate with` }),
                (0, q.jsx)(vl, { value: `friends` }),
              ],
            })
          : null,
        (0, q.jsx)(uu, { skaters: n, seatKey: r, status: i }),
        e
          ? (0, q.jsxs)(q.Fragment, {
              children: [
                (0, q.jsxs)(`button`, {
                  type: `button`,
                  className: `skn-btn skn-copy`,
                  "data-component-name": `copy-invite-link`,
                  onClick: o,
                  children: [
                    (0, q.jsx)(`span`, { className: `hud-hit` }),
                    (0, q.jsxs)(du, {
                      children: [
                        (0, q.jsx)(eu, {}),
                        (0, q.jsx)(`span`, {
                          children: a ? `Link copied` : `Copy invite link`,
                        }),
                      ],
                    }),
                  ],
                }),
                (0, q.jsx)(`p`, {
                  className: `skn-note`,
                  children: `Friends join your room from the link`,
                }),
                (0, q.jsxs)(`button`, {
                  type: `button`,
                  className: `skn-btn skn-leave`,
                  "data-component-name": `leave-room`,
                  onClick: () => s(null),
                  children: [
                    (0, q.jsx)(`span`, { className: `hud-hit` }),
                    (0, q.jsx)(du, { children: `Leave room` }),
                  ],
                }),
              ],
            })
          : (0, q.jsxs)(`button`, {
              type: `button`,
              className: `skn-go`,
              "data-component-name": `create-private-room`,
              onClick: () => s(Yl()),
              children: [
                (0, q.jsx)(`span`, { className: `hud-hit` }),
                (0, q.jsxs)(du, {
                  children: [
                    (0, q.jsxs)(`span`, {
                      className: `skn-go-title`,
                      "aria-label": `Skate with friends`,
                      children: [
                        (0, q.jsx)(vl, { value: `skate with` }),
                        (0, q.jsx)(vl, { value: `friends` }),
                      ],
                    }),
                    (0, q.jsx)(`span`, {
                      className: `skn-go-sub`,
                      children: `+ Create private room`,
                    }),
                    (0, q.jsx)(`span`, {
                      className: `skn-go-arrow`,
                      children: (0, q.jsx)(tu, {}),
                    }),
                  ],
                }),
              ],
            }),
      ],
    });
  }),
  pu = { in: 550, out: 420, ease: `cubic-bezier(0.22, 1, 0.36, 1)` };
function mu(e, t) {
  return (0, K.useSyncExternalStore)(e.subscribe, t, t);
}
var hu = (e) => e.stopPropagation(),
  gu = new Set();
function _u() {
  for (let e of gu) e();
}
function vu(e) {
  let t = e.room.status;
  return t === `connected`
    ? `connected`
    : e.presence.away
      ? `away`
      : t === `offline` || t === `failed`
        ? `offline`
        : `connecting`;
}
var yu = {
    connected: `Connected`,
    connecting: `Connecting…`,
    offline: `Offline`,
  },
  bu = (0, K.memo)(function ({ hidden: e = !1 }) {
    let t = Ql(),
      n = mu(t, () => vu(t)),
      r = mu(t, () => t.peers.size),
      i = mu(t, () => {
        if (vu(t) !== `connected`) return ``;
        let e = [t.country ?? `XX`];
        for (let n of t.peers.values()) {
          if (e.length >= 8) break;
          e.push(n.country ?? `XX`);
        }
        return e.join(`,`);
      }),
      a = mu(t, () => t.config.code ?? `SKATEDEV`),
      o = mu(t, () => t.isPrivate),
      [s, c] = (0, K.useState)(!1),
      l = yl(e),
      [u, d] = (0, K.useState)(!1);
    u && e && d(!1);
    let [f, p] = (0, K.useState)(!1),
      m = (s && ` enter`) || (u && ` exit`) || ``,
      h = (s && ` open`) || (u && ` closing`) || ``;
    (0, K.useEffect)(() => {
      if (!f) return;
      let e = setTimeout(() => p(!1), 1800);
      return () => clearTimeout(e);
    }, [f]);
    let g = (t) => {
      t !== s && (t ? (vc(), Oc.setOpen(!1)) : e || d(!0), c(t));
    };
    (0, K.useEffect)(() => {
      if (!s) return;
      let e = () => {
        (d(!0), c(!1));
      };
      return (
        gu.add(e),
        () => {
          gu.delete(e);
        }
      );
    }, [s]);
    let _ = mc((e) => s && e.open),
      v = (0, K.useSyncExternalStore)(
        Oc.subscribe,
        () => s && Oc.getSnapshot().open,
      );
    ((0, K.useEffect)(() => {
      (_ || v || e) && g(!1);
    }, [_, v, e]),
      (0, K.useEffect)(() => (Rl(s && !e), () => Rl(!1)), [s, e]));
    let y = n === `connected`,
      b = y ? r + 1 : 0,
      x = y
        ? `Multiplayer: ${b} ${b === 1 ? `skater` : `skaters`} in the ${o ? `private` : `public`} room`
        : `Multiplayer: ${n === `away` ? `away` : yu[n]}`,
      S = (0, K.useCallback)(
        (e) => {
          (t.switchRoom(e ?? `SKATEDEV`),
            history.replaceState(history.state, ``, nu(e)));
        },
        [t],
      ),
      C = {
        isPrivate: o,
        code: a,
        skaters: b,
        seatKey: i,
        status: n,
        copied: f,
        copy: (0, K.useCallback)(async () => {
          let e = nu(a, !0);
          try {
            (await navigator.clipboard.writeText(e), p(!0));
          } catch {
            navigator.share
              ? await navigator.share({ url: e }).catch(() => {})
              : window.prompt(`Copy the invite link`, e);
          }
        }, [a]),
        move: S,
      },
      [w, T] = (0, K.useState)(null),
      E = (0, K.useRef)(null),
      ee = (0, K.useRef)({ isPrivate: o, code: a, height: 0 }),
      D = (0, K.useRef)(null);
    ((0, K.useLayoutEffect)(() => {
      let e = E.current;
      if (!e) return;
      let t = ee.current,
        n = D.current,
        r = n === null ? t.height : e.offsetHeight;
      n !== null &&
        (clearTimeout(n),
        (D.current = null),
        (e.style.transition = ``),
        (e.style.height = ``));
      let i = e.offsetHeight;
      if (
        ((ee.current = { isPrivate: o, code: a, height: i }), t.isPrivate === o)
      ) {
        n !== null && T(null);
        return;
      }
      if (!s || !r) {
        T(null);
        return;
      }
      T({ isPrivate: t.isPrivate, code: t.code });
      let c = o ? pu.in : pu.out;
      ((e.style.transition = `none`),
        (e.style.height = `${r}px`),
        e.offsetHeight,
        (e.style.transition = `height ${c}ms ${pu.ease}`),
        (e.style.height = `${i}px`));
      let l = window.setTimeout(() => {
        D.current === l &&
          ((D.current = null),
          (e.style.transition = ``),
          (e.style.height = ``),
          T(null));
      }, c);
      D.current = l;
    }, [o, a, s]),
      (0, K.useEffect)(
        () => () => {
          D.current !== null && (clearTimeout(D.current), (D.current = null));
        },
        [],
      ),
      (0, K.useLayoutEffect)(() => {
        D.current === null &&
          E.current &&
          (ee.current.height = E.current.offsetHeight);
      }));
    let [O, k] = (0, K.useState)(!1);
    return (
      (0, K.useEffect)(() => {
        s || k(!1);
      }, [s]),
      (0, q.jsxs)(`div`, {
        className: `skn${h}`,
        hidden: l.hidden,
        children: [
          (0, q.jsx)(`div`, {
            className: `dlg-bubble skn-bubble${m ? `` : ` off`}`,
            children: (0, q.jsx)(`div`, {
              id: `multiplayer`,
              className: `dlg-pop skn-pop${m}`,
              role: `region`,
              "aria-label": `Multiplayer`,
              "aria-hidden": !s,
              onAnimationEnd: (e) => {
                e.target === e.currentTarget && d(!1);
              },
              onPointerDown: hu,
              onTouchStart: hu,
              onWheel: hu,
              children: (0, q.jsxs)(`div`, {
                ref: E,
                className: `skn-card unmask unmask-r${O ? ` is-settled` : ``}`,
                onAnimationEnd: (e) => {
                  e.target === e.currentTarget &&
                    e.animationName === `unmask-in` &&
                    k(!0);
                },
                children: [
                  w
                    ? (0, q.jsx)(fu, {
                        ...C,
                        ...w,
                        className: ` is-out${w.isPrivate ? ` is-going unmask unmask-r` : ``}`,
                        out: !0,
                      })
                    : null,
                  (0, q.jsx)(fu, {
                    ...C,
                    className: w
                      ? ` is-in${o ? ` is-coming unmask unmask-r` : ` is-back`}`
                      : ``,
                  }),
                ],
              }),
            }),
          }),
          (0, q.jsxs)(`button`, {
            type: `button`,
            className: `skn-key cut${o ? ` is-private` : ``}${l.cls}`,
            "aria-hidden": e || void 0,
            "aria-label": x,
            title: x,
            "aria-expanded": s,
            "aria-controls": `multiplayer`,
            onMouseDown: (e) => e.preventDefault(),
            onPointerDown: hu,
            onTouchStart: hu,
            onPointerLeave: (e) => {
              let t = e.currentTarget;
              requestAnimationFrame(() => {
                t.matches(`:hover`) || delete t.dataset.unhover;
              });
            },
            onClick: (e) => {
              (e.stopPropagation(),
                s &&
                window.matchMedia(`(hover: hover)`).matches &&
                e.currentTarget.matches(`:hover`)
                  ? (e.currentTarget.dataset.unhover = ``)
                  : delete e.currentTarget.dataset.unhover,
                g(!s));
            },
            children: [
              (0, q.jsx)(`span`, { className: `hud-hit` }),
              (0, q.jsx)(`span`, { className: `hud-wipe` }),
              (0, q.jsx)($l, {}),
              y
                ? (0, q.jsx)(`span`, { className: `skn-count`, children: b })
                : null,
              (0, q.jsxs)(`span`, {
                className: `hud-ink`,
                children: [
                  (0, q.jsx)($l, {}),
                  y
                    ? (0, q.jsx)(`span`, {
                        className: `skn-count`,
                        children: b,
                      })
                    : null,
                ],
              }),
              (0, q.jsx)(`span`, { className: `skn-dot is-${n}` }),
            ],
          }),
        ],
      })
    );
  }),
  xu = i(() => ({ up: !1 })),
  Su = () => m.getState().mode === `dialog` || xu.getState().up,
  Cu = `beach`,
  wu = [-2e3, 0, 0],
  Tu = [0, 0, 0],
  Eu = (e) => (e === `atlantis` ? wu : Tu),
  Du = (e) => (e < wu[0] / 2 ? `atlantis` : Cu),
  // The optional test link selects the starting level without changing saves.
  Ou = new URLSearchParams(window.location.search).get(`level`) === `atlantis`
    ? `atlantis`
    : Cu,
  ku = i(() => ({ level: Ou })),
  Au = Ou;
ku.subscribe((e) => (Au = e.level));
var ju = () => Au,
  Mu = () => Au === `atlantis`,
  Nu = typeof window < `u`,
  Pu = 0,
  Fu = new Map();
typeof window < `u` &&
  window.addEventListener(`skate-loader-done`, () => (Nu = !1), { once: !0 });
var Iu = null,
  Lu = () => Nu && Iu !== null && Iu.renderer.backend === Iu.backend,
  Ru = () => Pu,
  zu = (e) => (Fu.get(e) ?? 0) > 0;
function Bu(e) {
  let t = e,
    n = e.backend,
    r = n?.pipelineUtils;
  if (!n?.isWebGPUBackend || !r || r.__asyncPipelines) return;
  ((r.__asyncPipelines = !0), (Iu = { renderer: t, backend: n }));
  let i = r.createRenderPipeline;
  r.createRenderPipeline = function (e, t) {
    if (t !== null || !Nu) return i.call(this, e, t);
    let n = [];
    i.call(this, e, n);
    let r = e.material;
    ((Pu += n.length),
      Fu.set(r, (Fu.get(r) ?? 0) + n.length),
      Promise.all(n)
        .finally(() => {
          Pu -= n.length;
          let e = (Fu.get(r) ?? 0) - n.length;
          e > 0 ? Fu.set(r, e) : Fu.delete(r);
        })
        .catch(() => {}));
  };
}
var Vu = 6e4,
  Hu = 4,
  Uu = 0.25,
  Wu = class {
    window;
    cushion;
    settle;
    waiting;
    dropped = { late: 0, backlog: 0, empty: 0 };
    restarts = 0;
    gathering = new Map();
    ready = [];
    done = -1 / 0;
    end = -1 / 0;
    constructor(e = {}) {
      ((this.window = e.window ?? 10),
        (this.cushion = e.cushion ?? 5),
        (this.settle = e.settle ?? 2),
        (this.waiting = e.waiting ?? 1));
    }
    add(e, t) {
      if (!Number.isFinite(e.win)) return;
      if ((e.win < this.done - Vu && this.reset(), e.win <= this.done)) {
        e.items.length && this.dropped.late++;
        return;
      }
      let n =
        this.gathering.get(e.win) ?? this.ready.find((t) => t.win === e.win);
      if (
        !n &&
        ((n = {
          win: e.win,
          items: [],
          chunks: new Set(),
          count: null,
          first: t,
        }),
        this.gathering.set(e.win, n),
        this.gathering.size > Hu)
      ) {
        let e = Math.min(...this.gathering.keys()),
          t = this.gathering.get(e);
        (this.gathering.delete(e),
          t.items.length
            ? (this.ready.push(t), this.ready.sort((e, t) => e.win - t.win))
            : (this.done = Math.max(this.done, e)),
          this.trim(this.waiting + 1));
      }
      if (!n.chunks.has(e.index)) {
        (n.chunks.add(e.index),
          e.count !== null && e.count > 0 && (n.count = e.count));
        for (let t of e.items) n.items.push(t);
      }
    }
    tick(e) {
      this.close(e);
      let t = e < this.end;
      if (
        (this.trim(t ? this.waiting : this.waiting + 1),
        t || !this.ready.length)
      )
        return null;
      let n = this.ready.shift();
      this.done = Math.max(this.done, n.win);
      let r = e - this.end < Uu,
        i = r ? this.end : e,
        a = r ? this.window : this.window + this.cushion;
      return (
        r || this.restarts++,
        (this.end = i + a),
        { win: n.win, items: n.items, start: i, span: a }
      );
    }
    trim(e) {
      for (; this.ready.length > e;) {
        let e = this.ready.shift();
        ((this.done = Math.max(this.done, e.win)), this.dropped.backlog++);
      }
    }
    reset() {
      (this.gathering.clear(), (this.ready = []), (this.done = -1 / 0));
    }
    close(e) {
      if (this.gathering.size) {
        for (let t of [...this.gathering.values()])
          (!(t.count !== null && t.chunks.size >= t.count) &&
            e - t.first < this.settle) ||
            (this.gathering.delete(t.win),
            t.items.length
              ? this.ready.push(t)
              : ((this.done = Math.max(this.done, t.win)),
                this.dropped.empty++));
        this.ready.sort((e, t) => e.win - t.win);
      }
    }
  },
  Gu = new URL(`cities-DILVGts-.json`, import.meta.url).href,
  Ku = 1,
  qu = 2e3,
  Ju = 20,
  Yu = null,
  Xu = null,
  Zu = new Map();
function Qu() {
  return (
    (Xu ??= t(
      () => import(`./countries-CQpgLoc_.js`).then((e) => $u(e.default)),
      [],
      import.meta.url,
    )),
    Xu
  );
}
function $u(e) {
  let t = JSON.parse(e);
  ((Ju = t.q),
    (Yu = t.countries.map(([e, t, n, r, i, a]) => ({
      name: e,
      x0: t,
      y0: n,
      x1: r,
      y1: i,
      rings: a.map((e) => {
        let t = new Int32Array(e.length);
        for (let n = 0; n < e.length; n++)
          t[n] = n < 2 ? e[n] : t[n - 2] + e[n];
        return t;
      }),
    }))),
    Zu.clear());
}
function ed(e, t) {
  if (!Yu) return null;
  let n = `${e},${t}`,
    r = Zu.get(n);
  if (r !== void 0) return r;
  Zu.size >= qu && Zu.clear();
  let i = td(Yu, t * Ju, e * Ju, Ku * Ju, e);
  return (Zu.set(n, i), i);
}
function td(e, t, n, r, i) {
  for (let r of e)
    if (t >= r.x0 && t <= r.x1 && n >= r.y0 && n <= r.y1 && nd(r, t, n))
      return r.name;
  let a = Math.max(0.05, Math.cos((i * Math.PI) / 180)),
    o = null,
    s = r * r;
  for (let i of e)
    if (!(t < i.x0 - r / a || t > i.x1 + r / a || n < i.y0 - r || n > i.y1 + r))
      for (let e of i.rings) {
        let r = e.length;
        for (let c = 0; c < r; c += 2) {
          let l = (c + 2) % r,
            u = rd(t, n, e[c], e[c + 1], e[l], e[l + 1], a);
          u < s && ((s = u), (o = i.name));
        }
      }
  return o;
}
function nd(e, t, n) {
  let r = !1;
  for (let i of e.rings) {
    let e = i.length;
    if (!(e < 6))
      for (let a = 0, o = e - 2; a < e; o = a, a += 2) {
        let e = i[a + 1],
          s = i[o + 1];
        e > n != s > n &&
          t < ((i[o] - i[a]) * (n - e)) / (s - e) + i[a] &&
          (r = !r);
      }
  }
  return r;
}
function rd(e, t, n, r, i, a, o) {
  let s = (e - n) * o,
    c = t - r,
    l = (i - n) * o,
    u = a - r,
    d = l * l + u * u,
    f = d ? Math.max(0, Math.min(1, (s * l + c * u) / d)) : 0,
    p = s - f * l,
    m = c - f * u;
  return p * p + m * m;
}
var id = 0.35,
  ad = 2e3,
  od = 20,
  sd = null,
  cd = null,
  ld = null,
  ud = new Map();
function dd(e) {
  return e.map(([e, t, n, r, i, a]) => ({
    name: e,
    x0: t,
    y0: n,
    x1: r,
    y1: i,
    rings: a.map((e) => {
      let t = new Int32Array(e.length);
      for (let n = 0; n < e.length; n++) t[n] = n < 2 ? e[n] : t[n - 2] + e[n];
      return t;
    }),
  }));
}
function fd() {
  return (
    (ld ??= t(
      () =>
        import(`./regions-1I_6tzuy.js`).then((e) => {
          let t = JSON.parse(e.default);
          ((od = t.q), (sd = dd(t.us)), (cd = dd(t.ca)), ud.clear());
        }),
      [],
      import.meta.url,
    )),
    ld
  );
}
function pd(e, t, n) {
  let r = n === `United States` ? sd : n === `Canada` ? cd : null;
  if (
    !r ||
    !Number.isFinite(e) ||
    !Number.isFinite(t) ||
    e < -90 ||
    e > 90 ||
    t < -180 ||
    t > 180
  )
    return null;
  let i = `${n}|${e},${t}`,
    a = ud.get(i);
  if (a !== void 0) return a;
  ud.size >= ad && ud.clear();
  let o = md(r, t * od, e * od, id * od, e);
  return (ud.set(i, o), o);
}
function md(e, t, n, r, i) {
  for (let r of e)
    if (t >= r.x0 && t <= r.x1 && n >= r.y0 && n <= r.y1 && hd(r, t, n))
      return r.name;
  let a = Math.max(0.05, Math.cos((i * Math.PI) / 180)),
    o = null,
    s = r * r;
  for (let i of e)
    if (!(t < i.x0 - r / a || t > i.x1 + r / a || n < i.y0 - r || n > i.y1 + r))
      for (let e of i.rings) {
        let r = e.length;
        for (let c = 0; c < r; c += 2) {
          let l = (c + 2) % r,
            u = gd(t, n, e[c], e[c + 1], e[l], e[l + 1], a);
          u < s && ((s = u), (o = i.name));
        }
      }
  return o;
}
function hd(e, t, n) {
  let r = !1;
  for (let i of e.rings) {
    let e = i.length;
    if (!(e < 6))
      for (let a = 0, o = e - 2; a < e; o = a, a += 2) {
        let e = i[a + 1],
          s = i[o + 1];
        e > n != s > n &&
          t < ((i[o] - i[a]) * (n - e)) / (s - e) + i[a] &&
          (r = !r);
      }
  }
  return r;
}
function gd(e, t, n, r, i, a, o) {
  let s = (e - n) * o,
    c = t - r,
    l = (i - n) * o,
    u = a - r,
    d = l * l + u * u,
    f = d ? Math.max(0, Math.min(1, (s * l + c * u) / d)) : 0,
    p = s - f * l,
    m = c - f * u;
  return p * p + m * m;
}
var _d = new URL(`curated-categories-DBtZ7Dfd.json`, import.meta.url).href,
  vd = 1e4,
  yd = 3e4,
  bd = class {
    ms;
    runs = new Map();
    constructor(e = vd) {
      this.ms = e;
    }
    value(e, t, n, r = this.ms) {
      if (t === null) return (this.runs.delete(e), null);
      let i = this.runs.get(e);
      return i
        ? (i.to !== t &&
            ((i.from = this.at(i, n)), (i.to = t), (i.at = n), (i.ms = r)),
          this.at(i, n))
        : (this.runs.set(e, { from: t, to: t, at: n, ms: r }), t);
    }
    list(e, t, n, r) {
      let i = [],
        a = new Set();
      for (let n of t) {
        let t = e + n.name;
        (a.add(t),
          this.runs.has(t) || this.runs.set(t, { from: 0, to: 0, at: r }),
          i.push({ name: n.name, count: this.value(t, n.count, r) }));
      }
      for (let [t, n] of this.runs) {
        if (!t.startsWith(e) || a.has(t)) continue;
        let o = this.value(t, 0, r);
        o <= 0 && n.to === 0
          ? this.runs.delete(t)
          : i.push({ name: t.slice(e.length), count: o });
      }
      return i.sort((e, t) => t.count - e.count).slice(0, n);
    }
    peek(e, t) {
      let n = this.runs.get(e);
      return n ? this.at(n, t) : null;
    }
    at(e, t) {
      let n = Math.min(1, Math.max(0, (t - e.at) / (e.ms ?? this.ms)));
      return e.from + (e.to - e.from) * n;
    }
  },
  xd = (e) => Object.keys(e);
function Sd(e, t, n, r = yd) {
  let i = { ...e.sales };
  for (let r of xd(i)) i[r] = t.value(`s:${r}`, e.sales[r], n);
  let a = { ...e.arcs };
  for (let r of xd(a)) a[r] = t.value(`a:${r}`, e.arcs[r], n);
  let o = { ...e.infra };
  for (let i of xd(o)) o[i] = t.value(`i:${i}`, e.infra[i], n, r);
  let s = e.last30.kinds.map((e) => ({
      ...e,
      count: t.value(`k:${e.kind}`, e.count, n),
    })),
    c = s.reduce((e, t) => e + t.count, 0);
  for (let e of s) e.share = c ? e.count / c : 0;
  return (
    s.sort((e, t) => t.count - e.count),
    {
      ...e,
      sales: i,
      arcs: a,
      infra: o,
      last30: {
        orders: t.value(`orders`, e.last30.orders, n),
        categories: t.list(`c:`, e.last30.categories, 8, n),
        newest: e.last30.newest,
        newestAt: e.last30.newestAt,
        cities: t.list(`t:`, e.last30.cities, 8, n),
        kinds: s,
      },
    }
  );
}
var Cd = new URL(`peak-frames-BKswFks8.json`, import.meta.url).href,
  wd = [
    `arc_rate`,
    `arc_milestones`,
    ...Array.from({ length: 10 }, (e, t) => `arcs_${t}`),
    ...Array.from({ length: 10 }, (e, t) => `points_${t}`),
  ],
  Td = [``, `eu_`],
  Ed = /^(arc_rate|arc_milestones|(arcs|points)_\d+)$/;
function Dd(e) {
  for (let t = Td.length - 1; t > 0; t--) {
    let n = e.startsWith(Td[t]) ? e.slice(Td[t].length) : null;
    if (n !== null && Ed.test(n)) return [t, n];
  }
  return [0, e];
}
var Od = 1e3,
  kd = 3e4,
  Ad = [`orders_1m`, `products_1m`, `arcs_1m`, `points_1m`, `km_1m`],
  jd = [
    { kind: `shipping`, label: `Shipping` },
    { kind: `local_delivery`, label: `Local delivery` },
    { kind: `register`, label: `Register` },
    { kind: `pickup`, label: `Pickup` },
    { kind: `local`, label: `Local` },
    { kind: `shop`, label: `Shop` },
    { kind: `first`, label: `First order` },
    { kind: `milestone`, label: `Milestone` },
    { kind: `best_day`, label: `Best day` },
  ],
  Md = 3,
  Nd = 30,
  Pd = 8,
  Fd = 2e4,
  Id = [-1, 0, 1]
    .flatMap((e) => [-1, 0, 1].map((t) => [e, t]))
    .sort(
      (e, t) =>
        Math.abs(e[0]) + Math.abs(e[1]) - Math.abs(t[0]) - Math.abs(t[1]),
    ),
  Ld = 10,
  Rd = { r: `register`, p: `pickup`, l: `local`, s: `shop` },
  zd = (e) => e.replace(/\b\w/g, (e) => e.toUpperCase()),
  Bd = (e, t, n) =>
    typeof e == `number`
      ? [`geo:${e}`, n?.[e]?.[0] ?? null]
      : typeof t == `string` && t
        ? [`lbl:${t}`, zd(t.split(`|`).pop() || t)]
        : [null, null];
function Vd(e, t = null) {
  let n = Array.isArray(e.s);
  if (!n && !Array.isArray(e.p)) return e;
  let r = { echo: e.e === !0, ...(typeof e.m == `string` ? { ms: e.m } : {}) };
  if (n) {
    let [n, i] = Bd(e.sg, e.sl, t),
      [a, o] = Bd(e.cg, e.cl, t);
    return {
      kind: e.k === `l` ? `local_delivery` : `shipping`,
      sLa: e.s[0],
      sLo: e.s[1],
      cLa: e.d?.[0],
      cLo: e.d?.[1],
      dis: e.di,
      sCity: i,
      sCityKey: n,
      cCity: o,
      cCityKey: a,
      ...r,
    };
  }
  let [i, a] = Bd(e.g, e.l, t);
  return {
    kind: Rd[e.k] ?? ``,
    la: e.p[0],
    lo: e.p[1],
    city: a,
    cityKey: i,
    ...r,
  };
}
var Hd = 8,
  Ud = (e) =>
    typeof e == `number`
      ? e
      : Date.parse(
          `${String(e).replace(` `, `T`)}${/[zZ]$|[+-]\d\d:?\d\d$/.test(String(e)) ? `` : `Z`}`,
        ),
  J = (e) => (typeof e == `number` && Number.isFinite(e) ? e : null),
  Wd = (e, t) => {
    let n = J(t);
    if (n !== null && n >= 1) return Math.round(n);
    let r = /^(\d+(?:\.\d+)?)\s*([km])?$/i.exec(e.trim());
    if (!r) return null;
    let i = Number(r[1]) * ({ k: 1e3, m: 1e6 }[r[2]?.toLowerCase()] ?? 1);
    return i >= 1 ? Math.round(i) : null;
  },
  Gd = (e) =>
    e.kind === `first`
      ? 2
      : e.kind === `best_day`
        ? 1
        : 10 +
          Math.log10(
            Math.max(
              1,
              Number(/[\d,]+/.exec(e.label)?.[0].replace(/,/g, ``) ?? 0),
            ),
          ),
  Kd = (e, t) =>
    e === `best_day` ? `best_day` : t === 1 ? `first` : `milestone`,
  qd = (e) => {
    let t = e % 100,
      n = e % 10,
      r = t > 10 && t < 14 ? `th` : ([`th`, `st`, `nd`, `rd`][n] ?? `th`);
    return `${e.toLocaleString(`en-US`)}${r}`;
  },
  Jd = (e, t) =>
    e === `best_day`
      ? `Best day ever`
      : t === 1
        ? `First order today`
        : t === null
          ? `Order milestone today`
          : `${qd(t)} order today`,
  Yd = new Set();
function Xd(e, t, n, r) {
  let i = Math.PI / 180,
    a =
      Math.sin(((n - e) * i) / 2) ** 2 +
      Math.cos(e * i) * Math.cos(n * i) * Math.sin(((r - t) * i) / 2) ** 2;
  return 12742e3 * Math.asin(Math.min(1, Math.sqrt(a)));
}
var Zd = class {
    rev = 0;
    at = null;
    onOrders = null;
    onMilestone = null;
    pace = null;
    sales = null;
    shoppers = null;
    bestDayShops = null;
    rates = [];
    chunks = new Map();
    infra = null;
    gmv = [];
    cities = null;
    milestones = [];
    windows = [];
    catOf = new Map();
    bucketOf = new Map();
    seen = new Set();
    places = new Map();
    last30 = null;
    cityRate = [];
    catRate = [];
    ticker = [];
    tickerAt = null;
    ordersRev = 0;
    addCategories(e) {
      for (let [t, [n]] of Object.entries(e.categories ?? {}))
        this.catOf.set(Number(t), n);
      for (let [t, n] of Object.entries(e.buckets ?? {}))
        this.bucketOf.set(Number(t), n);
      (this.rev++, this.ordersRev++);
    }
    addCities(e) {
      ((this.cities = e), this.rev++, this.ordersRev++);
    }
    topCities() {
      let e = [];
      for (let t of this.cityRate) {
        let n = this.cityName(t.key);
        if ((n && e.push({ name: n, count: t.n }), e.length === 8)) break;
      }
      return e;
    }
    cityName(e, t) {
      if (t) return t;
      if (!e) return null;
      let n = /^geo:(\d+)$/.exec(e)?.[1];
      return n ? (this.cities?.[n]?.[0] ?? null) : e;
    }
    take(e) {
      let t = Ud(e.ts);
      if (!Number.isFinite(t)) return !1;
      if (
        ((this.at === null || t > this.at) && ((this.at = t), this.rev++),
        e.stream === `SSE_TICK`)
      )
        return !0;
      let n = `${e.stream}@${e.ts}`;
      if (this.seen.has(n)) return !1;
      (this.seen.add(n),
        this.seen.size > 800 &&
          (this.seen = new Set([...this.seen].slice(-400))));
      let r = e.payload ?? {};
      this.rev++;
      let [i, a] = Dd(e.stream);
      switch (a) {
        case `sales`: {
          this.sales = r;
          let e = J(r.rolling_gmv_usd_1m);
          return (e !== null && this.push(this.gmv, t, e), !0);
        }
        case `unique_consumers`: {
          let e = J(r.bfcm_unique_consumers);
          return (e && (this.shoppers = e), !0);
        }
        case `best_day_ever`: {
          let e = J(r.bfcm_bde_unique_shops);
          return (e && (this.bestDayShops = e), !0);
        }
        case `city_rate`:
          return (
            (this.cityRate = (Array.isArray(r.cities) ? r.cities : [])
              .filter((e) => typeof e?.key == `string`)
              .map((e) => ({ key: e.key, n: J(e.orders_1m) ?? 0 }))
              .sort((e, t) => t.n - e.n)),
            !0
          );
        case `category_rate`: {
          let e = [];
          return (
            Array.isArray(r.categories_by_orders)
              ? (e = r.categories_by_orders)
              : Array.isArray(r.categories) && (e = r.categories),
            (this.catRate = e
              .filter((e) => typeof e?.id == `number`)
              .map((e) => ({ id: e.id, n: J(e.orders_1m) ?? 0 }))
              .sort((e, t) => t.n - e.n)),
            this.ordersRev++,
            !0
          );
        }
        case `ticker`:
          return (
            (this.ticker = (Array.isArray(r.categories) ? r.categories : [])
              .filter((e) => typeof e?.id == `number`)
              .map((e) => ({ id: e.id, n: J(e.units_1m) ?? 0 }))),
            (this.tickerAt = t),
            this.ordersRev++,
            !0
          );
        case `arc_rate`: {
          let e = this.rates[i];
          return ((!e || t >= e.ms) && (this.rates[i] = { ms: t, p: r }), !0);
        }
        case `observe_metrics`:
          return ((this.infra = r), !0);
        case `arc_milestones`: {
          let e = [],
            n = new Map(),
            a = (t, r) => {
              if (!t) return;
              let i = r === null ? void 0 : n.get(r);
              if (!i) {
                (e.push(t), r !== null && n.set(r, t));
                return;
              }
              let [a, o] = Gd(t) > Gd(i) ? [t, i] : [i, t],
                s = { ...a, also: [...a.also, o.label, ...o.also] };
              ((e[e.indexOf(i)] = s), n.set(r, s));
            };
          for (let e of Array.isArray(r.milestones) ? r.milestones : [])
            typeof e?.milestone == `string` &&
              a(
                this.milestone(e.milestone, J(e.la), J(e.lo), t, null),
                typeof e.order_id == `number` ? String(e.order_id) : null,
              );
          for (let e of [`arcs`, `points`])
            for (let n of Array.isArray(r[e]) ? r[e] : []) {
              if (typeof n?.m != `string`) continue;
              let r = Vd(n, this.cities),
                i = e === `arcs`,
                o = Ud(n.ots);
              a(
                this.milestone(
                  n.m,
                  J(i ? r.sLa : r.la),
                  J(i ? r.sLo : r.lo),
                  Number.isFinite(o) ? o : t,
                  String((i ? r.sCity : r.city) ?? ``) || null,
                  n.mc,
                ),
                `${n.ots}|${n.s ?? n.p}|${n.d ?? ``}`,
              );
            }
          let o = this.chunk(i, `milestones`, t, r);
          if (this.pace) this.pace(e, t, o);
          else for (let t of e) this.land(t);
          return !0;
        }
      }
      let o = /^(arcs|points)_\d+$/.exec(a)?.[1];
      return (o && this.elements(o, t, r, a, i), !0);
    }
    chunk(e, t, n, r, i) {
      let a = J(r.chunk_count),
        o = this.chunks.get(`${e}:${t}`);
      (!o || n >= o.ms) && this.chunks.set(`${e}:${t}`, { ms: n, count: a });
      let s = 0;
      for (let r = 0; r < Td.length; r++) {
        let i = r === e ? { ms: n, count: a } : this.chunks.get(`${r}:${t}`);
        !i ||
          i.ms < n - kd ||
          (s = i.count === null || s === null ? null : s + i.count);
      }
      let c = J(r.chunk_index) ?? Number(/_(\d+)$/.exec(i ?? ``)?.[1] ?? 0);
      return { index: e * Od + c, count: s };
    }
    rate() {
      let e = Math.max(...this.rates.map((e) => e?.ms ?? -1 / 0)),
        t = {};
      for (let n of this.rates)
        if (!(!n || n.ms < e - kd))
          for (let e of Ad) {
            let r = J(n.p[e]);
            r !== null && (t[e] = (t[e] ?? 0) + r);
          }
      return t;
    }
    milestone(e, t, n, r, i, a) {
      if (t === null || n === null) return null;
      let o = Wd(e, a);
      e !== `best_day` &&
        o === null &&
        !Yd.has(e) &&
        (Yd.add(e),
        console.warn(
          `dashboard data: a milestone label not seen before: "${e}"`,
        ));
      let s = ed(t, n);
      return {
        kind: Kd(e, o),
        label: Jd(e, o),
        la: t,
        lo: n,
        at: r,
        landed: r,
        also: [],
        city: i ?? this.cityAt(t, n),
        country: s,
        region: pd(t, n, s),
      };
    }
    land(e) {
      ((e.landed = Math.max(e.at, this.at ?? e.at)),
        this.milestones.unshift(e),
        (this.milestones.length = Math.min(this.milestones.length, Pd)),
        this.rev++,
        this.onMilestone?.(e));
    }
    cityAt(e, t) {
      let n = Math.round(e * 10),
        r = Math.round(t * 10);
      for (let [e, t] of Id) {
        let i = this.cityName(this.places.get(`${n + e},${r + t}`) ?? null);
        if (i) return i;
      }
      return null;
    }
    place(e, t, n) {
      if (e === null || t === null || !n) return;
      let r = `${Math.round(e * 10)},${Math.round(t * 10)}`;
      this.places.has(r) ||
        (this.places.size >= Fd &&
          this.places.delete(this.places.keys().next().value),
        this.places.set(r, n));
    }
    push(e, t, n) {
      e.some((e) => e.ms === t) ||
        (e.push({ ms: t, v: n }),
        e.sort((e, t) => e.ms - t.ms),
        e.length > Nd && e.splice(0, e.length - Nd));
    }
    elements(e, t, n, r, i = 0) {
      let a = this.windows.find((e) => e.ms === t);
      if (!a) {
        if (this.windows.length >= Nd && t < this.windows[0].ms) return;
        ((a = { ms: t, orders: [], count: {} }),
          this.windows.push(a),
          this.windows.sort((e, t) => e.ms - t.ms),
          this.windows.length > Nd &&
            this.windows.splice(0, this.windows.length - Nd));
        for (let e of this.windows.slice(0, -3)) e.orders = [];
      }
      let o = J(n.orders_observed);
      if (
        (o !== null && (a.count[`${Td[i]}${e}`] = o),
        this.windows.indexOf(a) < this.windows.length - Md)
      )
        return;
      this.ordersRev++;
      let s = e === `arcs`,
        c = [];
      for (let t of Array.isArray(n[e]) ? n[e] : []) {
        if (!t || typeof t != `object`) continue;
        let e = Vd(t, this.cities),
          n =
            typeof e.ms == `string`
              ? Kd(e.ms, Wd(e.ms, t.mc))
              : String(e.kind ?? ``);
        e.echo || a.orders.push({ kind: n });
        let r = J(s ? e.sLa : e.la),
          i = J(s ? e.sLo : e.lo);
        if (r === null || i === null) continue;
        let o = s ? J(e.cLa) : null,
          l = s ? J(e.cLo) : null;
        (this.place(
          r,
          i,
          (s ? e.sCity || e.sCityKey : e.city || e.cityKey) ?? null,
        ),
          s && this.place(o, l, (e.cCity || e.cCityKey) ?? null));
        let u = o === null || l === null || (o === r && l === i);
        c.push(
          u
            ? { sLa: r, sLo: i, cLa: r, cLo: i, dis: 0, kind: n }
            : {
                sLa: r,
                sLo: i,
                cLa: o,
                cLo: l,
                dis: J(e.dis) ?? Xd(r, i, o, l),
                kind: n,
              },
        );
      }
      let l = this.chunk(i, e, t, n, r);
      (c.length || s) && this.onOrders?.(c, Ld, { fam: e, win: t, ...l });
    }
    snapshot() {
      for (let e of this.milestones)
        ((e.city ??= this.cityAt(e.la, e.lo)),
          (e.country ??= ed(e.la, e.lo)),
          (e.region ??= pd(e.la, e.lo, e.country)));
      let e = this.sales ?? {},
        t = this.rate(),
        n = this.infra ?? {};
      return {
        at: this.at,
        sales: {
          gmv1m: J(e.rolling_gmv_usd_1m),
          orders1m: J(e.rolling_orders_1m),
          gmvOrders1m: J(e.rolling_gmv_orders_1m),
          shoppers: this.shoppers,
          bestDayShops: this.bestDayShops,
        },
        arcs: {
          orders1m: J(t.orders_1m),
          products1m: J(t.products_1m),
          arcs1m: J(t.arcs_1m),
          points1m: J(t.points_1m),
          km1m: J(t.km_1m),
        },
        infra: {
          edgeRequests: J(n.edge_requests_per_second),
          edgeTbps: J(n.edge_bandwidth_tbps),
          mysqlQueries: J(n.mysql_queries_per_second),
          cacheCommands: J(n.memcached_commands_per_second),
          graphqlRequests: J(n.graphql_requests_per_second),
          backgroundJobs: J(n.background_jobs_per_second),
          webhooks: J(n.webhooks_delivered_per_second),
          functionRuns: J(n.shopify_functions_runs_per_second),
          yugabyteQueries: J(n.yugabyte_queries_per_second),
          observabilityEvents: J(n.observability_events_per_second),
          observabilityGbps: J(n.observability_ingest_gb_per_second),
        },
        last30: { ...this.tally(), cities: this.topCities() },
        series: {
          gmv1m: this.gmv.map((e) => e.v),
          orders10s: this.windows.map((e) =>
            Object.values(e.count).reduce((e, t) => e + t, 0),
          ),
        },
        milestones: this.milestones.slice(),
      };
    }
    topCategories() {
      let e = [];
      for (let t of this.catRate) {
        let n = this.bucketOf.get(t.id);
        if ((n && e.push({ name: n, count: t.n }), e.length === Hd)) break;
      }
      return e;
    }
    tickerPicks() {
      return this.ticker
        .map((e) => ({ name: this.catOf.get(e.id) ?? `#${e.id}`, count: e.n }))
        .sort((e, t) => t.count - e.count || e.name.localeCompare(t.name));
    }
    tally() {
      if (this.last30?.rev === this.ordersRev) return this.last30.v;
      let e = new Map(),
        t = 0;
      for (let n of this.windows.slice(-3))
        for (let r of n.orders) (t++, e.set(r.kind, (e.get(r.kind) ?? 0) + 1));
      let n = jd.reduce((t, n) => t + (e.get(n.kind) ?? 0), 0),
        r = jd
          .map((t) => ({
            kind: t.kind,
            label: t.label,
            count: e.get(t.kind) ?? 0,
            share: n ? (e.get(t.kind) ?? 0) / n : 0,
          }))
          .map((e, t) => ({ k: e, i: t }))
          .sort((e, t) => t.k.count - e.k.count || e.i - t.i)
          .map(({ k: e }) => e),
        i = {
          orders: t,
          categories: this.topCategories(),
          newest: this.tickerPicks(),
          newestAt: this.tickerAt,
          kinds: r,
        };
      return ((this.last30 = { rev: this.ordersRev, v: i }), i);
    }
  },
  Qd = 1e4,
  $d = 0.73,
  ef = (e) => new Date(e).toISOString().slice(11, 16),
  tf = (e) => {
    let t = new Date(e),
      n = (e) =>
        t.toLocaleString(`en-US`, { ...e, timeZone: `UTC` }).toUpperCase();
    return `${n({ weekday: `short` })} ${n({ month: `short` })} ${t.getUTCDate()}`;
  },
  nf = (e) => `${tf(e)} - ${ef(e)} UTC`,
  rf = (e) => new Date(e).toISOString().slice(0, 19).replace(`T`, ` `),
  af = new Set([`chunk_index`, `chunk_count`, `id`, `key`, `ts`]),
  of = (e, t) => (Number.isInteger(e) ? Math.round(e * t) : e * t);
function sf(e, t) {
  let n = {};
  for (let [r, i] of Object.entries(e))
    n[r] = typeof i == `number` && !af.has(r) ? of(i, t) : i;
  return n;
}
var cf = (e, t) =>
    Array.isArray(e)
      ? e.map((e) => (e && typeof e == `object` ? sf(e, t) : e))
      : e,
  lf = new Set([
    `sales`,
    `unique_consumers`,
    `best_day_ever`,
    `observe_metrics`,
    `arc_rate`,
    `city_rate`,
    `category_rate`,
    `ticker`,
  ]),
  uf = (e) => /^(arc_milestones|(arcs|points)_\d+)$/.test(Dd(e)[1]);
function df(e, t) {
  let n = e.payload ?? {};
  switch (Dd(e.stream)[1]) {
    case `city_rate`:
      return { ...e, payload: { ...sf(n, t), cities: cf(n.cities, t) } };
    case `category_rate`:
      return {
        ...e,
        payload: {
          ...sf(n, t),
          categories: cf(n.categories, t),
          categories_by_orders: cf(n.categories_by_orders, t),
        },
      };
    case `ticker`:
      return {
        ...e,
        payload: { ...sf(n, t), categories: cf(n.categories, t) },
      };
  }
  return { ...e, payload: sf(n, t) };
}
function ff(e, t) {
  let n = t - Ud(e.ts),
    r = e.payload;
  if (Dd(e.stream)[1] !== `arc_milestones` || !r || !Number.isFinite(n))
    return { ...e, ts: rf(t) };
  let i = (e) =>
    Array.isArray(e)
      ? e.map((e) =>
          typeof e?.ots == `string` ? { ...e, ots: rf(Ud(e.ots) + n) } : e,
        )
      : e;
  return {
    ...e,
    ts: rf(t),
    payload: { ...r, arcs: i(r.arcs), points: i(r.points) },
  };
}
var pf = (e) => Dd(e.stream)[1] === `sales` || uf(e.stream),
  mf = (e) => {
    let t = /^(arcs|points)_\d+$/.exec(Dd(e.stream)[1])?.[1];
    return t ? { ...e, payload: { ...e.payload, [t]: [] } } : e;
  };
function hf(e, t = 30) {
  let n = e.length;
  if (!n) return { prime: [], floor: [], peak: [] };
  let r = new Map();
  for (let t of e)
    for (let e of t.records) lf.has(Dd(e.stream)[1]) && r.set(e.stream, e);
  let i = [...r.values()],
    a = e[n - 1].records,
    o = [],
    s = Math.max(0, t - 1);
  for (let t = 0; t < s; t++) {
    let r = s - t,
      i = e[(((n - 1 - r) % n) + n) % n].records.filter(pf),
      a = r < n;
    o.push(
      a ? i : i.filter((e) => Dd(e.stream)[1] !== `arc_milestones`).map(mf),
    );
  }
  let c = new Set(a.map((e) => e.stream));
  return {
    prime: o,
    floor: i.map((e) => df(e, $d)),
    peak: [...a, ...i.filter((e) => !c.has(e.stream))],
  };
}
function gf(e, t) {
  return e[t % e.length].records.filter((e) =>
    /^(arcs|points)_\d+$/.test(Dd(e.stream)[1]),
  );
}
function _f(e, t) {
  let n = Object.keys(e);
  if (n.length !== Object.keys(t).length) return !1;
  let r = e,
    i = t;
  return n.every((e) => Object.is(r[e], i[e]));
}
function vf(e, t) {
  if (e === t) return e;
  if (e.length !== t.length) return t;
  for (let n = 0; n < t.length; n++) {
    let [r, i] = [e[n], t[n]];
    if (
      !Object.is(r, i) &&
      (typeof r != `object` || typeof i != `object` || !r || !i || !_f(r, i))
    )
      return t;
  }
  return e;
}
function yf(e, t) {
  if (!e) return t;
  let n = vf(e.series.gmv1m, t.series.gmv1m),
    r = vf(e.series.orders10s, t.series.orders10s);
  t.series =
    n === e.series.gmv1m && r === e.series.orders10s
      ? e.series
      : { gmv1m: n, orders10s: r };
  let [i, a] = [t.last30, e.last30];
  return (
    (i.categories = vf(a.categories, i.categories)),
    (i.newest = vf(a.newest, i.newest)),
    (i.cities = vf(a.cities, i.cities)),
    (i.kinds = vf(a.kinds, i.kinds)),
    t
  );
}
var bf = (e) => {
    let t = Math.abs(e);
    return t >= 1e9
      ? `${(e / 1e9).toFixed(1)}B`
      : t >= 1e6
        ? `${(e / 1e6).toFixed(1)}M`
        : t >= 1e3
          ? `${(e / 1e3).toFixed(1)}K`
          : Math.round(e).toLocaleString(`en-US`);
  },
  xf = [
    {
      key: `edgeRequests`,
      name: `Edge requests`,
      lines: [`EDGE`, `REQUESTS`],
      show: bf,
      room: `00.0M`,
    },
    {
      key: `edgeTbps`,
      name: `Edge bandwidth`,
      lines: [`TERABITS AT`, `THE EDGE`],
      show: (e) => e.toFixed(2),
      room: `00.00`,
    },
    {
      key: `mysqlQueries`,
      name: `Database queries`,
      lines: [`DATABASE`, `QUERIES`],
      show: bf,
      room: `000.0M`,
    },
    {
      key: `cacheCommands`,
      name: `Cache commands`,
      lines: [`CACHE`, `COMMANDS`],
      show: bf,
      room: `000.0M`,
    },
    {
      key: `graphqlRequests`,
      name: `GraphQL requests`,
      lines: [`GRAPHQL`, `REQUESTS`],
      show: bf,
      room: `000.0K`,
    },
    {
      key: `backgroundJobs`,
      name: `Background jobs`,
      lines: [`BACKGROUND`, `JOBS`],
      show: bf,
      room: `000.0K`,
    },
    {
      key: `webhooks`,
      name: `Webhooks delivered`,
      lines: [`WEBHOOKS`, `DELIVERED`],
      show: bf,
      room: `000.0K`,
    },
    {
      key: `yugabyteQueries`,
      name: `Yugabyte queries`,
      lines: [`YUGABYTE`, `QUERIES`],
      show: bf,
      room: `000.0K`,
    },
    {
      key: `observabilityEvents`,
      name: `Observability events`,
      lines: [`OBSERVABILITY`, `EVENTS`],
      show: bf,
      room: `000.0M`,
    },
    {
      key: `observabilityGbps`,
      name: `Telemetry in`,
      lines: [`GB OF`, `TELEMETRY IN`],
      show: (e) => Math.round(e).toLocaleString(`en-US`),
      room: `0,000`,
    },
  ];
[...Td.flatMap((e) => wd.map((t) => `${e}${t}`))];
var Sf = 1e3,
  Cf = {
    gmv1m: [`sales`, `gmv1m`, `sales`],
    orders1m: [`sales`, `orders1m`, `sales`],
    gmvOrders1m: [`sales`, `gmvOrders1m`, `sales`],
    shoppers: [`sales`, `shoppers`, `unique_consumers`],
    bestDayShops: [`sales`, `bestDayShops`, `best_day_ever`],
    arcOrders1m: [`arcs`, `orders1m`, `arc_rate`],
    products1m: [`arcs`, `products1m`, `arc_rate`],
    arcs1m: [`arcs`, `arcs1m`, `arc_rate`],
    points1m: [`arcs`, `points1m`, `arc_rate`],
    km1m: [`arcs`, `km1m`, `arc_rate`],
    edgeRequests: [`infra`, `edgeRequests`, `observe_metrics`],
    edgeTbps: [`infra`, `edgeTbps`, `observe_metrics`],
    mysqlQueries: [`infra`, `mysqlQueries`, `observe_metrics`],
    cacheCommands: [`infra`, `cacheCommands`, `observe_metrics`],
    graphqlRequests: [`infra`, `graphqlRequests`, `observe_metrics`],
    backgroundJobs: [`infra`, `backgroundJobs`, `observe_metrics`],
    webhooks: [`infra`, `webhooks`, `observe_metrics`],
    functionRuns: [`infra`, `functionRuns`, `observe_metrics`],
    yugabyteQueries: [`infra`, `yugabyteQueries`, `observe_metrics`],
    observabilityEvents: [`infra`, `observabilityEvents`, `observe_metrics`],
    observabilityGbps: [`infra`, `observabilityGbps`, `observe_metrics`],
  },
  wf = new Zd(),
  Tf = new bd(),
  Ef = `connecting`,
  Df = !1,
  Of = new Map(),
  kf = null,
  Af = null,
  jf = new Set(),
  Mf = new Set(),
  Nf = new Set(),
  Pf = new Set(),
  Ff = new Set(),
  If = (e) => {
    let t = Dd(e)[1];
    return /^(arcs|points)_\d+$/.exec(t)?.[1] ?? t;
  },
  Lf = (e, t) => {
    let n = Of.get(e);
    return n ? (t - n.wall) / 1e3 : 1 / 0;
  };
function Rf() {
  return (
    Af?.rev !== wf.rev && (Af = { rev: wf.rev, raw: wf.snapshot() }),
    Af.raw
  );
}
function zf() {
  ((wf = new Zd()),
    (Tf = new bd()),
    (Of = new Map()),
    (kf = null),
    (Af = null),
    (Bf = new Wu()),
    (Vf = []),
    qf());
}
var Bf = new Wu(),
  Vf = [],
  Hf = () => Date.now() / 1e3,
  Uf = 250,
  Wf = 2,
  Gf = { late: 0 };
function Kf() {
  let e = Hf(),
    t = Bf.tick(e);
  if (
    (t &&
      (t.items.sort((e, t) => e.at - t.at),
      t.items.forEach((e, n) =>
        Vf.push({ m: e, t: t.start + (t.span * n) / t.items.length }),
      )),
    Vf.length)
  )
    for (Vf.sort((e, t) => e.t - t.t); Vf.length && Vf[0].t <= e;) {
      let { m: t, t: n } = Vf.shift();
      e - n > Wf ? Gf.late++ : wf.land(t);
    }
}
function qf(e = !0) {
  ((wf.onOrders = e ? (e, t, n) => Mf.forEach((r) => r(e, t, n)) : null),
    (wf.onMilestone = null),
    (wf.pace = e
      ? (e, t, n) => Bf.add({ win: t, ...n, items: e }, Hf())
      : null));
}
function Jf(e) {
  e !== Ef && ((Ef = e), jf.forEach((t) => t(e)));
}
function Yf(e, t = Date.now()) {
  wf.take(e) && Of.set(If(e.stream), { wall: t, data: Ud(e.ts) });
}
function Xf() { Df = true; Jf('offline'); }

var Zf = (e) => Ef === `replay` || (Ef === `live` && e < 35);
function Qf() {
  return Ef;
}
function $f(e = Date.now()) {
  let t = Math.floor(e / 1e3);
  if (kf && kf.rev === wf.rev && kf.sec === t && kf.stat === Ef) return kf.dash;
  let n = Zf(Lf(`sales`, e)),
    r = yf(
      kf?.dash,
      Sd(
        { status: Ef, live: n, ...Rf() },
        Tf,
        t * 1e3,
        Ef === `replay` ? vd : void 0,
      ),
    );
  return ((kf = { rev: wf.rev, sec: t, stat: Ef, dash: r }), r);
}
function ep(e, t = Date.now()) {
  let [n, r, i] = Cf[e],
    a = $f(t),
    o = Rf(),
    s = a[n][r],
    c = o[n][r],
    l = Lf(i, t);
  return { value: s, raw: c, at: Of.get(i)?.data ?? null, age: l, live: Zf(l) };
}
var tp = { sales: `s:`, arcs: `a:`, infra: `i:` };
function np(e, t = Date.now()) {
  let [n, r] = Cf[e],
    i = $f(t)[n][r],
    a = tp[n];
  return a ? (Tf.peek(`${a}${r}`, t) ?? i) : i;
}
function rp(e) {
  return (Xf(), Mf.add(e), () => void Mf.delete(e));
}
function ip(e) {
  return (Xf(), Nf.add(e), () => void Nf.delete(e));
}
function ap(e) {
  return (Xf(), Pf.add(e), () => void Pf.delete(e));
}
function op(e) {
  return (Xf(), Ff.add(e), () => void Ff.delete(e));
}
function sp(e) {
  return (Xf(), jf.add(e), () => void jf.delete(e));
}
var cp = () => $f(Date.now());
function lp(e) {
  Xf();
  let t = setInterval(e, Sf),
    n = sp(e);
  return () => {
    (clearInterval(t), n());
  };
}
var up = () => () => {},
  dp = null,
  fp = () => (dp ??= cp());
function pp(e = !1) {
  let t = (0, K.useSyncExternalStore)(e ? up : lp, e ? fp : cp, e ? fp : cp);
  return (e || (dp = t), t);
}
function mp(e, t, n, r) {
  let i = (e) =>
    setTimeout(
      () =>
        fetch(t)
          .then((e) => {
            if (!e.ok) throw Error(`${e.status}`);
            return e.json();
          })
          .then(r)
          .catch(() => i(e + 1)),
      Math.min(3e4, 2e3 * 2 ** e),
    );
  return e()
    .then((e) => r(JSON.parse(e.default)))
    .catch((e) => {
      (console.warn(`dashboard data: no ${n} yet, trying again`, e), i(0));
    });
}
function hp() {
  let e = wf;
  return Promise.all([
    mp(
      () =>
        t(
          () => import(`./curated-categories-DzZTDbMk.js`),
          [],
          import.meta.url,
        ),
      _d,
      `category names`,
      (t) => e.addCategories(t),
    ),
    mp(
      () => t(() => import(`./cities-B1qS0yAv.js`), [], import.meta.url),
      Gu,
      `city names`,
      (t) => e.addCities(t),
    ),
  ]);
}
var gp = { phase: `loading`, peakAt: null },
  _p = () => gp;
async function vp() {
  (zf(), Jf(`connecting`));
  let e =
    new URLSearchParams(typeof location < `u` ? location.search : ``).get(
      `hold`,
    ) !== `0`;
  hp();
  let t;
  for (let e = 0; ; e++)
    try {
      let e = await fetch(Cd);
      if (!e.ok) throw Error(`replay answered ${e.status}`);
      if (((t = await e.json()), !t.length)) throw Error(`replay: no windows`);
      break;
    } catch (t) {
      (console.warn(`dashboard data:`, String(t?.message ?? t)),
        Jf(`offline`),
        await new Promise((t) => setTimeout(t, Math.min(3e4, 2e3 * 2 ** e))));
    }
  let n = Qd,
    { prime: r, floor: i, peak: a } = hf(t),
    o = Date.now(),
    s = Math.floor(o / n) * n,
    c = s - (t.length - 1) * n,
    l = [],
    u = (e, r) => {
      let i = Math.round((r - c) / n);
      i < 0 ||
        i >= t.length ||
        e
          .slice()
          .sort((e, t) => e.at - t.at)
          .forEach((t, r) => l.push({ t: i * n + (n * r) / e.length, m: t }));
    };
  (qf(!1),
    (wf.pace = (e, t) => u(e, t)),
    r.forEach((e, t) => {
      let i = s - (r.length - t) * n;
      for (let t of e) Yf(ff(t, i), o);
    }),
    qf(!0),
    (wf.pace = (e, t) => u(e, t)));
  let d = new Zd();
  for (let e of i) d.take(ff(e, s));
  (Sd(
    { status: `replay`, live: !0, ...d.snapshot() },
    Tf,
    Math.floor(o / 1e3) * 1e3,
    vd,
  ),
    (kf = null));
  for (let e of a) Yf(ff(e, s), o);
  ($f(o),
    (gp = { phase: `climb`, peakAt: Ud(t[t.length - 1].ts) }),
    Jf(`replay`));
  let f = () => {
    let e = Date.now(),
      t = e - o;
    (t >= 1e4 && gp.phase === `climb` && (gp = { ...gp, phase: `held` }),
      Yf({ stream: `SSE_TICK`, ts: rf(s + Math.floor(t / 1e3) * 1e3) }, e),
      setTimeout(f, 1e3 - (t % 1e3)));
  };
  (f(), e && bp(t, s + n, o + n), yp(l, t.length * n, o));
}
function yp(e, t, n) {
  if (!e.length) return;
  let r = e.slice().sort((e, t) => e.t - t.t),
    i = 0,
    a = 0,
    o = 0,
    s = () => n + a * t + r[o].t,
    c = () => {
      let e = Date.now();
      for (e - s() > t && (a += Math.floor((e - s()) / t)); s() <= e;) {
        if (e - s() < 1e3) {
          let { m: e } = r[o];
          (wf.land({ ...e, also: [...e.also] }),
            Ff.forEach((t) => t(e)),
            e.kind === `first` && i++ % 2 == 0 && Pf.forEach((t) => t(e)));
        }
        ++o === r.length && ((o = 0), a++);
      }
      setTimeout(c, Math.max(0, s() - Date.now()));
    };
  c();
}
function bp(e, t, n) {
  let r = Qd,
    i = new Zd();
  i.onOrders = (e, t, n) => Mf.forEach((r) => r(e, t, n));
  let a = 0,
    o = () => {
      let s = Math.floor((Date.now() - n) / r);
      if (s >= a) {
        a = s;
        for (let n of gf(e, a)) i.take(ff(n, t + a * r));
        a++;
      }
      setTimeout(o, Math.max(0, n + a * r - Date.now()));
    };
  o();
}
var xp = 0.1,
  Sp = new ga([256]),
  Cp = V(Sp.time),
  wp = V(1),
  Tp = 0.6,
  Ep = new Set(),
  Dp = (e) => Sp.at(e);
function Op(e) {
  return (
    Ep.add(e),
    () => {
      Ep.delete(e);
    }
  );
}
function kp(e) {
  let t = Sp.step(e);
  if (t) for (let e of Ep) e(t);
  Cp.value = Sp.time;
}
var Ap = { centre: null, radius: 1, group: null, arc: null },
  jp = { delta: 0, tilt: 0, tiltAxis: new M(1, 0, 0) },
  Mp = { turn: 0, intro: 0, boost: 0, hold: null },
  Np = 0.05,
  Pp = V(new pt()),
  Fp = V(0),
  Ip = V(1);
function Lp(e, t, n) {
  let r = e.updateRanges[0],
    i = r ? Math.min(t, r.start) : t,
    a = r ? Math.max(t + n, r.start + r.count) : t + n;
  (e.clearUpdateRanges(), e.addUpdateRange(i, a - i), (e.needsUpdate = !0));
}
var Rp = { short: null, long: null, impacts: null },
  zp = { short: null, long: null, cut: !0 };
function Bp(e, t) {
  let { data: n, stride: r, startAt: i } = e,
    a = 0,
    o = e.count;
  for (; a < o;) {
    let e = (a + o) >> 1;
    n[e * r + i] < t ? (a = e + 1) : (o = e);
  }
  return a;
}
function Vp(e, t, n, r, i) {
  let { data: a, stride: o, startAt: s } = e,
    c = 0;
  for (; c < e.count && t - a[c * o + s] >= n;) c++;
  let l = e.count - c;
  c > 0 && l > 0 && a.copyWithin(0, c * o, e.count * o);
  let u = e.capacity - l,
    d = r.length,
    f = Math.min(d, u),
    p = [];
  for (let t = 0; t < f; t++) {
    let n = f === d ? t : Math.floor((t * d) / f),
      c = Math.max(r[n], e.last);
    ((e.last = c), (a[(l + t) * o + s] = c), i(l + t, n, c), p.push(n));
  }
  return ((e.count = l + f), { from: c > 0 ? 0 : l, to: e.count, written: p });
}
function Hp(e, t) {
  let { data: n, stride: r, startAt: i, count: a } = e;
  for (let e = 0; e < a; e++) n[e * r + i] -= t;
  return ((e.last -= t), a);
}
var Up = null,
  Wp = ``;
function Gp() {
  if (Up !== null || ((Up = !1), typeof window > `u`)) return Up;
  let e = new URLSearchParams(window.location.search);
  if (e.get(`webgl`) === `true`) return ((Wp = `?webgl=true`), Up);
  if (!(`gpu` in navigator)) return ((Wp = `no WebGPU`), Up);
  let t = e.get(`hdr`);
  return t === `true` || t === `false`
    ? ((Wp = `?hdr=${t}`), (Up = t === `true`))
    : t === `linear` || t === `extended`
      ? ((Wp = `?hdr=${t}`), (Up = !0))
      : S
        ? ((Wp = `mobile`), Up)
        : ((Up = window.matchMedia?.(`(dynamic-range: high)`).matches === !0),
          Up || (Wp = `SDR display`),
          Up);
}
var Kp;
function qp() {
  if (Kp !== void 0) return Kp;
  if (!Gp()) return (Kp = null);
  let e = new URLSearchParams(window.location.search).get(`hdr`);
  return (Kp =
    e === `linear` || e === `extended` ? e : Jp() ? `linear` : `extended`);
}
function Jp() {
  let e = navigator.userAgentData;
  return e
    ? e.platform === `macOS`
    : `chrome` in window && /^Mac/.test(navigator.platform);
}
function Yp(e) {
  if (qp() !== `linear`) return;
  let t = e.getContext.bind(e),
    n = new WeakSet();
  e.getContext = (e, ...r) => {
    let i = t(e, ...r);
    if (e !== `webgpu` || !i || n.has(i)) return i;
    n.add(i);
    let a = i,
      o = a.configure.bind(a);
    return (
      (a.configure = (e) => {
        if (e.format === `rgba16float`)
          try {
            o({
              ...e,
              colorSpace: `srgb-linear`,
              toneMapping: { mode: `standard` },
            });
            return;
          } catch {}
        o(e);
      }),
      i
    );
  };
}
var Xp = new WeakMap(),
  Zp = new WeakSet(),
  Qp = !1,
  $p = (e) => {
    if (e === void 0) return Qp;
    if (!e || typeof e != `object`) return !1;
    let t = Xp.get(e);
    if (t !== void 0) return t;
    let n = e.backend,
      r = n?.parameters?.outputType === Fe,
      i = r && n?.isWebGPUBackend === !0;
    if ((r && !i && (Wp = `WebGL fallback`), i)) {
      let t = n?.context;
      if (typeof t?.getConfiguration == `function`) {
        let n = t.getConfiguration(),
          r = n?.colorSpace === `srgb-linear`;
        (r && Zp.add(e), (i = r || n?.toneMapping?.mode === `extended`));
      }
      i || (Wp = `browser has no HDR canvas`);
    }
    return (Xp.set(e, i), (Qp = i), i);
  },
  em = (e) => $p(e) && typeof e == `object` && !!e && Zp.has(e),
  tm = class extends Zn {
    static get type() {
      return `SceneOutputNode`;
    }
    constructor() {
      super(`vec4`);
    }
    setup(e) {
      return $p(e.renderer) ? H(Mt(on.rgb, 1), on.a) : on;
    }
  },
  nm = () => Jt(new tm()),
  rm = V(0);
function im(e) {
  Gp();
  let t = $p(e);
  if (!t) return { on: t, reason: Wp };
  let n = e !== void 0 && em(e) ? `linear` : `extended`;
  return { on: t, reason: Wp.startsWith(`?hdr=`) ? `${n}, ${Wp}` : n };
}
var am = `held`;
function om(e, t = e.length) {
  let n = gn(e, `vec4`).setGroup(Pn(am, 2));
  return ((n.updateType = `none`), (n.heldUsed = t), n);
}
var sm = (e, t, n) => {
  let r = Math.fround(n);
  return !Object.is(e[t], r) && ((e[t] = r), !0);
};
function cm(e) {
  let { array: t, value: n } = e;
  if (!n) return;
  e.heldSent ??= new Float32Array(e.heldUsed * 4).fill(NaN);
  let r = e.heldSent,
    i = !1;
  for (let n = 0; n < e.heldUsed; n++) {
    let e = t[n];
    (sm(r, n * 4, e.x) && (i = !0),
      sm(r, n * 4 + 1, e.y) && (i = !0),
      sm(r, n * 4 + 2, e.z) && (i = !0),
      sm(r, n * 4 + 3, e.w) && (i = !0));
  }
  i &&
    (n.set(r),
    e.updateRanges.length === 0 && e.addUpdateRange(0, r.length),
    (e.groupNode.needsUpdate = !0));
}
var lm = {
    Black: `#000000`,
    "Off White": `#F7F7F7`,
    Coral: `#FB6B58`,
    Green: `#076C01`,
    "Light Green": `#CAE5D7`,
    "Deep Green": `#003E2D`,
    Purple: `#C288F7`,
    "Deep Purple": `#2B0037`,
    "Light Purple": `#DCCBF5`,
    Orange: `#F55706`,
    Cream: `#F4E9C2`,
    Blue: `#4F6BE0`,
  },
  um =
    `#FB6B58 #CAE5D7 #C288F7 #DCCBF5 #F55706 #4F6BE0 #BEBEBE #0CAB82 #A53701 #2635A7`.split(
      ` `,
    ),
  dm = om(
    um.map((e) => {
      let { r: t, g: n, b: r } = new j(e);
      return new ft(t, n, r, 1);
    }),
  ),
  fm = (e) => dm.element(e.mod(um.length)).xyz,
  pm = { contrast: 0.93, saturation: 1.35, temperature: -0.01, tint: 0.04 },
  mm = [0.2126, 0.7152, 0.0722],
  hm = U(...mm),
  gm = 0.2,
  _m = [1 + pm.temperature * gm, 1 - pm.tint * gm, 1 - pm.temperature * gm],
  vm = Math.min(1, Math.max(0, 0.5 * (1 - pm.contrast)));
function ym(e, t, n) {
  let r = t ? vm : 0,
    i = e.map((e) => e * (1 - r) + r),
    a = mm[0] * i[0] + mm[1] * i[1] + mm[2] * i[2];
  for (let e = 0; e < 3; e++) {
    let t = a + (i[e] - a) / pm.saturation;
    n[e] = ((t - 0.5) / pm.contrast + 0.5) / _m[e];
  }
  return n;
}
function bm(e, t = !1) {
  let n = t ? Mt(e.rgb, 1) : e.rgb,
    r = n
      .mul(U(..._m))
      .sub(0.5)
      .mul(pm.contrast)
      .add(0.5),
    i = F(r, hm),
    a = W(U(i), r, pm.saturation),
    o = G(a, 0, 1);
  return H(t ? o.add(e.rgb.sub(n)) : o, e.a);
}
var xm = Math.PI,
  Sm = [43 / 255, 0, 55 / 255],
  Cm = [194 / 255, 136 / 255, 247 / 255],
  wm = V(new j(`#2B0037`)),
  Tm = V(new j(`#C288F7`)),
  Em = 8,
  Dm = 7,
  Om = 2.6 / 144,
  km = [132 / 255, 80 / 255, 168 / 255],
  Am = V(new j(`#8450A8`)),
  jm = 0.8,
  Mm = 0.35,
  Nm = V(0),
  Pm = V(1),
  Fm = 1 / 1.0090277777777779,
  Im = [!1, !0].map((e) =>
    [Sm, Cm, km].map((t) => new j().setRGB(...ym(t, e, [0, 0, 0]), Se)),
  );
function Lm(e, t, n = 1) {
  ((Nm.value = e), (Pm.value = n));
  let [r, i, a] = Im[+!!t];
  (wm.value.copy(r), Tm.value.copy(i), Am.value.copy(a));
}
var Rm = (e, t) => {
    let n = Ft(t),
      r = Bt(t);
    return U(
      n.mul(e.x).add(r.mul(e.z)),
      e.y,
      r.negate().mul(e.x).add(n.mul(e.z)),
    );
  },
  zm = (e, t) => G(t.mul(0.5).sub(e).add(0.5), 0, 1);
function Bm(e, t, n) {
  let r = kt(e),
    i = En(e),
    a = bn(e.x, e.z).toVar(),
    o = Tt(G(e.y, -1, 1)).toVar(),
    s = xm / Em,
    c = Ut(a.div(s).add(0.5)).mul(s),
    l = U(Ft(c), 0, Bt(c).negate()),
    u = zm(cn(F(e, l)).div(z($t(B(F(r, l), F(i, l))), 1e-7)), t);
  if (n) return u.mul(ln(fn(o.mul(9 / xm)), 0.55));
  let d = xm / 8,
    f = G(
      Ut(
        o
          .add(xm / 2)
          .div(d)
          .add(0.5),
      ),
      1,
      Dm,
    ),
    p = cn(e.y.sub(Bt(f.mul(d).sub(xm / 2)))).div(z($t(B(r.y, i.y)), 1e-7));
  return z(u, zm(p, t));
}
function Vm() {
  let e = Dt.mul(H(Sn, 1)).xyz.toVar(`ldEye`),
    t = Rt(dn.sub(e)).toVar(`ldView`),
    n = $t(e),
    r = e.div(n).toVar(`ldE`),
    i = z(F(t, r).negate(), 1e-4),
    a = t
      .add(r.mul(i))
      .mul(
        zt(z(n.mul(n).sub(1), 1e-4))
          .mul(1 / Fm)
          .div(i),
      )
      .toVar(`ldXY`),
    o = zt(z(I(1).sub(F(a, a)), 0)).toVar(`ldZ`),
    s = kt(a),
    c = En(a),
    l = Mn(z(z(F(s, s), F(c, c)), 1e-30))
      .mul(Om)
      .mul(Pm)
      .toVar(`ldW`),
    u = Bm(Rm(a.add(r.mul(o)), Nm).toVar(`ldG`), l, !1),
    d = Bm(Rm(a.sub(r.mul(o)), Nm).toVar(`ldGB`), l.mul(jm), !0),
    f = $t(qt(e, t)).toVar(`ldOff`),
    p = I(1)
      .sub(f)
      .div(z($t(B(kt(f), En(f))), 1e-7)),
    m = G(l.sub(p).add(0.5), 0, 1),
    h = W(Tm, Am, d);
  return W(h, wm, z(u, m));
}
var Hm = 2,
  Um = 0.07 * Hm,
  Wm = 0.05 * Hm,
  Gm = 0.24000000000000002,
  Km = -0.5 * Gm,
  qm = Km + (xm + Gm - Km) / 0.99,
  Jm = 0.08 * xm,
  Ym = Lt(([e]) => {
    let t = fn(e.mul(0.1031)).toVar();
    return (t.addAssign(F(t, t.zyx.add(31.32))), fn(t.x.add(t.y).mul(t.z)));
  }).setLayout({
    name: `introHash13`,
    type: `float`,
    inputs: [{ name: `p`, type: `vec3` }],
  }),
  Xm = Lt(([e]) => {
    let t = Ut(e).toVar(),
      n = fn(e).toVar(),
      r = n
        .mul(n)
        .mul(I(3).sub(n.mul(2)))
        .toVar(),
      i = (e, n, r) => Ym(t.add(U(e, n, r)));
    return W(
      W(W(i(0, 0, 0), i(1, 0, 0), r.x), W(i(0, 1, 0), i(1, 1, 0), r.x), r.y),
      W(W(i(0, 0, 1), i(1, 0, 1), r.x), W(i(0, 1, 1), i(1, 1, 1), r.x), r.y),
      r.z,
    );
  }).setLayout({
    name: `introNoise3`,
    type: `float`,
    inputs: [{ name: `p`, type: `vec3` }],
  });
function Zm(e, t) {
  let n = G(t.sub(Km).div(qm - Km), 0, 1).mul(-0.9),
    r = Ft(n),
    i = Bt(n),
    a = U(e.x.mul(r).sub(e.z.mul(i)), e.y, e.x.mul(i).add(e.z.mul(r))).toVar(),
    o = Xm(a.mul(2))
      .sub(0.5)
      .add(Xm(a.mul(4).add(9.2)).sub(0.5))
      .mul(0.5),
    s = Xm(a.mul(8).add(11.3))
      .sub(0.5)
      .mul(0.8)
      .add(Xm(a.mul(16).add(4.1)).sub(0.5).mul(0.57))
      .add(Xm(a.mul(32).add(7.7)).sub(0.5).mul(0.325))
      .div(1.695);
  return G(o.mul(4), -1, 1)
    .mul(Um)
    .add(G(s.mul(4), -1, 1).mul(Wm));
}
function Qm(e, t) {
  let n = Wt(G(e.y, -1, 1)).toVar(),
    r = Bt(
      bn(e.x, e.z)
        .mul(8)
        .add(t.mul(2 * xm)),
    )
      .mul(0.5)
      .add(0.5);
  return t
    .mul(xm + Jm + 2 * Gm)
    .sub(Gm)
    .sub(n.add(r.mul(Jm)).sub(Zm(e, n)));
}
function $m(e, t) {
  let n = U(0).toVar(`introOut`);
  return (
    R(Ip.greaterThan(0), () => {
      n.assign(e());
    }),
    R(Ip.lessThan(1), () => {
      let e = Vm().toVar(`introLoader`);
      (R(Ip.greaterThan(0), () => {
        let r = Qm(t, Ip).toVar(`introWave`),
          i = G(r.div(z(mn(r), 1e-5)).add(0.5), 0, 1);
        e.assign(W(e, n, i));
      }),
        n.assign(e));
    }),
    n
  );
}
function eh(e) {
  let t = I(1).toVar(`introShown`);
  return (
    R(Ip.lessThan(1), () => {
      t.assign(ln(0, Qm(Rt(e), Ip)));
    }),
    t
  );
}
var th = class extends Zn {
    static get type() {
      return `HdrSelectNode`;
    }
    _hdrNode;
    _sdrNode;
    constructor(e, t) {
      (super(`vec4`), (this._hdrNode = e), (this._sdrNode = t));
    }
    setup(e) {
      return $p(e.renderer) ? this._hdrNode : this._sdrNode;
    }
  },
  nh = (e, t, n, r, i) => {
    let a = I(1).sub(i),
      o = i.mul(i),
      s = a.mul(a),
      c = s.mul(a),
      l = o.mul(i),
      u = c.mul(e).toVar();
    return (
      u.addAssign(I(3).mul(s).mul(i).mul(t)),
      u.addAssign(I(3).mul(a).mul(o).mul(n)),
      u.addAssign(l.mul(r)),
      u
    );
  },
  rh = (e, t, n, r, i) => {
    let a = I(1).sub(i),
      o = i.mul(i),
      s = a.mul(a),
      c = I(-3).mul(s).mul(e).toVar();
    return (
      c.addAssign(
        I(3)
          .mul(I(3).mul(o).sub(I(4).mul(i)).add(1))
          .mul(t),
      ),
      c.addAssign(
        I(3)
          .mul(I(2).mul(i).sub(I(3).mul(o)))
          .mul(n),
      ),
      c.addAssign(I(3).mul(o).mul(r)),
      Rt(c)
    );
  },
  ih = (e) => fn(Bt(F(e, B(12.9898, 4.1414))).mul(43758.5453)),
  ah = (e) => {
    let t = B(0, 1),
      n = Ut(e),
      r = L(B(0), B(1), fn(e));
    return W(
      W(ih(n), ih(n.add(t.yx)), r.x),
      W(ih(n.add(t.xy)), ih(n.add(t.yy)), r.x),
      r.y,
    );
  },
  oh = (e) => {
    let t = ln(0, e).mul(I(1).sub(ln(1, e)));
    return L(0, 1, I(1).sub(e)).mul(t);
  },
  sh = 0.35,
  ch = 0.55;
function lh(e) {
  let t = Math.min(1, Math.max(0, e / ch));
  return sh + 0.65 * (t * t * (3 - 2 * t));
}
function uh({
  duration: e,
  thickness: t,
  varyBloomWithDistance: n,
  bloom: r,
  minBloom: i,
  maxBloom: a,
}) {
  let o = new er({ transparent: !0, depthWrite: !1 }),
    s = V(e),
    c = V(t),
    l = V(+!!n),
    u = V(r),
    d = V(i),
    f = V(a),
    p = Bn(`startPos`, `vec3`),
    m = Bn(`midCoord1`, `vec3`),
    h = Bn(`midCoord2`, `vec3`),
    g = Bn(`endPos`, `vec3`),
    _ = Bn(`startTime`, `float`),
    v = Bn(`distance`, `float`),
    y = Bn(`inNA`, `float`),
    b = Bn(`colour`, `float`),
    x = Gn(I()),
    S = Gn(I()),
    C = Gn(U()),
    w = Gn(I());
  return (
    (o.vertexNode = Lt(() => {
      let e = W(I(sh), I(1), L(0, ch, v)),
        t = G(Cp.sub(_).div(s.mul(e)), 0, 2);
      (x.assign(t), S.assign(y));
      let n = x.greaterThan(0).and(x.lessThan(2)),
        r = H(0).toVar();
      return (
        R(n, () => {
          let e = jn().y,
            t = jn().x.mul(2).sub(1),
            n = nh(p, m, h, g, e),
            i = rh(p, m, h, g, e),
            a = On.mul(H(n, 1)).xyz,
            o = On.mul(H(i, 0)).xyz,
            s = Rt(a.sub(Sn)),
            _ = qt(s, o.mul(t)),
            x = v.mul(0.5),
            S = c.toVar();
          R(y.lessThan(0.5).and(v.lessThan(0.65)), () => {
            S.assign(c.mul(2.5));
          });
          let T = a.add(Rt(_).mul(S).mul(wp)),
            E = G(u.mul(x), d, f),
            ee = W(u, E, l);
          (C.assign(fm(xn(b)).mul(ee)),
            w.assign(eh(n)),
            r.assign(zn.mul(Cn).mul(H(T, 1))));
        }),
        r
      );
    })()),
    (o.colorNode = Lt(() => {
      R(x.lessThanEqual(0).or(x.greaterThanEqual(2)), () => {
        Qt();
      });
      let e = x.sub(jn().y),
        t = oh(e),
        n = ah(jn()),
        r = ln(I(1).sub(t), n).toVar(),
        i = P(S.greaterThan(0.5), 8, 2.8),
        a = z(I(1).sub(e), 0),
        o = cn(jn().x.mul(2).sub(1)),
        s = G(e.div(0.055), 0, 1),
        c = zt(s),
        l = z(c.sub(0.14), 0),
        u = c.add(0.04),
        d = I(1).sub(L(l, u, o)),
        f = L(0, 0.008, e),
        p = d.mul(f);
      (r.assign(r.mul(Un(a, i)).mul(p)), r.assign(G(r, 0, 1).mul(w)));
      let m = H(C.mul(2), r),
        h = I(1).sub(o.mul(o)),
        g = a.mul(a),
        _ = I(1.65).add(h.mul(1.45)).add(g.mul(0.9)),
        v = r.mul(I(1).sub(L(0.72, 1, o))),
        y = H(C.mul(2).mul(_), v);
      return Jt(new th(W(m, y, rm), m));
    })()),
    (o.mrtNode = wn({ output: on })),
    { material: o }
  );
}
var { degToRad: dh } = _t;
function fh(e, t, n) {
  let r = dh(e),
    i = dh(-t);
  return [
    Math.cos(r) * Math.cos(i) * n,
    Math.sin(r) * n,
    Math.cos(r) * Math.sin(i) * n,
  ];
}
var { lerp: ph } = _t;
function mh(e) {
  let t = Math.sin(e * 0.5);
  return t * t;
}
var hh = Math.PI / 180;
function gh(e, t) {
  let n = t[0] * hh,
    r = t[1] * hh,
    i = e[0] * hh,
    a = e[1] * hh,
    o = Math.cos(r),
    s = Math.sin(r),
    c = Math.cos(a),
    l = Math.sin(a),
    u = o * Math.cos(n),
    d = o * Math.sin(n),
    f = c * Math.cos(i),
    p = c * Math.sin(i),
    m = 2 * Math.asin(Math.sqrt(mh(a - r) + o * c * mh(i - n))),
    h = Math.sin(m);
  return m
    ? function (e) {
        let t = e * m,
          n = Math.sin(t) / h,
          r = Math.sin(m - t) / h,
          i = r * u + n * f,
          a = r * d + n * p;
        return [i, r * s + n * l, -a];
      }
    : function () {
        return [u, s, -d];
      };
}
var _h = new M(),
  vh = new M(),
  yh = new M(),
  bh = new M(),
  xh = new M(),
  Sh = new M();
function Ch(e, t, n, r, i, a, o) {
  let s = _h.set(...fh(e, t, 1)),
    c = vh.set(...fh(n, r, 1)),
    l = s.distanceTo(c),
    u = ph(i, a, (l / 2) ** 2),
    d = gh([r, n], [t, e]),
    f = yh.set(...d(0.25)).multiplyScalar(1 + u),
    p = bh.set(...d(0.75)).multiplyScalar(1 + u),
    m = xh.set(...d(0.25)).multiplyScalar(1);
  (m.sub(f), m.cross(Sh.copy(p).sub(f)));
  let h = ph(0, o, l / 2);
  return (
    m.normalize().multiplyScalar(Math.random() * h - h * 0.5),
    f.add(m),
    p.add(m),
    { start: s, midCoord1: f, midCoord2: p, end: c, distance: l }
  );
}
var wh = 60,
  Th = 24.396308,
  Eh = -125,
  Dh = -66.93457;
function Oh(e, t) {
  return e >= Th && e <= wh && t >= Eh && t <= Dh;
}
function kh(e) {
  return Oh(e.sLa, e.sLo) && Oh(e.cLa, e.cLo);
}
var Ah = 16;
function jh({
  numInstances: e = 1e4,
  arcSegments: t = 20,
  duration: n = 1,
  thickness: r = 3,
  offset: i = 0.55,
  minArcHeight: a = 0,
  maxArcHeight: o = 1,
  varyBloomWithDistance: s = !0,
  bloom: c = 1.125,
  minBloom: l = 1,
  maxBloom: u = 1.25,
  kind: d,
}) {
  let { material: f } = (0, K.useMemo)(
      () =>
        uh({
          duration: n,
          thickness: r / 1e4,
          varyBloomWithDistance: s,
          bloom: c,
          minBloom: l,
          maxBloom: u,
        }),
      [n, r, s, c, l, u],
    ),
    p = (0, K.useMemo)(() => {
      let r = new Ve(),
        s = new Float32Array(e * Ah),
        c = new ct(s, Ah, 1),
        l = new Uint16Array(t * 6),
        u = new Float32Array((t + 1) * 2 * 3),
        d = new Float32Array((t + 1) * 2 * 2);
      for (let e = 0, n = 0; n < t * 6; e += 2, n += 6)
        ((l[n + 0] = e + 0),
          (l[n + 1] = e + 1),
          (l[n + 2] = e + 2),
          (l[n + 3] = e + 2),
          (l[n + 4] = e + 1),
          (l[n + 5] = e + 3));
      for (let e = 0; e <= t; e++) {
        let n = e / t;
        ((d[e * 4 + 0] = 0),
          (d[e * 4 + 1] = n),
          (d[e * 4 + 2] = 1),
          (d[e * 4 + 3] = n));
      }
      for (let t = 0; t < e; t++) {
        let {
            start: e,
            midCoord1: r,
            midCoord2: c,
            end: l,
            distance: u,
          } = Ch(0, 0, 0, 0, a, o, i),
          d = -n * 2;
        ((s[t * Ah + 0] = e.x),
          (s[t * Ah + 1] = e.y),
          (s[t * Ah + 2] = e.z),
          (s[t * Ah + 3] = r.x),
          (s[t * Ah + 4] = r.y),
          (s[t * Ah + 5] = r.z),
          (s[t * Ah + 6] = c.x),
          (s[t * Ah + 7] = c.y),
          (s[t * Ah + 8] = c.z),
          (s[t * Ah + 9] = l.x),
          (s[t * Ah + 10] = l.y),
          (s[t * Ah + 11] = l.z),
          (s[t * Ah + 12] = d),
          (s[t * Ah + 13] = u),
          (s[t * Ah + 14] = 0),
          (s[t * Ah + 15] = 0));
      }
      return (
        r.setIndex(new ne(l, 1)),
        r.setAttribute(`position`, new ne(u, 3)),
        r.setAttribute(`uv`, new ne(d, 2)),
        r.setAttribute(`startPos`, new lt(c, 3, 0)),
        r.setAttribute(`midCoord1`, new lt(c, 3, 3)),
        r.setAttribute(`midCoord2`, new lt(c, 3, 6)),
        r.setAttribute(`endPos`, new lt(c, 3, 9)),
        r.setAttribute(`startTime`, new lt(c, 1, 12)),
        r.setAttribute(`distance`, new lt(c, 1, 13)),
        r.setAttribute(`inNA`, new lt(c, 1, 14)),
        r.setAttribute(`colour`, new lt(c, 1, 15)),
        (r.boundingSphere = new Ye(new M(0, 0, 0), 1 + o)),
        (r.instanceCount = 0),
        r
      );
    }, [t, e, n, a, o, i]),
    m = (0, K.useRef)(0),
    h = (0, K.useMemo)(
      () => ({
        data: p.attributes.startPos.data.array,
        stride: Ah,
        startAt: 12,
        capacity: e,
        count: 0,
        last: -1 / 0,
      }),
      [p, e],
    ),
    g = (0, K.useRef)({ sent: 0, drop: -1 / 0 }).current,
    _ = (0, K.useCallback)(
      (e) => {
        (Lp(
          p.attributes.startPos.data,
          g.sent * h.stride,
          (e - g.sent) * h.stride,
        ),
          (g.sent = e));
      },
      [h, p, g],
    );
  (0, K.useLayoutEffect)(
    () =>
      Op((e) => {
        Hp(h, e) && (g.sent = 0);
      }),
    [h, g],
  );
  let v = (0, K.useCallback)(
      (e) => {
        let t = h.data,
          r = [],
          s = Dp(Sp.elapsed),
          { from: c } = Vp(
            h,
            s,
            n * 2,
            e.map((e) => Dp(e.at)),
            (s, c, l) => {
              let u = e[c],
                {
                  start: d,
                  midCoord1: f,
                  midCoord2: p,
                  end: h,
                  distance: g,
                } = Ch(u.sLa, u.sLo, u.cLa, u.cLo, a, o, i),
                _ = s * Ah;
              ((t[_ + 0] = d.x),
                (t[_ + 1] = d.y),
                (t[_ + 2] = d.z),
                (t[_ + 3] = f.x),
                (t[_ + 4] = f.y),
                (t[_ + 5] = f.z),
                (t[_ + 6] = p.x),
                (t[_ + 7] = p.y),
                (t[_ + 8] = p.z),
                (t[_ + 9] = h.x),
                (t[_ + 10] = h.y),
                (t[_ + 11] = h.z),
                (t[_ + 13] = g),
                (t[_ + 14] = +!!kh(u)),
                (m.current = (m.current + 1) % 1e3),
                (t[_ + 15] = m.current),
                r.push({
                  impactPosition: [h.x, h.y, h.z],
                  impactTime: l + Sp.epoch + n * lh(g),
                  colour: m.current,
                }));
            },
          );
        return (
          (g.sent = Math.min(g.sent, c)),
          (g.drop = Sp.elapsed + n * 2),
          r
        );
      },
      [h, n, a, o, i, g],
    ),
    y = (0, K.useCallback)((e) => v(e), [v]);
  (0, K.useLayoutEffect)(
    () => (
      (Rp[d] = y),
      () => {
        Rp[d] === y && (Rp[d] = null);
      }
    ),
    [d, y],
  );
  let b = (0, K.useCallback)(
    (e) => {
      if (e >= g.drop) {
        g.drop = e + n * 2;
        let t = Dp(e),
          { from: r } = Vp(h, t, n * 2, [], () => {});
        g.sent = Math.min(g.sent, r);
      }
      ((p.instanceCount = zp.cut ? Bp(h, Dp(e)) : h.count),
        p.instanceCount > g.sent &&
          _(Math.max(p.instanceCount, Bp(h, Dp(g.drop)))));
    },
    [h, p, n, g, _],
  );
  return (
    (0, K.useLayoutEffect)(
      () => (
        (zp[d] = b),
        () => {
          zp[d] === b && (zp[d] = null);
        }
      ),
      [d, b],
    ),
    (0, q.jsx)(`mesh`, { geometry: p, material: f, renderOrder: 3 })
  );
}
var Mh = (() => {
    if (typeof createImageBitmap > `u`) return !1;
    let e = typeof navigator > `u` ? `` : navigator.userAgent,
      t = /^((?!chrome|android).)*safari/i.test(e),
      n = Number(e.match(/version\/(\d+)/i)?.[1] ?? -1),
      r = Number(e.match(/Firefox\/(\d+)\./)?.[1] ?? -1);
    return !(t && n < 17) && !(r >= 0 && r < 98);
  })(),
  Nh = new Map(),
  Ph = (e) => {
    let t = Nh.get(e);
    return (t || ((t = new te().setOptions(Ih(e))), Nh.set(e, t)), t);
  },
  Fh = new qe(),
  Ih = (e) => ({
    imageOrientation: e ? `flipY` : `none`,
    premultiplyAlpha: `none`,
    colorSpaceConversion: `none`,
  }),
  Lh = `self.onmessage = async (e) => {
  const { id, url, options } = e.data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status + " " + url);
    const bitmap = await createImageBitmap(await res.blob(), options);
    self.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};`,
  Rh = new Map(),
  zh = 0,
  Bh;
function Vh() {
  if (Bh !== void 0) return Bh;
  try {
    let e = new Worker(
      URL.createObjectURL(new Blob([Lh], { type: `text/javascript` })),
    );
    ((e.onmessage = ({ data: e }) => {
      let t = Rh.get(e.id);
      (Rh.delete(e.id),
        e.error ? t?.reject(Error(e.error)) : t?.resolve(e.bitmap));
    }),
      (e.onerror = () => {
        Bh = null;
        for (let e of Rh.values()) e.reject(Error(`image worker failed`));
        Rh.clear();
      }),
      (Bh = e));
  } catch {
    Bh = null;
  }
  return Bh;
}
function Hh(e, t) {
  let n = () => Ph(t).loadAsync(e),
    r = Vh();
  return r
    ? new Promise((n, i) => {
        let a = zh++;
        (Rh.set(a, { resolve: n, reject: i }),
          r.postMessage({
            id: a,
            url: new URL(e, location.href).href,
            options: Ih(t),
          }));
      }).catch(
        (t) => (
          console.warn(
            `[image] ${e} not decoded in the worker, on the page:`,
            t,
          ),
          n()
        ),
      )
    : n();
}
function Uh(e, t = !1) {
  return Mh ? Hh(e, t) : Fh.loadAsync(e);
}
function Wh(e) {
  let t = new nt();
  return (
    (t.flipY = !Mh),
    Uh(e, !0)
      .then((e) => {
        ((t.image = e), (t.needsUpdate = !0));
      })
      .catch((t) => console.warn(`[image] ${e} not loaded:`, t)),
    t
  );
}
var Gh = new Map();
function Kh(e) {
  let t = Gh.get(e);
  if (!t) {
    let n = new nt();
    n.flipY = !Mh;
    let r = {
      texture: n,
      ready: !1,
      promise: Uh(e, !0)
        .then((e) => {
          ((n.image = e), (n.needsUpdate = !0), (r.ready = !0));
        })
        .catch((e) => {
          r.error = e;
        }),
    };
    (Gh.set(e, r), (t = r));
  }
  return t;
}
function qh(e) {
  let t = Kh(e);
  return {
    texture: t.texture,
    ready: t.promise.then(() => {
      if (t.error) throw t.error;
      return t.texture;
    }),
  };
}
function Jh(e) {
  Kh(e);
}
function Yh(e) {
  let t = Kh(e);
  if (t.error) throw t.error;
  if (!t.ready) throw t.promise;
  return t.texture;
}
function Xh(e, t) {
  let n = new Ve();
  n.setIndex(e.index);
  for (let [t, r] of Object.entries(e.attributes)) n.setAttribute(t, r);
  return ((n.instanceCount = t), n);
}
var Zh = `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAAZiS0dEAAAAAAAA+UO7fwAAAAlwSFlzAAALEwAACxMBAJqcGAAAAAd0SU1FB9sHDgwCEMBJZu0AAAAdaVRYdENvbW1lbnQAAAAAAENyZWF0ZWQgd2l0aCBHSU1QZC5lBwAABM5JREFUWMO1V0tPG2cUPZ4Hxh6DazIOrjFNqJs0FIMqWFgWQkatsmvVbtggKlSVRVf5AWz4AWz4AUSKEChll19QJYSXkECuhFxsHjEhxCYm+DWGMZ5HF72DJq4bAzFXurI0M/I5997v3u9cC65vTJVn2lX/xHINQOYSBLTLEuIuCWw4Z3IGAEvf6ASmVHjNzHCXBG4A0AjACsAOwEbO0nsFQBnAGYASAIl+ZRMR7SolMEdsByD09fV5R0ZGgg8ePPjW5/N1iqLYpuu6RZblciKR2I9Go69evnwZnZ+fjwI4IS8AKBIRzeQfJWCANwKwh0KhtrGxsYehUOin1tbW+zzP23ietzY2NnIAoGmaLsuyUiqVyvl8XtrY2NiamZn589mzZxsAUgCOAeQAnFI2tI+VxIjaAeDzoaGh7xYWFuZOTk6OZVk+12uYqqq6JEnn0Wg0OT4+/geAXwGEAdwDIFJQXC1wO4DWR48e/RCPxxclSSroVzRFUbSDg4P848ePFwH8DuAhkWih83TRQWxFOXgAwvDwcOfo6OhvXV1d39tsNtuVBwTDWBwOh1UUxVsMw1hXVlbSdCgNV43uYSvrHg6H24aHh38eHBz85TrgF9FYLHA4HLzH43FvbW2d7u/vG+dANp8FpqIlbd3d3V8Fg8EfBUFw4BONZVmL3+9vHhkZCQL4AoAHgJPK8G+yzC0XDofdoVAo5PP5vkadTBAEtr+/39ff3x8gAp/RPOEqx2qjx+NpvXv3bk9DQ0NDvQgwDIOWlhZrMBj8kgi0UJdxRgYMArzL5XJ7vd57qLPZ7Xamp6fnNgBXtQxcjFuHw+Hyer3t9SYgCAITCAScAJoBNNEY/08GOFVVrfVMv7kMNDntFD1vjIAPrlRN0xjckOm6biFQ3jwNPwDMZrOnqVTqfb3Bi8Wivru7W/VCYkwPlKOjo0IikXh7EwQikYgE4Nw0CfXKDCipVCoTj8df3QABbW1tLUc6oUgkFPMkVACUNjc337148eKvw8PDbJ2jP1taWkoCyNDVXDSECmNSK4qiKNLq6urW8+fPI/UicHx8rD59+jSVy+WOAKSJhKENwFItLtoxk8mwsixzHR0dHe3t7c5PAU+n09rs7OzJkydPYqVSaQfANoDXALIk31S2smU1TWMPDg7K5XKZ7+3t9TudTut1U7+wsFCcmJiIpdPpbQBxADsAknQWymYCOukBHYCuKApisdhpMpnURFEU79y503TVyKenpzOTk5M7e3t7MQKPV0Zv1gNm+awB0MvlshqLxfLb29uyJElWURSbXC4XXyvqxcXFs6mpqeTc3Nzu3t7e3wQcA7BPZ8Cov1pNlJplmQtAG8MwHV6v95tAINA5MDBwPxAIuLu6upr8fr/VAN3c3JQjkcjZ+vp6fnl5+d2bN29SuVzuNYAEpf01CdRChUL+X1VskHACuA3Ay3Fcu9vt7nA6nZ7m5uYWQRCaNE3jVVW15PP580KhIGUymWw2m00DOAJwSP4WwPtq4LX2Ao6USxNlQyS/RcQcdLGwlNIz6vEMAaZpNzCk2Pll94LK/cDYimxERiBwG10sxjgvEZBE0UpE6vxj+0Ct5bTaXthgEhRmja8QWNkkPGsuIpfdjpkK+cZUWTC0KredVmtD/gdlSl6EG4AMvQAAAABJRU5ErkJggg==`,
  Qh = new URL(`equirectangular_map-TTMYl2oH.webp`, import.meta.url).href,
  $h = new URL(`equirectangular_map-DfaGbOVJ.ktx2`, import.meta.url).href,
  eg = `data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='utf-8'?%3e%3c!--%20Generator:%20Adobe%20Illustrator%2025.2.0,%20SVG%20Export%20Plug-In%20.%20SVG%20Version:%206.00%20Build%200)%20--%3e%3csvg%20version='1.1'%20id='Layer_1'%20xmlns='http://www.w3.org/2000/svg'%20xmlns:xlink='http://www.w3.org/1999/xlink'%20x='0px'%20y='0px'%20viewBox='0%200%20109.5%20124.5'%20style='enable-background:new%200%200%20109.5%20124.5;'%20xml:space='preserve'%3e%3cstyle%20type='text/css'%3e%20.st0{fill:%23FFFFFF;}%20%3c/style%3e%3cg%3e%3cg%3e%3cpath%20class='st0'%20d='M74.7,14.8c0,0-1.4,0.4-3.7,1.1c-0.4-1.3-1-2.8-1.8-4.4c-2.6-5-6.5-7.7-11.1-7.7c0,0,0,0,0,0%20c-0.3,0-0.6,0-1,0.1c-0.1-0.2-0.3-0.3-0.4-0.5c-2-2.2-4.6-3.2-7.7-3.1c-6,0.2-12,4.5-16.8,12.2c-3.4,5.4-6,12.2-6.7,17.5%20c-6.9,2.1-11.7,3.6-11.8,3.7c-3.5,1.1-3.6,1.2-4,4.5C9.1,40.7,0,111.2,0,111.2l75.6,13.1V14.6C75.2,14.7,74.9,14.7,74.7,14.8z%20M57.2,20.2c-4,1.2-8.4,2.6-12.7,3.9c1.2-4.7,3.6-9.4,6.4-12.5c1.1-1.1,2.6-2.4,4.3-3.2C56.9,12,57.3,16.9,57.2,20.2z%20M49.1,4.3%20c1.4,0,2.6,0.3,3.6,0.9c-1.6,0.8-3.2,2.1-4.7,3.6c-3.8,4.1-6.7,10.5-7.9,16.6c-3.6,1.1-7.2,2.2-10.5,3.2%20C31.7,19.1,39.8,4.6,49.1,4.3z%20M37.4,59.3c0.4,6.4,17.3,7.8,18.3,22.9c0.7,11.9-6.3,20-16.4,20.6c-12.2,0.8-18.9-6.4-18.9-6.4%20l2.6-11c0,0,6.7,5.1,12.1,4.7c3.5-0.2,4.8-3.1,4.7-5.1c-0.5-8.4-14.3-7.9-15.2-21.7C23.8,51.8,31.4,40.1,48.2,39%20c6.5-0.4,9.8,1.2,9.8,1.2l-3.8,14.4c0,0-4.3-2-9.4-1.6C37.4,53.5,37.3,58.2,37.4,59.3z%20M61.2,19c0-3-0.4-7.3-1.8-10.9%20c4.6,0.9,6.8,6,7.8,9.1C65.4,17.7,63.4,18.3,61.2,19z'/%3e%3cpath%20class='st0'%20d='M78.1,123.9l31.4-7.8c0,0-13.5-91.3-13.6-91.9c-0.1-0.6-0.6-1-1.1-1c-0.5,0-9.3-0.2-9.3-0.2s-5.4-5.2-7.4-7.2%20V123.9z'/%3e%3c/g%3e%3c/g%3e%3c/svg%3e`,
  tg = new URL(`shapes_texture_atlas-5KU5wIQ_.png`, import.meta.url).href,
  ng = Pn(`globeDotsVertex`);
function rg(e, t, n, r) {
  return Lt(() => {
    R(t.lessThanEqual(0).or(t.greaterThanEqual(2)), () => {
      Qt();
    });
    let i = Ht(e, jn()).toVar();
    return (i.rgb.assign(n.xyz.mul(r)), i.a.assign(i.a.mul(n.w)), i);
  })();
}
function ig({ size: e, dotTexture: t, bloomIntensity: n }) {
  let r = new er({ transparent: !0, depthWrite: !1 }),
    i = V(e).setGroup(ng),
    a = V(n),
    o = Bn(`cityPosition`, `vec3`),
    s = Gn(I()),
    c = Gn(H());
  return (
    (r.vertexNode = Lt(() => {
      (s.assign(Cp.mul(0).add(1)), c.assign(H(fm(Wn), 1)));
      let e = On.mul(H(o, 1)).xyz.toVar(),
        t = i.mul(wp).mul(eh(o)),
        n = Rt(Sn.sub(e)),
        r = U(0, 1, 0).toVar(),
        a = Rt(qt(r, n));
      r.assign(Rt(qt(n, a)));
      let l = dn.x.mul(a).mul(t).add(dn.y.mul(r).mul(t));
      return zn.mul(Cn).mul(H(e.add(l), 1));
    })()),
    (r.colorNode = rg(t, s, c, a)),
    (r.mrtNode = wn({ output: on })),
    { material: r, uniforms: { size: i, bloomIntensity: a } }
  );
}
var ag = JSON.parse(
    `[[34.926,138.608],[-34.893,138.836],[-36.026,146.971],[-28.853,153.487],[-27.437,153.041],[-28.604,153.483],[-17.061,145.921],[-33.316,151.295],[-32.925,151.225],[-31.904,115.908],[-33.692,115.284],[-32.037,115.916],[-32.068,115.636],[-31.783,115.766],[-32.047,115.829],[-31.886,115.820],[-31.741,116.067],[-31.931,115.852],[-31.609,115.727],[-37.493,143.781],[-31.956,115.948],[-12.394,130.882],[-32.058,115.766],[-36.734,144.423],[-38.072,144.423],[-31.965,115.846],[-31.952,115.819],[-38.371,142.512],[-30.189,153.040],[-35.289,149.133],[-35.457,149.099],[-27.976,153.321],[-42.832,147.344],[-27.666,152.668],[-41.432,147.131],[-28.756,153.271],[-27.762,153.040],[-37.851,145.267],[-27.117,152.886],[-35.086,138.875],[-32.829,151.630],[-26.325,152.946],[-33.325,149.120],[-27.551,153.355],[-28.062,152.796],[-34.581,150.777],[-36.345,144.716],[-37.336,144.617],[-35.093,150.383],[-26.699,152.901],[-38.312,144.053],[-33.764,150.924],[-27.582,151.536],[-31.980,115.780],[-31.980,115.902],[-19.296,146.756],[-28.358,153.358],[-34.477,150.356],[-34.375,150.838],[48.208,16.378],[51.260,4.370],[51.309,4.500],[50.873,4.375],[51.074,3.725],[51.029,4.450],[51.010,3.622],[50.790,4.361],[-22.923,-43.451],[-22.426,-48.551],[49.069,-122.285],[43.864,-79.025],[43.996,-79.447],[44.360,-79.682],[45.975,-70.659],[45.241,-73.956],[44.727,-63.669],[44.237,-77.361],[43.715,-79.752],[43.156,-80.272],[44.600,-75.697],[45.166,-72.762],[43.379,-79.840],[49.248,-122.965],[43.849,-79.902],[51.035,-114.052],[43.401,-80.328],[43.716,-80.387],[49.143,-121.930],[49.099,-122.660],[52.282,-113.797],[43.971,-78.653],[44.591,-80.246],[49.297,-122.771],[49.697,-124.977],[44.687,-63.558],[49.073,-123.088],[45.541,-73.903],[49.361,-123.003],[45.204,-78.404],[53.519,-113.502],[45.957,-66.644],[45.491,-75.659],[46.590,-81.045],[43.533,-80.237],[44.645,-63.634],[43.624,-79.942],[43.253,-79.958],[50.695,-120.328],[44.517,-78.816],[49.885,-119.440],[43.976,-79.609],[44.312,-76.454],[43.421,-80.470],[45.416,-72.652],[45.833,-74.021],[45.615,-73.202],[45.605,-73.725],[45.209,-73.230],[44.686,-75.921],[45.672,-72.907],[45.746,-73.655],[45.929,-74.256],[49.687,-112.848],[43.175,-79.417],[42.953,-81.238],[45.526,-73.427],[46.711,-71.242],[49.263,-122.516],[45.731,-73.322],[43.881,-79.295],[50.046,-110.702],[43.519,-79.945],[45.652,-74.060],[43.598,-79.661],[46.117,-64.813],[45.502,-73.567],[49.480,-117.366],[44.084,-79.778],[44.049,-79.461],[43.051,-79.102],[49.315,-123.072],[43.453,-79.719],[43.939,-78.873],[45.293,-75.775],[44.305,-78.326],[43.909,-79.113],[49.253,-122.762],[44.010,-78.387],[49.297,-122.874],[45.457,-74.954],[44.176,-77.582],[50.455,-104.628],[49.169,-123.172],[45.347,-73.609],[48.496,-123.386],[52.145,-106.645],[45.401,-71.962],[53.546,-113.311],[49.745,-123.141],[53.641,-113.638],[43.182,-79.258],[47.482,-52.786],[43.370,-80.983],[49.107,-122.795],[48.409,-89.265],[45.704,-73.832],[43.723,-79.389],[51.063,-115.326],[49.094,-122.572],[46.363,-72.612],[49.254,-123.113],[45.367,-74.213],[43.836,-79.565],[50.230,-119.355],[48.428,-123.359],[48.372,-71.132],[43.480,-80.544],[49.860,-119.609],[49.366,-123.196],[43.922,-78.960],[43.397,-80.651],[42.290,-82.988],[49.864,-97.157],[40.185,116.411],[28.228,113.153],[31.625,119.636],[30.653,103.930],[29.512,106.503],[22.934,113.875],[23.007,112.944],[25.990,119.307],[23.330,113.539],[29.900,119.468],[31.762,117.356],[22.246,114.203],[29.116,119.950],[22.321,114.190],[34.563,119.176],[31.926,118.843],[22.341,114.186],[29.597,121.679],[36.290,120.369],[25.166,118.315],[31.198,121.899],[22.605,114.145],[31.381,120.653],[34.108,108.789],[24.649,118.127],[34.073,113.709],[34.628,113.469],[6.258,-75.611],[3.426,-76.519],[45.833,15.978],[35.116,33.307],[34.901,33.620],[50.067,14.466],[57.013,9.963],[56.163,10.157],[55.297,10.068],[55.676,12.553],[55.420,8.684],[56.311,9.931],[55.680,12.524],[55.751,12.553],[56.049,12.233],[55.794,9.743],[56.038,12.497],[56.157,8.876],[55.929,12.239],[56.370,8.604],[55.928,9.784],[55.659,12.239],[56.036,9.230],[55.455,9.440],[55.786,12.509],[55.452,9.886],[55.260,11.732],[55.385,10.372],[56.516,10.068],[55.637,12.103],[55.834,12.489],[55.687,12.449],[56.193,9.517],[56.078,9.872],[55.343,11.342],[55.486,11.559],[55.090,10.597],[56.945,8.602],[55.742,9.366],[56.462,9.404],[29.984,31.601],[59.425,24.744],[60.164,24.714],[60.113,25.017],[62.131,25.647],[65.152,25.758],[60.338,23.239],[61.629,23.881],[60.471,22.264],[60.452,25.002],[60.313,24.951],[43.536,5.399],[48.912,2.384],[48.946,2.493],[44.858,-0.573],[48.836,2.239],[48.904,2.306],[48.935,2.294],[48.895,2.287],[50.632,3.047],[45.755,4.836],[43.292,5.419],[43.613,3.869],[48.864,2.449],[47.232,-1.548],[48.886,2.267],[43.712,7.238],[47.882,1.917],[48.857,2.343],[43.596,1.432],[48.346,10.885],[49.887,10.898],[52.501,13.402],[52.011,8.541],[51.470,7.225],[47.733,9.401],[50.706,7.110],[53.119,8.781],[52.275,10.524],[51.147,11.884],[50.826,12.912],[52.911,7.905],[50.946,6.974],[52.042,13.820],[51.516,7.475],[51.066,13.783],[51.440,6.735],[51.236,6.810],[51.347,7.324],[51.434,7.017],[50.117,8.644],[47.993,7.819],[49.491,10.966],[51.225,14.751],[53.646,9.635],[53.316,9.963],[49.405,8.694],[51.307,8.385],[49.012,8.413],[51.311,9.461],[54.326,10.134],[51.345,6.580],[49.618,8.660],[51.961,6.899],[51.867,7.366],[51.932,8.352],[51.049,6.164],[52.168,8.644],[51.652,6.259],[51.981,8.951],[51.257,6.969],[51.664,8.720],[51.672,7.160],[52.211,7.579],[51.579,7.637],[51.283,6.326],[51.627,6.618],[50.648,8.366],[53.499,7.370],[48.108,9.775],[47.925,7.925],[48.678,8.943],[49.855,8.795],[52.728,8.701],[48.148,7.898],[52.737,7.403],[48.648,9.369],[50.564,9.759],[52.476,7.020],[48.663,9.718],[49.177,9.191],[52.090,9.943],[47.798,8.910],[48.941,9.124],[50.332,7.332],[48.074,11.631],[50.022,8.812],[52.988,8.389],[47.825,9.780],[47.878,12.163],[49.144,9.909],[48.006,11.282],[48.482,8.988],[51.342,12.375],[50.244,9.286],[50.103,8.436],[49.974,8.241],[49.499,8.500],[48.153,11.547],[51.262,7.713],[51.954,7.624],[51.473,12.780],[49.437,11.083],[51.013,7.517],[51.616,13.943],[53.145,8.224],[48.421,8.016],[52.277,8.047],[48.878,10.090],[53.715,9.732],[52.426,13.029],[52.246,12.689],[52.422,9.720],[48.899,9.501],[50.905,6.717],[51.143,6.649],[49.368,8.767],[50.761,7.234],[50.142,8.081],[51.023,7.195],[54.147,12.141],[54.627,9.511],[53.920,10.141],[53.593,9.412],[53.721,10.331],[48.775,9.172],[50.727,6.217],[52.073,13.276],[48.391,9.950],[50.079,8.261],[51.251,7.169],[48.267,8.938],[47.484,19.108],[64.043,-21.685],[64.186,-21.727],[22.781,72.247],[12.951,77.596],[13.064,80.243],[28.394,77.556],[28.369,76.940],[26.976,75.717],[22.527,88.358],[17.544,78.558],[18.986,72.838],[19.143,72.877],[28.576,77.148],[28.794,77.107],[28.725,77.044],[18.571,74.069],[28.481,77.190],[28.540,77.272],[21.267,73.069],[19.358,73.316],[28.655,77.065],[-6.183,106.652],[53.342,-8.817],[51.900,-8.491],[53.359,-6.258],[53.255,-6.199],[53.492,-6.256],[53.283,-9.050],[53.281,-6.404],[52.647,-8.615],[53.585,-6.465],[53.472,-7.626],[53.174,-6.211],[54.018,-6.364],[53.643,-6.707],[52.202,-7.099],[53.979,-9.727],[32.011,34.783],[32.308,34.860],[32.085,34.790],[44.498,11.333],[44.823,11.649],[43.780,11.245],[40.402,18.178],[45.468,9.173],[44.644,10.915],[40.857,14.239],[41.886,12.461],[45.072,7.678],[35.779,139.795],[35.688,139.755],[35.669,139.777],[35.321,139.534],[35.625,139.824],[35.630,139.688],[35.650,139.743],[35.711,139.662],[35.557,139.784],[35.908,139.655],[35.640,139.635],[35.668,139.696],[35.610,139.737],[35.701,139.709],[35.697,139.625],[35.712,139.816],[35.715,139.786],[35.732,139.712],[35.448,139.604],[35.106,135.727],[35.141,136.921],[34.662,135.470],[34.698,135.158],[33.787,130.163],[-1.298,36.860],[33.888,35.504],[3.133,101.606],[24.668,-107.259],[20.676,-103.336],[29.023,-111.474],[19.383,-99.340],[21.125,-101.622],[19.277,-99.139],[25.645,-100.311],[21.811,-102.296],[28.999,-106.232],[19.008,-98.175],[20.729,-100.453],[32.404,-116.820],[20.984,-89.640],[19.471,-99.293],[25.645,-100.375],[20.591,-103.348],[19.543,-99.170],[20.795,-103.494],[43.736,7.424],[-36.522,174.869],[-43.514,172.605],[-45.674,170.258],[-37.773,175.268],[-39.417,176.627],[-40.580,175.355],[-40.862,175.177],[-41.279,174.957],[-41.113,173.396],[-39.050,174.375],[-40.386,175.642],[-44.674,168.857],[-38.814,176.047],[-37.703,176.189],[-41.079,175.115],[-37.541,175.070],[-43.249,172.311],[-41.256,174.750],[-35.716,174.257],[59.683,10.477],[60.360,5.371],[59.933,10.507],[59.597,11.216],[58.063,7.955],[59.975,10.739],[63.370,10.396],[62.727,6.326],[14.491,121.002],[52.229,21.048],[38.743,-9.156],[38.743,-9.156],[44.441,26.088],[46.782,23.610],[47.066,21.919],[44.809,20.426],[1.330,103.931],[48.164,17.126],[41.400,2.151],[40.283,-3.797],[40.465,-3.696],[39.556,2.715],[37.392,-5.957],[39.420,-0.358],[41.310,2.099],[47.381,8.531],[50.448,30.548],[25.324,55.560],[50.844,-0.299],[50.841,-0.568],[51.125,0.811],[52.051,0.916],[53.536,-1.533],[51.590,0.466],[51.273,-1.201],[53.333,-0.959],[52.489,-1.875],[52.572,-1.222],[53.579,-2.467],[53.845,-1.855],[51.942,0.590],[52.588,0.837],[51.639,0.311],[52.362,-2.016],[51.725,-0.047],[52.976,-1.262],[53.588,-2.313],[53.721,-1.973],[52.199,0.133],[52.712,-1.980],[51.284,1.102],[54.971,-2.809],[52.737,-1.146],[51.725,0.481],[51.897,-2.074],[51.959,-1.276],[53.256,-1.401],[50.937,-0.742],[53.661,-2.648],[51.873,0.861],[51.816,-1.893],[52.417,-1.520],[54.080,-2.174],[51.778,-0.541],[51.431,0.253],[53.128,-1.694],[53.544,-1.096],[52.483,-2.109],[52.343,0.295],[50.764,-3.225],[51.075,-0.955],[51.865,-0.008],[53.249,0.030],[52.863,-1.812],[52.237,1.461],[50.776,0.266],[50.933,-1.327],[54.613,-2.622],[51.357,-0.392],[51.709,0.149],[52.935,-1.347],[50.722,-3.510],[50.853,-1.225],[51.054,0.994],[54.935,-1.683],[53.028,-1.119],[51.248,-0.562],[54.287,-1.319],[52.539,-1.008],[51.768,0.109],[54.067,-1.596],[51.285,-0.897],[50.869,0.570],[50.838,-0.989],[51.677,-0.281],[53.373,-1.874],[52.616,-1.391],[50.994,-0.366],[52.374,-0.221],[53.759,-2.390],[52.056,1.160],[52.727,0.471],[53.627,-1.763],[53.425,-2.834],[54.069,-2.715],[53.826,-1.506],[50.882,0.005],[52.688,-1.805],[53.225,-0.555],[53.395,-2.917],[51.500,-0.109],[51.235,0.581],[51.710,0.783],[52.183,-2.345],[53.451,-2.233],[53.171,-1.173],[52.796,-0.856],[51.203,-2.545],[50.876,-3.556],[52.247,1.092],[51.021,-0.127],[51.212,-0.325],[50.858,-1.625],[53.124,-0.920],[55.008,-1.658],[52.993,-2.319],[51.070,-3.915],[53.226,-1.448],[51.959,-0.193],[52.851,1.170],[55.028,-1.517],[52.547,-1.628],[52.753,-1.405],[52.632,1.283],[52.501,-1.476],[52.587,-1.093],[53.552,-2.051],[51.755,-1.241],[53.865,-2.185],[53.812,-2.698],[52.282,-1.952],[51.253,-0.192],[53.907,-2.445],[53.617,-2.158],[51.591,0.810],[53.694,-2.267],[50.952,0.539],[53.409,-1.286],[51.394,-0.541],[52.901,-1.038],[54.210,-0.852],[53.490,-2.370],[52.515,-2.009],[54.366,-0.635],[51.185,-2.953],[53.565,-3.016],[53.787,-1.135],[51.275,0.172],[53.404,-1.550],[52.413,-1.727],[51.087,-3.363],[52.173,0.081],[52.831,-1.560],[50.374,-3.823],[52.854,-0.518],[54.293,-2.850],[52.515,1.276],[51.634,-1.071],[53.728,-2.710],[50.988,-2.710],[54.964,-1.444],[51.772,-0.342],[53.459,-2.724],[52.848,-2.176],[51.904,-0.189],[53.394,-2.128],[52.179,-1.623],[51.729,-2.300],[54.880,-1.452],[51.343,-0.671],[51.342,0.813],[53.477,-2.063],[52.626,-1.678],[51.227,-0.043],[50.606,-3.656],[51.128,-1.511],[51.946,-2.087],[51.661,-0.461],[51.274,0.358],[50.887,-4.251],[53.419,-2.355],[51.114,0.431],[51.935,0.280],[51.634,-1.442],[53.661,-1.412],[52.599,-1.966],[52.310,-1.585],[51.668,-0.403],[51.150,-0.633],[50.967,0.199],[51.767,-0.194],[50.656,-4.046],[53.610,-2.883],[51.838,-1.507],[52.278,0.622],[53.524,-2.589],[51.028,-1.221],[53.368,-3.093],[51.314,-0.561],[52.589,-2.121],[50.829,-0.396],[52.164,-2.051],[53.903,-2.854],[32.455,-99.739],[42.484,-71.438],[34.056,-84.671],[32.959,-96.836],[34.151,-118.761],[33.534,-81.727],[41.099,-74.099],[41.080,-81.522],[37.756,-122.274],[44.627,-123.097],[35.108,-106.642],[38.818,-77.086],[34.084,-118.135],[33.579,-117.729],[33.108,-96.673],[34.070,-84.274],[40.463,-111.772],[28.662,-81.395],[35.199,-101.831],[40.379,-111.795],[42.026,-93.622],[42.871,-71.607],[40.671,-73.417],[48.488,-122.627],[33.839,-117.857],[61.148,-149.194],[42.647,-71.165],[41.729,-93.603],[42.276,-83.731],[38.971,-76.503],[37.978,-121.797],[35.724,-78.877],[44.278,-88.389],[34.134,-118.037],[40.862,-124.075],[33.111,-97.187],[32.700,-97.125],[42.095,-87.982],[35.124,-120.585],[39.831,-105.144],[35.721,-79.813],[35.571,-82.554],[42.191,-122.699],[44.479,-88.089],[39.195,-106.837],[33.951,-83.369],[33.763,-84.423],[33.360,-82.074],[41.764,-88.290],[30.297,-97.749],[25.957,-80.137],[34.139,-117.912],[47.654,-122.515],[34.343,-84.364],[39.290,-76.612],[41.668,-70.353],[41.848,-88.311],[30.442,-91.131],[40.744,-73.261],[40.665,-74.109],[45.478,-122.817],[45.783,-111.176],[33.980,-118.180],[29.704,-95.462],[47.595,-122.155],[48.754,-122.471],[37.515,-122.295],[32.677,-97.463],[44.057,-121.309],[40.109,-74.943],[41.958,-87.943],[36.355,-94.231],[37.867,-122.300],[40.727,-74.592],[36.120,-86.767],[40.627,-75.368],[42.558,-70.843],[34.079,-118.402],[43.444,-70.398],[33.527,-86.795],[39.901,-75.599],[35.945,-95.877],[48.985,-122.746],[44.831,-93.315],[39.248,-84.383],[40.477,-111.939],[26.374,-80.106],[29.784,-98.729],[43.600,-116.231],[41.690,-88.102],[26.356,-81.787],[40.905,-74.405],[32.523,-93.667],[42.329,-71.011],[47.774,-122.204],[40.027,-105.252],[41.724,-70.585],[26.528,-80.081],[45.684,-111.056],[27.488,-82.578],[33.925,-117.865],[39.499,-106.043],[35.992,-86.776],[41.397,-73.616],[41.187,-73.196],[40.594,-74.608],[42.530,-83.785],[37.690,-122.339],[36.037,-95.781],[41.467,-73.392],[33.875,-84.331],[42.324,-71.141],[25.998,-97.457],[31.145,-81.474],[33.431,-112.643],[33.857,-118.005],[42.898,-78.853],[34.118,-83.992],[34.188,-118.324],[32.517,-97.335],[37.589,-122.364],[44.487,-73.231],[44.765,-93.279],[34.137,-118.669],[43.645,-116.660],[34.223,-119.032],[45.600,-122.431],[42.376,-71.118],[40.242,-76.927],[40.808,-81.368],[26.645,-81.996],[38.939,-74.902],[39.395,-107.214],[33.119,-117.311],[40.825,-74.061],[39.965,-86.146],[34.377,-119.514],[32.989,-96.900],[33.837,-118.256],[39.151,-119.748],[34.163,-84.801],[35.782,-78.819],[42.842,-106.321],[39.376,-104.854],[37.684,-113.096],[30.511,-97.820],[41.966,-91.678],[40.625,-73.728],[38.898,-82.446],[33.868,-118.069],[41.432,-81.389],[33.884,-84.301],[40.114,-88.274],[33.282,-111.851],[44.854,-93.562],[35.927,-79.039],[32.812,-79.961],[35.206,-80.834],[38.037,-78.485],[35.068,-85.249],[42.908,-78.750],[40.078,-75.138],[39.903,-74.995],[36.678,-76.302],[41.511,-72.904],[38.658,-90.579],[41.083,-74.055],[41.838,-87.685],[39.757,-121.817],[33.984,-117.667],[33.951,-117.725],[32.629,-117.014],[39.141,-84.506],[43.067,-73.778],[34.126,-117.715],[36.570,-87.343],[39.803,-75.460],[41.103,-112.024],[27.979,-82.769],[28.540,-81.727],[41.479,-81.680],[40.863,-74.158],[36.829,-119.687],[26.322,-80.182],[47.704,-116.793],[41.946,-84.998],[30.585,-96.296],[35.056,-89.693],[38.867,-104.760],[34.036,-80.904],[39.986,-82.985],[39.864,-104.843],[33.893,-118.227],[37.972,-122.002],[30.322,-95.482],[36.149,-85.508],[32.964,-96.991],[25.677,-80.249],[35.474,-80.884],[33.862,-117.564],[27.828,-97.481],[44.569,-123.278],[33.667,-117.913],[40.614,-111.815],[34.090,-117.882],[39.034,-84.517],[41.766,-71.486],[38.662,-90.443],[41.414,-87.345],[34.006,-118.397],[34.207,-84.134],[37.317,-122.045],[25.576,-80.337],[33.817,-118.039],[32.794,-96.766],[34.771,-84.977],[37.686,-122.469],[33.443,-117.707],[42.574,-70.949],[37.812,-121.970],[41.052,-73.479],[41.557,-90.605],[26.079,-80.287],[39.780,-84.200],[29.199,-81.101],[42.313,-83.213],[40.763,-73.319],[26.305,-80.126],[26.455,-80.090],[33.210,-97.148],[39.762,-104.876],[41.572,-93.610],[42.034,-87.901],[42.383,-83.102],[46.806,-95.845],[33.999,-117.816],[25.815,-80.357],[33.907,-84.271],[31.233,-85.406],[33.738,-84.707],[39.161,-75.520],[41.795,-88.017],[33.938,-118.131],[40.314,-75.128],[40.496,-111.861],[30.192,-98.081],[37.716,-121.896],[42.501,-90.707],[34.005,-84.149],[37.246,-107.835],[35.979,-78.902],[42.044,-70.657],[44.817,-93.164],[43.722,-116.387],[40.428,-74.418],[42.036,-71.110],[33.961,-117.580],[40.291,-74.056],[44.820,-91.494],[44.849,-93.460],[44.891,-93.360],[40.536,-74.369],[35.669,-97.416],[47.826,-122.370],[32.804,-116.959],[31.848,-106.430],[33.912,-118.431],[42.039,-88.322],[40.665,-74.192],[42.006,-87.993],[41.691,-85.961],[46.999,-120.547],[29.955,-90.188],[40.905,-74.120],[37.839,-122.298],[33.042,-117.292],[42.118,-76.022],[39.647,-104.994],[47.202,-121.990],[33.135,-117.072],[44.057,-123.117],[42.046,-87.694],[37.988,-87.534],[47.962,-122.189],[48.911,-122.353],[39.860,-74.895],[42.990,-70.964],[40.936,-74.118],[38.853,-77.300],[39.330,-84.541],[30.525,-87.884],[41.714,-71.101],[38.885,-77.175],[46.867,-96.828],[44.299,-93.279],[32.927,-96.881],[40.985,-111.906],[36.072,-94.166],[38.528,-90.449],[30.658,-81.450],[39.959,-85.967],[35.432,-82.506],[34.830,-87.666],[33.034,-97.114],[34.097,-117.460],[40.548,-105.066],[26.141,-80.143],[40.851,-73.971],[26.620,-81.830],[35.349,-94.369],[41.089,-85.144],[32.782,-97.347],[33.607,-111.740],[33.711,-117.951],[35.921,-86.852],[42.539,-82.950],[39.434,-77.414],[38.299,-77.487],[37.525,-121.995],[36.783,-119.795],[45.084,-93.259],[29.511,-95.198],[33.884,-117.928],[40.025,-82.864],[29.682,-82.345],[39.135,-77.213],[36.378,-86.459],[40.727,-73.645],[33.779,-117.960],[33.894,-118.307],[40.879,-74.108],[32.910,-96.630],[35.248,-81.184],[45.021,-84.681],[30.667,-97.695],[47.332,-122.594],[33.310,-111.746],[37.005,-121.584],[34.182,-118.247],[34.145,-117.847],[39.792,-75.036],[39.742,-105.213],[44.990,-93.359],[35.378,-77.972],[34.436,-119.860],[36.332,-86.704],[43.055,-86.220],[39.087,-108.569],[42.755,-84.744],[32.686,-97.021],[42.961,-85.656],[42.434,-123.332],[32.934,-97.074],[40.787,-73.726],[40.414,-104.771],[44.516,-87.989],[36.096,-79.827],[33.112,-96.110],[41.045,-73.626],[39.602,-86.107],[39.615,-104.913],[34.936,-82.234],[42.377,-87.927],[40.889,-74.046],[25.985,-80.141],[32.818,-97.271],[40.205,-74.676],[40.820,-74.429],[35.317,-80.651],[38.436,-78.873],[40.821,-73.216],[33.915,-118.348],[47.768,-116.804],[37.628,-122.102],[36.012,-115.039],[36.305,-86.600],[33.860,-118.419],[25.869,-80.304],[35.742,-81.323],[42.182,-87.810],[45.527,-122.936],[36.068,-79.100],[40.696,-74.229],[40.745,-74.028],[42.064,-88.146],[40.795,-73.071],[42.768,-86.099],[26.031,-80.164],[25.466,-80.447],[33.462,-86.809],[21.322,-157.812],[45.709,-121.526],[33.378,-86.802],[40.199,-75.166],[34.489,-93.050],[29.776,-95.376],[42.609,-83.935],[40.182,-74.198],[42.252,-73.786],[29.992,-95.266],[35.406,-80.875],[40.880,-73.412],[33.672,-118.025],[33.980,-118.217],[34.698,-86.625],[37.149,-113.352],[30.537,-97.551],[43.487,-112.036],[39.228,-119.951],[28.087,-80.570],[39.782,-86.138],[34.017,-117.927],[33.957,-118.344],[33.677,-117.774],[32.858,-96.970],[34.112,-117.963],[47.542,-122.044],[41.977,-88.018],[43.472,-110.774],[30.337,-81.660],[30.279,-81.375],[42.097,-79.237],[42.690,-89.012],[38.205,-85.570],[40.712,-74.065],[34.033,-84.203],[36.340,-82.379],[41.519,-88.150],[35.821,-90.679],[37.081,-94.506],[26.920,-80.112],[34.000,-117.471],[42.275,-85.588],[48.215,-114.328],[35.477,-80.638],[39.124,-94.554],[29.791,-95.837],[41.029,-111.945],[40.753,-74.120],[60.110,-151.723],[40.678,-74.289],[30.011,-90.255],[34.026,-84.618],[47.389,-122.213],[42.885,-85.593],[36.107,-80.087],[43.687,-114.373],[39.696,-84.150],[24.564,-81.777],[41.930,-73.997],[47.700,-122.198],[38.579,-90.420],[28.305,-81.417],[35.968,-83.950],[43.824,-91.228],[33.928,-117.952],[33.902,-118.009],[34.120,-117.770],[30.208,-92.032],[33.514,-117.786],[33.592,-117.699],[33.527,-117.705],[30.203,-93.215],[33.684,-117.335],[33.661,-117.671],[28.759,-81.336],[45.413,-122.700],[28.056,-81.954],[42.340,-88.203],[30.355,-97.987],[40.076,-74.203],[40.042,-76.301],[42.714,-84.560],[26.583,-80.055],[40.926,-73.753],[27.562,-99.487],[27.909,-82.772],[37.939,-122.531],[36.242,-115.272],[31.696,-89.145],[33.888,-118.353],[38.960,-95.264],[33.952,-83.993],[29.488,-95.108],[30.573,-97.863],[38.917,-94.381],[40.414,-111.873],[38.961,-94.802],[38.779,-75.146],[44.091,-70.168],[33.045,-96.979],[38.042,-84.459],[30.660,-97.900],[40.232,-75.534],[40.341,-111.719],[41.741,-73.193],[34.726,-92.358],[39.591,-105.019],[37.687,-121.761],[40.786,-74.329],[42.397,-83.373],[40.878,-74.081],[41.740,-111.842],[34.043,-117.248],[42.880,-71.387],[33.779,-118.168],[40.296,-73.990],[40.170,-105.105],[32.519,-94.762],[28.701,-81.349],[34.089,-118.407],[38.177,-85.667],[40.418,-105.062],[40.028,-75.281],[33.566,-101.888],[37.400,-79.191],[32.806,-83.697],[34.712,-86.762],[30.210,-95.744],[41.082,-74.186],[28.629,-81.371],[34.009,-118.766],[40.280,-74.344],[42.985,-71.445],[30.375,-90.091],[33.886,-118.424],[32.569,-97.121],[32.436,-111.154],[25.933,-81.701],[33.953,-84.542],[38.719,-90.476],[48.081,-122.156],[39.356,-84.305],[42.426,-71.456],[26.232,-98.247],[33.202,-96.668],[42.337,-122.854],[41.136,-81.869],[25.864,-80.351],[28.115,-80.658],[40.782,-73.408],[35.104,-89.979],[44.881,-93.140],[37.481,-122.149],[41.689,-81.336],[43.611,-116.398],[33.405,-111.723],[29.998,-90.178],[42.734,-71.189],[25.775,-80.210],[25.815,-80.137],[25.943,-80.243],[25.912,-80.322],[39.445,-75.716],[32.015,-102.128],[40.615,-111.893],[35.463,-97.371],[41.224,-73.059],[37.909,-122.542],[40.689,-111.829],[35.384,-82.587],[37.434,-121.892],[34.135,-84.314],[43.063,-87.965],[32.817,-98.078],[44.964,-93.268],[44.932,-93.460],[25.977,-80.336],[33.610,-117.655],[46.875,-114.021],[29.564,-95.537],[38.570,-109.548],[30.674,-88.090],[37.661,-120.989],[41.532,-87.879],[34.165,-117.992],[34.015,-118.111],[34.050,-118.132],[30.393,-95.696],[45.299,-93.800],[38.469,-107.861],[35.330,-97.477],[35.585,-80.824],[34.286,-118.877],[33.924,-117.205],[39.638,-79.946],[35.837,-78.835],[46.731,-116.999],[36.501,-80.614],[28.815,-81.633],[36.203,-86.517],[41.202,-73.728],[39.948,-74.905],[32.850,-79.831],[48.420,-122.311],[33.487,-86.740],[37.400,-122.080],[40.396,-75.925],[47.916,-122.310],[35.865,-86.439],[40.650,-111.887],[33.582,-117.178],[41.420,-91.069],[33.707,-78.876],[31.613,-94.653],[43.584,-116.564],[41.302,-70.117],[38.298,-122.301],[41.748,-88.166],[26.151,-81.794],[42.749,-71.491],[36.171,-86.784],[32.665,-117.098],[42.281,-71.241],[40.847,-73.152],[41.670,-70.943],[42.973,-88.129],[29.700,-98.115],[40.487,-74.445],[41.159,-73.499],[41.311,-72.925],[30.069,-89.930],[40.664,-73.939],[39.677,-75.757],[41.480,-71.320],[33.596,-117.893],[42.332,-71.208],[39.992,-75.411],[43.092,-79.014],[37.895,-84.567],[42.028,-87.810],[40.036,-86.006],[35.954,-86.662],[33.938,-84.206],[36.896,-76.263],[35.234,-97.347],[40.794,-74.024],[40.450,-74.480],[40.874,-81.397],[32.908,-80.066],[39.140,-94.564],[36.270,-115.125],[41.776,-111.807],[25.901,-80.168],[25.930,-80.166],[26.822,-80.056],[40.844,-111.919],[42.327,-72.675],[42.323,-71.646],[39.896,-104.982],[41.093,-73.419],[38.092,-122.557],[42.479,-83.489],[41.093,-73.913],[42.465,-83.182],[37.770,-122.225],[26.178,-80.153],[29.180,-82.149],[40.252,-74.039],[33.212,-117.330],[41.228,-111.968],[34.449,-119.247],[35.467,-97.514],[38.885,-94.819],[40.404,-74.309],[41.295,-72.384],[28.051,-82.670],[47.042,-122.896],[41.264,-96.038],[34.039,-117.606],[32.660,-85.380],[33.804,-117.821],[45.341,-122.593],[40.298,-111.699],[37.881,-122.179],[28.480,-81.344],[41.683,-88.337],[38.902,-94.687],[28.658,-81.187],[34.361,-89.528],[34.200,-119.212],[38.785,-90.718],[42.118,-88.043],[26.691,-80.039],[26.849,-80.166],[33.688,-116.374],[33.798,-116.547],[27.525,-82.576],[37.395,-122.143],[35.547,-100.965],[30.205,-85.587],[30.237,-85.877],[36.080,-115.136],[33.898,-118.165],[40.946,-74.071],[40.650,-111.501],[42.013,-87.844],[39.506,-104.774],[26.322,-80.254],[40.860,-74.424],[34.160,-118.139],[35.639,-120.656],[40.857,-74.128],[40.915,-74.162],[40.036,-111.739],[33.394,-84.571],[33.967,-84.232],[29.559,-95.321],[33.312,-86.756],[26.013,-80.338],[40.392,-78.115],[30.451,-87.202],[33.786,-112.300],[40.963,-74.304],[41.538,-83.641],[38.242,-122.626],[30.453,-97.602],[40.008,-75.134],[33.571,-112.089],[33.990,-118.089],[27.859,-82.708],[40.547,-74.463],[40.440,-79.976],[33.881,-117.855],[39.700,-86.374],[40.784,-73.472],[33.050,-96.749],[40.372,-111.741],[37.666,-121.881],[40.502,-79.750],[45.022,-93.462],[34.058,-117.763],[26.243,-80.129],[32.104,-81.257],[42.993,-82.434],[27.281,-80.383],[40.827,-73.677],[45.537,-122.650],[43.058,-70.783],[47.721,-116.939],[47.742,-122.641],[32.987,-117.020],[40.168,-83.080],[34.585,-112.447],[33.240,-96.808],[41.824,-71.421],[40.246,-111.646],[47.179,-122.290],[33.239,-111.643],[40.029,-75.367],[34.130,-117.562],[33.632,-117.599],[44.072,-103.220],[40.570,-122.366],[34.051,-117.171],[47.678,-122.118],[33.842,-118.403],[37.518,-122.211],[38.716,-75.080],[39.551,-119.852],[47.476,-122.191],[43.822,-111.792],[32.971,-96.710],[37.530,-77.476],[40.831,-74.015],[32.422,-90.145],[43.673,-111.913],[33.938,-117.395],[40.518,-111.964],[26.782,-80.073],[40.963,-85.375],[43.168,-77.616],[42.665,-83.156],[34.939,-81.028],[38.808,-121.249],[39.083,-77.155],[40.664,-73.638],[32.917,-96.437],[36.317,-94.153],[33.779,-118.351],[34.267,-85.187],[41.632,-88.100],[40.803,-73.127],[43.223,-123.352],[41.989,-87.872],[29.546,-95.822],[45.016,-93.154],[34.039,-84.351],[36.388,-78.981],[42.508,-83.154],[40.949,-73.675],[38.566,-121.468],[40.903,-74.096],[40.997,-72.291],[38.797,-90.516],[28.230,-81.285],[44.949,-93.365],[44.948,-93.104],[38.782,-90.606],[27.761,-82.643],[42.515,-70.849],[35.666,-80.489],[40.778,-111.931],[29.465,-98.524],[34.155,-117.263],[37.498,-122.268],[33.418,-117.623],[32.817,-117.133],[37.760,-122.694],[34.095,-118.099],[33.501,-117.654],[37.705,-122.163],[35.267,-120.669],[33.135,-117.174],[37.559,-122.311],[37.982,-122.507],[37.762,-121.935],[40.571,-111.851],[33.937,-84.370],[35.486,-79.176],[33.737,-117.882],[34.400,-119.712],[37.365,-121.968],[34.417,-118.496],[36.974,-122.035],[35.662,-105.982],[33.933,-118.062],[34.933,-120.445],[34.010,-118.500],[38.446,-122.706],[32.856,-116.985],[27.338,-82.533],[37.858,-122.492],[32.028,-81.179],[42.030,-88.084],[41.026,-80.204],[37.056,-122.012],[33.687,-111.865],[33.738,-118.089],[47.620,-122.351],[38.400,-122.828],[40.783,-74.066],[34.858,-111.795],[43.745,-87.732],[44.389,-73.241],[44.796,-106.964],[32.466,-93.796],[33.803,-118.168],[34.266,-118.749],[43.540,-96.739],[42.946,-76.428],[42.036,-87.740],[30.288,-89.783],[35.513,-78.350],[33.862,-84.516],[47.927,-122.097],[32.995,-117.258],[41.386,-81.440],[42.391,-71.101],[38.290,-122.460],[37.981,-120.382],[40.384,-74.526],[44.460,-73.220],[33.945,-118.193],[29.661,-95.228],[40.557,-111.978],[41.448,-71.544],[25.708,-80.295],[34.110,-118.157],[43.632,-70.286],[40.706,-111.899],[37.653,-122.346],[34.953,-89.976],[42.477,-83.261],[32.955,-97.150],[40.110,-111.641],[39.571,-119.715],[34.944,-81.926],[47.667,-117.433],[47.662,-117.235],[36.100,-115.262],[36.190,-94.157],[37.194,-93.292],[41.960,-80.450],[40.164,-111.621],[41.919,-88.311],[37.077,-113.577],[38.636,-90.245],[27.707,-82.765],[29.627,-95.565],[41.080,-73.550],[32.441,-81.775],[35.785,-80.870],[32.215,-98.220],[42.581,-83.030],[36.131,-97.074],[33.526,-84.229],[37.977,-121.309],[41.365,-71.908],[41.230,-73.996],[41.176,-81.434],[41.313,-81.831],[27.194,-80.243],[29.594,-95.636],[36.096,-115.372],[33.005,-80.181],[25.938,-80.125],[37.386,-122.027],[26.155,-80.300],[34.051,-84.069],[25.778,-80.376],[47.242,-122.454],[30.455,-84.253],[26.206,-80.254],[27.995,-82.444],[40.890,-74.011],[37.942,-107.832],[33.493,-117.131],[33.388,-111.932],[33.449,-94.081],[39.192,-84.334],[30.174,-95.513],[30.840,-83.978],[34.191,-118.876],[45.424,-122.784],[41.567,-87.805],[41.664,-83.582],[30.095,-95.619],[39.037,-95.695],[33.831,-118.356],[37.724,-121.444],[44.754,-85.603],[42.582,-83.146],[41.260,-73.208],[45.377,-122.775],[33.844,-84.202],[47.477,-122.273],[36.128,-95.904],[33.235,-87.527],[33.731,-117.810],[32.318,-95.307],[37.603,-122.019],[32.851,-96.794],[34.118,-117.660],[40.090,-75.379],[40.157,-75.102],[39.937,-75.398],[41.639,-93.781],[40.052,-75.668],[38.360,-121.969],[30.850,-83.278],[38.107,-122.266],[40.665,-73.704],[41.480,-87.052],[45.637,-122.596],[27.117,-82.412],[34.267,-119.256],[40.305,-111.754],[36.766,-76.029],[33.190,-117.239],[31.559,-97.188],[41.028,-81.732],[35.963,-78.514],[42.986,-85.744],[34.033,-117.859],[37.902,-122.040],[42.146,-71.255],[42.389,-71.242],[40.204,-75.091],[42.493,-83.027],[41.707,-71.435],[38.905,-77.016],[36.921,-121.771],[32.401,-96.843],[40.948,-74.245],[32.755,-97.770],[26.646,-80.270],[43.007,-88.030],[41.897,-88.226],[34.055,-117.911],[41.552,-93.781],[46.857,-96.904],[39.976,-75.593],[41.767,-72.754],[41.208,-112.054],[34.088,-118.372],[40.602,-112.001],[26.747,-80.132],[33.606,-88.657],[38.556,-121.550],[40.689,-112.012],[40.034,-86.153],[41.452,-81.929],[34.137,-118.822],[26.100,-80.405],[41.123,-73.346],[39.773,-105.103],[42.131,-87.924],[45.065,-93.015],[33.968,-118.019],[37.690,-97.344],[33.907,-98.529],[33.617,-117.258],[37.269,-76.708],[41.240,-77.037],[30.431,-95.483],[39.735,-75.529],[41.207,-73.440],[26.159,-80.139],[36.137,-115.130],[28.503,-81.537],[40.468,-104.921],[36.103,-80.261],[28.542,-81.596],[28.012,-81.701],[28.599,-81.344],[42.524,-83.535],[42.487,-71.154],[41.967,-87.981],[44.906,-92.923],[47.757,-122.148],[38.671,-121.750],[40.873,-111.917],[34.103,-84.509],[42.271,-71.808],[40.095,-83.021],[33.036,-96.517],[42.891,-85.707],[46.593,-120.548],[40.947,-73.867],[33.889,-117.771],[41.099,-80.646],[42.244,-83.621],[-26.140,28.060],[-33.950,18.530],[30.090,31.280],[-25.770,28.180],[-29.850,30.960],[-33.940,25.570],[6.540,3.350],[31.200,29.940],[33.570,-7.610],[-32.990,27.900],[-1.290,36.790],[-29.600,30.380],[-20.240,57.500],[-29.110,26.210],[-33.970,22.470],[-33.720,18.980],[-26.700,27.080],[5.630,-0.170],[-26.700,27.870],[9.060,7.450],[14.720,-17.460],[33.980,-6.840],[-28.740,24.750],[-26.870,26.660],[5.350,-3.990],[-23.900,29.470],[36.740,3.050],[31.630,-8.000],[-22.600,17.100],[-8.840,13.240],[-34.410,19.220],[32.880,13.190],[-28.220,28.310],[-25.620,27.780],[-33.770,25.420],[6.380,2.410],[-27.980,26.740],[-25.480,30.980],[-23.850,30.150],[-33.310,26.520],[-27.660,27.230],[0.310,32.600],[-33.600,22.190],[-4.620,55.440],[-33.640,19.440],[-26.570,28.840],[-31.590,28.790],[-32.870,27.400],[-17.810,31.050],[-31.910,26.910],[35.770,-5.820],[-15.390,28.300],[30.400,-9.560],[36.810,10.230],[4.820,7.000],[27.210,31.150],[-28.460,21.250],[-34.010,20.440],[-25.650,27.230],[31.060,31.420],[-22.980,30.530],[-27.460,23.420],[11.990,8.530],[6.330,5.610],[-34.040,23.040],[36.860,7.720],[-25.850,25.630],[29.980,32.530],[-30.710,30.450],[-26.950,29.260],[-34.180,22.130],[30.590,32.280],[-24.640,25.910],[7.390,3.880],[35.710,-0.630],[31.410,31.770],[26.530,31.730],[35.400,0.140],[-4.350,15.290],[-28.560,29.770],[6.480,7.570],[5.880,6.980],[-30.700,26.710],[-22.360,30.030],[33.890,-5.540],[34.270,-6.600],[34.670,-1.900],[36.350,6.610],[6.700,-1.610],[-32.350,22.590],[-26.460,29.480],[4.060,9.730],[-6.810,39.280],[-34.510,20.040],[33.210,-8.510],[0.400,9.460],[32.280,-9.230],[29.330,30.840],[-27.760,30.800],[28.080,30.770],[-26.970,24.720],[-1.950,30.070],[29.080,31.110],[-28.310,31.440],[12.640,-8.000],[34.020,-5.000],[4.920,-1.780],[-33.010,17.930],[-27.380,29.880],[-4.030,39.700],[5.540,5.790],[-25.950,32.560],[24.090,32.880],[3.840,11.510],[31.260,32.290],[31.020,30.470],[-11.690,27.480],[10.510,7.430],[-30.660,24.030],[8.470,-13.230],[25.680,32.600],[7.560,5.240],[-29.670,22.730],[-19.800,34.910],[7.130,3.340],[19.600,37.200],[-18.860,47.480],[9.000,38.790],[-20.450,16.630],[36.740,5.050],[27.260,33.810],[-0.310,36.100],[26.060,32.190],[34.910,-1.310],[28.230,30.730],[-4.790,11.880],[-29.650,17.890],[5.920,5.700],[32.740,12.710],[32.100,20.080],[28.540,30.800],[-0.090,37.730],[6.300,-10.770],[36.910,6.940],[5.120,7.340],[-13.950,33.780],[12.360,-1.510],[0.510,35.280],[4.960,8.330],[36.190,5.390],[2.050,45.310],[32.990,-7.630],[-27.650,25.600],[35.190,-0.600],[-30.720,25.080],[-0.080,34.780],[-28.560,16.440],[6.150,1.210],[31.900,-4.420],[32.160,13.010],[9.920,8.890],[-20.160,28.600],[14.030,35.380],[-3.360,29.360],[9.600,-13.610],[-0.660,34.760],[7.770,4.540],[23.720,-15.950],[34.990,-5.890],[11.580,43.140],[35.400,8.080],[5.220,-3.730],[4.010,9.200],[-15.110,39.300],[6.820,3.920],[33.800,2.910],[8.490,4.580],[34.410,8.790],[-22.950,14.500],[13.440,-16.550],[31.200,16.570],[35.800,10.580],[-26.280,31.090],[-21.170,27.480],[-4.280,15.270],[-6.190,39.200],[31.610,-2.190],[-12.790,28.210],[34.790,10.750],[-29.300,27.500],[26.160,32.720],[-5.050,32.810],[-20.010,23.390],[14.810,-16.920],[-15.190,12.140],[24.430,32.950],[-15.730,35.060],[7.490,4.560],[29.000,-10.050],[11.130,7.680],[35.680,139.680],[1.340,103.830],[22.340,114.140],[34.730,135.470],[32.060,34.830],[14.600,121.010],[35.130,136.960],[25.220,55.300],[37.480,126.970],[25.000,121.410],[3.090,101.640],[24.740,46.660],[29.270,48.030],[33.550,130.430],[19.140,72.900],[12.950,77.630],[31.610,74.090],[-6.360,106.990],[25.280,51.490],[29.190,77.360],[43.070,141.370],[13.770,100.560],[17.450,78.430],[21.580,39.170],[32.810,35.040],[12.970,80.100],[24.480,54.400],[24.860,67.060],[24.150,120.650],[33.640,73.070],[22.380,87.750],[22.790,120.300],[38.270,140.890],[34.400,132.450],[31.790,35.200],[26.390,50.110],[28.450,77.030],[33.820,130.820],[34.740,137.780],[18.540,73.860],[36.340,139.080],[34.630,133.870],[33.880,35.550],[31.180,121.130],[34.810,136.550],[36.480,139.870],[22.890,72.720],[26.260,127.740],[32.810,130.740],[31.310,75.720],[36.560,136.630],[26.170,50.540],[35.170,129.060],[35.030,135.940],[34.990,138.420],[37.890,139.050],[26.940,80.530],[1.520,103.760],[35.650,138.570],[8.910,76.810],[-7.460,112.670],[33.830,132.770],[36.570,138.210],[31.960,35.900],[10.160,76.290],[31.570,130.540],[34.090,134.520],[39.900,116.390],[34.230,135.210],[30.160,71.850],[36.380,140.480],[10.310,123.910],[10.790,106.690],[35.860,128.600],[34.320,134.050],[36.700,137.230],[33.230,131.640],[5.380,100.300],[-7.400,110.530],[11.040,77.060],[26.920,75.780],[31.920,131.420],[43.250,76.930],[32.520,74.570],[28.500,77.410],[32.770,129.860],[21.230,72.870],[6.900,80.010],[39.710,141.140],[21.420,39.860],[36.360,127.380],[34.050,71.640],[10.430,78.620],[36.080,136.220],[31.250,34.790],[25.030,85.580],[43.770,142.380],[23.600,58.400],[32.890,73.760],[37.400,140.360],[38.260,140.340],[36.210,137.970],[7.090,125.600],[23.560,120.440],[5.360,100.460],[24.170,55.740],[33.560,133.540],[39.720,140.110],[11.380,75.800],[37.770,140.470],[29.330,47.690],[32.690,35.300],[30.270,104.850],[16.450,80.590],[40.820,140.750],[37.010,140.880],[25.900,83.170],[22.730,75.870],[21.140,79.090],[24.480,39.610],[55.740,37.590],[42.920,143.190],[41.800,140.750],[23.920,90.440],[20.990,105.920],[5.950,116.100],[34.000,130.950],[35.160,126.880],[33.330,44.380],[21.230,81.550],[30.550,114.270],[37.440,138.840],[2.250,102.270],[16.810,96.160],[11.570,78.020],[17.720,83.250],[33.170,129.740],[10.670,122.970],[4.610,101.100],[26.160,91.760],[-8.710,115.200],[11.520,104.860],[25.800,55.980],[25.380,49.580],[2.710,101.930],[25.390,68.370],[23.230,77.440],[34.240,132.590],[35.460,133.070],[32.030,118.790],[1.540,110.350],[16.420,120.590],[40.600,140.470],[43.000,144.390],[40.510,141.510],[12.320,76.650],[35.500,134.220],[36.640,127.450],[10.740,122.560],[18.790,98.990],[6.120,125.160],[51.170,71.430],[26.360,43.950],[8.490,124.600],[3.590,98.660],[42.910,74.620],[16.960,81.950],[38.300,117.520],[43.810,143.890],[22.000,96.110],[23.360,85.300],[43.190,141.000],[28.390,36.560],[35.550,129.330],[47.890,106.910],[13.730,121.060],[40.390,49.860],[4.410,114.000],[35.830,127.120],[42.640,141.580],[29.860,121.570],[21.290,40.420],[35.210,128.650],[19.990,73.800],[32.130,72.710],[27.170,78.040],[5.640,100.500],[25.110,56.330],[42.360,141.030],[25.310,81.770],[30.180,67.000],[23.710,92.720],[26.670,88.430],[6.100,100.370],[4.910,114.920],[34.700,113.680],[41.330,69.270],[28.370,70.230],[26.280,73.020],[55.800,49.140],[51.500,-0.190],[48.850,2.330],[53.500,-2.290],[51.360,6.860],[52.500,13.390],[55.700,12.480],[52.510,-1.960],[51.000,4.330],[55.840,-4.230],[51.970,4.440],[53.580,10.010],[50.090,8.570],[53.430,-2.820],[48.140,11.560],[45.570,9.220],[51.000,7.000],[40.430,-3.710],[54.960,-1.550],[53.410,-1.400],[53.330,-6.270],[52.350,4.880],[48.200,16.360],[50.880,-1.210],[48.800,9.220],[53.000,-1.210],[59.330,18.030],[41.440,2.140],[51.480,-2.570],[53.740,-1.790],[51.550,-3.270],[51.500,7.500],[53.770,-1.560],[59.910,10.760],[60.230,24.920],[50.830,-0.240],[55.930,-3.190],[47.370,8.550],[49.440,8.540],[45.750,4.850],[41.880,12.510],[54.590,-5.940],[50.750,-1.880],[52.080,5.110],[52.640,-1.140],[49.450,11.070],[52.380,9.740],[50.740,7.130],[40.860,14.370],[51.050,13.740],[56.170,10.200],[53.080,8.800],[44.460,26.090],[52.230,21.000],[38.770,-9.220],[52.430,-1.510],[54.550,-1.230],[51.340,12.370],[43.660,7.130],[41.030,29.000],[43.340,5.400],[53.030,-2.190],[44.840,-0.590],[43.600,1.430],[51.640,-3.920],[50.660,3.100],[50.080,14.440],[49.290,6.970],[52.420,4.650],[47.500,19.080],[38.000,23.750],[57.690,11.980],[51.740,-1.250],[50.390,-4.130],[51.440,5.470],[39.480,-0.400],[49.000,8.410],[41.240,-8.530],[52.630,1.280],[53.820,-3.020],[57.160,-2.130],[53.760,-0.370],[51.880,-0.440],[45.070,7.650],[48.360,10.890],[47.220,-1.560],[55.390,10.380],[46.200,6.140],[57.030,9.920],[47.060,15.450],[51.950,7.630],[47.530,7.610],[54.690,25.280],[61.480,23.750],[51.900,-8.460],[48.250,14.230],[54.330,10.130],[37.370,-5.980],[53.970,-1.090],[50.720,-3.520],[56.480,-2.960],[43.620,3.880],[52.020,8.540],[48.580,7.740],[51.310,9.480],[60.370,5.320],[50.390,7.530],[43.820,11.160],[50.630,5.620],[51.380,-2.360],[53.210,6.570],[49.010,12.110],[52.270,10.530],[48.010,7.840],[43.290,-2.950],[52.060,1.170],[63.410,10.410],[64.110,-21.880],[46.950,7.450],[49.210,6.140],[45.200,5.720],[52.270,8.040],[53.870,10.700],[46.530,6.610],[55.590,13.010],[47.600,7.640],[44.500,11.350],[50.060,19.980],[53.190,-2.890],[42.670,23.330],[52.130,11.630],[50.830,12.890],[45.800,15.980],[49.790,9.940],[53.150,8.200],[43.130,5.930],[48.760,11.440],[60.450,22.280],[48.400,9.980],[54.100,12.100],[47.270,11.410],[56.950,24.110],[59.430,24.740],[50.830,3.230],[48.160,17.120],[50.980,11.030],[49.430,1.090],[35.880,14.490],[65.020,25.490],[47.800,13.040],[48.110,-1.670],[49.620,6.120],[47.050,8.300],[41.650,-0.880],[46.080,14.520],[54.890,-2.940],[52.670,-8.600],[46.210,6.150],[55.490,8.430],[47.380,0.700],[44.410,8.930],[54.920,23.930],[48.690,6.180],[55.010,-7.310],[55.470,-4.620],[54.400,18.560],[51.540,9.930],[51.100,17.020],[45.440,10.950],[43.480,-1.520],[49.210,16.610],[45.790,3.090],[39.920,32.780],[39.580,2.650],[47.900,1.910],[36.720,-4.440],[45.910,6.120],[58.960,5.710],[53.290,-9.060],[52.410,16.910],[47.320,5.050],[59.850,17.650],[38.130,13.350],[38.380,-0.470],[50.420,4.470],[47.470,-0.550],[50.590,8.670],[37.180,-3.610],[55.640,12.100],[38.000,-1.150],[49.200,-0.350],[50.290,19.030],[43.340,-8.390],[50.920,11.590],[51.190,3.210],[56.410,-3.460],[53.210,5.810],[43.300,-1.970],[28.460,-16.280],[42.810,-1.640],[47.760,7.330],[-33.850,151.090],[-37.840,145.040],[-27.470,153.010],[-31.950,115.860],[-34.920,138.590],[-36.900,174.790],[-28.020,153.400],[-35.310,149.090],[-32.940,151.690],[-26.720,153.100],[-43.530,172.620],[-36.770,174.740],[-34.400,150.880],[-38.150,144.340],[-41.290,174.780],[-19.300,146.770],[-42.870,147.310],[-27.570,151.940],[-37.560,143.840],[-16.930,145.740],[-37.780,175.270],[-41.440,147.140],[-12.410,130.870],[-36.770,144.280],[-21.140,149.170],[-28.190,153.530],[-27.090,152.950],[-45.890,170.490],[-23.370,150.520],[-35.130,147.360],[-31.450,152.900],[-37.700,176.150],[-40.360,175.610],[-33.280,149.100],[-35.370,149.220],[-36.060,146.930],[-24.870,152.350],[-37.680,144.570],[-39.070,174.070],[-32.250,148.620],[-34.880,150.600],[-38.370,142.480],[-31.100,150.930],[-46.400,168.370],[-30.300,153.120],[-36.380,145.420],[-33.350,115.640],[-35.710,174.320],[-38.180,146.530],[-23.880,151.240],[-41.300,173.250],[-38.140,176.250],[-37.830,140.770],[-41.130,175.060],[-34.190,142.150],[-30.760,121.460],[-37.570,144.720],[-23.710,133.880],[-28.820,153.300],[-42.990,147.300],[-32.540,115.740],[-39.930,175.040],[-38.660,178.010],[-33.700,150.340],[-34.740,149.710],[-28.770,114.610],[-32.710,151.540],[-20.720,139.490],[-39.630,176.830],[-31.960,141.450],[-23.530,148.160],[-30.510,151.660],[-41.520,173.950],[-33.040,137.540],[-35.010,117.880],[-28.860,153.570],[-41.190,146.350],[-36.360,146.310],[-41.070,145.880],[-38.690,176.090],[-36.710,142.210],[-36.130,144.740],[-32.610,149.580],[-34.720,135.880],[-25.300,152.870],[-33.850,121.900],[-33.200,138.010],[-44.390,171.240],[-38.090,147.080],[-25.540,152.700],[-35.330,143.560],[-40.950,175.660],[-34.270,146.050],[-28.640,153.590],[-37.820,147.620],[-21.990,148.060],[-28.220,152.020],[-35.130,139.260],[-31.910,152.460],[-27.070,153.150],[-33.410,149.550],[-33.140,148.180],[-32.230,115.810],[-26.180,152.670],[-34.310,148.310],[-35.550,138.630],[-32.260,150.900],[-33.490,150.150],[-20.750,116.860],[-17.960,122.220],[-30.980,150.250],[-37.730,142.010],[-38.350,141.600],[-29.480,149.830],[-32.200,152.520],[-40.620,175.270],[-43.890,171.750],[-26.560,148.800],[-27.200,151.260],[-33.600,150.750],[-38.340,143.600],[-26.530,151.840],[-35.370,150.460],[-37.970,176.980],[-19.580,147.400],[-32.560,151.190],[-29.780,151.110],[-30.330,149.790],[-36.230,149.120],[-20.080,146.250],[-37.280,142.950],[-33.840,148.680],[-22.680,117.780],[-35.290,148.230],[-28.540,150.300],[-31.070,152.830],[-33.460,151.290],[-33.380,148.030],[-17.250,145.480],[-37.050,143.750],[-14.460,132.290],[-38.600,145.610],[-20.420,148.600],[-43.380,172.660],[-37.020,145.130],[-32.490,137.780],[-35.530,144.960],[-24.420,150.520],[-33.660,115.360],[-13.830,-171.770],[-15.760,128.750],[-18.660,146.160],[-17.520,146.050],[-31.670,116.680],[-33.830,138.600],[-34.290,140.620],[-34.230,116.130],[-37.040,142.770],[-34.540,146.380],[-21.930,114.120],[-32.930,117.160],[-29.450,153.370],[-23.450,144.270],[-40.840,145.110],[-35.930,145.650],[-26.410,146.260],[-31.470,118.290],[-23.120,150.740],[-29.720,152.930],[-20.710,140.490],[-36.870,149.890],[-33.700,117.570],[-42.720,170.970],[-33.940,137.620],[-36.320,140.760],[-32.120,133.660],[-16.490,145.470],[-37.390,140.810],[-34.610,117.650],[-23.550,145.310],[-20.330,118.590],[-41.170,147.530],[-19.640,134.190],[-22.400,143.030],[-33.310,117.330],[-17.770,177.430],[-25.250,131.000],[-35.680,150.160],[-18.120,178.460],[-31.360,115.920],[-33.680,136.930],[-42.070,145.590],[-29.210,116.010],[-28.880,121.350],[-32.990,138.850],[-35.060,142.350],[-42.310,147.340],[-18.310,143.540],[-20.770,117.160],[-17.610,177.430],[-33.440,-70.620],[-23.570,-46.640],[4.670,-74.090],[-34.630,-58.450],[-12.080,-77.020],[6.230,-75.590],[-22.910,-43.300],[-23.610,-70.400],[-19.910,-43.980],[3.450,-76.520],[-15.800,-47.940],[-25.460,-49.260],[-29.960,-51.160],[-33.010,-71.550],[-34.870,-56.150],[10.990,-74.810],[-36.840,-73.060],[-22.910,-47.080],[7.090,-73.100],[10.480,-66.870],[-16.710,-49.300],[-12.970,-38.460],[-8.070,-34.910],[-31.360,-64.180],[-3.770,-38.530],[-20.290,-40.290],[-32.940,-60.640],[4.810,-75.710],[10.400,-75.510],[-23.970,-46.340],[-22.880,-43.080],[7.900,-72.510],[-32.870,-68.810],[-26.810,-65.200],[-0.170,-78.450],[-21.180,-47.800],[-23.230,-45.900],[-29.910,-71.220],[-26.950,-48.660],[-27.590,-48.530],[-23.500,-47.460],[-39.790,-73.220],[-20.280,-70.080],[-15.600,-56.080],[-20.450,-54.600],[-23.310,-51.160],[-2.160,-79.900],[-22.760,-47.330],[-23.190,-46.880],[-5.830,-35.230],[-40.600,-73.160],[-18.920,-48.270],[-26.300,-48.840],[-7.120,-34.850],[-1.420,-48.460],[-23.420,-51.930],[-36.620,-72.090],[-37.990,-57.570],[-8.120,-79.000],[-9.610,-35.730],[-38.700,-62.230],[4.440,-75.210],[-3.080,-60.000],[-23.150,-47.250],[2.940,-75.290],[-35.010,-71.230],[-25.290,-57.570],[5.060,-75.500],[-29.170,-51.180],[-26.900,-49.090],[-2.510,-44.250],[-20.810,-49.380],[11.230,-74.190],[-10.940,-37.070],[-21.770,-43.360],[-16.400,-71.530],[-25.520,-54.570],[8.750,-75.880],[4.550,-75.670],[-37.510,-72.340],[-33.580,-71.610],[1.210,-77.290],[4.150,-73.630],[-22.720,-47.650],[-30.620,-71.210],[9.300,-75.380],[-27.400,-70.300],[-22.990,-45.540],[-24.970,-53.470],[10.470,-73.260],[-31.600,-60.710],[-18.510,-70.290],[-45.870,-67.510],[-5.080,-42.780],[-22.000,-47.900],[-38.730,-72.600],[-26.490,-49.080],[-27.090,-52.640],[-22.330,-49.050],[-25.100,-50.160],[2.450,-76.600],[-22.480,-43.170],[-32.880,-71.230],[-22.570,-47.410],[-28.700,-49.380],[-21.760,-41.320],[-22.510,-44.100],[-19.490,-42.570],[-19.750,-47.940],[-31.520,-68.510],[-28.270,-52.410],[-19.980,-43.890],[-34.900,-54.970],[-27.410,-55.900],[5.540,-73.340],[-36.990,-73.150],[-20.540,-47.400],[-8.770,-63.890],[11.530,-72.910],[7.050,-73.850],[-22.210,-49.940],[-29.690,-53.800],[1.620,-75.600],[4.080,-76.200],[-21.210,-50.450],[-13.510,-72.000],[-16.730,-43.870],[-37.310,-59.110],[-22.390,-41.800],[-5.210,-80.620],[-16.510,-68.120],[-16.330,-48.950],[-7.210,-35.880],[-31.750,-52.340],[-22.410,-47.570],[-54.800,-68.270],[-17.800,-50.920],[-29.180,-51.500],[-12.240,-38.940],[-21.800,-46.560],[-2.900,-78.990],[-35.430,-71.650],[4.750,-75.930],[-33.090,-64.300],[-9.410,-40.510],[5.830,-73.030],[-27.800,-50.320],[-18.860,-41.950],[5.840,-55.170],[-34.590,-68.300],[-22.110,-51.410],[-34.170,-70.740],[-22.220,-54.800],[4.300,-74.790],[-22.880,-48.450],[-27.510,-59.000],[-22.870,-42.120],[-27.790,-64.270],[10.220,-68.000],[5.710,-72.920],[-36.590,-64.260],[-20.140,-44.880],[-37.800,-72.690],[-5.510,-47.500],[-31.390,-57.960],[-21.210,-43.780],[5.680,-76.660],[-22.950,-46.540],[8.240,-73.350],[-22.770,-45.180],[-7.220,-39.340],[-19.460,-44.240],[-8.270,-35.970],[-28.480,-49.000],[2.820,-60.690],[0.020,-51.070],[-18.640,-48.190],[-27.100,-48.910],[-41.470,-72.950],[-14.870,-40.850],[-14.810,-39.270],[-17.380,-66.160],[-22.280,-42.540],[-32.320,-58.090],[-25.390,-51.480],[9.210,-66.010],[-1.280,-78.600],[-29.710,-52.430],[10.120,-66.790],[-45.400,-72.670],[5.190,-74.730],[-21.140,-48.980],[-34.200,-58.950],[-22.280,-48.570],[-33.910,-60.580],[-20.680,-43.810],[-6.770,-79.840],[-33.300,-66.320],[3.880,-77.030],[-12.150,-45.010],[40.790,-73.870],[33.960,-118.070],[41.890,-87.870],[26.100,-80.230],[39.030,-76.990],[37.600,-122.190],[42.310,-71.200],[39.980,-75.240],[32.870,-96.950],[43.680,-79.480],[33.890,-84.350],[29.810,-95.460],[47.550,-122.280],[33.480,-111.980],[32.920,-117.150],[39.730,-104.980],[45.390,-119.290],[42.490,-83.200],[44.950,-93.270],[27.990,-82.570],[41.310,-81.620],[40.780,-111.930],[30.350,-97.760],[36.130,-115.150],[49.240,-123.010],[45.550,-73.670],[28.550,-81.370],[38.640,-90.400],[38.620,-121.350],[35.240,-80.790],[40.460,-80.000],[19.440,-99.150],[39.300,-83.180],[39.010,-94.610],[39.180,-84.470],[36.100,-86.760],[39.850,-86.130],[29.520,-98.510],[35.810,-78.690],[51.020,-114.090],[37.580,-77.900],[43.050,-88.020],[45.400,-75.710],[36.910,-76.540],[30.520,-81.370],[42.940,-78.820],[21.350,-157.890],[33.460,-86.780],[38.230,-85.670],[29.960,-90.120],[27.320,-82.500],[53.540,-113.520],[35.100,-89.880],[35.520,-97.530],[43.280,-79.730],[32.260,-110.930],[35.140,-106.620],[40.340,-111.750],[33.780,-80.320],[41.230,-96.050],[43.620,-116.300],[40.270,-81.600],[38.870,-104.780],[32.620,-117.030],[34.810,-82.470],[26.220,-81.760],[35.200,-83.860],[36.070,-95.910],[46.810,-71.280],[33.750,-116.360],[18.350,-66.090],[42.940,-85.670],[40.640,-75.400],[31.810,-106.420],[30.380,-91.050],[49.880,-97.150],[37.430,-96.860],[35.960,-84.030],[39.730,-84.160],[36.810,-119.760],[35.960,-78.950],[41.770,-72.640],[36.850,-121.940],[26.230,-98.200],[43.070,-89.410],[43.430,-80.450],[47.670,-117.350],[39.520,-119.800],[41.620,-93.680],[41.600,-80.970],[35.360,-119.070],[34.430,-119.740],[35.590,-86.620],[36.060,-79.880],[43.070,-76.140],[38.010,-84.500],[40.510,-105.070],[20.670,-103.380],[25.710,-100.340],[48.450,-123.390],[37.690,-97.320],[41.650,-83.620],[42.250,-83.710],[36.100,-80.280],[28.120,-80.680],[34.510,-87.100],[33.980,-90.130],[42.990,-81.260],[35.570,-82.570],[37.090,-76.440],[35.050,-85.230],[34.210,-77.880],[61.160,-149.850],[44.060,-123.080],[38.420,-122.710],[42.270,-71.780],[34.770,-92.330],[44.660,-63.590],[32.970,-89.920],[34.140,-81.310],[30.480,-84.260],[27.300,-80.340],[41.100,-85.140],[44.060,-121.300],[40.010,-105.260],[40.790,-96.670],[26.540,-81.830],[29.190,-81.050],[37.660,-120.990],[52.130,-106.640],[30.480,-87.250],[41.620,-73.890],[44.940,-123.030],[47.020,-122.850],[42.720,-84.520],[41.110,-80.710],[37.270,-79.980],[37.110,-113.580],[44.250,-88.400],[29.650,-82.390],[39.920,-87.910],[30.670,-88.150],[26.620,-81.980],[33.550,-101.900],[39.960,-76.710],[40.290,-76.760],[42.280,-82.980],[32.010,-102.120],[27.540,-99.480],[41.520,-90.530],[38.280,-77.500],[38.110,-122.220],[42.310,-89.030],[49.880,-119.440],[41.700,-86.210],[44.490,-88.030],[46.860,-96.810],[32.470,-93.720],[33.190,-97.100],[50.460,-104.610],[44.040,-75.260],[32.030,-81.110],[48.760,-122.470],[36.570,-87.350],[35.180,-101.880],[42.010,-91.650],[47.590,-122.650],[43.520,-96.730],[43.600,-116.600],[19.040,-98.230],[42.260,-85.600],[43.010,-83.690],[35.860,-86.400],[27.720,-97.390],[42.800,-73.930],[47.560,-52.750],[35.660,-105.970],[32.350,-86.230],[38.040,-78.490],[37.990,-87.500],[33.940,-83.390],[31.520,-97.170],[45.790,-108.550],[44.380,-79.680],[45.390,-71.930],[30.630,-96.330],[36.330,-119.320],[39.080,-108.540],[29.170,-82.100],[40.100,-88.250],[42.340,-122.870],[41.420,-75.660],[44.240,-76.520],[38.340,-106.790],[34.960,-81.950],[40.720,-89.600],[33.200,-87.540],[43.490,-112.000],[32.610,-85.450],[27.610,-80.420],[9.940,-84.110],[9.010,-79.500],[14.610,-90.530],[18.490,-69.930],[32.280,-64.790],[15.500,-88.000],[14.100,-87.210],[10.640,-61.400],[25.040,-77.340],[18.000,-76.800],[13.120,-59.590],[13.700,-89.230],[10.300,-61.460],[19.460,-70.690],[14.890,-91.530],[9.360,-79.900],[18.480,-69.310],[12.100,-86.290],[9.870,-83.920],[8.410,-82.440],[17.980,-76.930],[18.540,-72.310],[17.120,-61.840],[18.480,-77.910],[7.940,-80.440],[12.050,-61.750],[14.290,-90.810],[26.520,-78.670],[14.280,-89.900],[15.710,-88.610],[8.100,-80.960],[17.520,-88.200],[13.500,-88.180],[19.230,-70.520],[13.310,-87.180],[13.990,-89.510],[15.780,-86.790],[10.650,-85.440],[17.960,-77.240],[18.430,-68.980],[15.310,-61.380],[7.790,-80.280],[19.290,-70.270],[16.930,-89.890],[9.990,-83.040],[14.440,-87.640],[15.330,-91.470],[17.290,-62.700],[14.780,-88.790],[10.340,-84.450],[17.240,-88.770],[10.440,-85.090],[9.970,-84.780],[14.650,-86.220],[13.070,-86.360],[14.010,-60.980],[15.480,-90.370],[14.550,-91.490],[21.450,-71.120],[18.200,-71.080],[8.520,-80.370],[8.980,-83.510],[13.730,-89.730],[13.140,-61.220],[12.410,-86.880],[19.860,-71.630],[12.630,-87.110],[18.080,-88.570],[16.780,-90.100],[13.920,-90.850],[9.300,-82.400],[13.540,-87.490],[11.440,-85.840],[11.940,-85.950],[23.110,-82.290],[12.100,-85.370],[11.080,-85.630],[18.490,-71.420],[19.270,-81.310]]`,
  ),
  { clamp: og, lerp: sg } = _t,
  cg = 5,
  lg = 10,
  ug = 0.3,
  dg = 4.1;
Jh(Zh);
function fg({ globePosition: e }) {
  let t = Yh(Zh),
    n = (0, K.useMemo)(() => {
      let e = new Float32Array(ag.length * 3);
      ag.forEach((t, n) => e.set(fh(t[0], t[1], 1), n * 3));
      let t = Xh(new it(1, 1), ag.length);
      return (
        t.setAttribute(`cityPosition`, new $e(e, 3)),
        (t.boundingSphere = new Ye(new M(0, 0, 0), 1)),
        t
      );
    }, []),
    { material: r, uniforms: i } = (0, K.useMemo)(
      () => ig({ size: lg / 1e4, dotTexture: t, bloomIntensity: dg }),
      [t],
    );
  return (
    tr(({ camera: t }) => {
      let n = sg(
        cg,
        lg,
        og(
          (t.position.distanceTo(e) / wp.value - ug) / 1.3499999999999999,
          0,
          1,
        ),
      );
      ((i.size.value = n / 1e4),
        (i.bloomIntensity.value = dg * ($p() ? 1 : Tp)));
    }),
    (0, q.jsx)(`mesh`, {
      geometry: n,
      material: r,
      scale: 1.002,
      renderOrder: 0,
    })
  );
}
var pg = 6,
  mg = 3.2,
  hg = class extends Zn {
    static get type() {
      return `ConfettiHdrNode`;
    }
    _hdrNode;
    _sdrNode;
    constructor(e, t) {
      (super(`vec4`), (this._hdrNode = e), (this._sdrNode = t));
    }
    setup(e) {
      return $p(e.renderer) ? this._hdrNode : this._sdrNode;
    }
  },
  gg = Cp,
  _g = (e) => I(1).sub(Un(I(1).sub(e), 5));
function vg({
  duration: e,
  linearSpeedScalingFactor: t,
  linearRotationSpeed: n,
  shapesTextureAtlas: r,
  bloom: i,
}) {
  let a = new er({ transparent: !0, depthWrite: !1, side: 2 });
  a.forceSinglePass = !0;
  let o = V(e),
    s = V(t),
    c = V(n),
    l = V(i),
    u = Bn(`startTimeAndAndScaleAndSpeed`, `vec3`),
    d = Bn(`movementDirection`, `vec3`),
    f = Bn(`normalizedShrinkStartTime`, `float`),
    p = Bn(`colorAndShapeIndex`, `vec4`),
    m = Bn(`rotationDirectionAndSpeedAndTimeOffset`, `vec3`),
    h = Bn(`burstRotation`, `vec2`),
    g = Gn(I()),
    _ = Gn(H());
  return (
    (a.vertexNode = Lt(() => {
      let e = u.x;
      (g.assign(G(gg.sub(e).div(o), 0, 1)), _.assign(p));
      let t = g.greaterThan(0).and(g.lessThan(1)),
        n = H(0).toVar();
      return (
        R(t, () => {
          let t = u.y,
            r = u.z,
            i = m.x,
            a = m.y,
            o = m.z,
            l = gg.sub(e),
            p = h.x,
            _ = h.y,
            v = Ft(p),
            y = Bt(p),
            b = Ft(_),
            x = Bt(_),
            S = Yt(
              b,
              I(0),
              x,
              y.mul(x),
              v,
              y.mul(b).negate(),
              v.mul(x).negate(),
              y,
              v.mul(b),
            ),
            C = U(0, 0, 1).toVar();
          (C.assign(C.add(d.mul(_g(g)).mul(r).add(d.mul(l).mul(r).mul(s)))),
            C.assign(S.mul(C)),
            C.assign(On.mul(H(C, 1)).xyz));
          let w = Rt(Sn.sub(C)),
            T = U(0, 1, 0).toVar(),
            E = Rt(qt(T, w));
          T.assign(Rt(qt(w, E)));
          let ee = i.mul(_g(g).mul(a).add(o)).add(i.mul(l).mul(c)),
            D = Ft(ee),
            O = Bt(ee),
            k = D.mul(T).add(O.mul(qt(w, T))),
            A = D.mul(E).add(O.mul(qt(w, E))),
            te = I(1).toVar();
          R(g.lessThanEqual(0.1), () => {
            te.assign(g.div(0.1));
          }).ElseIf(g.greaterThanEqual(f), () => {
            te.assign(I(1).sub(G(g.sub(f).div(0.1), 0, 1)));
          });
          let ne = t
              .mul(te)
              .mul(0.1)
              .mul(wp)
              .mul(eh(S.mul(U(0, 0, 1)))),
            re = dn.x.mul(A).mul(ne).add(dn.y.mul(k).mul(ne)),
            ie = C.add(re);
          n.assign(zn.mul(Cn).mul(H(ie, 1)));
        }),
        n
      );
    })()),
    (a.colorNode = Lt(() => {
      R(g.lessThanEqual(0).or(g.greaterThanEqual(1)), () => {
        Qt();
      });
      let e = _.rgb,
        t = Ut(_.a.add(0.5)),
        n = nn(t, 2),
        i = Ut(t.div(2)),
        a = I(1).sub(jn().x).mul(0.5).add(n.mul(0.5)),
        o = jn().y.mul(0.5).add(i.mul(0.5)),
        s = Ht(r, B(a, o)),
        c = W(1, l, I(1).sub(g)),
        u = s.rgb.mul(e).mul(c),
        d = W(I(mg), I(pg), I(1).sub(g)),
        f = s.rgb.mul(e).mul(d),
        p = Mt(u, 1);
      return Jt(new hg(H(W(p, f, rm), s.a), H(u, s.a)));
    })()),
    (a.mrtNode = wn({ output: on })),
    {
      material: a,
      uniforms: {
        duration: o,
        linearSpeedScalingFactor: s,
        linearRotationSpeed: c,
        bloom: l,
      },
    }
  );
}
var { degToRad: yg } = _t;
function bg(e, t, n) {
  let r = t * 16;
  ((e[r + 0] = n.startTime),
    (e[r + 1] = n.scale),
    (e[r + 2] = n.speed),
    (e[r + 3] = n.movementDirection.x),
    (e[r + 4] = n.movementDirection.y),
    (e[r + 5] = n.movementDirection.z),
    (e[r + 6] = n.normalizedShrinkStartTime),
    (e[r + 7] = n.color.r),
    (e[r + 8] = n.color.g),
    (e[r + 9] = n.color.b),
    (e[r + 10] = n.shapeIndex),
    (e[r + 11] = n.rotationDirection),
    (e[r + 12] = n.rotationSpeed),
    (e[r + 13] = n.timeOffset),
    (e[r + 14] = n.burstRotationX),
    (e[r + 15] = n.burstRotationY));
}
function xg(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m) {
  let h = e * 20,
    g = new Float32Array(h * 16),
    _ = [new j(l), new j(u), new j(d), new j(f), new j(p), new j(m)],
    v = new Oe(),
    y = new M(0, 0, 1),
    b = new M(),
    x = new Oe(),
    S = new M(),
    C = yg(i);
  for (let e = 0; e < h; e++) {
    let i = t / 1e3 + (n / 1e3) * Math.random(),
      l = (0.1 + Math.random() ** 1.5 * 0.1) * r,
      u = Math.random() * 2 * Math.PI,
      d = Math.acos(1 - Math.random() * (1 - Math.cos(C)));
    (b.set(Math.sin(d) * Math.cos(u), Math.sin(d) * Math.sin(u), Math.cos(d)),
      b.applyQuaternion(v),
      x.setFromUnitVectors(y, b),
      S.copy(y).applyQuaternion(x).normalize());
    let f = a + Math.random() * o,
      p = _[Math.floor(Math.random() * 6)],
      m = Math.floor(Math.random() * 4),
      h = Math.random() < 0.5 ? -1 : 1,
      w = s + Math.random() * c,
      T = Math.random() * 1e3;
    bg(g, e, {
      startTime: -100,
      scale: i,
      speed: l,
      movementDirection: S,
      normalizedShrinkStartTime: f,
      color: p,
      shapeIndex: m,
      rotationDirection: h,
      rotationSpeed: w,
      timeOffset: T,
      burstRotationX: 0,
      burstRotationY: 0,
    });
  }
  return g;
}
var Sg = 100,
  Cg = 1.6,
  wg = 0.6,
  Tg = 30,
  Eg = 12,
  Dg = 14,
  Og = 2,
  kg = 0.05,
  Ag = 0.5,
  jg = 0.4,
  Mg = 0,
  Ng = 5,
  Pg = 1.5,
  Fg = 1.8,
  Ig = lm.Orange,
  Lg = lm.Coral,
  Rg = lm.Purple,
  zg = lm[`Light Purple`],
  Bg = lm[`Light Green`],
  Vg = lm.Cream;
Jh(tg);
var Hg = () => m.getState().mode === `menu`,
  Ug = 0;
function Wg() {
  let e = Yh(tg),
    t = (0, K.useRef)(null),
    n = (0, K.useRef)(new Float64Array(20).fill(-1 / 0)),
    r = (0, K.useRef)(0),
    i = (0, K.useMemo)(() => {
      let e = new ct(
          xg(Sg, Eg, Dg, Og, Tg, Ag, jg, Mg, Ng, Ig, Lg, Rg, zg, Bg, Vg),
          16,
          1,
        ),
        t = Xh(new it(1, 1), 0);
      return (
        t.setAttribute(`startTimeAndAndScaleAndSpeed`, new lt(e, 3, 0)),
        t.setAttribute(`movementDirection`, new lt(e, 3, 3)),
        t.setAttribute(`normalizedShrinkStartTime`, new lt(e, 1, 6)),
        t.setAttribute(`colorAndShapeIndex`, new lt(e, 4, 7)),
        t.setAttribute(
          `rotationDirectionAndSpeedAndTimeOffset`,
          new lt(e, 3, 11),
        ),
        t.setAttribute(`burstRotation`, new lt(e, 2, 14)),
        t
      );
    }, []),
    { material: a } = (0, K.useMemo)(
      () =>
        vg({
          duration: Cg,
          linearSpeedScalingFactor: kg,
          linearRotationSpeed: Pg,
          shapesTextureAtlas: e,
          bloom: Fg,
        }),
      [e],
    ),
    o = (0, K.useCallback)(
      (e, t) => {
        let a = i.attributes.startTimeAndAndScaleAndSpeed.data,
          o = a.array,
          s = -1,
          c = Sp.elapsed,
          l = Dp(c);
        for (let e = 0; e < 20; e++) {
          let t = (r.current + e) % 20;
          if (o[t * Sg * 16 + 0] + Cg + wg < l) {
            s = t;
            break;
          }
        }
        if (s === -1) return;
        let u = s * Sg * 16,
          d = e,
          f = -t - 90;
        for (let e = 0; e < Sg; e++) {
          let t = u + e * 16;
          ((o[t + 0] = l + Math.random() * wg),
            (o[t + 14] = (d * Math.PI) / 180),
            (o[t + 15] = (f * Math.PI) / 180));
        }
        (Lp(a, u, Sg * 16),
          (n.current[s] = c + wg + Cg),
          (r.current = (s + 1) % 20));
      },
      [i],
    );
  (0, K.useLayoutEffect)(
    () =>
      Op((e) => {
        let t = i.attributes.startTimeAndAndScaleAndSpeed.data,
          n = t.array;
        for (let t = 0; t < n.length; t += 16) n[t] -= e;
        Lp(t, 0, n.length);
      }),
    [i],
  );
  let s = (0, K.useCallback)(
    (e, t) => {
      (e !== 0 || t !== 0) && o(e, t);
    },
    [o],
  );
  return (
    (0, K.useEffect)(
      () =>
        op((e) => {
          Ug++ % 2 || (Hg() && s(e.la, e.lo));
        }),
      [s],
    ),
    tr(() => {
      let e = t.current,
        r = e?.parent?.layers.mask;
      e && r !== void 0 && (e.layers.mask = r);
      let a = -1;
      if (Hg()) {
        let e = n.current,
          t = Sp.elapsed;
        for (let n = 0; n < 20; n++) e[n] > t && (a = n);
      }
      i.instanceCount = (a + 1) * Sg;
    }),
    (0, q.jsx)(`mesh`, {
      ref: t,
      geometry: i,
      material: a,
      frustumCulled: !1,
      renderOrder: 4,
    })
  );
}
var Gg = 120,
  Kg = 52,
  qg = 2 / (Kg - Math.sqrt(Kg ** 2 - 480)),
  Jg = -1 / Math.log(0.04),
  Yg = 0.001,
  Xg = 1e-4,
  Zg = 1e-6,
  Qg = 1e-4,
  $g = () => ({
    pos: 0,
    vel: 0,
    target: 0,
    hand: 0,
    glide: 0,
    lo: -1 / 0,
    hi: 1 / 0,
  }),
  e_ = (e, t) => Math.min(e.hi, Math.max(e.lo, t));
function t_(e, t, n) {
  ((e.target = e_(e, e.target + t)), (e.hand += (t / n - e.hand) * 0.5));
}
function n_(e) {
  ((e.hand = 0), (e.glide = 0));
}
function r_(e, t) {
  ((e.glide = t ? e.hand : 0), (e.hand = 0));
}
function i_(e, t, n) {
  let r = (1 - Math.min(Math.max(t, 0), 1)) * Jg,
    i = e_(e, n(e_(e, e.target + e.glide * r)));
  r > 0 ? (e.glide = (i - e.target) / r) : ((e.target = i), (e.glide = 0));
}
function a_(e, t) {
  ((e.pos = t), (e.target = t), (e.vel = 0), (e.hand = 0), (e.glide = 0));
}
function o_(e, t, n) {
  if (!(t > 0)) return;
  let r = Math.min(Math.max(n, 0), 1);
  if (((e.target = e_(e, e.target)), e.glide !== 0)) {
    let n = Jg + (qg - Jg) * r,
      i = ((1 - r) * Jg) / n;
    if (i <= 0) e.glide = 0;
    else {
      let r = Math.exp(-t / n),
        a = e.target + e.glide * i * n * (1 - r);
      ((e.target = e_(e, a)),
        (e.glide = e.target === a ? e.glide * r : 0),
        Math.abs(e.glide) < Xg && (e.glide = 0));
    }
  }
  if (r === 0) {
    ((e.pos = e.target), (e.vel = 0));
    return;
  }
  if (e.vel === 0 && e.pos === e.target) return;
  let i = Gg / (r * r),
    a = Kg / r,
    o = Math.ceil(t / Math.min(Yg, 0.2 / a) - 1e-9),
    s = t / o;
  for (let t = 0; t < o; t++)
    ((e.vel += (i * (e.target - e.pos) - a * e.vel) * s), (e.pos += e.vel * s));
  ((e.pos < e.lo || e.pos > e.hi) && ((e.pos = e_(e, e.pos)), (e.vel = 0)),
    Math.abs(e.target - e.pos) < Zg &&
      Math.abs(e.vel) < Qg &&
      ((e.pos = e.target), (e.vel = 0)));
}
var s_ = l;
s_ && f(`menu`);
function c_(e) {
  e ? f(`menu`) : m.getState().mode === `menu` && f(`skating`);
}
var l_ = () => m.getState().mode === `menu`,
  u_ = () => m((e) => e.mode === `menu`),
  d_ = Math.PI * 2,
  f_ = (e) => e - d_ * Math.floor((e + Math.PI) / d_),
  p_ = 2,
  m_ = 1.5,
  h_ = (150 * Math.PI) / 180,
  g_ = (120 * Math.PI) / 180,
  __ = () => ({ sweep: 0, look: 0, lift: 0, hold: 1, early: !0 }),
  v_ = [
    { lift: 0, hold: 1, early: !0 },
    { lift: 3, hold: 1, early: !0 },
    { lift: 6, hold: 1, early: !0 },
    { lift: 6, hold: 1.6, early: !0 },
    { lift: 12, hold: 1.6, early: !0 },
    { lift: 12, hold: 2.4, early: !0 },
    { lift: 20, hold: 2.4, early: !0 },
    { lift: 30, hold: 3.2, early: !0 },
    { lift: 0, hold: 1, early: !1 },
    { lift: 6, hold: 1, early: !1 },
    { lift: 0, hold: 1, early: !0, long: !0 },
    { lift: 12, hold: 1.6, early: !0, long: !0 },
  ],
  y_ = new M(),
  b_ = new M(),
  x_ = new at(0, 0, 0, `YXZ`),
  S_ = new M(),
  C_ = new M(),
  w_ = new Oe(),
  T_ = (e, t) => Math.atan2(e.x - t.x, e.z - t.z),
  E_ = (e) => x_.setFromQuaternion(e, `YXZ`).y,
  D_ = (e) => {
    let t = 4 * e * (1 - e);
    return t * (2 - t);
  },
  O_ = (e, t, n) => (t && n ? 1 - (1 - e) ** p_ : e ** p_),
  k_ = 3,
  A_ = (e) => 1 - (1 - e) ** k_;
function j_(e, t, n) {
  let r = e,
    i = 1 / 0;
  for (let a of [e, e - Math.sign(e || 1) * d_]) {
    let e = 0,
      o = 0;
    for (let r = 1; r <= 32; r++) {
      let i = r / 32,
        s = A_(i) * (a + t * i ** n);
      ((e += Math.abs(s - o)), (o = s));
    }
    e < i - 1e-6 && ((i = e), (r = a));
  }
  return r;
}
function M_(e, t, n, r, i, a) {
  let o = T_(t, i),
    s = f_(T_(r, i) - o),
    c = f_(o - E_(n));
  a
    ? ((e.sweep = s), (e.look = j_(c, s, e.hold)))
    : ((e.sweep += f_(s - e.sweep)), (e.look += f_(c - e.look)));
}
function N_(e, t, n, r, i, a, o, s, c) {
  if (e <= 0) {
    (s.copy(t), c.copy(n));
    return;
  }
  let l = y_.copy(t).sub(i),
    u = b_.copy(r).sub(i),
    d = Math.max(Math.hypot(l.x, l.z), 0.001),
    f = Math.max(Math.hypot(u.x, u.z), 0.001),
    p = o.hold === 1 ? e : e ** o.hold,
    m = Math.atan2(l.x, l.z) + o.sweep * p,
    h = d * (f / d) ** p,
    g = u.y > l.y,
    _ = l.y + (u.y - l.y) * O_(e, g, o.early) + o.lift * D_(e),
    v = Math.sin(m) * h,
    y = Math.cos(m) * h,
    b = Math.min(a + m_, l.length(), u.length());
  if (Math.hypot(v, _, y) < b && Math.abs(_) < b) {
    let e = Math.sqrt(b * b - _ * _) / Math.max(h, 1e-6);
    ((v *= e), (y *= e));
  }
  (s.set(i.x + v, i.y + _, i.z + y), x_.setFromQuaternion(n, `YXZ`));
  let x = x_.x,
    S = x_.y,
    C = x_.z,
    w = A_(e),
    T = Math.atan2(-_, Math.max(Math.hypot(v, y), 1e-6));
  (x_.set(x + (T - x) * w, S + (o.look + o.sweep * p) * w, C * (1 - w), `YXZ`),
    c.setFromEuler(x_));
}
function P_(e, t, n, r, i, a, o) {
  if (((e.lift = 0), (e.hold = 1), (e.early = !0), M_(e, t, n, r, i, !0), !o))
    return;
  let s = e.sweep,
    c = s - Math.sign(s || 1) * d_,
    l = f_(e.look),
    u = Math.abs(s),
    d = v_.flatMap((e) =>
      e.long ? (u >= g_ ? [e] : []) : u > h_ ? [e, { ...e, long: !0 }] : [e],
    ),
    f = S_,
    p = C_,
    m = w_,
    h = { ...v_[0], hits: 1 / 0 };
  for (let u of d) {
    ((e.lift = u.lift),
      (e.hold = u.hold),
      (e.early = u.early),
      (e.sweep = u.long ? c : s),
      (e.look = j_(l, e.sweep, e.hold)));
    let d = 0;
    f.copy(t);
    for (
      let s = 1;
      s <= 24 &&
      (N_(s / 24, t, n, r, i, a, e, p, m), !(o(f, p) && ++d >= h.hits));
      s++
    )
      f.copy(p);
    if ((d < h.hits && (h = { ...u, hits: d }), d === 0)) break;
  }
  ((e.lift = h.lift),
    (e.hold = h.hold),
    (e.early = h.early),
    (e.sweep = h.long ? c : s),
    (e.look = j_(l, e.sweep, e.hold)));
}
var F_ = {
    drop: 1,
    wide: 0.43,
    wideFall: 3,
    tall: 0.044,
    tallFall: 1.3,
    dark: 0.31,
    lift: 0.25,
  },
  I_ = {
    mark: 0.97,
    far: 0.45,
    tint: [155 / 255, 168 / 255, 216 / 255],
    saturation: 1.15,
    night: [0.5, 0.1, 2],
  };
function L_(e, t) {
  let n = (e) => F(e, U(0.2126, 0.7152, 0.0722)),
    r = L(I_.night[0], I_.night[1], n(e)),
    i = e.mul(Un(U(...I_.tint), U(r.mul(I_.night[2]).add(1))));
  return W(e, W(U(n(i)), i, I_.saturation).max(0), t);
}
function R_(e, t, n, r) {
  let i = r.shadeNormal,
    a = F(t.sub(r.shade), i).div(z(F(n, i).negate(), 1e-4)),
    o = t.add(n.mul(a)).sub(r.shade).length(),
    s = W(I(1), I(I_.far), L(0, r.shadeReach, o));
  return P(e.b.greaterThan(I_.mark), s, I(0));
}
function z_(e, t, n) {
  return n.camWorld
    .mul(
      H(
        B(e.x.mul(2).sub(1), e.y.oneMinus().mul(2).sub(1))
          .add(t.shift)
          .mul(n.tanHalf),
        -1,
        0,
      ),
    )
    .xyz.normalize();
}
var B_ = Lt(([e, t], n) => {
    let r = n.renderer.coordinateSystem === 2001 ? e : e.mul(2).sub(1);
    return t.x.mul(r).add(t.y).div(t.z.mul(r).add(t.w)).negate();
  }),
  V_ = 0.55,
  H_ = 0.6,
  U_ = [2, 4],
  W_ = 0.5,
  G_ = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [Math.SQRT1_2, Math.SQRT1_2],
    [-Math.SQRT1_2, Math.SQRT1_2],
    [Math.SQRT1_2, -Math.SQRT1_2],
    [-Math.SQRT1_2, -Math.SQRT1_2],
  ],
  K_ = 1e3,
  q_ = 2,
  J_ = 2,
  Y_ = 2,
  X_ = U(1, 2.5, 1),
  Z_ = (e) => e.mul(2).clamp(-1, 1),
  Q_ = 7,
  $_ = 18.3,
  ev = 30.7,
  tv = (e) => {
    let t = e.floor(),
      n = e.fract(),
      r = n.mul(n).mul(n.mul(-2).add(3)),
      i = U(1, 57, 113),
      a = t.mod(256).mul(i),
      o = t.add(1).mod(256).mul(i),
      s = H(a.y, o.y, a.y, o.y).add(H(a.z, a.z, o.z, o.z)),
      c = (e) => s.add(e).sin().mul(43758.5453).fract(),
      l = W(c(a.x), c(o.x), r.x),
      u = W(l.xz, l.yw, r.y);
    return W(u.x, u.y, r.z);
  },
  nv = (e, t, n, r, i) => {
    let a = t.floor().toVar(),
      o = t.sub(a).toVar(),
      s = I(0).toVar(),
      c = I(0).toVar(),
      l = I(1).toVar();
    return (
      Kn(
        { start: xn(0), end: xn(n + 1), type: `int`, condition: `<` },
        ({ i: t }) => {
          let u = a.add(I(t)),
            d = e
              .mul(u.exp2())
              .add(U(1.7, 9.2, 3.1).mul(u))
              .add(U(0, 0, i)),
            f = P(t.equal(0), o.oneMinus(), P(t.equal(n), o, I(1))),
            p = l.mul(f);
          (s.addAssign(tv(d).sub(0.5).mul(p)), c.addAssign(p), l.mulAssign(r));
        },
      ),
      s.div(c.max(1e-4)).mul(2)
    );
  },
  rv = 2,
  iv = 26,
  av = 0.14,
  ov = 410,
  sv = 0.5,
  cv = 2,
  lv = 1 / Math.log2(50),
  uv = 1 / Math.log2(51),
  dv = 0.15,
  fv = 2.6,
  pv = 0.05,
  mv = 11,
  hv = 0.5,
  gv = 0.02,
  _v = 70,
  vv = Math.log2(fv) + 0.5,
  yv = Math.log2(mv) + 0.5,
  bv = Math.log2(_v) + 0.5,
  xv = 0.22,
  Sv = 3.9250000000000003,
  Cv = () => ({
    reveal: V(1),
    globe: V(new ft(0, 0, 0, 0)),
    dash: V(0),
    dashOnly: V(0),
    dashIn: V(1),
    talk: V(0),
    talkAt: V(new M()),
    talkOnly: V(0),
    talkGlow: V(0),
    talkPrev: V(new j().setStyle(`#fb6b58`, De)),
    talkRipple: V(1),
    talkInk: V(new j().setStyle(`#000000`, De)),
    shade: V(new M()),
    shadeReach: V(1),
    shadeNormal: V(new M(0, 1, 0)),
    shift: V(new gt(0, 0)),
    backdrop: V(new j().setStyle(`#f4efe6`, De)),
    backdropDark: V(0),
  }),
  wv = (e, t) => Z_(nv(e, I(vv).sub(t), q_, I(0.5), Q_)).mul(dv),
  Tv = (e, t) => Z_(nv(e, I(yv).sub(t), J_, I(hv), $_)).mul(pv),
  Ev = (e, t) => Z_(nv(e, I(bv).sub(t), Y_, I(0.6), ev)).mul(gv),
  Dv = (e, t, n) => {
    let r = e
        .sub(n.talkAt)
        .length()
        .div(W_)
        .add(1)
        .log2()
        .div(Math.log2(49))
        .clamp(0, 1),
      i = r.sub(L(V_, 1, r).mul(t.oneMinus()).mul(H_)).max(0);
    return I(1)
      .sub(
        I(1).sub(n.talk).sub(i.mul(sv)).mul(cv).clamp(0, 1).oneMinus().pow(3),
      )
      .oneMinus()
      .mul(2)
      .sub(1);
  },
  Ov = (e, t, n, r, i) => {
    let a = Dv(e, n, r).toVar();
    return (
      R(a.abs().lessThan(xv), () => {
        let n = t.mul(i).mul(2).log2(),
          r = e.mul(X_);
        a.addAssign(wv(e, n).add(Tv(r, n)).add(Ev(r, n)));
      }),
      a
    );
  },
  kv = new WeakMap();
function Av(e, t) {
  if (t === kv.get(e)) return;
  kv.set(e, t);
  let n = e.backdrop.value.setStyle(t, De);
  e.backdropDark.value = +(0.2126 * n.r + 0.7152 * n.g + 0.0722 * n.b < 0.5);
}
function jv(e, t, n, r, i, a = U(0), o = !1, s, c, l) {
  return Lt(() => {
    let u = H(e).toVar(),
      d = H(u).toVar(),
      f = an.toVar(),
      p = Yn(en.xy).toVar(),
      m = Jn.y.toVar(),
      h = r.reveal
        .lessThan(1)
        .or(r.dash.greaterThan(0))
        .or(r.talk.greaterThan(0));
    return (
      R(h, () => {
        (R(r.dashOnly.greaterThan(0.5), () => {
          let e = U(a),
            t = z(d.rgb.sub(e).div(z(I(1).sub(e), 0.001)), 0),
            s = z_(f, r, i),
            c = r.globe.xyz.sub(i.camWorld.mul(H(0, 0, 0, 1)).xyz),
            l = c.sub(s.mul(F(c, s))).length(),
            u = P(
              r.globe.w.greaterThan(0),
              W(r.dashIn, 1, L(r.globe.w.mul(1.03), r.globe.w, l)),
              I(1),
            ),
            p = I(1).sub(n.mul(u)).clamp(0, 1),
            m = F_,
            h = i.camWorld.mul(H(0, 1, 0, 0)).xyz,
            g = i.camWorld.mul(H(1, 0, 0, 0)).xyz,
            _ = z(c.length(), 1e-4),
            v = z(r.globe.w, 1e-4),
            y = v.mul(_).div(z(_.mul(_).sub(v.mul(v)), 1e-6).sqrt()),
            b = s
              .mul(_.mul(_).div(z(F(c, s), 1e-4)))
              .sub(c)
              .div(y),
            x = F(b, g),
            S = F(b, h),
            C = cn(x.div(m.wide)).pow(m.wideFall),
            w = cn(S.add(m.drop).div(m.tall)).pow(m.tallFall),
            T = sn(C.add(w).negate())
              .mul(m.dark)
              .mul(P(r.globe.w.greaterThan(0), r.dashIn, I(0))),
            E = r.backdropDark.greaterThan(0.5),
            ee = P(E, T.mul(m.lift), T),
            D = P(E, U(ee), U(0)),
            O = I(1).sub(p),
            k = t.mul(u).add(D.mul(p)),
            A = z(O.add(ee.mul(p)), z(k.r, z(k.g, k.b))).clamp(0, 1);
          d.assign(H(o ? k : k.min(A), A));
        }),
          R(r.talkOnly.greaterThan(0.5), () => {
            let e = s ? s.lines : I(0),
              t = I(1)
                .sub(I(1).sub(n).mul(I(1).sub(e)))
                .clamp(0, 1),
              l = z(d.rgb.sub(U(a).mul(t.oneMinus())), 0).mul(
                W(r.talkGlow, 1, t),
              );
            if (c) {
              let e = c.sample(f).r,
                n = r.backdrop.toVar();
              R(r.talkRipple.lessThan(0.999), () => {
                let e = Jn.x.div(z(Jn.y, I(1))),
                  t = f.sub(B(0.5, 0.5)).mul(B(e, 1)),
                  i = t.length(),
                  a = bn(t.y, t.x),
                  o = Bt(a.mul(5).add(r.talkRipple.mul(2.4)))
                    .mul(0.055)
                    .add(Bt(a.mul(9).sub(r.talkRipple.mul(3.8))).mul(0.025))
                    .add(Bt(a.mul(17).add(i.mul(8))).mul(0.01)),
                  s = B(e.mul(0.5), I(0.5)).length().add(0.18),
                  c = W(I(-0.1), s, r.talkRipple),
                  l = L(c.sub(0.005), c.add(0.005), i.add(o)).oneMinus();
                n.assign(W(r.talkPrev, r.backdrop, l));
              });
              let a = W(n, r.talkInk, e),
                o = (
                  s
                    ? L_(
                        a,
                        R_(
                          s.info.load(p),
                          i.camWorld.mul(H(0, 0, 0, 1)).xyz,
                          z_(f, r, i),
                          r,
                        ),
                      )
                    : a
                ).mul(t.oneMinus());
              d.assign(H(l.add(o).sub(o.mul(l).min(1)), 1));
            } else {
              let e = z(t, z(l.r, z(l.g, l.b))).clamp(0, 1);
              d.assign(H(o ? l : l.min(e), e));
            }
          }),
          R(
            r.dashOnly
              .lessThan(0.5)
              .or(r.reveal.lessThan(1))
              .and(r.talkOnly.lessThan(0.5)),
            () => {
              let e = f.y.oneMinus(),
                n = I(Sv).div(m),
                o = n.mul(rv).toVar(),
                c = d.rgb,
                l = B_(t.load(p).r, i.depthCoeffs),
                u = l.greaterThan(K_),
                h = l.div(8).log2().mul(lv).clamp(0, 1),
                g = U(f.x.mul(2).sub(1), e.mul(2).sub(1), 0),
                _ = U(g.xy.add(r.shift).mul(i.tanHalf), -1),
                v = _.length(),
                y = l.mul(v).min(ov),
                b = i.camWorld.mul(H(_.mul(y.div(v)), 1)).xyz,
                x = b.sub(r.globe.xyz).length().sub(r.globe.w),
                S = P(
                  r.globe.w.greaterThan(0),
                  x.max(0).div(8).add(1).log2().mul(uv).clamp(0, 1),
                  h,
                ),
                C = S.sub(L(V_, 1, S).mul(e.oneMinus()).mul(H_)).max(0),
                w = I(1).sub(
                  r.reveal.sub(C.mul(sv)).mul(cv).clamp(0, 1).oneMinus().pow(3),
                ),
                T = P(r.reveal.lessThan(1), w.oneMinus().mul(2).sub(1), I(-9)),
                E = I(1).sub(
                  I(1)
                    .sub(r.dash)
                    .sub(C.mul(sv))
                    .mul(cv)
                    .clamp(0, 1)
                    .oneMinus()
                    .pow(3),
                ),
                ee = x
                  .lessThan(r.globe.w.mul(0.02))
                  .and(r.globe.w.greaterThan(0)),
                D = P(
                  r.dash
                    .greaterThan(0)
                    .and(ee.not())
                    .and(r.dashOnly.lessThan(0.5)),
                  E.oneMinus().mul(2).sub(1),
                  I(-9),
                ),
                O = T.max(D).toVar(),
                k = I(0).toVar();
              R(r.talk.greaterThan(0), () => {
                let t = Dv(b, e, r);
                if (!s) {
                  O.assign(O.max(t));
                  return;
                }
                let n = Yn(Jn).sub(1),
                  i = (e) =>
                    s.info
                      .load(e.max(Yn(0, 0)).min(n))
                      .z.mul(16)
                      .round()
                      .mod(2)
                      .greaterThan(0.5),
                  a = i(p),
                  o = vn(!1).toVar();
                (R(a.not().and(s.lines.greaterThan(0.004)), () => {
                  for (let e of U_)
                    for (let [t, n] of G_)
                      o.assign(
                        o.or(
                          i(p.add(Yn(Math.round(t * e), Math.round(n * e)))),
                        ),
                      );
                }),
                  O.assign(P(a, O, O.max(t))),
                  k.assign(P(o, I(1), I(0))));
              });
              let A = n.mul(P(u, I(28), I(rv))).toVar();
              R(
                O.greaterThan(A.add(xv).negate()).and(O.lessThan(A.add(xv))),
                () => {
                  let t = y.mul(i.tanHalf.y).mul(2).log2().toVar(),
                    r = (e) =>
                      O.add(a)
                        .lessThan(e.add(A))
                        .and(O.add(a).greaterThan(e.add(A).negate())),
                    a = wv(b, t).toVar();
                  (R(r(I(0.07)), () => {
                    let i = b.mul(X_).toVar();
                    (a.addAssign(Tv(i, t)),
                      R(r(I(gv)), () => {
                        (a.addAssign(Ev(i, t)),
                          R(u, () => {
                            o.assign(
                              n.mul(L(0, av, e.oneMinus()).mul(iv).add(rv)),
                            );
                          }));
                      }));
                  }),
                    O.addAssign(a));
                },
              );
              let te = L(o.negate(), o, O);
              (d.assign(H(W(c, r.backdrop, te), z(d.a, te))),
                s &&
                  R(k.greaterThan(0.5), () => {
                    d.assign(H(W(d.rgb, U(a), s.lines.mul(te)), d.a));
                  }));
            },
          ),
          l &&
            R(l.greaterThan(0), () => {
              d.assign(W(d, H(u.rgb, 1), l));
            }));
      }),
      d
    );
  })();
}
var Mv = 0,
  Nv = { t: +!s_, text: !s_, sec: 0, slide: +!s_, wave: +!s_, handed: null },
  Pv = { progress: 0, seconds: 2.1 },
  Fv = 3.4,
  Iv = 0.3,
  Lv = 0.3,
  Rv = 0.91,
  zv = 1,
  Bv = 1,
  Vv = {
    k: 0,
    only: !1,
    glow: 0,
    at: new M(),
    paper: `#f7f7f5`,
    paperPrev: `#f7f7f5`,
    ripple: 1,
  },
  Hv = { able: !1, at: new M(), reach: 1, normal: new M(0, 1, 0) },
  Uv = (e) => 1 - (1 - e) ** 3,
  Wv = (e) => e * e,
  Gv = 1.05,
  Kv = !0;
function qv(e, t) {
  let n = t / Math.max(Pv.seconds, 0.001) / (e ? 1 : Gv),
    r = Vv.k;
  Vv.k = e
    ? Uv(Math.min(1, 1 - Math.cbrt(1 - r) + n))
    : Wv(Math.max(0, Math.sqrt(r) - n));
}
function Jv(e) {
  return 1 - sv * (Math.log2(1 + e / W_) / Math.log2(49)) - 0.05;
}
var Yv = 0.3 * Math.PI,
  Xv = 1.6,
  Zv = (e) => e * e * e * (e * (6 * e - 15) + 10),
  Qv = -Np * Math.max(Xv, Rv) + (Mm + Np) * 0.5 * Rv + Yv;
function $v(e, t, n) {
  let r = n / Math.max(Pv.seconds, 0.001) / (t ? 1 : Gv),
    i = Nv,
    a = i.t < 1 || i.slide < 1 || i.wave < 1,
    o = y();
  if (a) {
    if (!t || h() !== `loading`) {
      ((i.sec += n),
        (i.t = Math.min(1, i.sec / Fv)),
        o && i.handed === null && u() && (i.handed = i.sec));
      let e = o ? (i.handed ?? 1 / 0) : Lv * Fv,
        t = o ? e + 0 : zv;
      ((i.slide = Math.min(1, Math.max(0, i.sec - e) / Rv)),
        (i.wave = Math.min(1, Math.max(0, i.sec - t) / Bv)));
    }
    ((i.text = o ? i.handed !== null : i.t >= Iv),
      i.t >= 1 && i.slide >= 1 && b());
  }
  ((e.reveal.value = o ? 1 : i.t), (Ip.value = i.wave));
  let s = i.slide;
  Mp.intro = a && o ? 1 - s * s * (3 - 2 * s) : 0;
  let c = i.handed === null ? 0 : (i.sec - i.handed) / Xv;
  if (
    ((Mp.boost =
      a && o && c > 0 && c < 1 ? (Yv * 30 * c * c * (1 - c) ** 2) / Xv : 0),
    t !== Kv)
  ) {
    let e = Kv ? Uv(Mv) : Wv(Mv);
    ((Mv = t ? 1 - Math.cbrt(1 - e) : Math.sqrt(e)), (Kv = t));
  }
  Mv = a && t ? 1 : t ? Math.min(1, Mv + r) : Math.max(0, Mv - r);
  let l = Kv ? Uv(Mv) : Wv(Mv);
  ((e.dash.value = l), (Pv.progress = l));
}
var ey = 0,
  ty = _t.degToRad(20),
  ny = _t.degToRad(ey),
  ry = new M(Math.sin(ny), 0, Math.cos(ny)),
  iy = 0.6,
  ay = 0,
  oy = 0.05,
  sy = 0,
  cy = 0.44,
  ly = 1.2,
  uy = _t.degToRad(40),
  dy = 0,
  fy = 0,
  py = -45,
  my = 60,
  hy = S ? 0.16 : 0.29,
  gy = 0.6,
  _y = 0.006,
  vy = 0.0027,
  yy = 0.005,
  by = 0.02,
  xy = 80,
  Sy = new M(),
  Cy = new M(),
  wy = new M(),
  Ty = new M(),
  Ey = new Oe(),
  Dy = new M(),
  Oy = new M(),
  ky = new M(0, 1, 0),
  Ay = (e) => e * e * (3 - 2 * e),
  jy = (e) => 1 - (1 - e) ** 4,
  My = (e, t) => ar.sim?.cameraBlocked?.(e, t, 0.5) ?? !1,
  Ny = (e) => 0.5 - Math.sin(Math.asin(1 - 2 * e) / 3),
  Py = 1.4,
  Fy = 1.5,
  Iy = (e, t) => (t ? 1 - Ay(1 - e ** Fy) : Ay(e)),
  Ly = (e, t) => (t ? (1 - Ny(1 - e)) ** (1 / Fy) : Ny(e)),
  Ry = 7,
  zy = { dashOnly: !1, dashIn: 1 },
  By = { x: 0, y: 0, r: 0 },
  Vy = (e) => Math.min(e * 1.15, 0.7),
  Hy = -0.5,
  Uy = 0.06,
  Wy = 1.01,
  Gy = 1.11,
  Ky = (e, t) => e / t >= 2 && e >= 1600 && t >= 500,
  qy = (e, t) => e / Math.sqrt(1 - (e * t) ** 2);
function Jy(e, t) {
  let n = _t.clamp(Math.min(0.06 * t, 0.04 * e), 24, Math.max(72, 0.0667 * t)),
    r = _t.clamp(Math.min(0.042 * t, 0.07 * e), 22, Math.max(40, 0.037 * t));
  return { pad: n, logo: r, head: 2 * n + r };
}
var Yy = 1.21,
  Xy = 1.07,
  Zy = 0.505,
  Qy = { logoBottom: 0, heroTop: 0 };
function $y(e, t, n, r) {
  let { pad: i, logo: a } = Jy(e, t),
    o = Qy.logoBottom > 0 && Qy.logoBottom < t * 0.35 ? Qy.logoBottom : i + a,
    s = Qy.heroTop > o + 80 && Qy.heroTop < t * 0.75 ? Qy.heroTop : t * Zy,
    c = Math.max(24, (s - o) / (2 * Xy)),
    l = Math.min((qy(Yy * n, r) * t) / 2, e * 0.43),
    u = (2 * Math.min(l, c)) / t,
    d = (o + s) / 2;
  return { size: u / Math.sqrt(1 + (u * r) ** 2), y: 1 - (2 * d) / t };
}
var eb = 1.04,
  tb = (e, t) => e / t < 1.15 || (e / t < 1.45 && e < 700);
function nb(e, t) {
  let n = e / t;
  if (n >= 1.45 || e < 700) return null;
  if (n >= 1.15) return t < 500 ? null : { scale: (0.6 * n) / eb, x: 0, y: oy };
  let { pad: r, head: i } = Jy(e, t),
    a = _t.clamp(0.024 * e, 16, 32),
    o = (e - 2 * r - a) / 2,
    s = e - r - o / 2,
    c = Math.min(0.92 * o, 0.36 * t),
    l = i - 0.015 * t,
    u = Math.max(0.72 * o, c);
  return {
    scale: c / (iy * eb * t),
    x: (2 * s) / e - 1,
    y: 1 - (2 * (l + u / 2)) / t,
  };
}
function rb(e, t) {
  let n = nb(e, t);
  if (n) return ((1 - n.y) * t) / 2;
  if (tb(e, t)) {
    let { pad: n, logo: r } = Jy(e, t),
      i = Qy.logoBottom > 0 && Qy.logoBottom < t * 0.35 ? Qy.logoBottom : n + r;
    return (
      (i +
        (Qy.heroTop > i + 80 && Qy.heroTop < t * 0.75 ? Qy.heroTop : t * Zy)) /
      2
    );
  }
  return ((1 - (t < 500 ? Uy : oy)) * t) / 2;
}
function ib(e, t, n, r) {
  return e ? e.scale : tb(t, n) ? Vy(t / n) : n < 500 ? Wy : r ? Gy : 1;
}
var ab = null;
function ob(e) {
  ab && zy.dashOnly ? ab(e) : e();
}
var sb = 0.8,
  cb = 1,
  lb = 0,
  ub = -90;
function db({ flycam: e = !1 }) {
  let t = nr((e) => e.camera),
    n = (0, K.useRef)(e);
  n.current = e;
  let r = nr((e) => e.renderer),
    i = (0, K.useRef)({
      k: 0,
      leaving: !1,
      dragging: !1,
      spin: $g(),
      tilt: Object.assign($g(), { lo: _t.degToRad(py), hi: _t.degToRad(my) }),
      lastX: 0,
      lastY: 0,
      lastT: 0,
      flyPos: new M(),
      flyQ: new Oe(),
      flyBlend: 1,
      move: __(),
      plan: !0,
      flyMove: __(),
      flyPlan: !0,
    });
  ((0, K.useEffect)(() => () => C(!1, `camera`), []),
    (0, K.useEffect)(() => {
      let e = i.current,
        t = r.domElement,
        a = new Set(),
        o = () => l_() && e.k >= 1 && !n.current && Ap.centre !== null,
        s = (e) => {
          t.style.cursor !== e && (t.style.cursor = e);
        },
        c = (n) => {
          o() &&
            (a.add(n.pointerId),
            (e.dragging = !0),
            (e.lastX = n.clientX),
            (e.lastY = n.clientY),
            (e.lastT = performance.now()),
            n_(e.spin),
            n_(e.tilt),
            t.setPointerCapture(n.pointerId),
            s(`grabbing`));
        },
        l = (n) => {
          if (!l_()) t.style.cursor && s(``);
          else if (!e.dragging) s(o() ? `grab` : ``);
          else if (a.size === 1 && a.has(n.pointerId)) {
            let t = performance.now(),
              r = n.clientX - e.lastX,
              i = n.clientY - e.lastY,
              a = Math.max(1, t - e.lastT) / 1e3;
            ((e.lastX = n.clientX),
              (e.lastY = n.clientY),
              (e.lastT = t),
              t_(e.spin, r * _y, a),
              t_(e.tilt, i * yy, a));
          }
        },
        u = (t) => {
          if (a.has(t.pointerId) && (a.delete(t.pointerId), a.size === 0)) {
            e.dragging = !1;
            let t = performance.now() - e.lastT <= xy;
            (r_(e.spin, t), r_(e.tilt, t), s(o() ? `grab` : ``));
          }
        },
        d = (t) => {
          if (!o()) return;
          let n = t.deltaMode === 1 ? 16 : t.deltaMode === 2 ? 300 : 1,
            r = Math.abs(t.deltaX) > Math.abs(t.deltaY) ? t.deltaX : t.deltaY,
            i = Math.max(-240, Math.min(240, r * n));
          i && (n_(e.spin), (e.spin.target += i * vy));
        };
      return (
        t.addEventListener(`pointerdown`, c),
        t.addEventListener(`pointermove`, l),
        t.addEventListener(`pointerup`, u),
        t.addEventListener(`pointercancel`, u),
        t.addEventListener(`lostpointercapture`, u),
        t.addEventListener(`wheel`, d, { passive: !0 }),
        () => {
          (t.removeEventListener(`pointerdown`, c),
            t.removeEventListener(`pointermove`, l),
            t.removeEventListener(`pointerup`, u),
            t.removeEventListener(`pointercancel`, u),
            t.removeEventListener(`lostpointercapture`, u),
            t.removeEventListener(`wheel`, d),
            (t.style.cursor = ``));
        }
      );
    }, [r]));
  let o = (0, K.useRef)(null),
    s = nr((e) => e.scene);
  return (
    (0, K.useEffect)(() => {
      let e = (e) => {
        let n = o.current;
        if (!n) return e();
        let i = t.layers.mask,
          a = s.background,
          c = r.getClearAlpha();
        ((t.layers.mask = n.mask),
          (s.background = n.background),
          r.setClearAlpha(n.alpha));
        try {
          e();
        } finally {
          ((t.layers.mask = i), (s.background = a), r.setClearAlpha(c));
        }
      };
      return (
        (ab = e),
        () => {
          ab === e && (ab = null);
        }
      );
    }, [t, s, r]),
    tr(
      (e, t) => {
        let r = i.current;
        if (r.k === 0 || n.current) return;
        let a = Math.min(t, 0.05),
          o = r.spin.pos;
        (o_(r.spin, a, hy),
          (jp.delta += r.spin.pos - o),
          o_(r.tilt, a, hy),
          (jp.tilt = r.tilt.pos));
      },
      { priority: 11 },
    ),
    tr((e, c) => {
      let l = i.current,
        u = l_() && Ap.centre !== null,
        d = u && Pv.progress >= 1 && Ap.group !== null && !n.current;
      d && o.current === null
        ? (Ap.group.traverse((e) => e.layers.enable(Ry)),
          s.traverse((e) => {
            e.isLight && e.layers.enable(Ry);
          }),
          (o.current = {
            mask: t.layers.mask,
            background: s.background,
            alpha: r.getClearAlpha(),
          }),
          t.layers.set(Ry),
          (s.background = null),
          r.setClearAlpha(0),
          (zy.dashOnly = !0))
        : !d &&
          o.current !== null &&
          ((t.layers.mask = o.current.mask),
          (s.background = o.current.background),
          r.setClearAlpha(o.current.alpha),
          (o.current = null),
          (zy.dashOnly = !1));
      let f = Math.min(c, 0.05);
      ((cb = o.current ? Math.min(1, cb + f / sb) : 0),
        (zy.dashIn = Ay(cb) * (y() ? jy(Nv.slide) : 1)));
      let p = l.k === 0;
      if (
        (l.leaving === u &&
          (!u && l.k >= 1 && (l.plan = !0),
          (l.k = Ly(Iy(l.k, l.leaving), !u)),
          (l.leaving = !u)),
        (l.k = _t.clamp(l.k + (u ? 1 : -1) * (f / (ly * (u ? 1 : Py))), 0, 1)),
        u && Nv.t < 1 && (l.k = 1),
        C(l.k > 0, `camera`),
        (Fp.value = Iy(l.k, l.leaving)),
        !u)
      ) {
        let e = l.tilt.pos * by ** f;
        a_(l.tilt, Math.abs(e) < 1e-4 ? 0 : e);
      }
      if (((jp.tilt = l.tilt.pos), n.current)) {
        let e = t;
        (e.view?.enabled && e.clearViewOffset(),
          l.flyPos.copy(t.position),
          l.flyQ.copy(t.quaternion),
          (l.flyBlend = +!u),
          (l.flyPlan = !0));
        return;
      }
      if (l.k === 0) {
        a_(l.spin, l.spin.pos);
        let e = t;
        e.view?.enabled && e.clearViewOffset();
        return;
      }
      let [m, h, g] = Ap.centre ?? [0, 0, 0];
      (Sy.set(m, h, g),
        p && (l.plan = !0),
        Ty.copy(t.position),
        Ey.copy(t.quaternion));
      let _ = t,
        b = Math.tan(_t.degToRad(_.fov) / 2),
        x = tb(e.size.width, e.size.height),
        S = nb(e.size.width, e.size.height),
        w = Ky(e.size.width, e.size.height),
        T = iy * ib(S, e.size.width, e.size.height, w),
        E = cy;
      if (x && !S) {
        let t = $y(e.size.width, e.size.height, T, b);
        ((T = t.size), (E = t.y));
      }
      let ee = Ap.radius / (T * b),
        D = jy(Nv.slide),
        O = 1 - D,
        k = Nv.slide < 1 ? v() : null,
        A = e.size,
        te = k ? _t.lerp(k.tilt, ty, D) : ty,
        ne = ee,
        re = 1;
      if (k) {
        let e = (k.r / (A.height / 2)) * b,
          t = Ap.radius * Math.sqrt(1 + 1 / (e * e));
        ne = t * (ee / t) ** D;
        let n = Ap.radius / ne,
          r = n / Math.sqrt(1 - n * n) / e;
        re = _t.lerp(1, gy, D) / r;
      }
      let ie = k ? 1 - Zv(Nv.slide) : O;
      if (
        (Oy.copy(ry).applyAxisAngle(ky, uy * ie),
        k &&
          Nv.handed === null &&
          (Mp.hold = ny - Math.PI / 2 - _t.degToRad(ub) - Qv),
        Nv.wave < 1)
      ) {
        let e = -((k ? a(k) : Mm * (Sp.elapsed - 0)) + ny + uy),
          t = y();
        ((t && Nv.handed !== null) || (lb = e + Mp.turn),
          Lm(t ? lb - Mp.turn : e, zy.dashOnly, re));
      }
      (Cy.copy(Oy).multiplyScalar(Math.cos(te)).setY(Math.sin(te)),
        jp.tiltAxis.set(Oy.z, 0, -Oy.x).normalize(),
        wy.copy(Sy).addScaledVector(Cy, ne));
      let ae = ay;
      S ? (ae = S.x) : x ? (ae = sy) : A.height < 500 && (ae = Hy);
      let oe = oy;
      S ? (oe = S.y) : x ? (oe = E) : A.height < 500 && (oe = Uy);
      let se = _t.lerp(k ? (2 * (k.x - A.left)) / A.width - 1 : dy, ae, D),
        ce = _t.lerp(k ? 1 - (2 * (k.y - A.top)) / A.height : fy, oe, D),
        le,
        ue,
        de;
      (l.flyBlend < 1 && u
        ? ((l.flyBlend = Math.min(1, l.flyBlend + f / ly)),
          Ty.copy(l.flyPos),
          Ey.copy(l.flyQ),
          (le = Ay(l.flyBlend)),
          (ue = l.flyMove),
          (de = l.flyPlan),
          (l.flyPlan = !1))
        : ((le = Iy(l.k, l.leaving)),
          (ue = l.move),
          (de = l.plan),
          (l.plan = !1)),
        de
          ? P_(ue, Ty, Ey, wy, Sy, Ap.radius, ar.sim?.cameraBlocked ? My : null)
          : M_(ue, Ty, Ey, wy, Sy, !1),
        N_(le, Ty, Ey, wy, Sy, Ap.radius, ue, _.position, _.quaternion),
        k && _.rotateZ(-k.roll * O));
      let fe = A_(le),
        pe = 1e3,
        me = pe * _.aspect;
      (_.setViewOffset(me, pe, (-se * fe * me) / 2, (ce * fe * pe) / 2, me, pe),
        _.updateMatrixWorld(),
        Dy.copy(Sy).project(_));
      let he = Math.max(_.position.distanceTo(Sy), Ap.radius * 1.001);
      ((By.x = A.left + ((Dy.x + 1) / 2) * A.width),
        (By.y = A.top + ((1 - Dy.y) / 2) * A.height),
        (By.r = (Math.tan(Math.asin(Ap.radius / he)) / b) * (A.height / 2)));
    }),
    null
  );
}
var fb = (e, t) => [...e, ...Array.from({ length: t - e.length }, () => e[0])],
  pb = new et(),
  mb = class extends We {
    own;
    constructor(e, t, n) {
      if (e.length > n)
        throw Error(
          `PaddedSkeleton: ${e.length} bones can't be padded to ${n}`,
        );
      (super(fb(e, n), fb(t, n)), (this.own = e.length));
    }
    update() {
      let { bones: e, boneInverses: t, boneMatrices: n, boneTexture: r } = this;
      for (let r = 0; r < this.own; r++)
        pb.multiplyMatrices(e[r].matrixWorld, t[r]).toArray(n, r * 16);
      r && (r.needsUpdate = !0);
    }
  };
function hb(e) {
  let t = e.updateNodes,
    n;
  Dn(({ object: e }) => {
    let { skeleton: r } = e;
    r instanceof mb &&
      ((n ??= t.find((e) => e.property === `skeleton.boneMatrices`)?.node),
      n?.addUpdateRange(0, r.own * 16));
  });
}
var gb = new WeakMap();
function _b(e) {
  let t = gb.get(e);
  return (t || ((t = new mb(e.bones, e.boneInverses, 60)), gb.set(e, t)), t);
}
var vb = typeof navigator < `u` && /Firefox|Deno/.test(navigator.userAgent),
  yb = 30,
  bb = 0.6,
  xb = 0.1,
  Sb = Zt(
    Array.from({ length: 5 }, (e, t) => {
      let n = Math.sqrt((t + 0.5) / 5),
        r = t * 2.399963229728653;
      return B(n * Math.cos(r), n * Math.sin(r));
    }),
  ),
  Cb = [2, 2, -1, -1],
  wb = (e) => Math.max(0, e[2] - e[0]) * Math.max(0, e[3] - e[1]),
  Tb = (e, t) => {
    for (let n = e; n !== null; n = n.parent) {
      if (n.visible === !1) return !1;
      if (n === t) return !0;
    }
    return !1;
  },
  Eb = class e extends _n {
    static get type() {
      return `CasterRectShadowNode`;
    }
    static everyCaster = !1;
    rects;
    fadeStart = V(1).setGroup(Rn);
    tapReach = V(1 / 1024).setGroup(Rn);
    scale = V(1).setGroup(Rn);
    coord = null;
    term = null;
    boxes = [];
    boxCache = new WeakMap();
    boxFrame = 0;
    kFrame = -1;
    ku = 0;
    kv = 0;
    wrapped = new WeakMap();
    only;
    except;
    near;
    outer = null;
    synced = -1;
    plain;
    listed;
    fade;
    litName;
    found = [];
    foundWithout = null;
    foundAt = -1 / 0;
    list = [];
    pool = [];
    proxy = new bt();
    drawScene = null;
    constructor(e, t = {}) {
      (super(e, null),
        (this.only = t.only ?? null),
        (this.except = t.except ?? null),
        (this.near = t.near ?? null),
        this.near !== null && (this.near.outer = this),
        (this.plain = t.plain ?? !1),
        (this.listed = this.only !== null || this.except !== null),
        (this.fade = t.fade ?? 0),
        (this.litName = t.name ?? `pcfLit`),
        (this.rects = Array.from({ length: t.rects ?? 4 }, () =>
          V(new ft(...Cb)).setGroup(Rn),
        )),
        (this.proxy.matrixWorldAutoUpdate = !1));
    }
    setupRenderTarget(e, t) {
      let n = _n.prototype.setupRenderTarget.call(this, e, t);
      return (this.listed && (n.shadowMap.texture.format = wt), n);
    }
    getShadowMaterial() {
      let e = _n.prototype.getShadowMaterial.call(this),
        t = tn.prototype.setupPosition;
      return (
        e.setupPosition === t &&
          (e.setupPosition = function (e) {
            let n = t.call(this, e);
            return (e.object.isSkinnedMesh && hb(e), n);
          }),
        e
      );
    }
    getShadowRenderObjectFunction(e, t) {
      let n = super.getShadowRenderObjectFunction(e, t),
        r = this.wrapped.get(n);
      return (
        r ||
          ((r = (e, t, r, i, a, o, s, c, l) => {
            (e.castShadow === !0 && this.track(e),
              n(e, this.drawScene ?? t, r, i, a, o, s, c, l));
          }),
          this.wrapped.set(n, r)),
        r
      );
    }
    renderShadow(e) {
      ((this.boxes.length = 0),
        this.listed
          ? this.renderList(e)
          : (this.boxFrame++, _n.prototype.renderShadow.call(this, e)),
        this.updateRects());
    }
    sync(e) {
      e.frameId !== this.synced &&
        ((this.synced = e.frameId),
        this.boxFrame++,
        this.shadow.updateMatrices(this.light));
    }
    candidates(t, n) {
      let r = t.scene,
        i = this.except?.() ?? null;
      ((e.everyCaster ||
        i !== this.foundWithout ||
        t.frameId - this.foundAt >= yb) &&
        this.find(r, i, t.frameId),
        (n.length = 0));
      for (let e of this.found) Tb(e, r) && n.push(e);
      return n;
    }
    holds(e, t) {
      this.sync(t);
      let n = this.boxOf(e);
      if (n === null) return !1;
      let r = this.shadow.camera.right,
        i = Math.min(0.5, this.fade / r / 2);
      return n[0] >= i && n[1] >= i && n[2] <= 1 - i && n[3] <= 1 - i;
    }
    renderList(t) {
      let { shadow: n, shadowMap: r, light: i } = this,
        { renderer: a, scene: o } = t;
      this.sync(t);
      let s = this.list;
      s.length = 0;
      let c = (e) => {
        let t = this.boxOf(e);
        return t !== null && t[2] >= 0 && t[0] <= 1 && t[3] >= 0 && t[1] <= 1;
      };
      if (this.only === null) {
        let n = this.near;
        for (let r of this.candidates(t, this.pool))
          (e.everyCaster || (c(r) && !(n !== null && n.holds(r, t)))) &&
            s.push(r);
      } else {
        let e = this.only();
        e !== null && Tb(e, o) && s.push(e);
        let n = this.outer;
        if (n !== null)
          for (let e of n.candidates(t, this.pool)) c(e) && s.push(e);
      }
      if (s.length === 0 && !vb) return;
      r.setSize(n.mapSize.width, n.mapSize.height, r.depth);
      let l = this.proxy;
      ((l.children = s),
        (l.name = `Shadow Map [ ${i.name || `ID: ${i.id}`} ]`),
        (this.drawScene = o),
        a.render(l, n.camera),
        (this.drawScene = null));
    }
    find(e, t, n) {
      let r = this.found;
      r.length = 0;
      let i = (e) => {
        if (e === t) return;
        let n = e;
        if (e.castShadow === !0 && (n.isMesh || n.isLine || n.isPoints))
          r.push(e);
        else for (let t of e.children) i(t);
      };
      (i(e), (this.foundWithout = t), (this.foundAt = n));
    }
    grow(e, t, n, r, i) {
      let a = this.shadow.matrix.elements,
        o = a[0] * t + a[4] * n + a[8] * r + a[12],
        s = 1 - (a[1] * t + a[5] * n + a[9] * r + a[13]);
      ((e[0] = Math.min(e[0], o - i * this.ku)),
        (e[1] = Math.min(e[1], s - i * this.kv)),
        (e[2] = Math.max(e[2], o + i * this.ku)),
        (e[3] = Math.max(e[3], s + i * this.kv)));
    }
    boxOf(e) {
      let t = e,
        n = t.isSkinnedMesh && t.skeleton ? t.skeleton : e,
        r = this.boxCache.get(n);
      if (r !== void 0 && r.at === this.boxFrame) return r.none ? null : r.box;
      if (
        (r === void 0 &&
          ((r = { at: 0, none: !0, box: [1 / 0, 1 / 0, -1 / 0, -1 / 0] }),
          this.boxCache.set(n, r)),
        (r.at = this.boxFrame),
        this.kFrame !== this.boxFrame)
      ) {
        this.kFrame = this.boxFrame;
        let e = this.shadow.matrix.elements;
        ((this.ku = Math.hypot(e[0], e[4], e[8])),
          (this.kv = Math.hypot(e[1], e[5], e[9])));
      }
      let i = r.box;
      if (
        ((i[0] = 1 / 0),
        (i[1] = 1 / 0),
        (i[2] = -1 / 0),
        (i[3] = -1 / 0),
        n === e)
      ) {
        let t = e,
          n = null;
        if (t.isInstancedMesh)
          (t.boundingSphere === null && t.computeBoundingSphere(),
            (n = t.boundingSphere));
        else if (t.geometry) {
          let e = t.geometry;
          (e.boundingSphere === null && e.computeBoundingSphere(),
            (n = e.boundingSphere));
        }
        if (n) {
          let e = t.matrixWorld,
            r = n.center,
            a = e.elements,
            o = a[0] * r.x + a[4] * r.y + a[8] * r.z + a[12],
            s = a[1] * r.x + a[5] * r.y + a[9] * r.z + a[13],
            c = a[2] * r.x + a[6] * r.y + a[10] * r.z + a[14];
          this.grow(i, o, s, c, n.radius * e.getMaxScaleOnAxis() + xb);
        }
      } else {
        let { skeleton: e } = t,
          n = e instanceof mb ? e.own : e.bones.length;
        for (let t = 0; t < n; t++) {
          let n = e.bones[t].matrixWorld.elements;
          this.grow(i, n[12], n[13], n[14], bb);
        }
      }
      return ((r.none = i[0] > i[2]), r.none ? null : i);
    }
    track(e) {
      let t = this.boxOf(e);
      t !== null && !this.boxes.includes(t) && this.boxes.push(t);
    }
    updateRects() {
      let e = this.shadow,
        t = this.boxes;
      for (; t.length > this.rects.length;) {
        let e = 0,
          n = 1,
          r = 1 / 0;
        for (let i = 0; i < t.length; i++)
          for (let a = i + 1; a < t.length; a++) {
            let o = t[i],
              s = t[a],
              c =
                Math.max(0, Math.max(o[2], s[2]) - Math.min(o[0], s[0])) *
                  Math.max(0, Math.max(o[3], s[3]) - Math.min(o[1], s[1])) -
                wb(o) -
                wb(s);
            c < r && ((r = c), (e = i), (n = a));
          }
        let i = t[e],
          a = t[n];
        ((i[0] = Math.min(i[0], a[0])),
          (i[1] = Math.min(i[1], a[1])),
          (i[2] = Math.max(i[2], a[2])),
          (i[3] = Math.max(i[3], a[3])),
          t.splice(n, 1));
      }
      let n = e.matrix.elements,
        r = Math.hypot(n[0], n[4], n[8]),
        i = Math.hypot(n[1], n[5], n[9]),
        a = ((this.plain ? 0 : (e.radius ?? 1)) + 2) / e.mapSize.x,
        o = Math.abs(e.normalBias ?? 0),
        s = a + o * r,
        c = a + o * i,
        l = e.camera.right;
      ((this.tapReach.value = (e.radius ?? 1) / e.mapSize.x),
        this.near !== null &&
          (this.scale.value = this.near.shadow.camera.right / l),
        (this.fadeStart.value = Math.min(
          0.99,
          Math.max(0, 1 - this.fade / l),
        )));
      let u = this.listed;
      this.rects.forEach((e, n) => {
        let r = t[n];
        r
          ? u
            ? e.value.set(
                Math.max(0, r[0] - s),
                Math.max(0, r[1] - c),
                Math.min(1, r[2] + s),
                Math.min(1, r[3] + c),
              )
            : e.value.set(r[0] - s, r[1] - c, r[2] + s, r[3] + c)
          : e.value.set(Cb[0], Cb[1], Cb[2], Cb[3]);
      });
    }
    pcfTaps(e) {
      let { depthTexture: t, shadowCoord: n } = e,
        r = In(en.xy).mul(6.28318530718),
        i = Ft(r).mul(this.tapReach),
        a = Bt(r).mul(this.tapReach),
        o = Kt(i, a, a.negate(), i).toVar(),
        s = I(0).toVar();
      return (
        Kn(5, ({ i: e }) => {
          s.addAssign(Ht(t, n.xy.add(o.mul(Sb.element(e)))).compare(n.z));
        }),
        s.mul(1 / 5)
      );
    }
    setupShadowCoord(e, t) {
      let n = this.near?.coord ?? null;
      if (n !== null) return U(n.xy.sub(0.5).mul(this.scale).add(0.5), n.z);
      let r;
      if (this.listed) {
        let e = rn(this.light).mul(H(Ot, 1));
        r = U(e.x, e.y.oneMinus(), e.z);
      } else r = _n.prototype.setupShadowCoord.call(this, e, t);
      return ((this.coord = r), r);
    }
    setupShadow(e) {
      let t = _n.prototype.setupShadow.call(this, e);
      return this.listed && this.term !== null ? this.term : t;
    }
    band(e) {
      let t = z(cn(e.x.sub(0.5)), cn(e.y.sub(0.5))).mul(2);
      return L(this.fadeStart, I(1), t);
    }
    fadeOut(e, t) {
      let n = this.fade > 0 ? W(e, I(1), this.band(t)) : e,
        r = this.near;
      return r === null || r.coord === null ? n : W(I(1), n, r.band(r.coord));
    }
    setupShadowFilter(e, t) {
      let n = t.filterFn;
      this.plain ? (n = Fn) : this.listed && (n = (e) => this.pcfTaps(e));
      let r = { ...t, filterFn: n };
      if (vb) {
        let t = _n.prototype.setupShadowFilter.call(this, e, r);
        return ((this.term = this.fadeOut(t, r.shadowCoord)), this.term);
      }
      let { depthTexture: i, shadowCoord: a, shadow: o, depthLayer: s } = r,
        c = (e) =>
          a.x
            .greaterThanEqual(e.x)
            .and(a.x.lessThanEqual(e.z))
            .and(a.y.greaterThanEqual(e.y))
            .and(a.y.lessThanEqual(e.w)),
        l = c(this.rects[0]);
      for (let e = 1; e < this.rects.length; e++) l = l.or(c(this.rects[e]));
      let u = this.listed
        ? l.and(a.z.lessThanEqual(1))
        : l
            .and(a.x.greaterThanEqual(0))
            .and(a.x.lessThanEqual(1))
            .and(a.y.greaterThanEqual(0))
            .and(a.y.lessThanEqual(1))
            .and(a.z.lessThanEqual(1));
      return (
        (this.term = Lt(() => {
          let e = I(1).toVar(this.litName);
          return (
            R(u, () => {
              let t = n({
                depthTexture: i,
                shadowCoord: a,
                shadow: o,
                depthLayer: s,
              });
              e.assign(this.fadeOut(t, a));
            }),
            e
          );
        })()),
        this.term
      );
    }
  },
  Db =
    typeof window < `u` &&
    (new URLSearchParams(window.location.search).get(`warmup`) === `false` || new URLSearchParams(window.location.search).get(`webgl`) === `true`),
  Ob = [],
  kb = !1,
  Ab = null,
  jb = 3e3;
function Mb(e) {
  return new Promise((t) => {
    let n = { task: e, done: t };
    (Ob.push(n),
      window.setTimeout(() => {
        let e = Ob.indexOf(n);
        Ab || e < 0 || (Ob.splice(e, 1), t());
      }, jb));
  });
}
var Nb = !1,
  Pb = !1,
  Fb = !0,
  Ib = 0,
  Lb = 3,
  Rb = !1;
typeof window < `u` &&
  !Db &&
  (window.addEventListener(`skate-level-ready`, () => zb(), { once: !0 }),
  window.addEventListener(`skate-loader-done`, () => {
    Pb = !0;
    for (let { stage: e, done: t } of Gb.splice(0))
      Vb(e)
        .then(t, t)
        .catch(() => {});
  }),
  window.addEventListener(`skate-loading`, (e) => {
    Fb = e.detail.active;
  }));
function zb() {
  Nb ||
    Pb ||
    ((Nb = !0), window.dispatchEvent(new CustomEvent(`skate-shaders-pending`)));
}
function Bb() {
  if (
    ((Ib = Fb || Ru() > 0 || Gb.length > 0 || Kb.length > 0 ? 0 : Ib + 1),
    !(Ib < Lb))
  ) {
    if (!Rb && qb) {
      if (((Rb = !0), Wb())) {
        ((Yb = !0), (Ib = 0));
        return;
      }
      (Mb(ex).catch(() => {}), Mb(rx).catch(() => {}));
    } else
      ((Nb = !1), window.dispatchEvent(new CustomEvent(`skate-shaders-ready`)));
  }
}
function Vb(e) {
  return Db
    ? Promise.resolve()
    : (zb(),
      Wb()
        ? new Promise((t) => Gb.push({ stage: e, done: t }))
        : Mb((t) =>
            $b(
              t,
              e.objects.filter((e) => ox(e, t.scene)),
              e,
            ),
          ));
}
function Hb(e) {
  let t = (0, K.useMemo)(() => ({ current: !1 }), []);
  return (
    (0, K.useEffect)(() => {
      let n = () => {
        t.current = !0;
      };
      Vb({ objects: e }).then(n).catch(n);
    }, []),
    t
  );
}
function Ub(e) {
  if (Db) return;
  ((Ab = e), ix(e.renderer), e.renderer);
  for (let e of tx.splice(0)) e();
  if (Kb.length > 0 && Ru() === 0) for (let { done: e } of Kb.splice(0)) e();
  if (kb) return;
  let t = Ob.shift();
  t
    ? ((kb = !0),
      t
        .task(e)
        .catch((e) => {
          console.warn(
            `[shaders] compile failed, it compiles on first draw:`,
            e,
          );
        })
        .then(() => {
          ((kb = !1), t.done());
        })
        .catch(() => {}))
    : Nb && Bb();
}
var Wb = () => !Db && !Pb && Lu(),
  Gb = [],
  Kb = [],
  qb = !1;
typeof window < `u` &&
  window.addEventListener(`skate-level-ready`, () => (qb = !0), { once: !0 });
function Jb(e) {
  let t = [...e].map((e) => sx(e));
  return () => {
    for (let e of t) e();
  };
}
var Yb = !1,
  Xb = -1;
function Zb(e) {
  if (!Wb()) {
    for (let { stage: e, done: t } of Gb.splice(0))
      Vb(e)
        .then(t, t)
        .catch(() => {});
    return null;
  }
  let t = 0;
  e.traverseVisible(() => t++);
  let n = qb && t !== Xb;
  if (!Yb && Gb.length === 0 && !n) return null;
  Yb = !1;
  let r = new Set(),
    i = [];
  for (let t = 0; t < Gb.length;) {
    let n = Gb[t],
      a = n.stage.objects.filter((t) => ox(t, e));
    if (a.length === 0) (Gb.splice(t, 1), n.done());
    else if (a.some((e) => r.has(e))) t++;
    else {
      for (let e of a) r.add(e);
      (i.push(n), Gb.splice(t, 1));
    }
  }
  let a = i.map(({ stage: e }) => {
      let t = ax(e.objects);
      if (e.show) e.show();
      else for (let t of e.objects) t.visible = !0;
      return t;
    }),
    o = qb ? sx(e) : Jb(r);
  return (
    (Eb.everyCaster = !0),
    (Xb = -1),
    () => {
      ((Eb.everyCaster = !1), o());
      for (let e = a.length - 1; e >= 0; e--) a[e]();
      for (let e of i) Kb.push(e);
      let t = 0;
      (e.traverseVisible(() => t++), (Xb = t));
    }
  );
}
var Qb = null;
async function $b(e, t, n) {
  let { renderer: r, scenePass: i, scene: a } = e,
    o = r.getRenderTarget(),
    s = r.getMRT();
  Qb = { target: i.renderTarget, mrt: i.getMRT() };
  try {
    for (let e of t) {
      let t = ax(n?.objects ?? []),
        o = Promise.resolve();
      try {
        if (n?.show) n.show();
        else for (let e of n?.objects ?? []) e.visible = !0;
        let t = sx(e);
        try {
          (r.setRenderTarget(i.renderTarget),
            r.setMRT(i.getMRT()),
            ob(() => {
              o = r.compileAsync(e, i.camera, a);
            }));
        } finally {
          t();
        }
      } finally {
        t();
      }
      await o;
    }
  } finally {
    ((Qb = null), r.setRenderTarget(o), r.setMRT(s));
  }
}
async function ex(e) {
  (performance.now(), cx(e.renderer), await $b(e, [e.scene]));
}
var tx = [],
  nx = () => new Promise((e) => tx.push(e));
async function rx({ scene: e }) {
  Eb.everyCaster = !0;
  let t = [];
  e.traverseVisible((e) => {
    e.castShadow && e.frustumCulled && ((e.frustumCulled = !1), t.push(e));
  });
  try {
    await nx();
  } finally {
    Eb.everyCaster = !1;
    for (let e of t) e.frustumCulled = !0;
  }
}
function ix(e) {
  let t = e;
  if (t.__warmupGuard) return;
  t.__warmupGuard = !0;
  let n = t.render,
    r = 0;
  t.render = function (...e) {
    let t = r === 0 ? Qb : null,
      i = this.getRenderTarget(),
      a = this.getMRT(),
      o = t !== null && i !== null && i === t.target,
      s = t !== null && a !== null && a === t.mrt;
    (o && this.setRenderTarget(null), s && this.setMRT(null), r++);
    try {
      return n.apply(this, e);
    } finally {
      (r--, o && this.setRenderTarget(i), s && this.setMRT(a));
    }
  };
}
function ax(e) {
  let t = e.map((e) => ({
    o: e,
    visible: e.visible,
    material: e.material,
    geometry: e.geometry,
  }));
  return () => {
    for (let e of t) {
      let t = e.o;
      ((e.o.visible = e.visible),
        e.material !== void 0 && (t.material = e.material),
        e.geometry !== void 0 && (t.geometry = e.geometry));
    }
  };
}
function ox(e, t) {
  for (let n = e; n; n = n.parent) if (n === t) return !0;
  return !1;
}
function sx(e) {
  e.updateMatrixWorld();
  let t = [];
  return (
    e.traverseVisible((e) => {
      e.frustumCulled && ((e.frustumCulled = !1), t.push(e));
    }),
    () => {
      for (let e of t) e.frustumCulled = !0;
    }
  );
}
var cx = (e) => e._pipelines?.caches?.size ?? 0;
function lx(e) {
  let t = e.onUpdate;
  e.onUpdate = (n) => {
    (t?.call(e, n), (e.onUpdate = t ?? null));
    let r = e.image;
    r && r.data && (r.data = null);
  };
}
var ux = new URL(`stills-DZ_Ts7dh.bin`, import.meta.url).href,
  dx = {
    width: 256,
    height: 512,
    spread: 0.3,
    mean: {
      bricks: 0.5,
      wavycheck: 0.5,
      scurve: 0.4966895153737545,
      diagonal: 0.3112967779684546,
    },
  },
  fx = dx.width,
  px = dx.height,
  mx = dx.spread,
  hx = dx.mean,
  gx = fx * px,
  _x = new Xe(new Uint8Array(gx * 4), fx, px, A, N);
((_x.name = `pattern-sdf`),
  (_x.colorSpace = ``),
  (_x.wrapS = Ee),
  (_x.wrapT = Ee),
  (_x.magFilter = Ce),
  (_x.minFilter = Ce),
  (_x.generateMipmaps = !1),
  (_x.needsUpdate = !0));
var vx = () => _x;
async function yx() {
  let e = await fetch(ux);
  if (!e.ok || !e.body) throw Error(`${e.status}`);
  let t = new Uint8Array(
    await new Response(
      e.body.pipeThrough(new DecompressionStream(`gzip`)),
    ).arrayBuffer(),
  );
  if (t.length !== gx * 4) throw Error(`stills.bin is ${t.length} bytes`);
  let n = _x.image.data;
  for (let e = 0; e < 4; e++) {
    let r = e * gx;
    for (let i = 0; i < gx; i++) n[i * 4 + e] = t[r + i];
  }
  ((_x.needsUpdate = !0), lx(_x));
}
var bx =
    typeof location > `u`
      ? Promise.resolve(!1)
      : yx()
          .then(() => !0)
          .catch(
            (e) => (
              console.warn(
                `[patterns] the stills' field didn't load: the S-curves and the ticker's tiles show their background`,
                e,
              ),
              !1
            ),
          ),
  xx = Math.PI * 2,
  Sx = (e, t) => e.sub(Ut(e.div(t)).mul(t)),
  Cx = (e, t) => G(e.div(t).add(0.5), 0, 1),
  wx = (e, t, n, r) => {
    let i = P(Sx(e, 2).greaterThan(0.5), I(Zo.amp), I(-Zo.amp)).mul(
        Ft(n.mul(xx)),
      ),
      a = r.add(1).mul(0.5),
      o = Sx(t.y.sub(i).sub(a).add(1), 2).sub(1);
    return Mt(a.sub(cn(o)), Mt(t.x.sub(e), e.add(1).add(r).sub(t.x)));
  },
  Tx = (e, t, n) => {
    let r = Ut(e.x);
    return Cx(
      z(wx(r, e, t, n), z(wx(r.sub(1), e, t, n), wx(r.add(1), e, t, n))),
      n,
    );
  },
  Ex = (e, t, n) => {
    let r = $o.amp,
      i = $o.period * $o.h,
      a = e.y.div(i).mul(xx).add(t.mul(xx)).add($o.phase0),
      o = e.x.sub(Bt(a).mul(r)),
      s = Ut(o),
      c = Ft(a).mul((r * xx) / i),
      l = Mt(o.sub(s), s.add(1).sub(o)).div(zt(c.mul(c).add(1))),
      u = e.y.sub($o.rowOff),
      d = Ut(u.div($o.h)),
      f = Mt(u.sub(d.mul($o.h)), d.add(1).mul($o.h).sub(u)),
      p = P(Sx(s, 2).lessThan(0.5), I(1), I(-1)).mul(G(l.mul(2).div(n), 0, 1)),
      m = P(Sx(d, 2).lessThan(0.5), I(1), I(-1)).mul(G(f.mul(2).div(n), 0, 1));
    return I(0.5).sub(p.mul(m).mul(0.5));
  },
  Dx = (e, t, n, r, i, a, o, s) => {
    let { gW: c } = Qo,
      l = s.mul(0.75),
      u = e.x.sub(t),
      d = e.y.sub(n),
      f = Mt(Mt(u.add(l), l.add(1).sub(u)), Mt(d.add(l), r.add(l).sub(d))),
      p = Sx(
        Sx(
          u
            .sub(i.mul(d))
            .sub(1 - c)
            .sub(Sx(o.mul(a), a)),
          a,
        )
          .sub(c / 2)
          .add(a.mul(0.5)),
        a,
      ).sub(a.mul(0.5)),
      m = I(c / 2)
        .sub(cn(p))
        .div(zt(i.mul(i).add(1)));
    return Cx(Mt(m, f), s);
  },
  Ox = Qo.gW / Qo.PT,
  kx = (e, t, n) => {
    let { Ht: r, Hs: i } = Qo,
      a = r + i,
      o = [I(r), I(Qo.kT), I(Qo.PT)],
      s = [I(i), I(Qo.kS), I(Qo.PS)],
      c = Ut(e.y.div(a)).mul(a),
      l = e.y.sub(c).lessThan(r),
      u = Ut(e.x),
      d = [0, 1, 2].map((e) => P(l, o[e], s[e])),
      f = [0, 1, 2].map((e) => P(l, s[e], o[e])),
      p = P(l, c, c.add(r)).toVar(),
      m = [
        [p, d],
        [P(l, c.sub(i), c), f],
        [P(l, c.add(r), c.add(a)), f],
      ],
      h = Dx(e, u, p, d[0], d[1], d[2], t, n).toVar(),
      g = e.x.sub(u),
      _ = e.y.sub(p),
      v = n.mul(1.25);
    return (
      R(
        g
          .lessThan(v)
          .or(g.greaterThan(I(1).sub(v)))
          .or(_.lessThan(v))
          .or(_.greaterThan(d[0].sub(v))),
        () => {
          for (let r = -1; r <= 1; r++) {
            let i = u.add(r);
            m.forEach(([a, [o, s, c]], l) => {
              (r !== 0 || l !== 0) &&
                h.assign(z(h, Dx(e, i, a, o, s, c, t, n)));
            });
          }
        },
      ),
      h
    );
  },
  Ax = (e) => Ht(vx(), e).level(I(0)),
  jx = (e) => e.mul(2).sub(1).mul(mx),
  Mx = es.scurve,
  Nx = (e, t, n) =>
    Cx(
      jx(
        Ax(B(e.x.div(Mx.tileCols), e.y.div(Mx.tileRows).sub(t)))[
          `rgba`[Mx.channel]
        ],
      ),
      n,
    ),
  Px = [0, 0, 0, 0];
for (let e of Yo) Px[es[e].channel] = hx[e];
var Fx = (e, t, n) => {
  if (e === 0 || t === 0) return 0.5 - n;
  let r = Math.hypot(e, t);
  ((e = Math.abs(e / r)), (t = Math.abs(t / r)), e < t && ([e, t] = [t, e]));
  let i = (0.5 * t) / e;
  return n < i
    ? 0.5 * (e + t) - Math.sqrt(2 * e * t * n)
    : n < 1 - i
      ? (0.5 - n) * e
      : -0.5 * (e + t) + Math.sqrt(2 * e * t * (1 - n));
};
function Ix(e, t, n, r) {
  let i = new Float32Array(t * n).fill(1 / 0),
    a = Math.SQRT2,
    o = 0,
    s = (r, i) => (
      (r = r < 0 ? 0 : r >= t ? t - 1 : r),
      (i = i < 0 ? 0 : i >= n ? n - 1 : i),
      e[i * t + r] / 255
    ),
    c = (e, a) => {
      o++;
      let s = Math.max(0, Math.floor(e - r)),
        c = Math.min(t - 1, Math.ceil(e + r)),
        l = Math.max(0, Math.floor(a - r)),
        u = Math.min(n - 1, Math.ceil(a + r));
      for (let n = l; n <= u; n++) {
        let r = n + 0.5 - a,
          o = r * r,
          l = n * t + s;
        for (let t = s; t <= c; t++, l++) {
          let n = t + 0.5 - e,
            r = n * n + o;
          r < i[l] && (i[l] = r);
        }
      }
    };
  for (let r = 0; r < n; r++)
    for (let i = 0; i < t; i++) {
      let o = e[r * t + i] / 255;
      if (o === 0 || o === 1) {
        let e = 1 - o;
        (i > 0 && s(i - 1, r) === e && c(i, r + 0.5),
          i < t - 1 && s(i + 1, r) === e && c(i + 1, r + 0.5),
          r > 0 && s(i, r - 1) === e && c(i + 0.5, r),
          r < n - 1 && s(i, r + 1) === e && c(i + 0.5, r + 1));
        continue;
      }
      let l =
          -s(i - 1, r - 1) -
          a * s(i - 1, r) -
          s(i - 1, r + 1) +
          s(i + 1, r - 1) +
          a * s(i + 1, r) +
          s(i + 1, r + 1),
        u =
          -s(i - 1, r - 1) -
          a * s(i, r - 1) -
          s(i + 1, r - 1) +
          s(i - 1, r + 1) +
          a * s(i, r + 1) +
          s(i + 1, r + 1),
        d = Math.hypot(l, u);
      if (d === 0) {
        c(i + 0.5, r + 0.5);
        continue;
      }
      let f = Fx(l, u, o);
      c(i + 0.5 + (f * l) / d, r + 0.5 + (f * u) / d);
    }
  return { squared: i, seeds: o };
}
function Lx(e, t, n, { spread: r, bits: i }) {
  let { squared: a, seeds: o } = Ix(e, t, n, r + 1),
    s = 2 ** (8 - i),
    c = new Uint8Array(t * n);
  for (let t = 0; t < c.length; t++) {
    let n = Math.min(Math.sqrt(a[t]), r),
      i = 0.5 + (e[t] > 127 ? n : -n) / (2 * r),
      o = Math.round((i * 255) / s) * s;
    c[t] = o < 0 ? 0 : o > 255 ? 255 : o;
  }
  return { sdf: c, seeds: o };
}
var Rx = { soft: 0.044, puff: 0.46, track: -0.03 },
  zx = [`#FB6B58`, `#2B0037`],
  Bx = [`#CAE5D7`, `#003E2D`],
  Vx = [`#C288F7`, `#2B0037`],
  Hx = [`#DCCBF5`, `#F55706`],
  Ux = [`#F4E9C2`, `#4F6BE0`],
  Wx = {
    chef: Vx,
    skater: zx,
    lifeguard: Ux,
    builder: Bx,
    merch: Hx,
    "server guy": [`#BA496F`, `#000000`],
  };
function Gx(e) {
  let t = (t) => {
    let n = Number.parseInt(e.slice(t, t + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(1) + 0.7152 * t(3) + 0.0722 * t(5);
}
var Kx = (e) => (Gx(e[1]) <= Gx(e[0]) ? e[1] : e[0]),
  qx = /\{\/?(\w+)(?:=[^}]*)?\}/g,
  Jx = (e) => e.replace(qx, ``),
  Yx =
    /\{(pop|pulse|b|wave|bounce|shake|quake|grow|swing|big)(?:=[^}]*)?\}(.*?)\{\/\1\}([!?]?)/g;
function Xx(e) {
  let t = [...e.matchAll(Yx)].map((e) => ({
      tag: e[1],
      words: (Jx(e[2]).trim() + e[3]).replace(/[.,;:\u2026]+$/, ``),
    })),
    n =
      t.find((e) => e.tag === `pop`) ??
      t.find((e) => e.tag === `pulse`) ??
      t.find((e) => e.words.endsWith(`!`)) ??
      t[0];
  if (n?.words) return n.words;
  let r = Jx(e)
    .trim()
    .replace(/[.,;:\u2026]+$/, ``);
  return r.length <= 18 ? r : null;
}
var Zx = {
    wide: { w: 0.94, h: 0.58, y: 0.46 },
    tall: { w: 1.02, h: 0.408, y: 0.5 },
  },
  Qx = (e, t) => (e < t ? Zx.tall : Zx.wide),
  $x = 0.84,
  eS = 0.73,
  tS = null;
function nS(e, t) {
  if (!tS) {
    let e = document.createElement(`canvas`);
    ((e.width = 1), (e.height = 1), (tS = e.getContext(`2d`)));
  }
  if (!tS) return !1;
  let n = (n) => (
    (tS.font = `${e} 100px ${t}, ${n}`),
    tS.measureText(`WELCOME 0123`).width
  );
  return n(`monospace`) === n(`serif`);
}
var rS = null,
  iS = new Map(),
  aS = `"ShopifyInter"`,
  oS = `750 100px ${aS}`;
function sS(e) {
  let t = iS.get(e);
  if (t !== void 0) return t;
  if (
    (rS ||
      ((rS = document.createElement(`canvas`).getContext(`2d`)),
      rS && (rS.font = oS)),
    !rS)
  )
    return e.length * 0.6;
  let n = ((e) => (rS.measureText(e).width * Rc) / 100 + e.length * Rx.track)(
    e,
  );
  return (nS(750, aS) && iS.set(e, n), n);
}
function cS(e, t, n, r = Qx(t, n)) {
  let i = e.split(/\s+/).filter(Boolean),
    a = { lines: [e], px: 0 },
    o = (e) => {
      let i = Math.max(...e.map(sS)),
        o = e.length > 1 ? e.length * $x : eS,
        s = Math.min((t * r.w) / i, (n * r.h) / o);
      s > a.px && (a = { lines: e, px: s });
    };
  o([i.join(` `)]);
  for (let e = 1; e < i.length; e++) {
    o([i.slice(0, e).join(` `), i.slice(e).join(` `)]);
    for (let t = e + 1; t < i.length; t++)
      o([
        i.slice(0, e).join(` `),
        i.slice(e, t).join(` `),
        i.slice(t).join(` `),
      ]);
  }
  return a;
}
var lS = new URL(`IBMPlexMono-Medium-CpMRbvtz.woff2`, import.meta.url).href,
  uS = `IBM Plex Mono`,
  dS = -0.04,
  fS = 3e3,
  pS = null;
function mS() {
  return typeof document > `u` || !document.fonts || typeof FontFace > `u`
    ? Promise.resolve()
    : ((pS ??= (async () => {
        let e = 0,
          t = new Promise((t) => {
            e = window.setTimeout(t, fS);
          }),
          n = async () => {
            let e = new FontFace(uS, `url(${lS})`, { weight: `500` });
            (await e.load(), document.fonts.add(e));
          };
        try {
          await Promise.race([n().catch(() => void 0), t]);
        } finally {
          window.clearTimeout(e);
        }
      })()),
      pS);
}
var hS = 140,
  gS = 70,
  _S = 50,
  vS = 45,
  yS = 35,
  bS = 27,
  xS = 0.55,
  SS = 0.55,
  CS = 2,
  wS = 9198 / 124.5,
  TS = 700,
  ES = 0.36,
  DS = vS * 1.4,
  OS = 10,
  kS = `0123456789$,.KMBT—`,
  AS = kS.indexOf(`—`),
  jS = 12,
  MS = [
    [{ label: `PEAK SALES PER MINUTE`, widest: `$0,000,000` }],
    [{ label: `ORDERS PER MINUTE`, widest: `000,000` }],
  ],
  NS = MS.map((e) => +(e.length > 1)),
  PS = 3,
  FS = 24,
  IS = 116,
  LS = 276,
  RS = 3,
  zS = { paper: `#F7F7F5`, black: `#0A0A0A` },
  Y = {
    labelX: [0, 0, 0, 0],
    labelW: [0, 0, 0, 0],
    slot: [0, 0, 0, 0],
    cell: [],
    step: 1,
    bagX: 0,
    tw: 4,
    th: 4,
  },
  BS = null,
  VS = -1e9,
  HS = V(0),
  US = 0,
  WS = Array.from({ length: 4 }, () => new ft(VS, 1, 0, 0)),
  GS = Array.from({ length: 40 }, () => new ft(1e5, AS, AS, 0)),
  KS = om(WS),
  qS = om(GS);
Op((e) => {
  for (let t of WS) t.x !== VS && (t.x -= e);
  cm(KS);
});
var JS = [``, ``, ``, ``];
async function YS(e, t) {
  await mS();
  let n = document.createElement(`canvas`).getContext(`2d`);
  n.font = `${TS} 100px ${e}`;
  let r = n.measureText(`H`).actualBoundingBoxAscent / 100 || 0.727,
    i = (t) => `${TS} ${(t / r) * PS}px ${e}`,
    a = `"${uS}", ${e}`;
  n.font = `500 100px ${a}`;
  let o = n.measureText(`8`).actualBoundingBoxAscent / 100 || 0.698,
    s = (e) => `500 ${(e / o) * PS}px ${a}`,
    c = (e, t) => ((n.font = i(t)), n.measureText(e).width / PS),
    l = (e, t) => ((n.font = s(t)), n.measureText(e).width / PS),
    u = (vS / o) * dS,
    d = Math.max(...[...`0123456789`].map((e) => l(e, vS))),
    f = [...kS].map((e) => l(e, vS));
  ((Y.cell = f.map((e, t) => {
    let n = kS[t];
    return n === `,` || n === `.`
      ? Math.max(4, e * 0.58)
      : Math.max(4, (t < 10 ? d : e) + u);
  })),
    (Y.step = Math.max(...Y.cell, d) + jS),
    (Y.bagX = jS + 18 * Y.step),
    MS.forEach((e, t) =>
      e.forEach((e, n) => {
        let r = t * 2 + n;
        ((Y.labelW[r] = c(e.label, _S)),
          (Y.labelX[r] = n ? Y.labelX[r - 1] + Y.labelW[r - 1] + 54 : jS),
          (Y.slot[r] = $S(e.widest).w));
      }),
    ));
  let p = Math.max(Y.labelX[1] + Y.labelW[1], Y.labelX[3] + Y.labelW[3]) + jS;
  ((Y.tw = Math.ceil((Math.max(p, Y.bagX + wS + jS) * PS) / 4) * 4),
    (Y.th = LS * RS));
  let m = document.createElement(`canvas`);
  [m.width, m.height] = [Y.tw, Y.th];
  let h = m.getContext(`2d`, { willReadFrequently: !0 });
  h.fillStyle = `#fff`;
  let g = (e, t) => e * LS + (gS + t / 2 - FS) * PS;
  ((h.font = i(_S)),
    MS.forEach((e, t) =>
      e.forEach((e, n) =>
        h.fillText(e.label, Y.labelX[t * 2 + n] * PS, g(t, _S)),
      ),
    ),
    (h.font = s(vS)),
    [...kS].forEach((e, t) => {
      let n = (Y.cell[t] - f[t]) / 2;
      h.fillText(e, (ZS(t) + n) * PS, g(2, vS));
    }));
  let _ = new Image();
  ((_.src = eg),
    await _.decode().then(
      () => h.drawImage(_, Y.bagX * PS, 564, wS * PS, 252),
      () => void 0,
    ));
  let v = await t(h, Y.tw, Y.th),
    y = new Uint8Array(v.length);
  for (let e = 0; e < v.length; e++)
    y[e] = Math.round(Math.min(Math.max(0.5 + v[e] / 16, 0), 1) * 255);
  let b = new Xe(y, Y.tw, Y.th, wt, N);
  ((b.colorSpace = ``),
    (b.unpackAlignment = 1),
    (b.generateMipmaps = !0),
    (b.minFilter = ie),
    (b.magFilter = Ce),
    (b.anisotropy = 4),
    (b.needsUpdate = !0),
    lx(b),
    (BS = b),
    (US = 0),
    (HS.value = 0));
  for (let e = 0; e < 4; e++) nC(e, ``, VS, !1);
}
var XS = () => BS,
  ZS = (e) => jS + e * Y.step,
  QS = (e) => {
    let t = kS.indexOf(e);
    return t < 0 ? AS : t;
  };
function $S(e) {
  let t = [],
    n = 0;
  for (let r of e) (t.push(n), (n += Y.cell[QS(r)] ?? 0));
  return { edge: t, w: n };
}
var eC = (e) => e.replace(/\d/g, `0`),
  tC = (e) => Number(e.replace(/[^\d.]/g, ``));
function nC(e, t, n, r) {
  let i = JS[e],
    a = r ? t : ``,
    o = r && i !== `` && eC(i) === eC(a),
    { edge: s, w: c } = $S(a || `—`);
  for (let t = 0; t < OS; t++) {
    let n = t < a.length ? QS(a[t]) : AS,
      r = o && t < i.length ? QS(i[t]) : n;
    GS[e * OS + t].set(t < a.length ? s[t] : 1e5, n, r, 0);
  }
  let l = tC(a) < tC(i) ? -1 : 1;
  (WS[e].set(o ? Dp(n) : VS, l, +!!r, r ? Math.min(c, Y.slot[e]) : 0),
    (JS[e] = a),
    cm(KS),
    cm(qS));
}
var rC = (e) => Math.round(e).toLocaleString(`en-US`),
  iC = new Intl.NumberFormat(`en-US`, {
    notation: `compact`,
    maximumFractionDigits: 1,
  }),
  aC = (e) => (e == null ? `` : `$${rC(e)}`),
  oC = (e) => (e == null ? `` : `$${iC.format(e)}`);
function sC(e) {
  let t = HS.value;
  if (t === US) return;
  let n = Math.min(e, 0.1) / (US > t ? 0.45 : 0.3);
  HS.value = US > t ? Math.min(US, t + n) : Math.max(US, t - n);
}
function cC(e, t) {
  if (!BS) return;
  let n = e.sales,
    r = n.gmv1m != null,
    i = n.orders1m != null;
  US = r || i ? 1 : 0;
  let a = aC(n.gmv1m);
  [
    [[a.length > OS ? oC(n.gmv1m) : a, r]],
    [[i ? rC(n.orders1m) : ``, i]],
  ].forEach((e, n) =>
    e.forEach(([e, r], i) => {
      let a = n * 2 + i;
      (e !== JS[a] || WS[a].z > 0.5 !== r) && nC(a, e, t, r);
    }),
  );
}
var lC = (e) => {
  let t = parseInt(e.slice(1), 16),
    n = (e) => {
      let t = e / 255;
      return t <= 0.04045 ? t / 12.92 : ((t + 0.055) / 1.055) ** 2.4;
    };
  return U(n((t >> 16) & 255), n((t >> 8) & 255), n(t & 255));
};
function uC(e, t, n, r, i, a, o, s, c, l) {
  let u = P(o, xn(2), xn(0)),
    d = KS.element(u),
    f = KS.element(u.add(xn(1))),
    [p, m, h, g] = Y.labelW.map((e) => I(e)),
    _ = P(o, h, p),
    v = P(o, g, m),
    y = c.mul(wS),
    b = _.add(d.w).add(70).add(y),
    x = P(o, I(NS[1]), I(NS[0])),
    S = x.add(1),
    C = b.add(v.add(f.w).add(70).add(y).mul(x)),
    w = c.add(3).mul(S),
    T = C.add(w.mul(bS)),
    E = a.mul(hS),
    ee = z(
      Ut(
        I(l * hS)
          .div(T)
          .add(0.5),
      ),
      1,
    ),
    D = E.div(ee),
    O = fn(t).mul(E),
    k = Ut(fn(t).mul(ee)),
    A = z(D, C.add(w.mul(bS * xS))),
    te = A.sub(C),
    ne = c.add(CS).mul(S),
    re = Mt(I(bS * 1.15), te.div(ne.div(SS).add(S))),
    ie = te.sub(re.mul(S)).div(ne),
    ae = O.sub(k.mul(D)).div(D).mul(A).toVar(`ribbonX`),
    oe = r.mul(hS),
    se = oe.toVar(`ribbonY`),
    ce = n.mul(E.div(D).mul(A)),
    le = i.mul(hS),
    ue = (e, t, n) =>
      G(e.div(z($t(ce.mul(t).add(le.mul(n))), 1e-6)).add(0.5), 0, 1),
    de = b.add(re).add(ie.mul(c.add(CS))),
    fe = ae.greaterThanEqual(de).and(x.greaterThan(0.5)),
    pe = ae.sub(P(fe, de, I(0))).toVar(`ribbonU`),
    me = u.add(P(fe, xn(1), xn(0))),
    he = KS.element(me),
    ge = I(1).sub(I(1).sub(HS).pow(3)),
    _e = I(hS * 0.5)
      .mul(ge)
      .mul(he.z),
    ve = G(
      _e
        .sub(cn(oe.sub(gS)))
        .div(z($t(i.mul(hS)), 1e-6))
        .add(0.5),
      0,
      1,
    ),
    ye = P(fe, v, _),
    [be, xe, Se, Ce] = Y.labelX.map((e) => I(e)),
    we = P(o, P(fe, Ce, Se), P(fe, xe, be)),
    j = ie.mul(CS / 2),
    Te = pe
      .greaterThanEqual(j.sub(bS / 2))
      .and(pe.lessThan(j.add(ye).add(bS / 2))),
    Ee = j.add(ye).add(re),
    De = Ee.add(he.w).add(70),
    Oe = B(pe.sub(G(pe, Ee.add(50), De.sub(50))), se.sub(70)),
    ke = z($t(Oe), 1e-4),
    Ae = ue(I(50).sub(ke), Oe.x.div(ke), Oe.y.div(ke)),
    je = De.add(ie),
    Me = pe.greaterThanEqual(je).and(pe.lessThan(je.add(y))),
    Ne = pe.sub(Ee).sub(yS),
    Pe = me.mul(xn(OS)),
    Fe = xn(0);
  for (let e = 1 << Math.floor(Math.log2(9)); e >= 1; e >>= 1) {
    let t = Fe.add(xn(e)),
      n = t.lessThan(xn(OS)),
      r = qS.element(Pe.add(P(n, t, xn(9)))).x;
    Fe = P(n.and(Ne.greaterThanEqual(r)), t, Fe);
  }
  let Ie = qS.element(Pe.add(Fe)),
    Le = Ne.greaterThanEqual(0).and(Ne.lessThan(he.w)),
    Re = G(Cp.sub(he.x).sub(I(Fe).mul(0.03)).div(ES), 0, 1),
    ze = P(
      Re.lessThan(0.5),
      Re.mul(Re).mul(Re).mul(4),
      I(1).sub(I(2).sub(Re.mul(2)).pow(3).div(2)),
    ),
    Be = Ie.y.notEqual(Ie.z).and(Re.lessThan(1)),
    Ve = P(Be, he.y.mul(I(1).sub(ze)).mul(DS), 0),
    He = he.y.mul(ze).mul(-62.99999999999999),
    Ue = Be.and(cn(se.sub(He).sub(gS)).lessThan(cn(se.sub(Ve).sub(gS)))),
    We = P(Ue, Ie.z, Ie.y),
    Ge = P(Ue, He, Ve),
    Ke = Be.not().or(cn(se.sub(gS)).lessThan(DS / 2)),
    qe = P(
      Le,
      We.mul(Y.step).add(jS).add(Ne.sub(Ie.x)),
      P(Me, pe.sub(je).add(Y.bagX), pe.sub(j).add(we)),
    ),
    Je = P(Le, se.sub(Ge), se),
    Ye = P(Le.or(Me), I(2), P(o, I(1), I(0))),
    Xe = qe.mul(PS / Y.tw),
    Ze = Ye.mul(LS).add(Je.sub(FS).mul(PS)).div(Y.th),
    Qe = ce.mul(PS / Y.tw),
    $e = le.mul(PS / Y.th),
    et = Ht(e, B(Xe, Ze)).grad(B(Qe.x, $e.x), B(Qe.y, $e.y)).r,
    tt = Je.greaterThanEqual(FS)
      .and(Je.lessThanEqual(IS))
      .and(Le.and(Ke).or(Me).or(Te)),
    nt = P(tt, et, I(0)),
    rt = nt.sub(0.5),
    it = B(Qe.x.mul(Y.tw), $e.x.mul(Y.th)),
    at = B(Qe.y.mul(Y.tw), $e.y.mul(Y.th)),
    ot = zt(F(it, it).add(F(at, at))).div(16),
    st = z(Mt($t(B(kt(rt), En(rt))), ot), 1e-4),
    M = W(G(rt.div(st).add(0.5), 0, 1), nt, L(0.35, 0.9, st)),
    ct = pe.greaterThan(Ee).and(pe.lessThan(De)),
    lt = P(ct, lC(zS.paper), lC(zS.black)),
    ut = W(s, lC(zS.paper), ve);
  return (
    (ut = W(ut, lC(zS.black), Ae.mul(ve))),
    (ut = W(ut, lt, M.mul(ve))),
    ut
  );
}
var dC = new URL(`sdfFromMask.worker-B2XRzVN3.js`, import.meta.url).href,
  X = {
    reps: 2,
    wordGap: 0.06,
    logoSideGap: 0.06,
    logoWordSpacing2: 8,
    ringSize: 24.15,
    lineGap: -0.04,
    tickerH: 0.2743,
    tickerSpeed: 0.45,
    spin: 0.02,
    spinAlt: 0.01,
    emerge: 0.1,
    poleLat: 75,
    poleAz: 73,
    landRoundness: 6.5,
    landBevel: 0.36,
    landLift: 43,
    landShadowBlur: 5,
    shadowStrength: 1,
    outlineWidth: 2.75,
    organicRound: 0.35,
    organicWeight: -0.03,
    organicTrack: -0.066,
    text: `SHOPIFY`,
    alternate: `BFCM`,
  },
  fC = Nt(`#000000`),
  pC = Nt(`#F7F7F7`),
  mC = Nt(`#4F6BE0`),
  hC = Nt(`#C288F7`),
  gC = 2048,
  _C = 256,
  vC = 12,
  yC = 16,
  bC = 4,
  xC = 109.5 / 124.5,
  SC = 0.727,
  CC = (e) => (e.includes(`$`) ? 1.29 : 1.03) * 1.097,
  wC = `ShopifyInter`;
function TC(e, t) {
  let n = document.createElement(`canvas`);
  return (
    (n.width = Math.max(1, Math.ceil(e))),
    (n.height = Math.max(1, Math.ceil(t))),
    { c: n, g: n.getContext(`2d`, { willReadFrequently: !0 }) }
  );
}
var EC = 2,
  DC = 2e3,
  OC = [],
  kC = [],
  AC = 0,
  jC = null,
  MC = !1;
function NC() {
  (jC !== null && window.clearTimeout(jC),
    (jC = window.setTimeout(() => {
      if (((jC = null), AC === 0 && kC.length === 0))
        for (; OC.length > 0;) OC.pop().terminate();
    }, DC)));
}
function PC(e) {
  let t = () =>
    e.resolve(
      Lx(e.request.mask, e.request.width, e.request.height, e.request).sdf,
    );
  if (MC) {
    t();
    return;
  }
  let n = OC.pop();
  if (!n)
    try {
      n = _(dC);
    } catch {
      ((MC = !0), t());
      return;
    }
  AC++;
  let r = (e) => {
    (AC--,
      e
        ? ((n.onmessage = null), (n.onerror = null), OC.push(n))
        : n.terminate());
    let t = kC.shift();
    t ? PC(t) : AC === 0 && NC();
  };
  ((n.onmessage = (t) => {
    (r(!0), e.resolve(t.data.sdf));
  }),
    (n.onerror = (e) => {
      (e.preventDefault(), r(!1), t());
    }),
    n.postMessage(e.request));
}
function FC(e, t, n, r = yC) {
  let i = e.getImageData(0, 0, t, n).data,
    a = new Uint8Array(t * n);
  for (let e = 0; e < a.length; e++) a[e] = i[e * 4 + 3];
  let o = { mask: a, width: t, height: n, spread: r, bits: 8 };
  return new Promise((e) => {
    let t = { request: o, resolve: e };
    AC + OC.length < EC || OC.length > 0 ? PC(t) : kC.push(t);
  }).then((e) => {
    let t = new Float32Array(e.length);
    for (let n = 0; n < t.length; n++) t[n] = (e[n] / 255 - 0.5) * 2 * r;
    return t;
  });
}
function IC(e, t = 3) {
  let n = Math.floor(Math.sqrt((12 * e * e) / t + 1));
  n % 2 == 0 && n--;
  let r = Math.round(
    (12 * e * e - t * n * n - 4 * t * n - 3 * t) / (-4 * n - 4),
  );
  return Array.from({ length: t }, (e, t) => ((t < r ? n : n + 2) - 1) / 2);
}
function LC(e, t, n, r, i, a) {
  let o = n + (i - 1) * r,
    s = 0;
  for (let t = -a - 1; t < a; t++)
    s += e[n + Math.min(i - 1, Math.max(0, t)) * r];
  for (let c = 0, l = n; c < i; c++, l += r)
    ((s += e[Math.min(l + a * r, o)] - e[Math.max(l - (a + 1) * r, n)]),
      (t[l] = s / (2 * a + 1)));
}
function RC(e, t, n, r) {
  let i = new Float32Array(e.length);
  for (let a of IC(r))
    if (!(a < 1)) {
      for (let r = 0; r < n; r++) LC(e, i, r * t, 1, t, a);
      for (let r = 0; r < t; r++) LC(i, e, r, t, n, a);
    }
}
async function zC(e) {
  let t = _C / CC(e),
    n = `900 ${t / SC}px ${wC}`,
    r = TC(1, 1).g;
  r.font = n;
  let i = X.organicTrack * t,
    a = [...e],
    o = [],
    s = 0,
    c = 1 / 0,
    l = -1 / 0;
  for (let e = 0; e < a.length; e++) {
    e > 0 && (s += i + (a[e - 1] + a[e] === `FY` ? 0.026 * t : 0));
    let n = r.measureText(a[e]);
    (o.push(s),
      (c = Math.min(c, s - n.actualBoundingBoxLeft)),
      (l = Math.max(l, s + n.actualBoundingBoxRight)),
      (s += n.width));
  }
  let u = Math.max(1, l - c),
    d = Math.ceil(u + 24),
    f = 0.5,
    { c: p, g: m } = TC(d * f, _C * f);
  (m.setTransform(f, 0, 0, f, 0, 0), (m.font = n), (m.fillStyle = `#fff`));
  let h = _C / 2 + t / 2;
  for (let e = 0; e < a.length; e++) m.fillText(a[e], vC - c + o[e], h);
  let g = await FC(m, p.width, p.height);
  for (let e = 0; e < g.length; e++) g[e] /= f;
  let _ = Math.max(1, X.organicRound * 0.045 * t);
  RC(g, p.width, p.height, _ * f);
  let v = -(X.organicWeight + 0.02 * X.organicRound) * t;
  if (v) for (let e = 0; e < g.length; e++) g[e] -= v;
  let [y, b] = [p.width, p.height];
  return {
    field: { sd: g, fw: y, fh: b, w: d, padX: vC, padY: 0, scale: f },
    aspect: u / t / CC(e),
  };
}
async function BC() {
  let e = new Image();
  e.src = eg;
  let t = Math.round(_C * xC),
    { c: n, g: r } = TC(233, 264);
  await e.decode().then(
    () => r.drawImage(e, bC, bC, t, _C),
    () => void 0,
  );
  let i = await FC(r, n.width, n.height),
    [a, o] = [n.width, n.height];
  return { sd: i, fw: a, fh: o, w: a, padX: bC, padY: bC, scale: 1 };
}
function VC(e, t, n) {
  let r = 2024 / (e.w - 2 * e.padX),
    { sd: i, fw: a, fh: o } = e,
    s = (t, n) => Math.min(Math.max(t * e.scale - 0.5, 0), n - 1.001),
    c = Float32Array.from({ length: gC }, (t, n) =>
      s((n + 0.5 - vC) / r + e.padX, a),
    );
  for (let r = 0; r < _C; r++) {
    let l = s(r + 0.5 + e.padY, o),
      u = l - Math.floor(l),
      d = Math.floor(l) * a;
    for (let e = 0; e < gC; e++) {
      let o = c[e],
        s = o - Math.floor(o),
        l = d + Math.floor(o),
        f = i[l] + (i[l + 1] - i[l]) * s,
        p = f + (i[l + a] + (i[l + a + 1] - i[l + a]) * s - f) * u,
        m = Math.min(Math.max(0.5 + p / 16, 0), 1);
      t[(r * gC + e) * 4 + n] = Math.round(m * 255);
    }
  }
  return 1 / r;
}
var HC = null,
  UC = null,
  WC = { textLogo: [0, 0, 0, 1], altLogo: [0, 0, 0, 1], kx: [1, 1, 1, 1] },
  GC = vC / gC;
function KC(e, t, n) {
  let r = (X.logoSideGap * n) / e,
    i = (xC * 0.76) / e,
    a = t + i + r * 2;
  return { logo: [t / a, (t + r) / a, (t + r + i) / a, t] };
}
async function qC() {
  if (typeof document > `u` || !document.fonts) return;
  let e = 0,
    t = new Promise((t) => {
      e = window.setTimeout(t, 3e3);
    }),
    n = async () => {
      if (
        (await document.fonts.ready.catch(() => void 0),
        await Promise.all([
          document.fonts.load(`900 100px "${wC}"`, `SHOPIFYBFCM0123456789$`),
          document.fonts.load(`700 100px "${wC}"`, `SHOPIFYBFCM0123456789$`),
        ]).catch(() => void 0),
        !(nS(900, `"${wC}"`) || typeof FontFace > `u`))
      )
        try {
          let e = new FontFace(wC, `url(${E})`, {
            weight: `400 900`,
            style: `normal`,
          });
          (await e.load(), document.fonts.add(e));
        } catch {}
    };
  try {
    await Promise.race([n(), t]);
  } finally {
    window.clearTimeout(e);
  }
}
async function JC() {
  await Promise.all([qC(), mS()]).catch(() => void 0);
  let e = new Uint8Array(gC * _C * 4),
    t = async (t, n) => {
      let r = await zC(t);
      return ((WC.kx[n] = VC(r.field, e, n)), r);
    },
    [n, r] = await Promise.all([
      t(X.text, 0),
      t(X.alternate, 1),
      BC().then((t) => {
        WC.kx[3] = VC(t, e, 3);
      }),
      YS(wC, FC),
    ]),
    i = new Xe(e, gC, _C, A, N);
  ((i.generateMipmaps = !0),
    (i.minFilter = ie),
    (i.magFilter = Ce),
    (i.anisotropy = 4),
    (i.needsUpdate = !0),
    lx(i),
    (UC = i));
  let a = X.reps,
    o = KC(n.aspect, a, n.aspect),
    s = KC(
      r.aspect,
      Math.max(1, Math.round((a * n.aspect) / r.aspect)),
      n.aspect,
    );
  ((WC.textLogo = o.logo), (WC.altLogo = s.logo));
}
function YC() {
  return ((HC ??= JC()), HC);
}
function XC() {
  if (UC) return UC;
  throw YC();
}
function ZC() {
  let e = (X.poleAz * Math.PI) / 180,
    t = ((90 - X.poleLat) * Math.PI) / 180,
    [n, r, i, a] = [Math.cos(e), Math.sin(e), Math.cos(t), Math.sin(t)],
    o = new pt().set(0, 0, -1, 0, 1, 0, 1, 0, 0),
    s = new pt().set(n, 0, -r, 0, 1, 0, r, 0, n);
  return new pt().set(1, 0, 0, 0, i, -a, 0, a, i).multiply(s).multiply(o);
}
var QC = (e, t) => e.sub(Ut(e.div(t)).mul(t));
function $C(e, t, n, r) {
  let i = t.y.sub(t.x).mul(t.w).div(z(t.x, 1e-4)),
    a = Mt(r.mul(xC * 0.76), n.mul(0.45)),
    o = t.w.add(i.mul(2)),
    s = a.mul(o).div(z(n.sub(a), 1e-4)),
    c = o.add(s),
    l = t.w.div(c),
    u = t.w.add(i).div(c),
    d = t.w.add(i).add(s).div(c),
    f = (t, n, r, i) =>
      r.add(
        e
          .sub(t)
          .div(z(n.sub(t), 1e-4))
          .mul(i.sub(r)),
      );
  return {
    u: P(
      e.lessThan(l),
      f(I(0), l, I(0), t.x),
      P(
        e.lessThan(u),
        f(l, u, t.x, t.y),
        P(e.lessThan(d), f(u, d, t.y, t.z), f(d, I(1), t.z, I(1))),
      ),
    ),
    bagTurns: z(d.sub(u), 1e-4),
  };
}
var ew = X.tickerH,
  tw = X.ringSize * (1 - Math.min(Math.max(X.lineGap, -0.5), 0.6)),
  nw = X.ringSize * ew,
  rw = Math.max(Math.round(X.reps), 1),
  iw = Math.max(2, Math.floor(X.logoWordSpacing2 / rw + 0.5)),
  aw = 0.47,
  ow = 0.382,
  sw = (() => {
    let e = iw % 2 == 0 ? iw : 2 * iw,
      t = (e) => Math.abs(e - Math.round(e)) < 1e-9;
    for (let n = e; n <= 1e6; n += e)
      if (t((n * aw) / rw) && t(n * ow)) return n;
    return 1 / 0;
  })(),
  cw = () => Sp.elapsed,
  lw = {
    emerge: ca(cw, X.emerge, sw),
    spin: ca(cw, X.spin, rw),
    spinAlt: ca(cw, X.spinAlt, rw),
    ticker: ca(cw, (X.tickerSpeed * ew * X.ringSize) / 360, 1),
  },
  uw = 8,
  dw = 12,
  fw = (e, t, n, r) => {
    let i = cn(t.x).add(cn(t.y)).mul(uw);
    return e.greaterThanEqual(I(n).sub(i)).and(e.lessThanEqual(I(r).add(i)));
  };
function pw(e, t, n) {
  return Lt(() => {
    let r = I(1).sub(HS),
      i = I(1).sub(r.mul(r).mul(r)),
      a = I(ew).mul(i),
      o = I(X.ringSize).mul(I(1).add(a)).toVar(`curPitch`),
      s = I(tw).div(o).toVar(`curLineH`),
      c = mw(n, o),
      l = _w(e, n),
      u = fn(c.ringF).sub(I(1).sub(s).mul(0.5)).div(s).toVar(`lineV`),
      d = c.gTheta.div(tw).toVar(`gBand`),
      f = Ut(c.ringF.add(0.5)).toVar(`gapIdx`),
      p = c.ringF.sub(f).mul(o).div(nw).add(0.5).toVar(`tickerV`),
      m = c.gTheta.div(nw).toVar(`gTickerV`),
      h = l.dark.toVar(`typeUnder`);
    return (
      R(l.seaSeen, () => {
        let e = U(fC).toVar(`typeGround`);
        R(i.greaterThan(0.001).and(fw(p, m, 0, 1)), () => {
          e.assign(gw(c, o, f, p, m));
        });
        let n = I(0).toVar(`typeInk`);
        (R(fw(u, d, 0, 1), () => {
          n.assign(hw(t, c, u, d));
        }),
          h.assign(l.under(W(e, pC, n))));
      }),
      l.finish(h)
    );
  })();
}
function mw(e, t) {
  let n = V(ZC()).mul(e.p).toVar(`vortex`),
    r = Wt(G(n.y, -1, 1))
      .mul(180 / Math.PI)
      .toVar(`theta`),
    i = bn(n.x, n.z)
      .div(Math.PI * 2)
      .toVar(`phi`),
    a = r.div(t).sub(lw.emerge).toVar(`ringF`),
    o = B(kt(i), En(i));
  return {
    theta: r,
    phi: i,
    ringF: a,
    gPhi: o.sub(Ut(o.add(0.5))).toVar(`gPhi`),
    gTheta: B(kt(r), En(r)).toVar(`gTheta`),
  };
}
function hw(e, t, n, r) {
  let { theta: i, phi: a, ringF: o, gPhi: s } = t,
    c = Ut(o).toVar(`ring`),
    l = QC(c, 2).lessThan(1),
    u = a
      .mul(X.reps)
      .add(c.mul(aw))
      .add(P(l, lw.spinAlt, lw.spin.negate())),
    d = QC(c, iw).lessThan(0.5).toVar(`logoRing`),
    f = P(l, H(...WC.altLogo), H(...WC.textLogo)).toVar(`L`),
    p = f.w,
    m = P(d, p.div(f.x), p),
    h = fn(u.div(rw)),
    g = I((tw * Math.PI) / 180),
    _ = $C(
      h,
      f,
      Bt(i.mul(Math.PI / 180))
        .max(1e-4)
        .mul(Math.PI * 2),
      g,
    ),
    v = P(d, _.u, h).toVar(`lineTurn`),
    y = v.mul(m).toVar(`lineX`),
    b = s.mul(X.reps / rw).mul(m),
    x = X.wordGap,
    S = y.lessThan(p),
    C = fn(y)
      .sub(x * 0.5)
      .div(1 - x),
    w = v.sub(f.y).div(z(f.z.sub(f.y), 1e-4)),
    T = n.sub(0.12).div(0.76),
    E = P(S, C, w),
    ee = S.not().and(d),
    D = P(ee, T, n),
    O = P(S, b.div(1 - x), s.div(_.bagTurns)),
    k = P(ee, r.div(0.76), r),
    A = 1 - 2 * GC,
    te = B(E.mul(A).add(GC), D),
    ne = Ht(e, te).grad(B(O.x.mul(A), k.x), B(O.y.mul(A), k.y)),
    re = E.greaterThanEqual(0)
      .and(E.lessThanEqual(1))
      .and(D.greaterThanEqual(0))
      .and(D.lessThanEqual(1))
      .and(n.greaterThanEqual(0))
      .and(n.lessThanEqual(1)),
    ie = P(S, P(l, ne.g, ne.r), ne.a),
    ae = P(re, ie, I(0)).toVar(`typeField`),
    oe = ae.sub(0.5),
    se = H(...WC.kx),
    ce = P(S, P(l, se.y, se.x), se.w),
    le = B(O.x.mul(A * gC).mul(ce), k.x.mul(_C)),
    ue = B(O.y.mul(A * gC).mul(ce), k.y.mul(_C)),
    de = zt(F(le, le).add(F(ue, ue))).div(16),
    fe = z(Mt($t(B(kt(oe), En(oe))), de), 1e-4).toVar(`typeAA`);
  return W(G(oe.div(fe).add(0.5), 0, 1), ae, L(0.35, 0.9, fe));
}
function gw(e, t, n, r, i) {
  let a = QC(n, 2).greaterThan(0.5),
    o = n.add(lw.emerge).mul(t),
    s = 360 / (ew * X.ringSize),
    c = Bt(o.mul(Math.PI / 180))
      .max(1e-4)
      .mul(s),
    l = e.phi.add(lw.ticker.mul(P(a, I(-1), I(1)))).add(n.mul(ow));
  return uC(
    XS(),
    l,
    e.gPhi,
    r,
    i,
    c,
    a,
    fC,
    P(cn(QC(n, iw).sub(2)).lessThan(0.5), I(1), I(0)),
    s,
  );
}
function _w(e, t) {
  let n = e.image?.width ?? 2048,
    r = n / 2,
    i = Tn(z(z($t(t.gx.mul(B(n, r))), $t(t.gy.mul(B(n, r)))), 1e-6)).toVar(
      `landLod`,
    ),
    a = Math.log2(((X.landRoundness * n) / 4608) * 1.5),
    o = Math.log2(((X.landLift * 0.82 + X.landShadowBlur) * n) / 4608),
    s = (t, n) => I(1).sub(Ht(e, t).level(z(i, n)).r),
    c = s(t.st, a).toVar(`landR`),
    l = mn(c).toVar(`landFw`),
    u = z(l.mul(1.25), 0.002).toVar(`coastAA`),
    d = L(I(0.42).sub(u), I(0.58).add(u), c).toVar(`land`),
    f = L(I(0.24).sub(u), I(0.46).add(u), c).toVar(`landUnderlay`),
    p = c.lessThan(I(0.46).add(u).add(l.mul(dw))),
    m = mC,
    h = L(0.4, 0.9, c),
    g = L(0.56, 0.7, c).mul(I(1).sub(L(0.8, 0.94, c))),
    _ = Math.min(X.landBevel, 1),
    v = m
      .mul(W(I(1), W(I(0.48), I(1), h), _))
      .add(m.mul(g).mul(X.landBevel * 0.16))
      .toVar(`plate`),
    y = v.mul(0.42),
    b = z($t(kt(t.p)), $t(En(t.p)))
      .mul(180 / Math.PI)
      .max(1e-5),
    x = z(I((X.outlineWidth / 2304) * 180).div(b), 1.25),
    S = cn(c.sub(0.5)).div(z(l, 1e-4)),
    C = G(x.mul(0.5).sub(S).add(0.5), 0, 1).toVar(`coastLine`);
  return {
    seaSeen: p,
    dark: y,
    under: (e) => {
      let n = B(X.landLift / 4608, (-X.landLift / 2304) * 0.72),
        r = s(t.st.sub(n.mul(0.59)), o),
        i = L(0.06, 0.9, r).mul(I(1).sub(d)),
        a = c.mul(I(1).sub(d)),
        l = e.mul(I(1).sub(G(i.mul(X.shadowStrength).add(a.mul(0.2)), 0, 0.9)));
      return W(l, y, f);
    },
    finish: (e) => W(W(e, v, d), hC, C),
  };
}
var vw = (Math.PI / 180) * 2.6,
  yw = 96,
  bw = 0.5,
  xw = 30,
  Sw = xw / 48,
  Cw = 0.727,
  ww = `ShopifyInter`,
  Tw = 800,
  Ew = -0.04,
  Dw = null,
  Ow = () =>
    (Dw ??= document.fonts
      .load(`700 100px "${ww}"`)
      .then(() => void 0)
      .catch(() => void 0));
async function kw(e) {
  await Ow();
  let t = e.toUpperCase().replace(/ /g, ` `),
    n = `${Tw} ${48 / Cw}px ${ww}`,
    r = document.createElement(`canvas`).getContext(`2d`);
  ((r.font = n), (r.letterSpacing = `${Ew * 48}px`));
  let i = r.measureText(t).width + 2 * bw * 48,
    a = Math.ceil(i),
    o = document.createElement(`canvas`);
  ((o.width = a), (o.height = yw));
  let s = o.getContext(`2d`, { willReadFrequently: !0 });
  ((s.font = n),
    (s.letterSpacing = `${Ew * 48}px`),
    (s.fillStyle = `#fff`),
    (s.textBaseline = `alphabetic`),
    s.fillText(t, bw * 48, 72));
  let c = await FC(s, a, yw, xw),
    l = new Uint8Array(a * yw);
  for (let e = 0; e < c.length; e++)
    l[e] = Math.round(Math.min(1, Math.max(0, 0.5 + c[e] / 60)) * 255);
  let u = new Xe(l, a, yw, wt, N);
  ((u.minFilter = Ce),
    (u.magFilter = Ce),
    (u.generateMipmaps = !1),
    (u.needsUpdate = !0));
  let d = [];
  for (let e = 0; e < t.length; e++)
    t[e].trim() &&
      t[e] !== ` ` &&
      d.push(
        bw * 48 +
          (s.measureText(t.slice(0, e)).width +
            s.measureText(t.slice(0, e + 1)).width -
            Ew * 48) /
            2,
      );
  let f = new Uint8Array(a * 4),
    p = 0;
  for (let e = 0; e < a && d.length; e++) {
    for (; p < d.length - 1 && e + 0.5 > (d[p] + d[p + 1]) / 2;) p++;
    let t = Math.round(d[p] * 4);
    f.set([p + 1, t >> 8, t & 255, 255], e * 4);
  }
  let m = new Xe(f, a, 1, A, N);
  return (
    (m.minFilter = ze),
    (m.magFilter = ze),
    (m.generateMipmaps = !1),
    (m.needsUpdate = !0),
    { field: u, strip: m, width: a / 48, cols: a, letters: d.length }
  );
}
var Aw = (e) => Math.min(1, Math.max(0, e)),
  jw = 1.5,
  Mw = 0.6 * jw,
  Nw = 0.04 * jw,
  Pw = 0.1 * jw,
  Fw = 0.38 * jw,
  Iw = 0.45,
  Lw = 0.45,
  Rw = 1 / 1.45,
  zw = Rw * 9.2,
  Bw = 9.2 * Math.sqrt(1 - Rw * Rw),
  Vw = 1.70158 * Lw,
  Hw = 0.6,
  Uw = 0.45,
  Ww = (140 * Math.PI) / 180,
  Gw = 0.2,
  Kw = 0.24,
  qw = (250 * Math.PI) / 180,
  Jw = (e) => {
    let t = Aw(e);
    return 1 - Math.exp(-7 * t) * Math.cos(10 * t) * (1 - t);
  },
  Yw = 1.004,
  Xw = 0.3,
  Zw = 0.06,
  Qw = `#F7F7F7`,
  $w = 0.22,
  eT = [0.5, -0.4],
  tT = 0.35,
  nT = 0.55,
  rT = 1.5,
  iT = 2.6,
  aT = 1.85,
  oT = 0.65,
  sT = class extends Zn {
    static get type() {
      return `SealHdrNode`;
    }
    _hdrNode;
    _sdrNode;
    constructor(e, t) {
      (super(`vec4`), (this._hdrNode = e), (this._sdrNode = t));
    }
    setup(e) {
      return $p(e.renderer) ? this._hdrNode : this._sdrNode;
    }
  },
  cT = [
    0.97081, 1.70563, 2.59576, 3.39188, 4.54585, 5.36887, 6.31496, 8.26142,
    9.5702,
  ],
  lT = [15, 10, 0, 5, 15, 14, 4, 1, 0],
  uT = (e, t) =>
    t
      .slice(0, -1)
      .reduceRight(
        (t, n, r) => P(e.lessThan(r + 0.5), I(n), t),
        I(t[t.length - 1]),
      ),
  dT = (e, t, n) => {
    let r = Mt(n, 1),
      i = r.mul(0.5),
      a = e.x.sub(Sx(t, 1).mul(4)).sub(i),
      o = Ut(a),
      s = G(a.add(r).sub(o.add(1)).div(r), 0, 1),
      c = Sx(e.y.sub(i), 9.5702),
      l = cT.slice(0, -1).reduce((e, t) => e.add(ln(t, c)), I(0)),
      u = Sx(l.add(1), 9),
      d = G(c.add(r).sub(uT(l, cT)).div(r), 0, 1),
      f = (e, t) => Sx(Ut(uT(t, lT).div(un(e))), 2),
      p = Sx(o, 4),
      m = Sx(o.add(1), 4),
      h = W(W(f(p, l), f(m, l), s), W(f(p, u), f(m, u), s), d);
    return W(h, I(0.44206), L(0.5, 1, n));
  };
function fT(e, t) {
  let n = {
      A: V(new M(0, 0, 1)),
      E: V(new M(1, 0, 0)),
      N: V(new M(0, 1, 0)),
      half: V(4),
      cap: V(vw),
      arcR: V(2),
      nameW: V(6),
      cols: V(300),
      ageIn: V(-1),
      ageOut: V(-1),
      badgeR: V(0),
      badgeTurn: V(0),
      pattern: V(0),
      phase: V(0),
      ground: V(new j(`#FB6B58`)),
      shape: V(new j(`#076C01`)),
    },
    r = Ht(e),
    i = Ht(t),
    a = new er({ transparent: !0, depthWrite: !1 });
  ((a.blending = 5),
    (a.blendSrc = 201),
    (a.blendDst = 205),
    (a.blendSrcAlpha = 201),
    (a.blendDstAlpha = 205),
    (a.mrtNode = wn({ output: on, idMask: H(0), inkInfo: H(0) })));
  let o = dn.xy.mul(n.half);
  a.positionNode = Lt(() => {
    let e = z($t(o), 1e-6),
      t = e.mul(n.cap),
      r = Bt(t).div(e);
    return Rt(
      n.A.mul(Ft(t))
        .add(n.E.mul(o.x.mul(r)))
        .add(n.N.mul(o.y.mul(r))),
    )
      .mul(Yw)
      .mul(eh(n.A));
  })();
  let s = Gn(o),
    c = (e, t, n) => G(e.sub(t).div(n.sub(t)), 0, 1),
    l = (e) => e.mul(e).mul(I(3).sub(e.mul(2))),
    u = (e) => {
      let t = G(e, 0, 1),
        n = sn(t.mul(zw).negate()).mul(
          Ft(t.mul(Bw)).add(Bt(t.mul(Bw)).mul(zw / Bw)),
        );
      return I(1).sub(n.mul(I(1).sub(l(c(t, I(0.7), I(1))))));
    },
    d = (e) => e.mul(e).mul(e.mul(Vw + 1).sub(Vw)),
    f = (e, t) => {
      let n = c(t, I(0), I(0.45)),
        r = c(n, I(0.25), I(1)),
        i = P(e.lessThanEqual(0), I(0), u(e.div(Mw))).mul(
          I(1).sub(d(r.mul(I(2).sub(r)))),
        ),
        a = l(c(e, I(Pw), I(Fw))).mul(I(1).sub(l(c(n, I(0), I(0.45)))));
      return B(i, a);
    },
    p = (e) => {
      let t = B(e.x.add(n.nameW.mul(0.5)), e.y.add(1)),
        a = t.x
          .greaterThanEqual(0)
          .and(t.x.lessThanEqual(n.nameW))
          .and(t.y.greaterThanEqual(0))
          .and(t.y.lessThanEqual(2)),
        o = G(Ut(t.x.div(n.nameW).mul(n.cols)), 0, n.cols.sub(1)),
        s = i.sample(B(o.add(0.5).div(n.cols), 0.5)).level(I(0)),
        c = Ut(s.r.mul(255).add(0.5)).sub(1),
        l = s.g.mul(65280).add(s.b.mul(255)).div(192),
        u = f(n.ageIn.sub(c.mul(Nw)), n.ageOut.sub(c.mul(Nw))),
        d = B(l, 1),
        p = t.sub(d).div(z(u.x, 0.001)),
        m = d.add(p),
        h = m.x
          .greaterThanEqual(0)
          .and(m.x.lessThanEqual(n.nameW))
          .and(m.y.greaterThanEqual(0))
          .and(m.y.lessThanEqual(2)),
        g = r.sample(B(m.x.div(n.nameW), I(1).sub(m.y.mul(0.5)))).level(I(0)).r,
        _ = P(
          h,
          I(0.5)
            .sub(g)
            .mul(2 * Sw),
          I(0.5),
        ),
        v = W($t(p).sub(Xw), _, u.y).mul(u.x);
      return P(
        a.and(c.greaterThanEqual(0)).and(u.x.greaterThan(0.002)),
        v,
        I(1),
      );
    },
    m = (e) => {
      let t = $t(e),
        r = B(bn(e.x, e.y).mul(n.arcR), t.sub(n.arcR)),
        i = P(n.badgeR.greaterThan(0), t.sub(n.badgeR), I(1));
      return Mt(p(r), i);
    };
  return (
    (a.colorNode = Lt(() => {
      let e = s,
        t = mn(e),
        r = z(z(t.x, t.y), 1e-4),
        i = (e, t) => G(I(0.5).sub(e.div(t)), 0, 1),
        a = m(e).toVar(),
        o = i(a, r),
        c = i(a.sub(Zw), r).toVar(),
        l = B(0.35 * $w, -0.22);
      for (let t = 1; t <= 6; t++) c.assign(z(c, i(m(e.sub(l.mul(t / 6))), r)));
      let u = z(r, tT),
        d = I(1).sub(L(u.negate(), u, m(e.sub(B(...eT))))),
        f = o.add(I(1).sub(o).mul(c)),
        p = P(n.badgeR.greaterThan(0), i($t(e).sub(n.badgeR), r), I(0)),
        h = Ft(n.badgeTurn),
        g = Bt(n.badgeTurn),
        _ = z(n.badgeR, 1e-4),
        v = B(e.x.mul(h).add(e.y.mul(g)), e.y.mul(h).sub(e.x.mul(g))).div(_),
        y = B(v.x, v.y.negate()).mul(rT).add(B(17.3, 9.1).mul(0.37)),
        b = r.div(_).mul(rT),
        x = I(0).toVar();
      R(n.pattern.lessThan(0.5), () => {
        x.assign(Tx(y, n.phase, b));
      })
        .ElseIf(n.pattern.lessThan(1.5), () => {
          x.assign(Ex(y, n.phase, b));
        })
        .ElseIf(n.pattern.lessThan(2.5), () => {
          x.assign(Nx(y, n.phase, b));
        })
        .ElseIf(n.pattern.lessThan(3.5), () => {
          x.assign(kx(y, n.phase, b));
        })
        .Else(() => {
          x.assign(dT(y, n.phase, b));
        });
      let S = W(n.ground, n.shape, x),
        C = z(o.sub(p), 0),
        w = Nt(Qw).mul(C).add(S.mul(p)),
        T = I(1).sub(d.mul(nT)),
        E = I(1).sub(T.mul(I(1).sub(f)));
      R(E.lessThan(0.002), () => Qt());
      let ee = G($t(e).div(_), 0, 1),
        D = I(aT).add(I(1).sub(ee.mul(ee)).mul(oT)),
        O = Nt(Qw).mul(iT).mul(C).add(S.mul(D).mul(p));
      return Jt(new sT(H(W(w, O, rm), E), H(w, E)));
    })()),
    { material: a, uniforms: n, fieldNode: r, stripNode: i }
  );
}
var pT = Math.PI / 180,
  mT = `FIRST SALE`,
  hT = 3.4,
  gT = 4.5,
  _T = 1,
  vT = 35 * pT,
  yT = 0.84,
  bT = 4,
  xT = 7 / 8,
  ST = 6,
  CT = 12,
  wT = 12,
  TT = 4,
  ET = 0.2,
  DT = 4,
  OT = [],
  kT = [],
  AT = 0,
  jT = (e) =>
    e >= 1e6
      ? `${Number((e / 1e6).toFixed(1))}M`
      : e >= 1e3
        ? `${Number((e / 1e3).toFixed(1))}K`
        : `${e}`;
function MT(e, t) {
  if (e === `first`) return mT;
  if (e === `best_day`) return `BEST SALES DAY`;
  let n = Number(/[\d,]+/.exec(t)?.[0].replace(/,/g, ``) ?? NaN);
  return n > 0 ? `${jT(n)} MILESTONE` : `MILESTONE`;
}
function NT(e, t, n, r) {
  if (n === 0 && r === 0) return;
  let i = e === `first` ? OT : kT;
  for (
    i.push({ kind: e, text: MT(e, t), lat: n, lon: r, at: Sp.elapsed });
    i.length > (e === `first` ? wT : TT);
  )
    i.shift();
}
var PT = new M(),
  FT = new M(),
  IT = new M(),
  LT = new M(),
  RT = new M(0, 1, 0);
function zT() {
  let [e, t] = (0, K.useState)(null);
  return (
    (0, K.useEffect)(() => {
      let e = !0;
      return (
        kw(mT)
          .then((n) => (e ? t(n) : n.field.dispose()))
          .catch(() => void 0),
        () => {
          e = !1;
        }
      );
    }, []),
    (0, K.useEffect)(
      () =>
        op((e) => {
          m.getState().mode === `menu` && NT(e.kind, e.label, e.la, e.lo);
        }),
      [],
    ),
    e ? (0, q.jsx)(UT, { first: e }) : null
  );
}
function BT(e) {
  let {
      material: t,
      uniforms: n,
      fieldNode: r,
      stripNode: i,
    } = fT(e.field, e.strip),
    a = new He(new it(2, 2, 24, 24), t);
  return (
    (a.renderOrder = 5),
    (a.frustumCulled = !1),
    (a.visible = !1),
    (a.name = `first-sale-seal`),
    { mesh: a, u: n, fieldNode: r, stripNode: i, shown: null }
  );
}
var VT = 0.8,
  HT = (e, t = 1) => {
    let n = Math.max(_T + Kw + 0.5, (e.width - 2 * bw) / qw);
    return { arcR: n, reach: (n + 1.2) * vw * t };
  };
function UT({ first: e }) {
  let t = (0, K.useMemo)(() => Array.from({ length: 5 }, () => BT(e)), [e]),
    n = (0, K.useMemo)(() => new Map([[mT, e]]), [e]),
    r = (e) =>
      n.has(e)
        ? n.get(e)
        : (n.set(e, null),
          kw(e)
            .then((t) => n.set(e, t))
            .catch(() => n.delete(e)),
          null);
  (0, K.useEffect)(
    () => () => {
      for (let { mesh: e } of t) (e.geometry.dispose(), e.material.dispose());
      for (let e of n.values()) (e?.field.dispose(), e?.strip.dispose());
    },
    [t, n],
  );
  let i = Hb(t.map((e) => e.mesh)),
    a = (0, K.useRef)(-1 / 0),
    o = (e, n) => {
      let r = t[0].mesh.matrixWorld;
      return (
        PT.copy(e).applyMatrix4(r),
        FT.setFromMatrixPosition(r),
        IT.copy(PT).sub(FT).normalize().dot(LT.copy(n).sub(PT).normalize())
      );
    },
    s = (e) => new M(...fh(e.lat, e.lon, 1)).normalize(),
    c = (e, n, r, i, a) => {
      let o = t[e];
      if (o.shown) return !1;
      let s = n.kind !== `first`,
        c = s ? VT : 1,
        { arcR: l, reach: u } = HT(i, c);
      for (let e of t)
        if (e.shown && e.shown.dir.angleTo(r) < u + e.shown.reach) return !1;
      let { u: d } = o;
      (d.A.value.copy(r),
        d.E.value.crossVectors(RT, r),
        d.E.value.lengthSq() < 1e-10 && d.E.value.set(1, 0, 0),
        d.E.value.normalize(),
        d.N.value.crossVectors(d.A.value, d.E.value),
        (o.fieldNode.value = i.field),
        (o.stripNode.value = i.strip),
        (d.half.value = l + 2),
        (d.cap.value = vw * c),
        (d.arcR.value = l),
        (d.nameW.value = i.width),
        (d.cols.value = i.cols));
      let f = s ? DT : AT % 4;
      return (
        (d.pattern.value = f),
        d.shape.value.set(Xo[f][0]),
        d.ground.value.set(Xo[f][1]),
        (o.shown = {
          start: a,
          life: s ? gT : hT,
          dir: r,
          reach: u,
          name: i,
          sign: AT % 2 ? -1 : 1,
        }),
        AT++,
        !0
      );
    },
    l = (e, n, i, l, u) => {
      for (let d = e.length - 1; d >= 0; d--) {
        let f = e[d],
          p = s(f);
        if (l - f.at > i || o(p, u) < ET) {
          e.splice(d, 1);
          continue;
        }
        if (e === OT && l - a.current < xT) return;
        let m = r(f.text);
        if (!m) continue;
        let h = n.find((e) => !t[e].shown);
        if (h === void 0) return;
        c(h, f, p, m, l) && (e.splice(d, 1), e === OT && (a.current = l));
      }
    };
  return (
    tr(({ camera: e }) => {
      let n = Sp.elapsed;
      for (let e of t)
        e.shown && n - e.shown.start > e.shown.life && (e.shown = null);
      (l(OT, [0, 1, 2, 3], ST, n, e.position), l(kT, [bT], CT, n, e.position));
      let r = t[0].mesh.parent?.layers.mask;
      for (let { mesh: e, u: a, shown: o } of t) {
        if (
          (r !== void 0 && (e.layers.mask = r),
          (e.visible = o !== null && i.current),
          !o)
        )
          continue;
        let { life: t } = o,
          s = n - o.start;
        ((a.ageIn.value = s - Gw),
          (a.ageOut.value = s - (t - ((o.name.letters - 1) * Nw + Iw))));
        let c = Jw(s / Hw),
          l = Aw((Uw - (t - s)) / Uw);
        ((a.badgeR.value =
          _T * Math.max(0, c * (1 - l * l * (2.70158 * l - 1.70158)))),
          (a.badgeTurn.value = o.sign * (vT * s - Ww * (1 - c))));
        let u = yT * s;
        a.phase.value = u - Math.floor(u);
      }
    }),
    (0, q.jsx)(q.Fragment, {
      children: t.map((e) =>
        (0, q.jsx)(`primitive`, { object: e.mesh }, e.mesh.uuid),
      ),
    })
  );
}
var WT = () => new Qn();
function GT(e) {
  WT = e;
}
function KT() {
  return WT();
}
var qT = new URL(`server_room_light-DlCXht87.bin`, import.meta.url).href,
  JT = {
    box: { x0: -131, x1: -58, z0: -98, z1: 12, y0: 7, y1: 46 },
    texel: 1,
    width: 73,
    height: 110,
    floor: 9.78,
  },
  YT = { inside: 0 },
  XT = new j(`#5f4f96`),
  { box: ZT, width: QT, height: $T } = JT,
  eE = Nt(new j(`#8487bf`)),
  tE = Nt(new j(`#7172b3`)),
  nE = 0.8,
  rE = 0.55,
  iE = new Xe(new Uint16Array(QT * $T * 2 * 4), QT, $T * 2, A, Fe);
((iE.name = `server-room-light`),
  (iE.colorSpace = ``),
  (iE.wrapS = Te),
  (iE.wrapT = Te),
  (iE.magFilter = Ce),
  (iE.minFilter = Ce),
  (iE.generateMipmaps = !1),
  (iE.needsUpdate = !0));
var aE = V(
    new ft(ZT.x0, ZT.z0, 1 / (ZT.x1 - ZT.x0), 1 / (ZT.z1 - ZT.z0)),
  ).setGroup(Rn),
  oE = V(new ft(ZT.y0, ZT.y1, 0, 0)).setGroup(Rn),
  sE = V(0).setGroup(Rn),
  cE = JT.floor,
  lE = cE + 4,
  uE = cE + 20,
  dE = (e) => e.xz.sub(aE.xy).mul(aE.zw),
  fE = (e, t) =>
    Ht(
      iE,
      B(
        e.x,
        G(e.y, 0.5 / $T, 1 - 0.5 / $T)
          .add(t)
          .div(2),
      ),
    ).level(I(0)),
  pE = (e, t) =>
    sE
      .greaterThan(0)
      .and(t.x.greaterThanEqual(0))
      .and(t.x.lessThanEqual(1))
      .and(t.y.greaterThanEqual(0))
      .and(t.y.lessThanEqual(1))
      .and(e.y.greaterThan(oE.x))
      .and(e.y.lessThan(oE.y)),
  mE = (e, t, n) => {
    let r = fE(t, 1),
      i = L(0.3, 0.7, r.x).mul(I(1).sub(L(r.y.add(0.3), r.y.add(0.6), e.y)));
    if (!n) return i;
    let a = n.x.mul(r.z).add(n.z.mul(r.w)).negate();
    return i.mul(I(1).sub(L(0.15, 0.5, a)));
  },
  hE = (e) =>
    Lt(() => {
      let t = H(0).toVar(`serverLight`),
        n = yn,
        r = dE(n).toVar(),
        i = pE(n, r),
        a = I(0).toVar(`serverRoomK`);
      return (
        R(i, () => {
          a.assign(mE(n, r, e));
        }),
        R(a.greaterThan(0.001), () => {
          let i = fE(r, 0),
            o = I(1).sub(L(lE, uE, n.y)),
            s = z(e.y, 0).pow2(),
            c = I(1).sub(e.y.pow2()),
            l = F(i.rgb, U(0.2126, 0.7152, 0.0722)),
            u = i.rgb.mul(z(I(nE), i.a.div(z(l, 0.001)))),
            d = i.rgb.mul(s).add(u.mul(c));
          t.assign(H(d.mul(o), P(a.greaterThan(1), I(1), a)));
        }),
        t
      );
    })(),
  gE = null;
function _E(e, t, n) {
  if (!gE || t < ZT.y0 || t > ZT.y1) return 0;
  let r = (e - ZT.x0) / ((ZT.x1 - ZT.x0) / QT) - 0.5,
    i = (n - ZT.z0) / ((ZT.z1 - ZT.z0) / $T) - 0.5;
  if (r < -0.5 || i < -0.5 || r > QT - 0.5 || i > $T - 0.5) return 0;
  let a = Math.max(0, Math.min(QT - 2, Math.floor(r))),
    o = Math.max(0, Math.min($T - 2, Math.floor(i))),
    s = Math.min(1, Math.max(0, r - a)),
    c = Math.min(1, Math.max(0, i - o)),
    l = (e) => {
      let t = (t, n) => gE[(n * QT + t) * 2 + e];
      return (
        (t(a, o) * (1 - s) + t(a + 1, o) * s) * (1 - c) +
        (t(a, o + 1) * (1 - s) + t(a + 1, o + 1) * s) * c
      );
    },
    u = l(1),
    d = Math.min(1, Math.max(0, (t - (u + 0.3)) / 0.3));
  return l(0) * (1 - d * d * (3 - 2 * d));
}
async function vE() {
  let e = await fetch(qT);
  if (!e.ok || !e.body) throw Error(`${e.status}`);
  let t = await new Response(
    e.body.pipeThrough(new DecompressionStream(`gzip`)),
  ).arrayBuffer();
  if (t.byteLength !== QT * $T * 2 * 8)
    throw Error(`server_room_light.bin is ${t.byteLength} bytes`);
  let n = new Uint16Array(t);
  (iE.image.data.set(n), (gE = new Float32Array(QT * $T * 2)));
  for (let e = 0; e < QT * $T; e++)
    ((gE[e * 2] = st.fromHalfFloat(n[(QT * $T + e) * 4])),
      (gE[e * 2 + 1] = st.fromHalfFloat(n[(QT * $T + e) * 4 + 1])));
  ((iE.needsUpdate = !0), lx(iE), (sE.value = 1));
}
var yE = !1;
function bE() {
  yE ||
    typeof location > `u` ||
    ((yE = !0),
    vE().catch((e) => {
      console.warn(`[serverLight] the bake didn't load: the room unlit`, e);
    }));
}
var xE = _t.degToRad(-26),
  SE = _t.degToRad(24),
  CE = new M(
    Math.cos(SE) * Math.sin(xE),
    Math.sin(SE),
    Math.cos(SE) * Math.cos(xE),
  ),
  wE = class {
    constructor(e = 4) {
      ((this.pool = e),
        (this.queue = []),
        (this.workers = []),
        (this.workersResolve = []),
        (this.workerStatus = 0),
        (this.workerCreator = null));
    }
    _initWorker(e) {
      if (!this.workers[e]) {
        let t = this.workerCreator();
        (t.addEventListener(`message`, this._onMessage.bind(this, e)),
          (this.workers[e] = t));
      }
    }
    _getIdleWorker() {
      for (let e = 0; e < this.pool; e++)
        if (!(this.workerStatus & (1 << e))) return e;
      return -1;
    }
    _onMessage(e, t) {
      let n = this.workersResolve[e];
      if ((n && n(t), this.queue.length)) {
        let { resolve: t, msg: n, transfer: r } = this.queue.shift();
        ((this.workersResolve[e] = t), this.workers[e].postMessage(n, r));
      } else this.workerStatus ^= 1 << e;
    }
    setWorkerCreator(e) {
      this.workerCreator = e;
    }
    setWorkerLimit(e) {
      this.pool = e;
    }
    postMessage(e, t) {
      return new Promise((n) => {
        let r = this._getIdleWorker();
        r === -1
          ? this.queue.push({ resolve: n, msg: e, transfer: t })
          : (this._initWorker(r),
            (this.workerStatus |= 1 << r),
            (this.workersResolve[r] = n),
            this.workers[r].postMessage(e, t));
      });
    }
    dispose() {
      (this.workers.forEach((e) => e.terminate()),
        (this.workersResolve.length = 0),
        (this.workers.length = 0),
        (this.queue.length = 0),
        (this.workerStatus = 0));
    }
  },
  TE = 1000054e3,
  EE = 1000054001,
  DE = 1000054004,
  OE = 1000054005,
  kE = 1000066e3,
  AE = 1000066004,
  jE = class {
    constructor(e, t, n, r) {
      ((this._dataView = void 0),
        (this._littleEndian = void 0),
        (this._offset = void 0),
        (this._dataView = new DataView(e.buffer, e.byteOffset + t, n)),
        (this._littleEndian = r),
        (this._offset = 0));
    }
    _nextUint8() {
      let e = this._dataView.getUint8(this._offset);
      return ((this._offset += 1), e);
    }
    _nextUint16() {
      let e = this._dataView.getUint16(this._offset, this._littleEndian);
      return ((this._offset += 2), e);
    }
    _nextUint32() {
      let e = this._dataView.getUint32(this._offset, this._littleEndian);
      return ((this._offset += 4), e);
    }
    _nextUint64() {
      let e =
        this._dataView.getUint32(this._offset, this._littleEndian) +
        2 ** 32 *
          this._dataView.getUint32(this._offset + 4, this._littleEndian);
      return ((this._offset += 8), e);
    }
    _nextInt32() {
      let e = this._dataView.getInt32(this._offset, this._littleEndian);
      return ((this._offset += 4), e);
    }
    _nextUint8Array(e) {
      let t = new Uint8Array(
        this._dataView.buffer,
        this._dataView.byteOffset + this._offset,
        e,
      );
      return ((this._offset += e), t);
    }
    _skip(e) {
      return ((this._offset += e), this);
    }
    _scan(e, t = 0) {
      let n = this._offset,
        r = 0;
      for (; this._dataView.getUint8(this._offset) !== t && r < e;)
        (r++, this._offset++);
      return (
        r < e && this._offset++,
        new Uint8Array(this._dataView.buffer, this._dataView.byteOffset + n, r)
      );
    }
  };
new Uint8Array([0]);
var ME = [171, 75, 84, 88, 32, 50, 48, 187, 13, 10, 26, 10];
function NE(e) {
  return new TextDecoder().decode(e);
}
function PE(e) {
  let t = new Uint8Array(e.buffer, e.byteOffset, ME.length);
  if (
    t[0] !== ME[0] ||
    t[1] !== ME[1] ||
    t[2] !== ME[2] ||
    t[3] !== ME[3] ||
    t[4] !== ME[4] ||
    t[5] !== ME[5] ||
    t[6] !== ME[6] ||
    t[7] !== ME[7] ||
    t[8] !== ME[8] ||
    t[9] !== ME[9] ||
    t[10] !== ME[10] ||
    t[11] !== ME[11]
  )
    throw Error(`Missing KTX 2.0 identifier.`);
  let n = {
      vkFormat: 0,
      typeSize: 1,
      pixelWidth: 0,
      pixelHeight: 0,
      pixelDepth: 0,
      layerCount: 0,
      faceCount: 1,
      levelCount: 0,
      supercompressionScheme: 0,
      levels: [],
      dataFormatDescriptor: [
        {
          vendorId: 0,
          descriptorType: 0,
          versionNumber: 2,
          colorModel: 0,
          colorPrimaries: 1,
          transferFunction: 2,
          flags: 0,
          texelBlockDimension: [0, 0, 0, 0],
          bytesPlane: [0, 0, 0, 0, 0, 0, 0, 0],
          samples: [],
        },
      ],
      keyValue: {},
      globalData: null,
    },
    r = 17 * Uint32Array.BYTES_PER_ELEMENT,
    i = new jE(e, ME.length, r, !0);
  ((n.vkFormat = i._nextUint32()),
    (n.typeSize = i._nextUint32()),
    (n.pixelWidth = i._nextUint32()),
    (n.pixelHeight = i._nextUint32()),
    (n.pixelDepth = i._nextUint32()),
    (n.layerCount = i._nextUint32()),
    (n.faceCount = i._nextUint32()),
    (n.levelCount = i._nextUint32()),
    (n.supercompressionScheme = i._nextUint32()));
  let a = i._nextUint32(),
    o = i._nextUint32(),
    s = i._nextUint32(),
    c = i._nextUint32(),
    l = i._nextUint64(),
    u = i._nextUint64(),
    d = 3 * Math.max(n.levelCount, 1) * 8,
    f = new jE(e, ME.length + r, d, !0);
  for (let t = 0, r = Math.max(n.levelCount, 1); t < r; t++)
    n.levels.push({
      levelData: new Uint8Array(
        e.buffer,
        e.byteOffset + f._nextUint64(),
        f._nextUint64(),
      ),
      uncompressedByteLength: f._nextUint64(),
    });
  let p = new jE(e, a, o, !0);
  p._skip(4);
  let m = p._nextUint16(),
    h = p._nextUint16(),
    g = p._nextUint16(),
    _ = p._nextUint16(),
    v = {
      vendorId: m,
      descriptorType: h,
      versionNumber: g,
      colorModel: p._nextUint8(),
      colorPrimaries: p._nextUint8(),
      transferFunction: p._nextUint8(),
      flags: p._nextUint8(),
      texelBlockDimension: [
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
      ],
      bytesPlane: [
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
      ],
      samples: [],
    },
    y = (_ / 4 - 6) / 4;
  for (let e = 0; e < y; e++) {
    let t = {
      bitOffset: p._nextUint16(),
      bitLength: p._nextUint8(),
      channelType: p._nextUint8(),
      samplePosition: [
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
        p._nextUint8(),
      ],
      sampleLower: -1 / 0,
      sampleUpper: 1 / 0,
    };
    (64 & t.channelType
      ? ((t.sampleLower = p._nextInt32()), (t.sampleUpper = p._nextInt32()))
      : ((t.sampleLower = p._nextUint32()), (t.sampleUpper = p._nextUint32())),
      (v.samples[e] = t));
  }
  ((n.dataFormatDescriptor.length = 0), n.dataFormatDescriptor.push(v));
  let b = new jE(e, s, c, !0);
  for (; b._offset < c;) {
    let e = b._nextUint32(),
      t = b._scan(e),
      r = NE(t);
    if (
      ((n.keyValue[r] = b._nextUint8Array(e - t.byteLength - 1)),
      r.match(/^ktx/i))
    ) {
      let e = NE(n.keyValue[r]);
      n.keyValue[r] = e.substring(0, e.lastIndexOf(`\0`));
    }
    b._skip(e % 4 ? 4 - (e % 4) : 0);
  }
  if (u <= 0) return n;
  let x = new jE(e, l, u, !0),
    S = x._nextUint16(),
    C = x._nextUint16(),
    w = x._nextUint32(),
    T = x._nextUint32(),
    E = x._nextUint32(),
    ee = x._nextUint32(),
    D = [];
  for (let e = 0, t = Math.max(n.levelCount, 1); e < t; e++)
    D.push({
      imageFlags: x._nextUint32(),
      rgbSliceByteOffset: x._nextUint32(),
      rgbSliceByteLength: x._nextUint32(),
      alphaSliceByteOffset: x._nextUint32(),
      alphaSliceByteLength: x._nextUint32(),
    });
  let O = l + x._offset,
    k = O + w,
    A = k + T,
    te = A + E;
  return (
    (n.globalData = {
      endpointCount: S,
      selectorCount: C,
      imageDescs: D,
      endpointsData: new Uint8Array(e.buffer, e.byteOffset + O, w),
      selectorsData: new Uint8Array(e.buffer, e.byteOffset + k, T),
      tablesData: new Uint8Array(e.buffer, e.byteOffset + A, E),
      extendedData: new Uint8Array(e.buffer, e.byteOffset + te, ee),
    }),
    n
  );
}
var FE,
  IE,
  LE,
  RE = {
    env: {
      emscripten_notify_memory_growth: function (e) {
        LE = new Uint8Array(IE.exports.memory.buffer);
      },
    },
  },
  zE = class {
    init() {
      return (
        FE ||
        ((FE =
          typeof fetch < `u`
            ? fetch(`data:application/wasm;base64,` + BE)
                .then((e) => e.arrayBuffer())
                .then((e) => WebAssembly.instantiate(e, RE))
                .then(this._init)
            : WebAssembly.instantiate(Buffer.from(BE, `base64`), RE).then(
                this._init,
              )),
        FE)
      );
    }
    _init(e) {
      ((IE = e.instance), RE.env.emscripten_notify_memory_growth(0));
    }
    decode(e, t = 0) {
      if (!IE) throw Error(`ZSTDDecoder: Await .init() before decoding.`);
      let n = e.byteLength,
        r = IE.exports.malloc(n);
      (LE.set(e, r),
        (t ||= Number(IE.exports.ZSTD_findDecompressedSize(r, n))));
      let i = IE.exports.malloc(t),
        a = IE.exports.ZSTD_decompress(i, t, r, n),
        o = LE.slice(i, i + a);
      return (IE.exports.free(r), IE.exports.free(i), o);
    }
  },
  BE = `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IAMNACAEQQNxBEADQCACRQ0FIAAgAkF/aiICaiIDIAEgAmotAAA6AAAgA0EDcQ0ACwsgAkEDTQ0AA0AgACACQXxqIgJqIAEgAmooAgA2AgAgAkEDSw0ACwsgAkUNAgNAIAAgAkF/aiICaiABIAJqLQAAOgAAIAINAAsMAgsgAkEDTQ0AIAIhBANAIAMgASgCADYCACABQQRqIQEgA0EEaiEDIARBfGoiBEEDSw0ACyACQQNxIQILIAJFDQADQCADIAEtAAA6AAAgA0EBaiEDIAFBAWohASACQX9qIgINAAsLIAAL8wICAn8BfgJAIAJFDQAgACACaiIDQX9qIAE6AAAgACABOgAAIAJBA0kNACADQX5qIAE6AAAgACABOgABIANBfWogAToAACAAIAE6AAIgAkEHSQ0AIANBfGogAToAACAAIAE6AAMgAkEJSQ0AIABBACAAa0EDcSIEaiIDIAFB/wFxQYGChAhsIgE2AgAgAyACIARrQXxxIgRqIgJBfGogATYCACAEQQlJDQAgAyABNgIIIAMgATYCBCACQXhqIAE2AgAgAkF0aiABNgIAIARBGUkNACADIAE2AhggAyABNgIUIAMgATYCECADIAE2AgwgAkFwaiABNgIAIAJBbGogATYCACACQWhqIAE2AgAgAkFkaiABNgIAIAQgA0EEcUEYciIEayICQSBJDQAgAa0iBUIghiAFhCEFIAMgBGohAQNAIAEgBTcDGCABIAU3AxAgASAFNwMIIAEgBTcDACABQSBqIQEgAkFgaiICQR9LDQALCyAACy8BAn8gACgCBCAAKAIAQQJ0aiICLQACIQMgACACLwEAIAEgAi0AAxAIajYCACADCy8BAn8gACgCBCAAKAIAQQJ0aiICLQACIQMgACACLwEAIAEgAi0AAxAFajYCACADCx8AIAAgASACKAIEEAg2AgAgARAEGiAAIAJBCGo2AgQLCAAgAGdBH3MLugUBDX8jAEEQayIKJAACfyAEQQNNBEAgCkEANgIMIApBDGogAyAEEAsaIAAgASACIApBDGpBBBAVIgBBbCAAEAMbIAAgACAESxsMAQsgAEEAIAEoAgBBAXRBAmoQECENQVQgAygAACIGQQ9xIgBBCksNABogAiAAQQVqNgIAIAMgBGoiAkF8aiEMIAJBeWohDiACQXtqIRAgAEEGaiELQQQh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ASIDNgLE4AEgACgCvOABIQQgACABNgK84AEgACABIAJqNgK44AEgACABIAQgA2tqNgLA4AELpgEBAX8gACAAKALs4QEQFjYCyOABIABCADcD+OABIABCADcDuOABIABBwOABakIANwMAIABBqNAAaiIBQYyAgOAANgIAIABBADYCmOIBIABCADcDiOEBIABCAzcDgOEBIABBrNABakHgEikCADcCACAAQbTQAWpB6BIoAgA2AgAgACABNgIMIAAgAEGYIGo2AgggACAAQaAwajYCBCAAIABBEGo2AgALYQEBf0G4fyEDAkAgAUEDSQ0AIAIgABAhIgFBA3YiADYCCCACIAFBAXE2AgQgAiABQQF2QQNxIgM2AgACQCADQX9qIgFBAksNAAJAIAFBAWsOAgEAAgtBbA8LIAAhAwsgAwsMACAAIAEgAkEAEC4LiAQCA38CfiADEBYhBCAAQQBBKBAQIQAgBCACSwRAIAQPCyABRQRAQX8PCwJAAkAgA0EBRg0AIAEoAAAiBkGo6r5pRg0AQXYhAyAGQXBxQdDUtMIBRw0BQQghAyACQQhJDQEgAEEAQSgQECEAIAEoAAQhASAAQQE2AhQgACABrTcDAEEADwsgASACIAMQLyIDIAJLDQAgACADNgIYQXIhAyABIARqIgVBf2otAAAiAkEIcQ0AIAJBIHEiBkUEQEFwIQMgBS0AACIFQacBSw0BIAVBB3GtQgEgBUEDdkEKaq2GIgdCA4h+IAd8IQggBEEBaiEECyACQQZ2IQMgAkECdiEFAkAgAkEDcUF/aiICQQJLBEBBACECDAELAkACQAJAIAJBAWsOAgECAAsgASAEai0AACECIARBAWohBAwCCyABIARqLwAAIQIgBEECaiEEDAELIAEgBGooAAAhAiAEQQRqIQQLIAVBAXEhBQJ+AkACQAJAIANBf2oiA0ECTQRAIANBAWsOAgIDAQtCfyAGRQ0DGiABIARqMQAADAMLIAEgBGovAACtQoACfAwCCyABIARqKAAArQwBCyABIARqKQAACyEHIAAgBTYCICAAIAI2AhwgACAHNwMAQQAhAyAAQQA2AhQgACAHIAggBhsiBzcDCCAAIAdCgIAIIAdCgIAIVBs+AhALIAMLWwEBf0G4fyEDIAIQFiICIAFNBH8gACACakF/ai0AACIAQQNxQQJ0QaAeaigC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C0Egak8NAQsgByAHKQNoNwMQIAcgBykDYDcDCCAEIA0gB0EIaiAHQdwAaiAPIA4gESAQEB4hCwwBCyACIARqIQggBCAKEAcgAkERTwRAIARBEGohAgNAIAIgCkEQaiIKEAcgAkEQaiICIAhJDQALCyAIIAlrIQIgByATNgJcIAkgCCAOa0sEQCAJIAggEWtLBEBBbCELDAILIBAgAiAOayICaiIKIANqIBBNBEAgCCAKIAMQDxoMAgsgCCAKQQAgAmsQDyEIIAcgAiADaiIDNgJkIAggAmshCCAOIQILIAlBEE8EQCADIAhqIQMDQCAIIAIQByACQRBqIQIgCEEQaiIIIANJDQALDAELAkAgCUEHTQRAIAggAi0AADoAACAIIAItAAE6AAEgCCACLQACOgACIAggAi0AAzoAAyAIQQRqIAIgCUECdCIDQcAeaigCAGoiAhAXIAIgA0HgHmooAgBrIQIgBygCZCEDDAELIAggAhAMCyADQQlJDQAgAyAIaiEDIAhBCGoiCCACQQhqIgJrQQ9MBEADQCAIIAIQDCACQQhqIQIgCEEIaiIIIANJDQAMAgALAAsDQCAIIAIQByACQRBqIQIgCEEQaiIIIANJDQALCyAHQRhqEAQaIAsgDCALEAMiAhshDCAEIAQgC2ogAhshBCAFQX9qIgUNAAsgDBADDQFBbCEMIAdBGGoQBEECSQ0BQQAhCANAIAhBA0cEQCAAIAhBAnQiAmpBrNABaiACIAdqKAJENgIAIAhBAWohCAwBCwsgBygCXCEIC0G6fyEMIA8gCGsiACANIARrSw0AIAQEfyAEIAggABALIABqBUEACyABayEMCyAHQfAAaiQAIAwLkRcCFn8FfiMAQdABayIHJAAgByAAKALw4QEiCDYCvAEgASACaiESIAggACgCgOIBaiETAkACQCAFRQRAIAEhAwwBCyAAKALE4AEhESAAKALA4AEhFSAAKAK84AEhDyAAQQE2AozhAUEAIQgDQCAIQQNHBEAgByAIQQJ0IgJqIAAgAmpBrNABaigCADYCVCAIQQFqIQgMAQsLIAcgETYCZCAHIA82AmAgByABIA9rNgJoQWwhECAHQShqIAMgBBAGEAMNASAFQQQgBUEESBshFyAHQTxqIAdBKGogACgCABATIAdBxABqIAdBKGogACgCCBATIAdBzABqIAdBKGogACgCBBATQQAhBCAHQeAAaiEMIAdB5ABqIQoDQCAHQShqEARBAksgBCAXTnJFBEAgBygCQCAHKAI8QQN0aikCACIdQhCIp0H/AXEhCyAHKAJQIAcoAkxBA3RqKQIAIh5CEIinQf8BcSEJIAcoAkggBygCREEDdGopAgAiH0IgiKchCCAeQiCIISAgHUIgiKchAgJAIB9CEIinQf8BcSIDQQJPBEACQCAGRSADQRlJckUEQCAIIAdBKGogA0EgIAcoAixrIg0gDSADSxsiDRAFIAMgDWsiA3RqIQggB0EoahAEGiADRQ0BIAdBKGogAxAFIAhqIQgMAQsgB0EoaiADEAUgCGohCCAHQShqEAQaCyAHKQJUISEgByAINgJUIAcgITcDWAwBCwJAIANFBEAgAgRAIAcoAlQhCAwDCyAHKAJYIQgMAQsCQAJAIAdBKGpBARAFIAggAkVqaiIDQQNGBEAgBygCVEF/aiIDIANFaiEIDAELIANBAnQgB2ooAlQiCCAIRWohCCADQQFGDQELIAcgBygCWDYCXAsLIAcgBygCVDYCWCAHIAg2AlQLICCnIQMgCQRAIAdBKGogCRAFIANqIQMLIAkgC2pBFE8EQCAHQShqEAQaCyALBEAgB0EoaiALEAUgAmohAgsgB0EoahAEGiAHIAcoAmggAmoiCSADajYCaCAKIAwgCCAJSxsoAgAhDSAHIAdBKGogHUIYiKdB/wFxEAggHadB//8DcWo2AjwgByAHQShqIB5CGIinQf8BcRAIIB6nQf//A3FqNgJMIAdBKGoQBBogB0EoaiAfQhiIp0H/AXEQCCEOIAdB8ABqIARBBHRqIgsgCSANaiAIazYCDCALIAg2AgggCyADNgIEIAsgAjYCACAHIA4gH6dB//8DcWo2AkQgBEEBaiEEDAELCyAEIBdIDQEgEkFgaiEYIAdB4ABqIRogB0HkAGohGyABIQMDQCAHQShqEARBAksgBCAFTnJFBEAgBygCQCAHKAI8QQN0aikCACIdQhCIp0H/AXEhCyAHKAJQIAcoAkxBA3RqKQIAIh5CEIinQf8BcSEIIAcoAkggBygCREEDdGopAgAiH0IgiKchCSAeQiCIISAgHUIgiKchDAJAIB9CEIinQf8BcSICQQJPBEACQCAGRSACQRlJckUEQCAJIAdBKGogAkEgIAcoAixrIgogCiACSxsiChAFIAIgCmsiAnRqIQkgB0EoahAEGiACRQ0BIAdBKGogAhAFIAlqIQkMAQsgB0EoaiACEAUgCWohCSAHQShqEAQaCyAHKQJUISEgByAJNgJUIAcgITcDWAwBCwJAIAJFBEAgDARAIAcoAlQhCQwDCyAHKAJYIQkMAQsCQAJAIAdBKGpBARAFIAkgDEVqaiICQQNGBEAgBygCVEF/aiICIAJFaiEJDAELIAJBAnQgB2ooAlQiCSAJRWohCSACQQFGDQELIAcgBygCWDYCXAsLIAcgBygCVDYCWCAHIAk2AlQLICCnIRQgCARAIAdBKGogCBAFIBRqIRQLIAggC2pBFE8EQCAHQShqEAQaCyALBEAgB0EoaiALEAUgDGohDAsgB0EoahAEGiAHIAcoAmggDGoiGSAUajYCaCAbIBogCSAZSxsoAgAhHCAHIAdBKGogHUIYiKdB/wFxEAggHadB//8DcWo2AjwgByAHQShqIB5CGIinQf8BcRAIIB6nQf//A3FqNgJMIAdBKGoQBBogByAHQShqIB9CGIinQf8BcRAIIB+nQf//A3FqNgJEIAcgB0HwAGogBEEDcUEEdGoiDSkDCCIdNwPIASAHIA0pAwAiHjcDwAECQAJAAkAgBygCvAEiDiAepyICaiIWIBNLDQAgAyAHKALEASIKIAJqIgtqIBhLDQAgEiADayALQSBqTw0BCyAHIAcpA8gBNwMQIAcgBykDwAE3AwggAyASIAdBCGogB0G8AWogEyAPIBUgERAeIQsMAQsgAiADaiEIIAMgDhAHIAJBEU8EQCADQRBqIQIDQCACIA5BEGoiDhAHIAJBEGoiAiAISQ0ACwsgCCAdpyIOayECIAcgFjYCvAEgDiAIIA9rSwRAIA4gCCAVa0sEQEFsIQsMAgsgESACIA9rIgJqIhYgCmogEU0EQCAIIBYgChAPGgwCCyAIIBZBACACaxAPIQggByACIApqIgo2AsQBIAggAmshCCAPIQILIA5BEE8EQCAIIApqIQoDQCAIIAIQByACQRBqIQIgCEEQaiIIIApJDQALDAELAkAgDkEHTQRAIAggAi0AADoAACAIIAItAAE6AAEgCCACLQACOgACIAggAi0AAzoAAyAIQQRqIAIgDkECdCIKQcAeaigCAGoiAhAXIAIgCkHgHmooAgBrIQIgBygCxAEhCgwBCyAIIAIQDAsgCkEJSQ0AIAggCmohCiAIQQhqIgggAkEIaiICa0EPTARAA0AgCCACEAwgAkEIaiECIAhBCGoiCCAKSQ0ADAIACwALA0AgCCACEAcgAkEQaiECIAhBEGoiCCAKSQ0ACwsgCxADBEAgCyEQDAQFIA0gDDYCACANIBkgHGogCWs2AgwgDSAJNgIIIA0gFDYCBCAEQQFqIQQgAyALaiEDDAILAAsLIAQgBUgNASAEIBdrIQtBACEEA0AgCyAFSARAIAcgB0HwAGogC0EDcUEEdGoiAikDCCIdNwPIASAHIAIpAwAiHjcDwAECQAJAAkAgBygCvAEiDCAepyICaiIKIBNLDQAgAyAHKALEASIJIAJqIhBqIBhLDQAgEiADayAQQSBqTw0BCyAHIAcpA8gBNwMgIAcgBykDwAE3AxggAyASIAdBGGogB0G8AWogEyAPIBUgERAeIRAMAQsgAiADaiEIIAMgDBAHIAJBEU8EQCADQRBqIQIDQCACIAxBEGoiDBAHIAJBEGoiAiAISQ0ACwsgCCAdpyIGayECIAcgCjYCvAEgBiAIIA9rSwRAIAYgCCAVa0sEQEFsIRAMAgsgESACIA9rIgJqIgwgCWogEU0EQCAIIAwgCRAPGgwCCyAIIAxBACACaxAPIQggByACIAlqIgk2AsQBIAggAmshCCAPIQILIAZBEE8EQCAIIAlqIQYDQCAIIAIQByACQRBqIQIgCEEQaiIIIAZJDQALDAELAkAgBkEHTQRAIAggAi0AADoAACAIIAItAAE6AAEgCCACLQACOgACIAggAi0AAzoAAyAIQQRqIAIgBkECdCIGQcAeaigCAGoiAhAXIAIgBkHgHmooAgBrIQIgBygCxAEhCQwBCyAIIAIQDAsgCUEJSQ0AIAggCWohBiAIQQhqIgggAkEIaiICa0EPTARAA0AgCCACEAwgAkEIaiECIAhBCGoiCCAGSQ0ADAIACwALA0AgCCACEAcgAkEQaiECIAhBEGoiCCAGSQ0ACwsgEBADDQMgC0EBaiELIAMgEGohAwwBCwsDQCAEQQNHBEAgACAEQQJ0IgJqQazQAWogAiAHaigCVDYCACAEQQFqIQQMAQsLIAcoArwBIQgLQbp/IRAgEyAIayIAIBIgA2tLDQAgAwR/IAMgCCAAEAsgAGoFQQALIAFrIRALIAdB0AFqJAAgEAslACAAQgA3AgAgAEEAOwEIIABBADoACyAAIAE2AgwgACACOgAKC7QFAQN/IwBBMGsiBCQAIABB/wFqIgVBfWohBgJAIAMvAQIEQCAEQRhqIAEgAhAGIgIQAw0BIARBEGogBEEYaiADEBwgBEEIaiAEQRhqIAMQHCAAIQMDQAJAIARBGGoQBCADIAZPckUEQCADIARBEGogBEEYahASOgAAIAMgBEEIaiAEQRhqEBI6AAEgBEEYahAERQ0BIANBAmohAwsgBUF+aiEFAn8DQEG6fyECIAMiASAFSw0FIAEgBEEQaiAEQRhqEBI6AAAgAUEBaiEDIARBGGoQBEEDRgRAQQIhAiAEQQhqDAILIAMgBUsNBSABIARBCGogBEEYahASOgABIAFBAmohA0EDIQIgBEEYahAEQQNHDQALIARBEGoLIQUgAyAFIARBGGoQEjoAACABIAJqIABrIQIMAwsgAyAEQRBqIARBGGoQEjoAAiADIARBCGogBEEYahASOgADIANBBGohAwwAAAsACyAEQRhqIAEgAhAGIgIQAw0AIARBEGogBEEYaiADEBwgBEEIaiAEQRhqIAMQHCAAIQMDQAJAIARBGGoQBCADIAZPckUEQCADIARBEGogBEEYahAROgAAIAMgBEEIaiAEQRhqEBE6AAEgBEEYahAERQ0BIANBAmohAwsgBUF+aiEFAn8DQEG6fyECIAMiASAFSw0EIAEgBEEQaiAEQRhqEBE6AAAgAUEBaiEDIARBGGoQBEEDRgRAQQIhAiAEQQhqDAILIAMgBUsNBCABIARBCGogBEEYahAROgABIAFBAmohA0EDIQIgBEEYahAEQQNHDQALIARBEGoLIQUgAyAFIARBGGoQEToAACABIAJqIABrIQIMAgsgAyAEQRBqIARBGGoQEToAAiADIARBCGogBEEYahAROgADIANBBGohAwwAAAsACyAEQTBqJAAgAgtpAQF/An8CQAJAIAJBB00NACABKAAAQbfIwuF+Rw0AIAAgASgABDYCmOIBQWIgAEEQaiABIAIQPiIDEAMNAhogAEKBgICAEDcDiOEBIAAgASADaiACIANrECoMAQsgACABIAIQKgtBAAsLrQMBBn8jAEGAAWsiAyQAQWIhCAJAIAJBCUkNACAAQZjQAGogAUEIaiIEIAJBeGogAEGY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wOABCwutAgIEfwF+IwBBQGoiBCQAAkACQCACQQhJDQAgASgAAEFwcUHQ1LTCAUcNACABIAIQIiEBIABCADcDCCAAQQA2AgQgACABNgIADAELIARBGGogASACEC0iAxADBEAgACADEBoMAQsgAwRAIABBuH8QGgwBCyACIAQoAjAiA2shAiABIANqIQMDQAJAIAAgAyACIARBCGoQLCIFEAMEfyAFBSACIAVBA2oiBU8NAUG4fwsQGgwCCyAGQQFqIQYgAiAFayECIAMgBWohAyAEKAIMRQ0ACyAEKAI4BEAgAkEDTQRAIABBuH8QGgwCCyADQQRqIQMLIAQoAighAiAEKQMYIQcgAEEANgIEIAAgAyABazYCACAAIAIgBmytIAcgB0J/URs3AwgLIARBQGskAAslAQF/IwBBEGsiAiQAIAIgACABEFEgAigCACEAIAJBEGokACAAC30BBH8jAEGQBGsiBCQAIARB/wE2AggCQCAEQRBqIARBCGogBEEMaiABIAIQFSIGEAMEQCAGIQUMAQtBVCEFIAQoAgwiB0EGSw0AIAMgBEEQaiAEKAIIIAcQQSIFEAMNACAAIAEgBmogAiAGayADEDwhBQsgBEGQBGokACAFC4cBAgJ/An5BABAWIQMCQANAIAEgA08EQAJAIAAoAABBcHFB0NS0wgFGBEAgACABECIiAhADRQ0BQn4PCyAAIAEQVSIEQn1WDQMgBCAFfCIFIARUIQJCfiEEIAINAyAAIAEQUiICEAMNAwsgASACayEBIAAgAmohAAwBCwtCfiAFIAEbIQQLIAQLPwIBfwF+IwBBMGsiAiQAAn5CfiACQQhqIAAgARAtDQAaQgAgAigCHEEBRg0AGiACKQMICyEDIAJBMGokACADC40BAQJ/IwBBMGsiASQAAkAgAEUNACAAKAKI4gENACABIABB/OEBaigCADYCKCABIAApAvThATcDICAAEDAgACgCqOIBIQIgASABKAIoNgIYIAEgASkDIDcDECACIAFBEGoQGyAAQQA2AqjiASABIAEoAig2AgggASABKQMgNwMAIAAgARAbCyABQTBqJAALKgECfyMAQRBrIgAkACAAQQA2AgggAEIANwMAIAAQWCEBIABBEGokACABC4cBAQN/IwBBEGsiAiQAAkAgACgCAEUgACgCBEVzDQAgAiAAKAIINgIIIAIgACkCADcDAAJ/IAIoAgAiAQRAIAIoAghBqOMJIAERBQAMAQtBqOMJECgLIgFFDQAgASAAKQIANwL04QEgAUH84QFqIAAoAgg2AgAgARBZIAEhAwsgAkEQaiQAIAMLywEBAn8jAEEgayIBJAAgAEGBgIDAADYCtOIBIABBADYCiOIBIABBADYC7OEBIABCADcDkOIBIABBADYCpOMJIABBADYC3OIBIABCADcCzOIBIABBADYCvOIBIABBADYCxOABIABCADcCnOIBIABBpOIBakIANwIAIABBrOIBakEANgIAIAFCADcCECABQgA3AhggASABKQMYNwMIIAEgASkDEDcDACABKAIIQQh2QQFxIQIgAEEANgLg4gEgACACNgKM4gEgAUEgaiQAC3YBA38jAEEwayIBJAAgAARAIAEgAEHE0AFqIgIoAgA2AiggASAAKQK80AE3AyAgACgCACEDIAEgAigCADYCGCABIAApArzQATcDECADIAFBEGoQGyABIAEoAig2AgggASABKQMgNwMAIAAgARAbCyABQTBqJAALzAEBAX8gACABKAK00AE2ApjiASAAIAEoAgQiAjYCwOABIAAgAjYCvOABIAAgAiABKAIIaiICNgK44AEgACACNgLE4AEgASgCuNABBEAgAEKBgICAEDcDiOEBIAAgAUGk0ABqNgIMIAAgAUGUIGo2AgggACABQZwwajYCBCAAIAFBDGo2AgAgAEGs0AFqIAFBqNABaigCADYCACAAQbDQAWogAUGs0AFqKAIANgIAIABBtNABaiABQbDQAWooAgA2AgAPCyAAQgA3A4jhAQs7ACACRQRAQbp/DwsgBEUEQEFsDwsgAiAEEGAEQCAAIAEgAiADIAQgBRBhDwsgACABIAIgAyAEIAUQZQtGAQF/IwBBEGsiBSQAIAVBCGogBBAOAn8gBS0ACQRAIAAgASACIAMgBBAyDAELIAAgASACIAMgBBA0CyEAIAVBEGokACAACzQAIAAgAyAEIAUQNiIFEAMEQCAFDwsgBSAESQR/IAEgAiADIAVqIAQgBWsgABA1BUG4fwsLRgEBfyMAQRBrIgUkACAFQQhqIAQQDgJ/IAUtAAkEQCAAIAEgAiADIAQQYgwBCyAAIAEgAiADIAQQNQshACAFQRBqJAAgAAtZAQF/QQ8hAiABIABJBEAgAUEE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`,
  VE = `display-p3`,
  HE = `display-p3-linear`;
({ ...fe.spaces[Se] });
var UE = new URL(
    new URL(`basis_transcoder-gz-VXdx5NbI.wasm`, import.meta.url).href,
    `` + import.meta.url,
  ).toString(),
  WE = new URL(
    new URL(`basis_transcoder-o4Hde_L7.js`, import.meta.url).href,
    `` + import.meta.url,
  ).toString(),
  GE = new WeakMap(),
  KE = 0,
  qE,
  JE = class e extends ye {
    constructor(e) {
      (super(e),
        (this.isKTX2Loader = !0),
        (this.transcoderPath = ``),
        (this.transcoderBinary = null),
        (this.transcoderPending = null),
        (this.workerPool = new wE()),
        (this.workerSourceURL = ``),
        (this.workerConfig = null),
        typeof MSC_TRANSCODER < `u` &&
          console.warn(
            `THREE.KTX2Loader: Please update to latest "basis_transcoder". "msc_basis_transcoder" is no longer supported in three.js r125+.`,
          ));
    }
    setTranscoderPath(e) {
      return ((this.transcoderPath = e), this);
    }
    setWorkerLimit(e) {
      return (this.workerPool.setWorkerLimit(e), this);
    }
    async detectSupportAsync(e) {
      return (
        console.warn(
          `KTX2Loader: "detectSupportAsync()" has been deprecated. Use "detectSupport()" and "await renderer.init();" when creating the renderer.`,
        ),
        await e.init(),
        this.detectSupport(e)
      );
    }
    detectSupport(e) {
      return (
        e.isWebGPURenderer === !0
          ? (this.workerConfig = {
              astcSupported: e.hasFeature(`texture-compression-astc`),
              astcHDRSupported: !1,
              etc1Supported: e.hasFeature(`texture-compression-etc1`),
              etc2Supported: e.hasFeature(`texture-compression-etc2`),
              dxtSupported: e.hasFeature(`texture-compression-s3tc`),
              bptcSupported: e.hasFeature(`texture-compression-bc`),
              pvrtcSupported: e.hasFeature(`texture-compression-pvrtc`),
            })
          : ((this.workerConfig = {
              astcSupported: e.extensions.has(`WEBGL_compressed_texture_astc`),
              astcHDRSupported:
                e.extensions.has(`WEBGL_compressed_texture_astc`) &&
                e.extensions
                  .get(`WEBGL_compressed_texture_astc`)
                  .getSupportedProfiles()
                  .includes(`hdr`),
              etc1Supported: e.extensions.has(`WEBGL_compressed_texture_etc1`),
              etc2Supported: e.extensions.has(`WEBGL_compressed_texture_etc`),
              dxtSupported: e.extensions.has(`WEBGL_compressed_texture_s3tc`),
              bptcSupported: e.extensions.has(`EXT_texture_compression_bptc`),
              pvrtcSupported:
                e.extensions.has(`WEBGL_compressed_texture_pvrtc`) ||
                e.extensions.has(`WEBKIT_WEBGL_compressed_texture_pvrtc`),
            }),
            typeof navigator < `u` &&
              navigator.platform !== void 0 &&
              navigator.userAgent !== void 0 &&
              navigator.platform.indexOf(`Linux`) >= 0 &&
              navigator.userAgent.indexOf(`Android`) < 0 &&
              this.workerConfig.astcSupported &&
              this.workerConfig.etc2Supported &&
              this.workerConfig.bptcSupported &&
              this.workerConfig.dxtSupported &&
              ((this.workerConfig.astcSupported = !1),
              (this.workerConfig.etc1Supported = !1),
              (this.workerConfig.etc2Supported = !1))),
        this
      );
    }
    init() {
      if (!this.transcoderPending) {
        let t = new de(this.manager);
        (t.setPriority(this.priority),
          t.setCache(this.cache),
          t.setWithCredentials(this.withCredentials));
        let n = new de(this.manager);
        (n.setPriority(this.priority),
          n.setCache(this.cache),
          n.setWithCredentials(this.withCredentials),
          n.setResponseType(`arraybuffer`));
        let r, i;
        (this.transcoderPath === ``
          ? ((r = t.loadAsync(WE)), (i = n.loadAsync(UE)))
          : (t.setPath(this.transcoderPath),
            (r = t.loadAsync(`basis_transcoder.js`)),
            n.setPath(this.transcoderPath),
            (i = n.loadAsync(`basis_transcoder.wasm`))),
          (this.transcoderPending = Promise.all([r, i]).then(([t, n]) => {
            let r = e.BasisWorker.toString(),
              i = [
                `/* constants */`,
                `let _EngineFormat = ` + JSON.stringify(e.EngineFormat),
                `let _EngineType = ` + JSON.stringify(e.EngineType),
                `let _TranscoderFormat = ` + JSON.stringify(e.TranscoderFormat),
                `let _BasisFormat = ` + JSON.stringify(e.BasisFormat),
                `/* basis_transcoder.js */`,
                t,
                `/* worker */`,
                r.substring(r.indexOf(`{`) + 1, r.lastIndexOf(`}`)),
              ].join(`
`);
            ((this.workerSourceURL = URL.createObjectURL(new Blob([i]))),
              (this.transcoderBinary = n),
              this.workerPool.setWorkerCreator(() => {
                let e = new Worker(this.workerSourceURL),
                  t = this.transcoderBinary.slice(0);
                return (
                  e.postMessage(
                    {
                      type: `init`,
                      config: this.workerConfig,
                      transcoderBinary: t,
                    },
                    [t],
                  ),
                  e
                );
              }));
          })),
          KE > 0 &&
            console.warn(
              `THREE.KTX2Loader: Multiple active KTX2 loaders may cause performance issues. Use a single KTX2Loader instance, or call .dispose() on old instances.`,
            ),
          KE++);
      }
      return this.transcoderPending;
    }
    load(e, t, n, r) {
      if (this.workerConfig === null)
        throw Error(
          "THREE.KTX2Loader: Missing initialization with `.detectSupport( renderer )`.",
        );
      let i = new de(this.manager);
      (i.setPriority(this.priority),
        i.setCache(this.cache),
        i.setPath(this.path),
        i.setCrossOrigin(this.crossOrigin),
        i.setWithCredentials(this.withCredentials),
        i.setRequestHeader(this.requestHeader),
        i.setResponseType(`arraybuffer`),
        i.load(
          e,
          (e) => {
            this.parse(e, t, r);
          },
          n,
          r,
        ));
    }
    parse(e, t, n) {
      if (this.workerConfig === null)
        throw Error(
          "THREE.KTX2Loader: Missing initialization with `.detectSupport( renderer )`.",
        );
      if (GE.has(e)) return GE.get(e).promise.then(t).catch(n);
      this._createTexture(e)
        .then((e) => (t ? t(e) : null))
        .catch(n);
    }
    _createTextureFrom(e, t) {
      let {
        type: n,
        error: r,
        data: {
          faces: i,
          width: a,
          height: o,
          format: s,
          type: c,
          dfdFlags: l,
        },
      } = e;
      if (n === `error`) return Promise.reject(r);
      let u;
      if (t.faceCount === 6) u = new ge(i, s, c);
      else {
        let e = i[0].mipmaps;
        u =
          t.layerCount > 1
            ? new ut(e, a, o, t.layerCount, s, c)
            : new Me(e, a, o, s, c);
      }
      return (
        (u.minFilter = i[0].mipmaps.length === 1 ? Ce : me),
        (u.magFilter = Ce),
        (u.generateMipmaps = !1),
        (u.needsUpdate = !0),
        (u.colorSpace = eD(t)),
        (u.premultiplyAlpha = !!(l & 1)),
        u
      );
    }
    async _createTexture(e, t = {}) {
      let n = PE(new Uint8Array(e)),
        r =
          n.vkFormat === 1000066e3 &&
          n.dataFormatDescriptor[0].colorModel === 167;
      if (!(n.vkFormat === 0 || (r && !this.workerConfig.astcHDRSupported)))
        return $E(n);
      let i = t,
        a = this.init()
          .then(() =>
            this.workerPool.postMessage(
              { type: `transcode`, buffer: e, taskConfig: i },
              [e],
            ),
          )
          .then((e) => this._createTextureFrom(e.data, n));
      return (GE.set(e, { promise: a }), a);
    }
    dispose() {
      (this.workerPool.dispose(),
        this.workerSourceURL && URL.revokeObjectURL(this.workerSourceURL),
        KE--);
    }
  };
((JE.BasisFormat = { ETC1S: 0, UASTC: 1, UASTC_HDR: 2 }),
  (JE.TranscoderFormat = {
    ETC1: 0,
    ETC2: 1,
    BC1: 2,
    BC3: 3,
    BC4: 4,
    BC5: 5,
    BC7_M6_OPAQUE_ONLY: 6,
    BC7_M5: 7,
    PVRTC1_4_RGB: 8,
    PVRTC1_4_RGBA: 9,
    ASTC_4x4: 10,
    ATC_RGB: 11,
    ATC_RGBA_INTERPOLATED_ALPHA: 12,
    RGBA32: 13,
    RGB565: 14,
    BGR565: 15,
    RGBA4444: 16,
    BC6H: 22,
    RGB_HALF: 24,
    RGBA_HALF: 25,
  }),
  (JE.EngineFormat = {
    RGBAFormat: A,
    RGBA_ASTC_4x4_Format: mt,
    RGB_BPTC_UNSIGNED_Format: ue,
    RGBA_BPTC_Format: Qe,
    RGBA_ETC2_EAC_Format: Ze,
    RGBA_PVRTC_4BPPV1_Format: yt,
    RGBA_S3TC_DXT5_Format: xt,
    RGB_ETC1_Format: oe,
    RGB_ETC2_Format: xe,
    RGB_PVRTC_4BPPV1_Format: re,
    RGBA_S3TC_DXT1_Format: Ct,
  }),
  (JE.EngineType = { UnsignedByteType: N, HalfFloatType: Fe, FloatType: we }),
  (JE.BasisWorker = function () {
    let e,
      t,
      n,
      r = _EngineFormat,
      i = _EngineType,
      a = _TranscoderFormat,
      o = _BasisFormat;
    self.addEventListener(`message`, function (n) {
      let r = n.data;
      switch (r.type) {
        case `init`:
          ((e = r.config), s(r.transcoderBinary));
          break;
        case `transcode`:
          t.then(() => {
            try {
              let {
                faces: e,
                buffers: t,
                width: n,
                height: i,
                hasAlpha: a,
                format: o,
                type: s,
                dfdFlags: l,
              } = c(r.buffer);
              self.postMessage(
                {
                  type: `transcode`,
                  id: r.id,
                  data: {
                    faces: e,
                    width: n,
                    height: i,
                    hasAlpha: a,
                    format: o,
                    type: s,
                    dfdFlags: l,
                  },
                },
                t,
              );
            } catch (e) {
              (console.error(e),
                self.postMessage({
                  type: `error`,
                  id: r.id,
                  error: e.message,
                }));
            }
          });
      }
    });
    function s(e) {
      t = new Promise((t) => {
        ((n = { wasmBinary: e, onRuntimeInitialized: t }), BASIS(n));
      }).then(() => {
        (n.initializeBasis(),
          n.KTX2File === void 0 &&
            console.warn(
              `THREE.KTX2Loader: Please update Basis Universal transcoder.`,
            ));
      });
    }
    function c(e) {
      let t = new n.KTX2File(new Uint8Array(e));
      function r() {
        (t.close(), t.delete());
      }
      if (!t.isValid())
        throw (
          r(),
          Error(`THREE.KTX2Loader:	Invalid or unsupported .ktx2 file`)
        );
      let a;
      if (t.isUASTC()) a = o.UASTC;
      else if (t.isETC1S()) a = o.ETC1S;
      else if (t.isHDR()) a = o.UASTC_HDR;
      else throw Error(`THREE.KTX2Loader: Unknown Basis encoding`);
      let s = t.getWidth(),
        c = t.getHeight(),
        l = t.getLayers() || 1,
        u = t.getLevels(),
        f = t.getFaces(),
        m = t.getHasAlpha(),
        h = t.getDFDFlags(),
        { transcoderFormat: g, engineFormat: _, engineType: v } = d(a, s, c, m);
      if (!s || !c || !u)
        throw (r(), Error(`THREE.KTX2Loader:	Invalid texture`));
      if (!t.startTranscoding())
        throw (r(), Error(`THREE.KTX2Loader: .startTranscoding failed`));
      let y = [],
        b = [];
      for (let e = 0; e < f; e++) {
        let n = [];
        for (let a = 0; a < u; a++) {
          let o = [],
            s,
            c;
          for (let n = 0; n < l; n++) {
            let l = t.getImageLevelInfo(a, n, e);
            (e === 0 &&
              a === 0 &&
              n === 0 &&
              (l.origWidth % 4 != 0 || l.origHeight % 4 != 0) &&
              console.warn(
                `THREE.KTX2Loader: ETC1S and UASTC textures should use multiple-of-four dimensions.`,
              ),
              u > 1
                ? ((s = l.origWidth), (c = l.origHeight))
                : ((s = l.width), (c = l.height)));
            let d = new Uint8Array(t.getImageTranscodedSizeInBytes(a, n, 0, g)),
              f = t.transcodeImage(d, a, n, e, g, 0, -1, -1);
            if (
              (v === i.HalfFloatType &&
                (d = new Uint16Array(
                  d.buffer,
                  d.byteOffset,
                  d.byteLength / Uint16Array.BYTES_PER_ELEMENT,
                )),
              !f)
            )
              throw (r(), Error(`THREE.KTX2Loader: .transcodeImage failed.`));
            o.push(d);
          }
          let d = p(o);
          (n.push({ data: d, width: s, height: c }), b.push(d.buffer));
        }
        y.push({ mipmaps: n, width: s, height: c, format: _, type: v });
      }
      return (
        r(),
        {
          faces: y,
          buffers: b,
          width: s,
          height: c,
          hasAlpha: m,
          dfdFlags: h,
          format: _,
          type: v,
        }
      );
    }
    let l = [
        {
          if: `astcSupported`,
          basisFormat: [o.UASTC],
          transcoderFormat: [a.ASTC_4x4, a.ASTC_4x4],
          engineFormat: [r.RGBA_ASTC_4x4_Format, r.RGBA_ASTC_4x4_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 1 / 0,
          priorityUASTC: 1,
          needsPowerOfTwo: !1,
        },
        {
          if: `bptcSupported`,
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.BC7_M5, a.BC7_M5],
          engineFormat: [r.RGBA_BPTC_Format, r.RGBA_BPTC_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 3,
          priorityUASTC: 2,
          needsPowerOfTwo: !1,
        },
        {
          if: `dxtSupported`,
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.BC1, a.BC3],
          engineFormat: [r.RGBA_S3TC_DXT1_Format, r.RGBA_S3TC_DXT5_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 4,
          priorityUASTC: 5,
          needsPowerOfTwo: !1,
        },
        {
          if: `etc2Supported`,
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.ETC1, a.ETC2],
          engineFormat: [r.RGB_ETC2_Format, r.RGBA_ETC2_EAC_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 1,
          priorityUASTC: 3,
          needsPowerOfTwo: !1,
        },
        {
          if: `etc1Supported`,
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.ETC1],
          engineFormat: [r.RGB_ETC1_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 2,
          priorityUASTC: 4,
          needsPowerOfTwo: !1,
        },
        {
          if: `pvrtcSupported`,
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.PVRTC1_4_RGB, a.PVRTC1_4_RGBA],
          engineFormat: [r.RGB_PVRTC_4BPPV1_Format, r.RGBA_PVRTC_4BPPV1_Format],
          engineType: [i.UnsignedByteType],
          priorityETC1S: 5,
          priorityUASTC: 6,
          needsPowerOfTwo: !0,
        },
        {
          if: `bptcSupported`,
          basisFormat: [o.UASTC_HDR],
          transcoderFormat: [a.BC6H],
          engineFormat: [r.RGB_BPTC_UNSIGNED_Format],
          engineType: [i.HalfFloatType],
          priorityHDR: 1,
          needsPowerOfTwo: !1,
        },
        {
          basisFormat: [o.ETC1S, o.UASTC],
          transcoderFormat: [a.RGBA32, a.RGBA32],
          engineFormat: [r.RGBAFormat, r.RGBAFormat],
          engineType: [i.UnsignedByteType, i.UnsignedByteType],
          priorityETC1S: 100,
          priorityUASTC: 100,
          needsPowerOfTwo: !1,
        },
        {
          basisFormat: [o.UASTC_HDR],
          transcoderFormat: [a.RGBA_HALF],
          engineFormat: [r.RGBAFormat],
          engineType: [i.HalfFloatType],
          priorityHDR: 100,
          needsPowerOfTwo: !1,
        },
      ],
      u = {
        [o.ETC1S]: l
          .filter((e) => e.basisFormat.includes(o.ETC1S))
          .sort((e, t) => e.priorityETC1S - t.priorityETC1S),
        [o.UASTC]: l
          .filter((e) => e.basisFormat.includes(o.UASTC))
          .sort((e, t) => e.priorityUASTC - t.priorityUASTC),
        [o.UASTC_HDR]: l
          .filter((e) => e.basisFormat.includes(o.UASTC_HDR))
          .sort((e, t) => e.priorityHDR - t.priorityHDR),
      };
    function d(t, n, r, i) {
      let a = u[t];
      for (let o = 0; o < a.length; o++) {
        let s = a[o];
        if (
          (!s.if || e[s.if]) &&
          s.basisFormat.includes(t) &&
          !(i && s.transcoderFormat.length < 2) &&
          (!s.needsPowerOfTwo || (f(n) && f(r)))
        )
          return {
            transcoderFormat: s.transcoderFormat[+!!i],
            engineFormat: s.engineFormat[+!!i],
            engineType: s.engineType[0],
          };
      }
      throw Error(`THREE.KTX2Loader: Failed to identify transcoding target.`);
    }
    function f(e) {
      return e <= 2 || (!(e & (e - 1)) && e !== 0);
    }
    function p(e) {
      if (e.length === 1) return e[0];
      let t = 0;
      for (let n = 0; n < e.length; n++) {
        let r = e[n];
        t += r.byteLength;
      }
      let n = new Uint8Array(t),
        r = 0;
      for (let t = 0; t < e.length; t++) {
        let i = e[t];
        (n.set(i, r), (r += i.byteLength));
      }
      return n;
    }
  }));
var YE = new Set([A, ae, be, wt]),
  XE = new Set([91]),
  ZE = {
    109: A,
    103: be,
    100: wt,
    97: A,
    83: be,
    76: wt,
    91: A,
    43: A,
    37: A,
    22: be,
    16: be,
    15: wt,
    9: wt,
    123: ae,
    122: ae,
    152: Ze,
    148: xe,
    153: dt,
    154: ve,
    155: Le,
    156: Ie,
    [kE]: mt,
    158: mt,
    157: mt,
    [AE]: Ge,
    166: Ge,
    165: Ge,
    134: Ct,
    133: Ct,
    132: rt,
    131: rt,
    138: xt,
    137: xt,
    140: Ae,
    139: je,
    142: Ne,
    141: Pe,
    146: Qe,
    145: Qe,
    [OE]: yt,
    [EE]: yt,
    [DE]: Re,
    [TE]: Re,
  },
  QE = {
    109: we,
    103: we,
    100: we,
    97: Fe,
    83: Fe,
    76: Fe,
    91: Je,
    43: N,
    37: N,
    22: N,
    16: N,
    15: N,
    9: N,
    123: ke,
    122: _e,
    152: N,
    148: N,
    153: N,
    154: N,
    155: N,
    156: N,
    [kE]: Fe,
    158: N,
    157: N,
    [AE]: Fe,
    166: N,
    165: N,
    134: N,
    133: N,
    132: N,
    131: N,
    138: N,
    137: N,
    140: N,
    139: N,
    142: N,
    141: N,
    146: N,
    145: N,
    [OE]: N,
    [EE]: N,
    [DE]: N,
    [TE]: N,
  };
async function $E(e) {
  let { vkFormat: t } = e;
  if (ZE[t] === void 0)
    throw Error(`THREE.KTX2Loader: Unsupported vkFormat: ` + t);
  QE[t] === void 0 &&
    console.warn(`THREE.KTX2Loader: Missing ".type" for vkFormat: ` + t);
  let n;
  e.supercompressionScheme === 2 &&
    ((qE ||= new Promise(async (e) => {
      let t = new zE();
      (await t.init(), e(t));
    })),
    (n = await qE));
  let r = [];
  for (let i = 0; i < e.levels.length; i++) {
    let a = Math.max(1, e.pixelWidth >> i),
      o = Math.max(1, e.pixelHeight >> i),
      s = e.pixelDepth ? Math.max(1, e.pixelDepth >> i) : 0,
      c = e.levels[i],
      l;
    if (e.supercompressionScheme === 0) l = c.levelData;
    else if (e.supercompressionScheme === 2)
      l = n.decode(c.levelData, c.uncompressedByteLength);
    else throw Error(`THREE.KTX2Loader: Unsupported supercompressionScheme.`);
    let u;
    ((u =
      QE[t] === 1015
        ? new Float32Array(
            l.buffer,
            l.byteOffset,
            l.byteLength / Float32Array.BYTES_PER_ELEMENT,
          )
        : QE[t] === 1016 || QE[t] === 1012
          ? new Uint16Array(
              l.buffer,
              l.byteOffset,
              l.byteLength / Uint16Array.BYTES_PER_ELEMENT,
            )
          : QE[t] === 35902 || QE[t] === 35899
            ? new Uint32Array(
                l.buffer,
                l.byteOffset,
                l.byteLength / Uint32Array.BYTES_PER_ELEMENT,
              )
            : l),
      r.push({ data: u, width: a, height: o, depth: s }));
  }
  let i = e.levelCount === 0 || r.length > 1,
    a;
  if (YE.has(ZE[t]))
    ((a =
      e.pixelDepth === 0
        ? new Xe(r[0].data, e.pixelWidth, e.pixelHeight)
        : new vt(r[0].data, e.pixelWidth, e.pixelHeight, e.pixelDepth)),
      (a.mipmaps = r),
      (a.minFilter = i ? St : ze),
      (a.magFilter = ze),
      (a.generateMipmaps = e.levelCount === 0),
      (a.normalized = XE.has(t)));
  else {
    if (e.pixelDepth > 0)
      throw Error(`THREE.KTX2Loader: Unsupported pixelDepth.`);
    if (e.faceCount === 6) {
      let t = [];
      for (let n = 0; n < 6; n++) {
        let i = [];
        for (let e of r) {
          let t = e.data.length / 6;
          i.push({
            data: e.data.subarray(n * t, (n + 1) * t),
            width: e.width,
            height: e.height,
          });
        }
        t.push({ mipmaps: i, width: e.pixelWidth, height: e.pixelHeight });
      }
      a = new ge(t);
    } else a = new Me(r, e.pixelWidth, e.pixelHeight);
    ((a.minFilter = i ? me : Ce), (a.magFilter = Ce));
  }
  return (
    (a.type = QE[t]),
    (a.format = ZE[t]),
    (a.colorSpace = eD(e)),
    (a.needsUpdate = !0),
    a
  );
}
function eD(e) {
  let t = e.dataFormatDescriptor[0];
  return t.colorPrimaries === 1
    ? t.transferFunction === 2
      ? Se
      : De
    : t.colorPrimaries === 10
      ? t.transferFunction === 2
        ? VE
        : HE
      : (t.colorPrimaries === 0 ||
          console.warn(
            `THREE.KTX2Loader: Unsupported color primaries, "${t.colorPrimaries}"`,
          ),
        ``);
}
var tD = `image/ktx2`,
  nD = null,
  rD = () => {},
  iD = new Promise((e) => {
    rD = e;
  });
function aD(e) {
  return (nD || ((nD = new JE()), nD.detectSupport(e), rD(nD)), nD);
}
function oD(e, t) {
  let n = Be;
  return (
    n.itemStart(e),
    t.then(
      (t) => (n.itemEnd(e), t),
      (t) => {
        throw (n.itemError(e), n.itemEnd(e), t);
      },
    )
  );
}
var sD = new WeakMap();
function cD(e, { data: t = !1, repeat: n = !1, until: r } = {}) {
  let i = (e) => {
      ((e.colorSpace = t ? `` : Se),
        (e.minFilter = me),
        (e.magFilter = Ce),
        n && (e.wrapS = e.wrapT = Ee));
    },
    a = r ? new Xe(new Uint8Array(r), 1, 1) : new nt();
  (r && (a.needsUpdate = !0), i(a));
  let o = () => {},
    s = new Promise((e) => (o = e)),
    c = { name: e, node: Ht(a), look: i, settled: s };
  return (sD.set(c, o), c);
}
function lD(e, t) {
  let n = nr((e) => e.renderer);
  (0, K.useEffect)(() => {
    let r = !0;
    return (
      oD(
        t,
        fetch(t)
          .then((e) => {
            if (!e.ok) throw Error(`${e.status} ${t}`);
            return e.arrayBuffer();
          })
          .then((e) => new Promise((t, r) => aD(n).parse(e, t, r)))
          .then((t) => {
            if (!r) return t.dispose();
            (e.look(t), (t.name = e.name));
            let n = e.node.value;
            ((e.node.value = t), n !== t && n.dispose(), sD.get(e)?.());
          })
          .catch((t) => {
            (console.error(`[${e.name}] no sheet:`, t), sD.get(e)?.());
          }),
      ),
      () => {
        r = !1;
      }
    );
  }, [n, e, t]);
}
var uD = { elapsed: 0 },
  dD = () => uD.elapsed,
  fD = la(dD);
function pD(e) {
  uD.elapsed += e;
}
var mD = [
    { size: 16, drift: 0.04 },
    { size: 26.6, drift: -0.02 },
  ],
  hD = 0.5,
  gD = 1.1,
  _D = cD(`caustics`, { data: !0, repeat: !0, until: [0, 0, 0, 255] }),
  vD = mD.map(({ drift: e }) => B(ca(dD, e, 1)));
function yD(e) {
  let t = _D.node.sample(e);
  return ((t.updateMatrix = !1), t.r);
}
function bD(e, t) {
  let [n, r] = mD.map(({ size: e }, t) => yD(yn.xz.div(e).add(vD[t]))),
    i = t.y.max(0);
  return e.add(Mt(n, r).mul(hD).mul(i)).mul(U(1, gD, gD));
}
var xD = { lodBias: +!!S, maxHeight: S ? 720 : 1440, updateEvery: S ? 2 : 1 },
  SD = 0.5;
function CD(e) {
  if (
    e.userData.vsmCast === !1 ||
    e.isSkinnedMesh ||
    e.morphTargetInfluences?.some((e) => e !== 0)
  )
    return !1;
  let t = Array.isArray(e.material) ? e.material : [e.material];
  for (let n of t) {
    if (
      !n ||
      !n.visible ||
      n.userData.water ||
      n.userData.glassLooks ||
      n.userData.buildingGlass
    )
      return !1;
    let t = n;
    if (
      ((t.positionNode || t.vertexNode || t.geometryNode) &&
        !e.userData.vsmRestPose) ||
      (n.transparent && n.opacity < 0.99) ||
      n.userData.decal ||
      ((n.alphaTest > 0 || t.alphaMap || t.maskNode) && !e.userData.vsmCutout)
    )
      return !1;
  }
  return !0;
}
function wD(e) {
  let t = e.userData.vsmCutout;
  if (!t) return null;
  let n = e.geometry.getAttribute(`position`).count;
  return t.uv.length < n * 2
    ? (console.warn(
        `[vsm] ${e.name || `a mesh`}: its cut-out's uv has ${t.uv.length / 2} vertices of ${n}; it casts nothing`,
      ),
      null)
    : t;
}
var TD = (e) => Math.round(Math.min(1, Math.max(0, e)) * 65535);
function ED(e, t) {
  if ((e.visible || e.userData.vsmShadowOnly) && (t(e), e.visible))
    for (let n of e.children) ED(n, t);
}
var DD = (e) => {
    let t = e;
    return (
      t < -1 ? (t = -1) : t > 1 && (t = 1),
      Math.round(t * 32767) & 65535
    );
  },
  OD = (e, t, n) => {
    let r = Math.abs(e) + Math.abs(t) + Math.abs(n) || 1,
      i = e / r,
      a = n / r;
    if (t < 0) {
      let e = i;
      ((i = (1 - Math.abs(a)) * (e >= 0 ? 1 : -1)),
        (a = (1 - Math.abs(e)) * (a >= 0 ? 1 : -1)));
    }
    return (DD(i) | (DD(a) << 16)) >>> 0;
  },
  kD = new et(),
  AD = new et(),
  jD = new pt(),
  MD = new M(),
  ND = new M();
function PD(e) {
  let t = e.isInterleavedBufferAttribute ? e : null;
  return {
    array: t ? t.data.array : e.array,
    stride: t ? t.data.stride : e.itemSize,
    at: t ? t.offset : 0,
  };
}
var FD = (e) =>
    PD(e).array instanceof Float32Array && !e.normalized && e.itemSize >= 3,
  ID = (e) => {
    let { array: t } = PD(e);
    return (
      e.itemSize >= 3 &&
      (t instanceof Float32Array ||
        t instanceof Int8Array ||
        t instanceof Int16Array)
    );
  },
  LD = (e) => {
    let t = e.elements;
    for (let e = 0; e < 16; e++) if (t[e] !== +(e % 5 == 0)) return !1;
    return !0;
  };
function RD(e) {
  let t = e.getIndex(),
    n = e.getAttribute(`position`),
    r = e.drawRange.start,
    i = Math.min(e.drawRange.count, (t ? t.count : n.count) - r);
  return { start: r, triangles: Math.max(0, Math.floor(i / 3)) };
}
function zD(e, t, n, r, i) {
  let a = n < 1 << 20 ? 11 : 10,
    o = (1 << a) - 1,
    s = new Float64Array(o + 1);
  for (let e = 0; e <= o; e++) {
    let t = 0,
      n = 1;
    for (let r = 0; r < a; r++) (e & (1 << r) && (t += n), (n *= 8));
    s[e] = t;
  }
  let c = Math.max(i.x - r.x, 1e-6),
    l = Math.max(i.y - r.y, 1e-6),
    u = Math.max(i.z - r.z, 1e-6),
    d = (e, t, n) => {
      let r = Math.floor(((e / 3 - t) / n) * o);
      return r < 0 ? 0 : r > o ? o : r;
    },
    f = 2048,
    p = [0, 1, 2].map(() => new Uint16Array(n));
  for (let i = 0; i < n; i++) {
    let n = t[i * 3] * 4,
      a = t[i * 3 + 1] * 4,
      o = t[i * 3 + 2] * 4,
      m =
        s[d(e[n] + e[a] + e[o], r.x, c)] +
        2 * s[d(e[n + 1] + e[a + 1] + e[o + 1], r.y, l)] +
        4 * s[d(e[n + 2] + e[a + 2] + e[o + 2], r.z, u)],
      h = m % (f * f);
    ((p[0][i] = h % f),
      (p[1][i] = Math.floor(h / f)),
      (p[2][i] = (m - h) / (f * f)));
  }
  let m = new Uint32Array(n),
    h = new Uint32Array(n);
  for (let e = 0; e < n; e++) m[e] = e;
  let g = new Uint32Array(f);
  for (let e of p) {
    g.fill(0);
    for (let t = 0; t < n; t++) g[e[t]]++;
    let t = 0;
    for (let e = 0; e < f; e++) {
      let n = g[e];
      ((g[e] = t), (t += n));
    }
    for (let t = 0; t < n; t++) {
      let n = m[t];
      h[g[e[n]]++] = n;
    }
    [m, h] = [h, m];
  }
  return m;
}
function BD(e) {
  let t = performance.now(),
    n = [],
    r = 0,
    i = null,
    a = SD,
    o = (e) => {
      let t = e;
      if (!t.isMesh) return;
      if (!CD(t)) {
        r++;
        return;
      }
      let o = t.geometry;
      if (!o?.getAttribute(`position`)) return;
      let s = null;
      if (
        t.userData.vsmCutout &&
        ((s = wD(t)),
        s && !i && ((i = s.texture), (a = s.threshold ?? SD)),
        !s || s.texture !== i)
      )
        (s &&
          console.warn(
            `[vsm] ${t.name || `a mesh`}: a second cut-out texture (one is read); it casts nothing`,
          ),
          r++);
      else if (t instanceof ht)
        for (let e = 0; e < t.count; e++)
          (t.getMatrixAt(e, AD),
            n.push({
              geometry: o,
              matrix: new et().multiplyMatrices(t.matrixWorld, AD),
              cut: s,
            }));
      else n.push({ geometry: o, matrix: t.matrixWorld.clone(), cut: s });
    };
  for (let t of e) (t.updateWorldMatrix(!0, !0), ED(t, o));
  n.sort((e, t) => Number(e.cut !== null) - Number(t.cut !== null));
  let s = 0,
    c = 0,
    l = 0,
    u = 0;
  for (let { geometry: e, cut: t } of n) {
    let n = e.getAttribute(`position`).count,
      r = RD(e).triangles;
    ((s += n), (c += r), t && ((l += n), (u += r)));
  }
  if (c === 0) return null;
  let d = s - l,
    f = new Uint32Array(l),
    p = new Uint32Array(s * 4),
    m = new Float32Array(p.buffer),
    h = new Uint32Array(c * 3),
    g = 0,
    _ = 0,
    v = 1 / 0,
    y = 1 / 0,
    b = 1 / 0,
    x = -1 / 0,
    S = -1 / 0,
    C = -1 / 0;
  for (let { geometry: e, matrix: t, cut: r } of n) {
    let n = e.getAttribute(`position`),
      i = e.getAttribute(`normal`),
      a = e.getIndex(),
      o = n.count;
    kD.copy(t);
    let s = kD.elements,
      c = LD(kD),
      l = !c && kD.determinant() < 0;
    if (FD(n)) {
      let { array: e, stride: t, at: r } = PD(n);
      for (let n = 0, i = r, a = g * 4; n < o; n++, i += t, a += 4) {
        let t = e[i],
          n = e[i + 1],
          r = e[i + 2];
        if (!c) {
          let e = s[0] * t + s[4] * n + s[8] * r + s[12],
            i = s[1] * t + s[5] * n + s[9] * r + s[13];
          ((r = s[2] * t + s[6] * n + s[10] * r + s[14]), (t = e), (n = i));
        }
        ((m[a] = t),
          (m[a + 1] = n),
          (m[a + 2] = r),
          t < v && (v = t),
          t > x && (x = t),
          n < y && (y = n),
          n > S && (S = n),
          r < b && (b = r),
          r > C && (C = r));
      }
    } else
      for (let e = 0, t = g * 4; e < o; e++, t += 4)
        (MD.fromBufferAttribute(n, e).applyMatrix4(kD),
          (m[t] = MD.x),
          (m[t + 1] = MD.y),
          (m[t + 2] = MD.z),
          MD.x < v && (v = MD.x),
          MD.x > x && (x = MD.x),
          MD.y < y && (y = MD.y),
          MD.y > S && (S = MD.y),
          MD.z < b && (b = MD.z),
          MD.z > C && (C = MD.z));
    if (i) {
      c || jD.getNormalMatrix(kD);
      let e = jD.elements;
      if (ID(i)) {
        let { array: t, stride: n, at: r } = PD(i);
        for (let i = 0, a = r, s = g * 4 + 3; i < o; i++, a += n, s += 4) {
          let n = t[a],
            r = t[a + 1],
            i = t[a + 2];
          p[s] = c
            ? OD(n, r, i)
            : OD(
                e[0] * n + e[3] * r + e[6] * i,
                e[1] * n + e[4] * r + e[7] * i,
                e[2] * n + e[5] * r + e[8] * i,
              );
        }
      } else
        for (let e = 0, t = g * 4 + 3; e < o; e++, t += 4)
          (ND.fromBufferAttribute(i, e),
            c || ND.applyMatrix3(jD),
            (p[t] = OD(ND.x, ND.y, ND.z)));
    }
    if (r)
      for (let e = 0, t = g - d; e < o; e++, t++)
        f[t] = (TD(r.uv[e * 2]) | (TD(r.uv[e * 2 + 1]) << 16)) >>> 0;
    let { start: u, triangles: w } = RD(e),
      T = a ? PD(a) : null;
    for (let e = 0, t = _ * 3; e < w; e++, t += 3) {
      let n = u + e * 3,
        r = n + 1,
        i = n + 2;
      (T &&
        ((n = T.array[T.at + n * T.stride]),
        (r = T.array[T.at + r * T.stride]),
        (i = T.array[T.at + i * T.stride])),
        (h[t] = g + n),
        (h[t + 1] = g + (l ? i : r)),
        (h[t + 2] = g + (l ? r : i)));
    }
    if (!i)
      for (let e = 0, t = _ * 3; e < w; e++, t += 3) {
        let e = h[t] * 4,
          n = h[t + 1] * 4,
          r = h[t + 2] * 4,
          i = m[n] - m[e],
          a = m[n + 1] - m[e + 1],
          o = m[n + 2] - m[e + 2],
          s = m[r] - m[e],
          c = m[r + 1] - m[e + 1],
          l = m[r + 2] - m[e + 2],
          u = OD(a * l - o * c, o * s - i * l, i * c - a * s);
        ((p[e + 3] = u), (p[n + 3] = u), (p[r + 3] = u));
      }
    ((_ += w), (g += o));
  }
  let w = new M(v, y, b),
    T = new M(x, S, C),
    E = i,
    ee = c - u,
    D = [
      [0, ee],
      [ee, u],
    ],
    O = Math.ceil(ee / 64),
    k = O + Math.ceil(u / 64),
    A = new Uint32Array(c * 3),
    te = new Float32Array(k * 4),
    ne = new Uint32Array(k * 2),
    re = 0;
  for (let [e, t] of D) {
    if (t === 0) continue;
    let n = zD(m, h.subarray(e * 3, (e + t) * 3), t, w, T);
    for (let r = 0; r < t; r++) {
      let t = (e + n[r]) * 3,
        i = (e + r) * 3;
      ((A[i] = h[t]), (A[i + 1] = h[t + 1]), (A[i + 2] = h[t + 2]));
    }
    for (let n = e; n < e + t; n += 64, re++)
      ((ne[re * 2] = n), (ne[re * 2 + 1] = Math.min(64, e + t - n)));
  }
  for (let e = 0; e < k; e++) {
    let t = ne[e * 2],
      n = t + ne[e * 2 + 1],
      r = 1 / 0,
      i = 1 / 0,
      a = 1 / 0,
      o = -1 / 0,
      s = -1 / 0,
      c = -1 / 0;
    for (let e = t * 3; e < n * 3; e++) {
      let t = A[e] * 4,
        n = m[t],
        l = m[t + 1],
        u = m[t + 2];
      (n < r && (r = n),
        n > o && (o = n),
        l < i && (i = l),
        l > s && (s = l),
        u < a && (a = u),
        u > c && (c = u));
    }
    let l = (r + o) / 2,
      u = (i + s) / 2,
      d = (a + c) / 2,
      f = 0;
    for (let e = t * 3; e < n * 3; e++) {
      let t = A[e] * 4,
        n = m[t] - l,
        r = m[t + 1] - u,
        i = m[t + 2] - d,
        a = n * n + r * r + i * i;
      a > f && (f = a);
    }
    ((te[e * 4] = l),
      (te[e * 4 + 1] = u),
      (te[e * 4 + 2] = d),
      (te[e * 4 + 3] = Math.sqrt(f) * 1.0001 + 1e-4));
  }
  return {
    verts: p,
    tris: A,
    bounds: te,
    ranges: ne,
    cut:
      u > 0 && E
        ? {
            texture: E,
            threshold: a,
            uv: f,
            firstVert: d,
            firstCluster: O,
            clusters: k - O,
            tris: u,
          }
        : null,
    clusterCount: k,
    triCount: c,
    meshCount: n.length,
    skipped: r,
    min: w,
    max: T,
    bytes:
      p.byteLength +
      A.byteLength +
      te.byteLength +
      ne.byteLength +
      f.byteLength,
    ms: performance.now() - t,
  };
}
var {
    Break: VD,
    Discard: HD,
    Fn: UD,
    If: Z,
    Loop: WD,
    Return: GD,
    atomicAdd: KD,
    atomicLoad: qD,
    atomicMax: JD,
    atomicMin: YD,
    bool: XD,
    clamp: ZD,
    dot: QD,
    exp2: $D,
    float: eO,
    floatBitsToUint: tO,
    floor: nO,
    frontFacing: rO,
    int: iO,
    ivec2: aO,
    instanceIndex: oO,
    length: sO,
    localId: cO,
    log2: lO,
    max: uO,
    min: dO,
    mix: fO,
    normalize: pO,
    abs: mO,
    screenCoordinate: hO,
    select: gO,
    smoothstep: _O,
    sqrt: vO,
    storage: yO,
    texture: bO,
    uint: Q,
    uintBitsToFloat: xO,
    uniform: SO,
    uniformArray: CO,
    uvec2: wO,
    varyingProperty: TO,
    vec2: EO,
    vec3: DO,
    vec4: OO,
    vertexIndex: kO,
    workgroupId: AO,
  } = Et,
  jO = 16,
  MO = new M().copy(CE).negate().normalize(),
  NO = new M().crossVectors(MO, new M(0, 1, 0)).normalize(),
  PO = new M().crossVectors(NO, MO),
  FO = 4294967295,
  IO = 128,
  LO = 7,
  RO = 127,
  zO = 16384,
  BO = zO * 4,
  VO = 8192 / IO,
  HO = VO / 2,
  UO = 63,
  WO = 4096,
  GO = jO * WO,
  KO = 1 / 1024,
  qO = 30,
  JO = Math.cos((20 * Math.PI) / 180);
function YO(e = 1440, t = !0) {
  let n = Math.min(window.devicePixelRatio || 1, 2),
    r = { w: screen.width * n, h: screen.height * n },
    i = { w: innerWidth * n, h: innerHeight * n },
    a = r.w * r.h >= i.w * i.h ? r : i,
    o = t && e > 0 ? Math.min(1, e / a.h) : 1,
    s = (a.w * a.h * o * o) / 1e6;
  return Math.max(64, Math.ceil((s * 12 + 32) / 32) * 32);
}
var $ = (e, t, n) => yO(e, t, n),
  XO = class {
    renderer;
    numPhys;
    stats;
    U;
    levelsArr = Array.from({ length: jO }, () => new ft());
    levelsU;
    planesArr = Array.from({ length: 6 }, () => new ft());
    planesU;
    frustum = new he();
    invViewProj = new et();
    viewProj = new et();
    countersAttr;
    entriesAttr;
    poolAttr;
    poolBuffer;
    dirtyAttr;
    levelDirtyAttr;
    preRT;
    shadowRT;
    orthoCam = new se(-1, 1, 1, -1, 0, 1);
    coreAttrs = [];
    chainCore;
    nodes;
    casters = null;
    chain = null;
    W = 0;
    H = 0;
    vsmFrame = 0;
    lastKey = ``;
    invalidate = !0;
    cutVersion = -1;
    sinceRun = 1e9;
    ranAt = new M();
    ranFacing = new M();
    statBusy = !1;
    lastStat = 0;
    bytesTables = 0;
    markScale;
    constructor(e, t = YO(), n = {}) {
      this.renderer = e;
      let r = n.lodBias ?? 0;
      ((this.markScale = Math.min(1, Math.max(0.25, n.markScale ?? 0.5))),
        (this.stats = {
          pagesNeeded: 0,
          resident: 0,
          poolPages: 0,
          rendered: 0,
          cacheHits: 0,
          overflow: 0,
          pairs: 0,
          pairsDropped: 0,
          idleFrames: 0,
          casterTris: 0,
          casterClusters: 0,
          casterMeshes: 0,
          casterBytes: 0,
          casterMs: 0,
          poolMB: 0,
          targetsMB: 0,
          tablesMB: 0,
        }));
      let i = e.backend,
        a = i.device,
        o = Math.min(
          a.limits.maxStorageBufferBindingSize,
          a.limits.maxBufferSize,
        );
      this.numPhys = Math.max(
        64,
        Math.min(26e3, Math.floor((t * 1048576) / BO), Math.floor(o / BO)),
      );
      let s = this.numPhys,
        c = (e) => (this.bytesTables += e.byteLength),
        l = (e, t) => {
          c(e);
          let n = new Ln(e, t);
          return (this.coreAttrs.push(n), n);
        };
      ((this.countersAttr = l(new Uint32Array(32), 1)),
        (this.levelDirtyAttr = l(new Int32Array(64), 1)),
        (this.entriesAttr = l(new Uint32Array(GO * 8).fill(FO), 1)));
      let u = l(new Uint32Array(GO), 1),
        d = new Uint32Array(s * 2);
      for (let e = 0; e < s; e++) d[e * 2] = FO;
      let f = l(d, 1),
        p = l(new Uint32Array(GO), 1),
        m = l(new Uint32Array(s * 3), 1);
      ((this.dirtyAttr = l(new Uint32Array(s * 4), 1)),
        (this.stats.tablesMB = this.bytesTables / 1048576),
        (this.poolAttr = new Ln(new Uint32Array(4), 1)));
      let h = globalThis.GPUBufferUsage;
      ((this.poolBuffer = a.createBuffer({
        label: `vsm pool`,
        size: s * BO,
        usage: h.STORAGE | h.COPY_SRC | h.COPY_DST,
      })),
        (i.get(this.poolAttr).buffer = this.poolBuffer),
        (this.stats.poolPages = s),
        (this.stats.poolMB = (s * BO) / 1048576));
      let g = $(this.countersAttr, `uint`, 32),
        _ = $(this.countersAttr, `uint`, 32).toAtomic(),
        v = $(this.levelDirtyAttr, `int`, 64).toAtomic(),
        y = $(this.levelDirtyAttr, `int`, 64),
        b = $(this.entriesAttr, `uint`, GO * 8),
        x = $(this.entriesAttr, `uint`, GO * 8).toReadOnly(),
        S = $(u, `uint`, GO),
        C = $(f, `uint`, s * 2),
        w = $(p, `uint`, GO),
        T = $(m, `uint`, s * 3),
        E = $(this.dirtyAttr, `uint`, s * 4),
        ee = $(this.dirtyAttr, `uint`, s * 4).toReadOnly(),
        D = $(this.poolAttr, `uint`, s * zO),
        O = $(this.poolAttr, `uint`, s * zO).toAtomic(),
        k = $(this.poolAttr, `uint`, s * zO).toReadOnly(),
        A = {
          camPos: SO(new M()),
          lightX: SO(NO.clone()),
          lightY: SO(PO.clone()),
          lightZ: SO(MO.clone()),
          camZ: SO(0),
          zRange: SO(1),
          t0: SO(KO),
          screen: SO(new gt(1, 1)),
          k: SO(0.001),
          frame: SO(0, `uint`),
          band: SO(0.25),
          invalidateAll: SO(0, `uint`),
          invViewProj: SO(this.invViewProj),
        };
      ((this.U = A),
        (this.levelsU = CO(this.levelsArr, `vec4`)),
        (this.planesU = CO(this.planesArr, `vec4`)));
      for (let e of [...Object.values(A), this.levelsU, this.planesU])
        e.setGroup(Rn);
      let te = this.levelsU,
        ne = (e) => A.t0.mul($D(eO(e))),
        re = (e) => DO(QD(A.lightX, e), QD(A.lightY, e), QD(A.lightZ, e)),
        ie = (e) => {
          let t = lO(uO(e.mul(A.k), 1e-12).div(A.t0));
          return r ? t.add(r) : t;
        },
        ae = (e) => aO(te.element(e).xy),
        oe = (e) => te.element(e).zw,
        se = (e, t) =>
          Q(e)
            .mul(Q(WO))
            .add(Q(t.y.bitAnd(iO(UO))).mul(Q(VO)))
            .add(Q(t.x.bitAnd(iO(UO)))),
        ce = (e) => aO(e.x.shiftRight(Q(LO)), e.y.shiftRight(Q(LO))),
        le = (e) =>
          e.x
            .greaterThanEqual(iO(-32))
            .and(e.x.lessThanEqual(iO(31)))
            .and(e.y.greaterThanEqual(iO(-32)))
            .and(e.y.lessThanEqual(iO(31))),
        ue = (e) => {
          let t = ie(e).toVar(),
            n = ZD(nO(t), 0, 15).toVar();
          return EO(
            n,
            gO(
              t.greaterThanEqual(0).and(n.lessThan(15)),
              _O(eO(1).sub(A.band), 1, t.sub(n)),
              eO(0),
            ),
          );
        },
        de = (e, t, n) => {
          let r = ne(n).toVar(),
            i = ZD(QD(t, A.lightZ.negate()), 0, 1),
            a = vO(uO(eO(1).sub(i.mul(i)), 0)),
            o = e.add(t.mul(r.mul(a.mul(1.4).add(0.6)))),
            s = re(o).toVar();
          return DO(
            oe(n).add(s.xy).div(r.mul(IO)).mul(IO),
            s.z.add(A.camZ).sub(r).div(A.zRange),
          );
        },
        fe = (e, t) => b.element(e.mul(Q(8)).add(Q(t)));
      ((this.preRT = new pe(1, 1, { type: N, depthBuffer: !0 })),
        (this.preRT.depthTexture = new Ue(1, 1)),
        (this.preRT.depthTexture.type = we),
        (this.shadowRT = new pe(IO, IO, { depthBuffer: !1 })));
      let me = bO(this.preRT.depthTexture),
        he = bO(this.preRT.texture),
        ge = (e, t) => {
          let n = OO(
              e.x.div(A.screen.x).mul(2).sub(1),
              eO(1).sub(e.y.div(A.screen.y).mul(2)),
              t,
              1,
            ),
            r = A.invViewProj.mul(n).toVar();
          return r.xyz.div(r.w).sub(A.camPos);
        },
        _e = (e, t, n) => {
          let r = aO(nO(de(e, t, n).toVar().xy.sub(0.5))).toVar(),
            i = Math.ceil(1 / this.markScale),
            a = ce(r.sub(aO(i, i))).toVar(),
            o = ce(r.add(aO(i + 1, i + 1))).toVar(),
            s = ae(n).toVar();
          WD(
            { start: a.y, end: o.y, type: `int`, condition: `<=`, name: `my` },
            ({ my: e }) => {
              WD(
                {
                  start: a.x,
                  end: o.x,
                  type: `int`,
                  condition: `<=`,
                  name: `mx`,
                },
                ({ mx: t }) => {
                  Z(le(aO(t, e)), () => {
                    let r = se(n, s.add(aO(t, e))).toVar();
                    Z(S.element(r).notEqual(A.frame), () => {
                      S.element(r).assign(A.frame);
                    });
                  });
                },
              );
            },
          );
        },
        ve = UD(() => {
          let e = oO,
            t = Q(A.screen.x),
            n = Q(A.screen.y);
          Z(e.greaterThanEqual(t.mul(n)), () => {
            GD();
          });
          let r = aO(iO(e.mod(t)), iO(e.div(t))).toVar(),
            i = me.load(r).toVar();
          Z(i.greaterThanEqual(1), () => {
            GD();
          });
          let a = pO(he.load(r).xyz.mul(2).sub(1)).toVar();
          Z(QD(a, A.lightZ.negate()).lessThanEqual(0), () => {
            GD();
          });
          let o = ge(EO(r).add(0.5), i).toVar(),
            s = ue(sO(o)).toVar();
          (_e(o, a, Q(s.x)),
            Z(s.y.greaterThan(0), () => {
              _e(o, a, Q(s.x).add(Q(1)));
            }));
        })().compute(1),
        ye = (e) => {
          let t = e.div(Q(WO)),
            n = e.mod(Q(WO)),
            r = aO(iO(n.mod(Q(VO))), iO(n.div(Q(VO)))),
            i = ae(t).sub(aO(HO, HO)).toVar();
          return i.add(
            aO(r.x.sub(i.x).bitAnd(iO(UO)), r.y.sub(i.y).bitAnd(iO(UO))),
          );
        },
        be = (e, t, n) => {
          let r = e.div(Q(WO)).toVar(),
            i = KD(_.element(0), Q(1)).toVar();
          (E.element(i.mul(Q(4))).assign(e),
            E.element(i.mul(Q(4)).add(Q(1))).assign(t),
            E.element(i.mul(Q(4)).add(Q(2))).assign(Q(n.x)),
            E.element(i.mul(Q(4)).add(Q(3))).assign(Q(n.y)),
            fe(e, 3).assign(A.frame),
            fe(e, 4).assign(i));
          let a = n.sub(ae(r)).toVar();
          (YD(v.element(r.mul(Q(4))), a.x),
            YD(v.element(r.mul(Q(4)).add(Q(1))), a.y),
            JD(v.element(r.mul(Q(4)).add(Q(2))), a.x),
            JD(v.element(r.mul(Q(4)).add(Q(3))), a.y));
        },
        xe = UD(() => {
          let e = oO;
          Z(e.greaterThanEqual(Q(GO)), () => {
            GD();
          });
          let t = ye(e).toVar(),
            n = fe(e, 0).toVar(),
            r = S.element(e).equal(A.frame).toVar(),
            i = n.notEqual(Q(FO)).toVar(),
            a = XD(!1).toVar();
          (Z(i, () => {
            let o = fe(e, 1)
              .notEqual(Q(t.x))
              .or(fe(e, 2).notEqual(Q(t.y)))
              .toVar();
            (Z(o.not().and(A.invalidateAll.notEqual(Q(0))), () => {
              Z(r, () => {
                a.assign(!0);
              }).Else(() => {
                o.assign(!0);
              });
            }),
              Z(o, () => {
                (C.element(n.mul(Q(2))).assign(Q(FO)),
                  fe(e, 0).assign(Q(FO)),
                  i.assign(!1),
                  KD(_.element(8), Q(1)));
              }));
          }),
            Z(r, () => {
              (KD(_.element(5), Q(1)),
                Z(i, () => {
                  (C.element(n.mul(Q(2)).add(Q(1))).assign(A.frame),
                    Z(a, () => {
                      (be(e, n, t), KD(_.element(7), Q(1)));
                    }).Else(() => {
                      KD(_.element(6), Q(1));
                    }));
                }).Else(() => {
                  let t = KD(_.element(1), Q(1));
                  w.element(t).assign(e);
                }));
            }),
            Z(i, () => {
              KD(_.element(11), Q(1));
            }));
        })().compute(GO),
        Se = UD(() => {
          let e = oO;
          Z(e.greaterThanEqual(Q(s)), () => {
            GD();
          });
          let t = C.element(e.mul(Q(2))).toVar(),
            n = C.element(e.mul(Q(2)).add(Q(1))).toVar();
          Z(t.equal(Q(FO)), () => {
            let t = KD(_.element(2), Q(1));
            T.element(t).assign(e);
          }).ElseIf(n.notEqual(A.frame), () => {
            Z(A.frame.sub(n).greaterThan(Q(qO)), () => {
              let t = KD(_.element(3), Q(1));
              T.element(Q(s).add(t)).assign(e);
            }).Else(() => {
              let t = KD(_.element(4), Q(1));
              T.element(Q(2 * s).add(t)).assign(e);
            });
          });
        })().compute(s),
        Ce = UD(() => {
          let e = oO;
          Z(e.greaterThanEqual(qD(_.element(1))), () => {
            GD();
          });
          let t = qD(_.element(2)).toVar(),
            n = qD(_.element(3)).toVar(),
            r = qD(_.element(4)).toVar(),
            i = Q(0).toVar();
          Z(e.lessThan(t), () => {
            i.assign(T.element(e));
          })
            .ElseIf(e.lessThan(t.add(n)), () => {
              i.assign(T.element(Q(s).add(e).sub(t)));
            })
            .ElseIf(e.lessThan(t.add(n).add(r)), () => {
              i.assign(
                T.element(
                  Q(2 * s)
                    .add(e)
                    .sub(t)
                    .sub(n),
                ),
              );
            })
            .Else(() => {
              (KD(_.element(10), Q(1)), GD());
            });
          let a = w.element(e).toVar(),
            o = C.element(i.mul(Q(2))).toVar();
          (Z(o.notEqual(Q(FO)), () => {
            (fe(o, 0).assign(Q(FO)), KD(_.element(9), Q(1)));
          }),
            C.element(i.mul(Q(2))).assign(a),
            C.element(i.mul(Q(2)).add(Q(1))).assign(A.frame));
          let c = ye(a).toVar();
          (fe(a, 0).assign(i),
            fe(a, 1).assign(Q(c.x)),
            fe(a, 2).assign(Q(c.y)),
            be(a, i, c));
        })().compute(GO),
        j = UD(() => {
          let e = qD(_.element(0)).toVar();
          WD(
            {
              start: AO.x,
              end: e,
              type: `uint`,
              condition: `<`,
              update: 64,
              name: `pg`,
            },
            ({ pg: e }) => {
              let t = ee
                .element(e.mul(Q(4)).add(Q(1)))
                .mul(Q(zO))
                .toVar();
              WD(zO / 256, ({ i: e }) => {
                D.element(t.add(Q(e).mul(Q(256))).add(cO.x)).assign(
                  Q(1065353216),
                );
              });
            },
          );
        })().compute(16384, [256]);
      this.chainCore = {
        markC: ve,
        allocAC: xe,
        allocBC: Se,
        allocCC: Ce,
        clearC: j,
      };
      let Te = (e, t) => {
          let n = Q(FO).toVar();
          return (
            Z(le(t), () => {
              let r = se(e, ae(e).add(t)).toVar();
              n.assign(x.element(r.mul(Q(8))));
            }),
            n
          );
        },
        Ee = UD(([e, t, n]) => {
          let r = eO(-1).toVar(),
            i = de(e, t, n).toVar(),
            a = i.xy.sub(0.5).toVar(),
            o = nO(a).toVar(),
            s = a.sub(o).toVar(),
            c = aO(o).toVar(),
            l = c,
            u = c.add(aO(1, 1)).toVar(),
            d = ce(l).toVar(),
            f = ce(u).toVar(),
            p = Te(n, d).toVar(),
            m = p.toVar(),
            h = p.toVar(),
            g = p.toVar();
          return (
            Z(f.x.notEqual(d.x), () => {
              m.assign(Te(n, aO(f.x, d.y)));
            }),
            Z(f.y.notEqual(d.y), () => {
              h.assign(Te(n, aO(d.x, f.y)));
            }),
            Z(f.x.notEqual(d.x).and(f.y.notEqual(d.y)), () => {
              g.assign(Te(n, f));
            }),
            Z(
              p
                .notEqual(Q(FO))
                .and(m.notEqual(Q(FO)))
                .and(h.notEqual(Q(FO)))
                .and(g.notEqual(Q(FO))),
              () => {
                let e = (e, t, n) => {
                    let r = e.shiftRight(Q(LO)).notEqual(d.x),
                      a = gO(t, gO(r, g, h), gO(r, m, p)),
                      o = n.add(Q(e.bitAnd(iO(RO)))),
                      s = xO(k.element(a.mul(Q(zO)).add(o)));
                    return gO(i.z.lessThanEqual(s), eO(1), eO(0));
                  },
                  t = eO(0).toVar();
                for (let n = 0; n < 2; n++) {
                  let r = l.y.add(n),
                    i = r.shiftRight(Q(LO)).notEqual(d.y).toVar(),
                    a = Q(r.bitAnd(iO(RO)))
                      .mul(Q(IO))
                      .toVar(),
                    o = eO(0).toVar();
                  for (let t = 0; t < 2; t++) {
                    let n = e(l.x.add(t), i, a);
                    o.addAssign(n.mul(t === 0 ? eO(1).sub(s.x) : s.x));
                  }
                  t.addAssign(o.mul(n === 0 ? eO(1).sub(s.y) : s.y));
                }
                r.assign(t);
              },
            ),
            r
          );
        }),
        De = (e, t) => {
          let n = ue(sO(e)).toVar(),
            r = Q(n.x).toVar(),
            i = r.toVar(),
            a = eO(-1).toVar();
          return (
            WD(17, () => {
              let o = Ee(e, t, i).toVar(),
                s = a.lessThan(0).toVar();
              (Z(s.not().and(o.greaterThanEqual(0)), () => {
                a.assign(fO(a, o, n.y));
              }),
                Z(s, () => {
                  a.assign(o);
                }),
                Z(
                  s
                    .not()
                    .or(
                      o
                        .greaterThanEqual(0)
                        .and(n.y.lessThanEqual(0).or(i.notEqual(r))),
                    )
                    .or(i.greaterThanEqual(Q(15))),
                  () => {
                    VD();
                  },
                ),
                i.addAssign(Q(1)));
            }),
            Z(a.lessThan(0), () => {
              a.assign(1);
            }),
            a
          );
        };
      this.nodes = {
        texelWorld: ne,
        toLight: re,
        originPage: ae,
        originOffset: oe,
        slotIndex: se,
        E: fe,
        levelDirtyW: y,
        counters: g,
        countersA: _,
        dirtyR: ee,
        poolA: O,
        shadowFactor: De,
        entriesR: x,
      };
    }
    shadowTerm(e, t) {
      return UD(() => {
        let n = t.toVar(),
          r = e.sub(this.U.camPos).toVar(),
          i = eO(0).toVar();
        return (
          Z(QD(n, this.U.lightZ.negate()).greaterThan(0), () => {
            i.assign(this.nodes.shadowFactor(r, n));
          }),
          i
        );
      })();
    }
    setCasters(e) {
      if ((this.disposeCasters(), (this.invalidate = !0), !e)) return;
      let t = e.clusterCount,
        n = [],
        r = (e, t) => {
          let r = new Ln(e, t);
          return (n.push(r), r);
        },
        i = (e, t) => {
          let r = new $n(e, t);
          return (n.push(r), r);
        },
        a = this.renderer.backend,
        o = globalThis.GPUBufferUsage,
        s = [],
        c = (e, t, r) => {
          let i = new Ln(new Uint32Array(4), t),
            c = a.device.createBuffer({
              label: r,
              size: Math.max(16, e.byteLength),
              usage: o.STORAGE | o.COPY_SRC | o.COPY_DST,
              mappedAtCreation: !0,
            });
          return (
            new Uint32Array(c.getMappedRange()).set(e),
            c.unmap(),
            (a.get(i).buffer = c),
            n.push(i),
            s.push(c),
            i
          );
        },
        l = e.verts.length / 4,
        u = e.tris.length,
        d = c(e.verts, 4, `vsm caster verts`),
        f = c(e.tris, 1, `vsm caster tris`);
      ((e.verts = new Uint32Array()), (e.tris = new Uint32Array()));
      let p = e.cut,
        m = p?.clusters ?? 0,
        h = p?.uv.length ?? 0,
        g = p ? c(p.uv, 1, `vsm caster cut-out uv`) : null;
      (p && (p.uv = new Uint32Array()),
        (this.cutVersion = p?.texture.version ?? -1));
      let _ = r(e.bounds, 4),
        v = r(e.ranges, 2),
        y = r(new Uint32Array(t), 1),
        b = Math.min(1 << 21, Math.max(131072, Math.ceil((t * 6) / 64) * 64)),
        x = r(new Uint32Array(b), 1),
        S = i(new Uint32Array([192, 0, 0, 0, 0]), 5),
        C = i(new Uint32Array([192, 0, 0, 0, 0]), 5),
        w = p ? r(new Uint32Array(m), 1) : null,
        T = p ? i(new Uint32Array([192, 0, 0, 0, 0]), 5) : null,
        E = $(d, `uvec4`, l).toReadOnly(),
        ee = $(f, `uint`, u).toReadOnly(),
        D = $(_, `vec4`, t).toReadOnly(),
        O = $(v, `uvec2`, t).toReadOnly(),
        k = $(y, `uint`, t),
        A = $(y, `uint`, t).toReadOnly(),
        te = $(x, `uint`, b),
        re = $(x, `uint`, b).toReadOnly(),
        ie = $(S, `uint`, 5).toAtomic(),
        ae = $(S, `uint`, 5),
        oe = $(C, `uint`, 5).toAtomic(),
        se = $(C, `uint`, 5),
        ce = p ? $(g, `uint`, h).toReadOnly() : null,
        le = p ? $(w, `uint`, m) : null,
        ue = p ? $(w, `uint`, m).toReadOnly() : null,
        de = p ? $(T, `uint`, 5).toAtomic() : null,
        fe = p ? $(T, `uint`, 5) : null,
        pe = p
          ? (e) => bO(p.texture, e).level(0).r.greaterThanEqual(eO(p.threshold))
          : null,
        { U: me } = this,
        {
          texelWorld: he,
          toLight: ge,
          originPage: _e,
          originOffset: ve,
          slotIndex: ye,
          E: be,
          levelDirtyW: xe,
          counters: Se,
          countersA: Ce,
          dirtyR: we,
          poolA: j,
        } = this.nodes,
        Te = this.planesU,
        Ee = UD(() => {
          let e = oO;
          (Z(e.lessThan(Q(32)), () => {
            Se.element(e).assign(Q(0));
          }),
            Z(e.equal(Q(0)), () => {
              (ae.element(1).assign(Q(0)),
                se.element(1).assign(Q(0)),
                fe && fe.element(1).assign(Q(0)));
            }),
            Z(e.lessThan(Q(jO)), () => {
              (xe.element(e.mul(Q(4))).assign(iO(1e6)),
                xe.element(e.mul(Q(4)).add(Q(1))).assign(iO(1e6)),
                xe.element(e.mul(Q(4)).add(Q(2))).assign(iO(-1e6)),
                xe.element(e.mul(Q(4)).add(Q(3))).assign(iO(-1e6)));
            }));
        })().compute(64),
        De = UD(() => {
          let e = oO;
          Z(e.greaterThanEqual(Q(t)), () => {
            GD();
          });
          let n = D.element(e).toVar();
          for (let e = 0; e < 6; e++) {
            let t = Te.element(e);
            Z(QD(t.xyz, n.xyz).add(t.w).lessThan(n.w.negate()), () => {
              GD();
            });
          }
          let r = () => {
            let n = KD(ie.element(1), Q(1));
            Z(n.lessThan(Q(t)), () => {
              k.element(n).assign(e);
            });
          };
          p
            ? Z(e.lessThan(Q(p.firstCluster)), r).Else(() => {
                let t = KD(de.element(1), Q(1));
                Z(t.lessThan(Q(m)), () => {
                  le.element(t).assign(e);
                });
              })
            : r();
        })().compute(t),
        Oe = (e) => {
          let t = e.mul(Q(4)),
            n = xe.element(t).toVar(),
            r = xe.element(t.add(Q(1))).toVar(),
            i = xe.element(t.add(Q(2))).toVar(),
            a = xe.element(t.add(Q(3))).toVar();
          return { x: n, y: r, z: i, w: a, xy: aO(n, r), zw: aO(i, a) };
        },
        ke = UD(() => {
          let e = oO.mod(Q(t)).toVar(),
            n = oO.div(Q(t)).toVar();
          Z(n.greaterThanEqual(Q(jO)), () => {
            GD();
          });
          let r = Oe(n);
          Z(r.x.greaterThan(r.z), () => {
            GD();
          });
          let i = D.element(e).toVar(),
            a = he(n).toVar();
          Z(i.w.lessThan(a.mul(0.5)), () => {
            GD();
          });
          let o = i.xyz.sub(me.camPos).toVar(),
            s = a.mul(IO),
            c = ve(n).add(ge(o).xy).div(s).toVar(),
            l = i.w.div(s),
            u = uO(aO(nO(c.sub(l))), r.xy).toVar(),
            d = dO(aO(nO(c.add(l))), r.zw).toVar();
          Z(u.x.greaterThan(d.x).or(u.y.greaterThan(d.y)), () => {
            GD();
          });
          let f = _e(n).toVar();
          WD(
            { start: u.y, end: d.y, type: `int`, condition: `<=`, name: `py` },
            ({ py: t }) => {
              WD(
                {
                  start: u.x,
                  end: d.x,
                  type: `int`,
                  condition: `<=`,
                  name: `px`,
                },
                ({ px: r }) => {
                  let i = ye(n, f.add(aO(r, t))).toVar();
                  Z(
                    be(i, 3)
                      .equal(me.frame)
                      .and(be(i, 0).notEqual(Q(FO))),
                    () => {
                      let t = KD(oe.element(1), Q(1));
                      Z(t.lessThan(Q(b)), () => {
                        te.element(t).assign(
                          e.shiftLeft(Q(15)).bitOr(be(i, 4)),
                        );
                      });
                    },
                  );
                },
              );
            },
          );
        })().compute(t * jO),
        Ae = UD(() => {
          let e = se.element(1).toVar();
          (KD(Ce.element(13), dO(e, Q(b))),
            Z(e.greaterThan(Q(b)), () => {
              (se.element(1).assign(Q(b)), KD(Ce.element(12), e.sub(Q(b))));
            }));
        })().compute(1),
        je = (e) => {
          let t = new tt();
          return (
            t.setAttribute(`position`, new ne(new Float32Array(576), 3)),
            t.setIndex(
              new ne(
                new Uint32Array(192).map((e, t) => t),
                1,
              ),
            ),
            t.setIndirect(e),
            (t.boundingSphere = new Ye(new M(), 1e9)),
            t
          );
        },
        Me = (e, t = !1) => {
          let n = kO.div(Q(3)).toVar(),
            r = O.element(e).toVar(),
            i = DO(0, -1e6, 0).toVar(),
            a = DO(0, 1, 0).toVar(),
            o = t ? EO(-1, -1).toVar() : null;
          return (
            Z(n.lessThan(r.y), () => {
              let e = ee
                  .element(
                    r.x
                      .add(n)
                      .mul(Q(3))
                      .add(kO.mod(Q(3))),
                  )
                  .toVar(),
                t = E.element(e).toVar();
              i.assign(xO(t.xyz));
              let s = eO(t.w.bitAnd(Q(65535))),
                c = eO(t.w.shiftRight(Q(16))),
                l = ZD(
                  gO(s.greaterThan(32767), s.sub(65536), s).div(32767),
                  -1,
                  1,
                ),
                u = ZD(
                  gO(c.greaterThan(32767), c.sub(65536), c).div(32767),
                  -1,
                  1,
                ),
                d = DO(l, eO(1).sub(mO(l)).sub(mO(u)), u).toVar(),
                f = uO(d.y.negate(), 0);
              (d.x.addAssign(gO(d.x.greaterThanEqual(0), f.negate(), f)),
                d.z.addAssign(gO(d.z.greaterThanEqual(0), f.negate(), f)),
                a.assign(pO(d)),
                o &&
                  p &&
                  Z(e.greaterThanEqual(Q(p.firstVert)), () => {
                    let t = ce.element(e.sub(Q(p.firstVert))).toVar();
                    o.assign(
                      EO(eO(t.bitAnd(Q(65535))), eO(t.shiftRight(Q(16)))).div(
                        65535,
                      ),
                    );
                  }));
            }),
            { p: i, n: a, uv: o }
          );
        },
        Ne = TO(`vec3`, `v_vsmNormal`),
        Pe = TO(`vec2`, `v_vsmCutUv`),
        Fe = () => {
          let e = pO(Ne).toVar();
          return (
            Z(rO.not(), () => {
              e.assign(e.negate());
            }),
            OO(e.mul(0.5).add(0.5), 1)
          );
        },
        Ie = (e, t) => {
          ((t.fog = !1), (t.toneMapped = !1));
          let n = new He(e, t);
          return (
            n.layers.enableAll(),
            (n.frustumCulled = !1),
            (n.matrixAutoUpdate = !1),
            n
          );
        },
        Le = je(S),
        Re = new er({ side: 2 });
      ((Re.positionNode = UD(() => {
        let e = Me(A.element(oO).toVar());
        return (Ne.assign(e.n), e.p);
      })()),
        (Re.colorNode = UD(() => Fe())()));
      let ze = new Ke();
      ze.add(Ie(Le, Re));
      let Be = [Le],
        Ve = [Re];
      if (p && pe) {
        let e = je(T),
          t = new er({ side: 2 });
        ((t.positionNode = UD(() => {
          let e = Me(ue.element(oO).toVar(), !0);
          return (Ne.assign(e.n), Pe.assign(e.uv), e.p);
        })()),
          (t.colorNode = UD(
            () => (
              Z(pe(Pe).not(), () => {
                HD();
              }),
              Fe()
            ),
          )()));
        let n = Ie(e, t);
        ((n.renderOrder = 1), ze.add(n), Be.push(e), Ve.push(t));
      }
      let Ue = TO(`float`, `v_vsmDepth`),
        We = TO(`float`, `v_vsmBase`),
        Ge = je(C),
        qe = new er({ side: 2 });
      ((qe.vertexNode = UD(() => {
        let e = re.element(oO).toVar(),
          t = e.shiftRight(Q(15)).toVar(),
          n = e.bitAnd(Q(32767)).toVar(),
          r = we.element(n.mul(Q(4))),
          i = we.element(n.mul(Q(4)).add(Q(1))),
          a = aO(
            iO(we.element(n.mul(Q(4)).add(Q(2)))),
            iO(we.element(n.mul(Q(4)).add(Q(3)))),
          ),
          o = r.div(Q(WO)).toVar(),
          s = Me(t, p !== null),
          c = s.p;
        s.uv && Pe.assign(s.uv);
        let l = ge(c.sub(me.camPos)).toVar(),
          u = he(o),
          d = ve(o)
            .add(l.xy)
            .div(u.mul(IO))
            .sub(EO(a.sub(_e(o))))
            .toVar();
        return (
          Ue.assign(l.z.add(me.camZ).div(me.zRange)),
          We.assign(eO(i)),
          OO(d.x.mul(2).sub(1), eO(1).sub(d.y.mul(2)), 0.5, 1)
        );
      })()),
        (qe.colorNode = UD(() => {
          let e = () => {
            let e = dO(wO(hO.xy), wO(RO, RO)),
              t = Q(We.add(0.5)).mul(Q(zO));
            YD(j.element(t.add(e.y.mul(Q(IO))).add(e.x)), tO(ZD(Ue, 0, 1)));
          };
          if (pe) {
            let t = Pe.x.lessThan(0).toVar();
            (Z(t.not(), () => {
              t.assign(pe(Pe));
            }),
              Z(t, e));
          } else e();
          return OO(0);
        })()),
        (qe.colorWrite = !1),
        (qe.depthTest = !1),
        (qe.depthWrite = !1));
      let Je = new He(Ge, qe);
      (Je.layers.enableAll(),
        (Je.frustumCulled = !1),
        (Je.matrixAutoUpdate = !1));
      let Xe = new Ke();
      (Xe.add(Je),
        (this.casters = {
          data: e,
          attrs: n,
          gpuBuffers: s,
          resetCull: [Ee, De],
          pairC: ke,
          preScene: ze,
          shadowScene: Xe,
          geometries: [...Be, Ge],
          materials: [...Ve, qe],
        }));
      let {
        markC: Ze,
        allocAC: Qe,
        allocBC: $e,
        allocCC: et,
        clearC: nt,
      } = this.chainCore;
      ((this.chain = [Ze, Qe, $e, et, nt, ke, Ae]),
        Object.assign(this.stats, {
          casterTris: e.triCount,
          casterClusters: e.clusterCount,
          casterMeshes: e.meshCount,
          casterBytes: e.bytes + (t + b + 10) * 4,
          casterMs: e.ms,
        }));
    }
    update(e, t = {}) {
      let n = this.casters;
      if (!n) return;
      let r = n.data.cut?.texture;
      (r &&
        r.version !== this.cutVersion &&
        ((this.cutVersion = r.version), (this.invalidate = !0)),
        this.sinceRun++);
      let { renderer: i, U: a } = this,
        o = i.getDrawingBufferSize(ZO),
        s = Math.min(1, (t.maxHeight ?? 1440) / Math.max(1, o.y)),
        c = Math.max(1, o.y * s),
        l = Math.max(1, Math.round(o.x * s * this.markScale)),
        u = Math.max(1, Math.round(o.y * s * this.markScale));
      ((l !== this.W || u !== this.H) &&
        ((this.W = l),
        (this.H = u),
        this.preRT.setSize(l, u),
        (this.chainCore.markC.count = l * u),
        (this.lastKey = ``),
        (this.stats.targetsMB = (l * u * 8) / 1048576)),
        e.updateMatrixWorld());
      let d = e,
        f = d.isPerspectiveCamera
          ? `${d.fov},${d.aspect},${d.near},${d.far},${d.zoom},${d.view?.enabled ? `${Math.round(d.view.offsetX)},${Math.round(d.view.offsetY)}` : ``}`
          : e.projectionMatrix.elements.join(`,`),
        p = `${e.matrixWorld.elements.join(`,`)}|${f}|${l}x${u}`;
      if (p === this.lastKey && !this.invalidate) {
        this.stats.idleFrames++;
        return;
      }
      let m = e.matrixWorld.elements;
      if (
        this.sinceRun < (t.updateEvery ?? 1) &&
        !this.invalidate &&
        this.ranAt.distanceToSquared(QO.set(m[12], m[13], m[14])) < 4 &&
        this.ranFacing.dot(QO.set(-m[8], -m[9], -m[10]).normalize()) > JO
      )
        return;
      ((this.sinceRun = 0),
        this.ranAt.set(m[12], m[13], m[14]),
        this.ranFacing.set(-m[8], -m[9], -m[10]).normalize(),
        (this.lastKey = p),
        this.vsmFrame++);
      let h = Math.fround;
      ((a.invalidateAll.value = +!!this.invalidate), (this.invalidate = !1));
      let g = new M(h(m[12]), h(m[13]), h(m[14])),
        { min: _, max: v } = n.data,
        y = 1 / 0,
        b = -1 / 0;
      for (let e of [_.x - 50, v.x + 50])
        for (let t of [_.y - 50, v.y + 50])
          for (let n of [_.z - 50, v.z + 50]) {
            let r = e * MO.x + t * MO.y + n * MO.z;
            ((y = Math.min(y, r)), (b = Math.max(b, r)));
          }
      (a.camPos.value.copy(g),
        (a.camZ.value = g.dot(MO) - y),
        (a.zRange.value = b - y),
        a.screen.value.set(l, u, 0));
      let x = 1 / e.projectionMatrix.elements[5];
      ((a.k.value = (2 * x) / c),
        (a.frame.value = this.vsmFrame),
        this.viewProj.multiplyMatrices(
          e.projectionMatrix,
          e.matrixWorldInverse,
        ),
        this.invViewProj.copy(this.viewProj).invert(),
        this.frustum.setFromProjectionMatrix(
          this.viewProj,
          e.coordinateSystem,
          e.reversedDepth,
        ),
        this.frustum.planes.forEach((e, t) =>
          this.planesArr[t].set(e.normal.x, e.normal.y, e.normal.z, e.constant),
        ));
      let S = g.dot(NO),
        C = g.dot(PO);
      for (let e = 0; e < jO; e++) {
        let t = KO * 2 ** e * IO,
          n = Math.floor(S / t),
          r = Math.floor(C / t);
        this.levelsArr[e].set(n, r, S - n * t, C - r * t);
      }
      let w = i.getRenderTarget(),
        T = i.getClearDepth(),
        E = i.autoClear;
      (i.compute(n.resetCull),
        i.setRenderTarget(this.preRT),
        i.setClearDepth(1),
        (i.autoClear = !0),
        i.render(n.preScene, e),
        i.compute(this.chain),
        i.setRenderTarget(this.shadowRT),
        i.render(n.shadowScene, this.orthoCam),
        n.materials.some((e) => zu(e)) && (this.invalidate = !0),
        i.setRenderTarget(w),
        i.setClearDepth(T),
        (i.autoClear = E));
    }
    pollStats() {
      let e = performance.now();
      this.statBusy ||
        e - this.lastStat < 500 ||
        !this.casters ||
        ((this.statBusy = !0),
        (this.lastStat = e),
        this.renderer
          .getArrayBufferAsync(this.countersAttr)
          .then((e) => {
            let t = new Uint32Array(e),
              n = this.stats;
            ((n.pagesNeeded = t[5]),
              (n.resident = t[11]),
              (n.rendered = t[0]),
              (n.cacheHits = t[6]),
              (n.overflow = t[10]),
              (n.pairs = t[13]),
              (n.pairsDropped = t[12]));
          })
          .catch(() => {})
          .finally(() => {
            this.statBusy = !1;
          }));
    }
    disposeCasters() {
      let e = this.casters;
      if (e) {
        (e.geometries.forEach((e) => e.dispose()),
          e.materials.forEach((e) => e.dispose()));
        for (let t of [...e.resetCull, e.pairC]) t.dispose?.();
        for (let t of e.gpuBuffers) t.destroy();
        ((this.casters = null), (this.chain = null));
      }
    }
    dispose() {
      (this.disposeCasters(),
        this.preRT.dispose(),
        this.shadowRT.dispose(),
        this.poolBuffer.destroy());
    }
  },
  ZO = new gt(),
  QO = new M(),
  $O = new WeakMap(),
  ek = new URLSearchParams(window.location.search),
  tk,
  nk = () => tk;
function rk(e) {
  if (!e?.backend?.isWebGPUBackend || !e.backend.device)
    return (e?.backend && (tk ??= !1), null);
  if (ek.get(`vsm`) === `false`) return ((tk = !1), null);
  tk = !0;
  let t = $O.get(e);
  return (
    t ||
      ((t = new XO(
        e,
        Number(ek.get(`vsmPool`)) ||
          YO(1440, ek.get(`vsmPoolFrom`) !== `screen`),
        {
          markScale: ek.get(`vsmMark`)
            ? Number(ek.get(`vsmMark`))
            : S
              ? 0.25
              : 0.5,
          lodBias: xD.lodBias,
        },
      )),
      $O.set(e, t),
      (window.__vsm = t)),
    t
  );
}
var ik = 1;
function ak(e) {
  let t = e.lightsNode?.getLights?.() ?? [];
  for (let e of t) {
    let t = e.shadow?.shadowNode;
    if (t?.isPcfVsmShadowNode) return t;
  }
  return null;
}
var ok = class extends Vn {
    static get type() {
      return `PcfVsmShadowNode`;
    }
    pcf = null;
    pcfFar = null;
    far;
    isPcfVsmShadowNode = !0;
    constructor(e, t = null) {
      (super(e), (this.far = t), (this.updateBeforeType = It.NONE));
    }
    setup(e) {
      if (e.renderer.shadowMap.enabled !== !1) return this.term(e);
    }
    term(e) {
      let t = e;
      if (t.renderer.shadowMap.enabled === !1) return I(1);
      let n = this.far;
      (this.pcf === null &&
        (this.pcf = new Eb(
          this.light,
          n ? { only: n.own, rects: 1, fade: ik / 2 } : {},
        )),
        n &&
          this.pcfFar === null &&
          (this.pcfFar = new Eb(n.light, {
            except: n.own,
            near: this.pcf,
            plain: !0,
            rects: 1,
            fade: ik,
            name: `pcfFarLit`,
          })));
      let r = t.object?.receiveShadow !== !1,
        i = I(1);
      r && (i = this.pcfFar ? this.pcf.add(this.pcfFar).sub(1) : this.pcf);
      let a = rk(t.renderer);
      if (!a) return i;
      let o = Rt(At),
        s = t.material?.receivedShadowPositionNode ?? yn;
      return i.mul(a.shadowTerm(s, o));
    }
  },
  sk = 0.18,
  ck = new j(`#9ba8d8`),
  lk = 1.15;
function uk(e, t) {
  let n = e.r * ck.r,
    r = e.g * ck.g,
    i = e.b * ck.b,
    a = 0.2126 * n + 0.7152 * r + 0.0722 * i,
    o = lk;
  return t.setRGB(
    Math.max(0, a + (n - a) * o),
    Math.max(0, a + (r - a) * o),
    Math.max(0, a + (i - a) * o),
  );
}
var dk = V(CE.clone()).setGroup(Rn),
  fk = Nt(ck),
  pk = new WeakMap();
function mk(e) {
  let t = (e.lightsNode?.getLights?.() ?? []).find(
    (e) => e.isDirectionalLight && e.castShadow,
  );
  if (!t) return null;
  let n = pk.get(t);
  return (n || ((n = t.shadow.shadowNode ?? kn(t)), pk.set(t, n)), n);
}
var hk = (e, t, n) =>
    Lt((r) => {
      let i = Rt(At).toVar(`toonN`),
        a = r.renderer.shadowMap.enabled ? (ak(r) ?? mk(r)) : null,
        o = I(a || 1),
        s = (t ? z(o, t.w) : o).toVar(`toonShadow`),
        c = t ? W(dk, t.xyz, t.w) : dk,
        l = F(i, c),
        u = mn(l).mul(0.5).max(1e-4),
        d = L(I(sk).sub(u), I(sk).add(u), l).mul(s),
        f = e.mul(fk),
        p = z(W(U(Gt(f)), f, lk), 0),
        m = W(p, e, d),
        h = hE(i),
        g = e.mul(tE),
        _ = z(W(U(Gt(g)), g, lk), 0),
        v = W(_, e.mul(eE), d),
        y = r.object?.isSkinnedMesh === !0 ? h.rgb.mul(rE) : h.rgb,
        b = W(m, v, h.a).add(e.mul(y));
      return n && !t && r.object?.isSkinnedMesh !== !0 ? bD(b, i) : b;
    })(),
  gk = class extends Qn {
    static get type() {
      return `ToonMaterial`;
    }
    isToonMaterial = !0;
    litNode = null;
    sunNode = null;
    underwater = !1;
    constructor(e) {
      (super(e), (this.lights = !1));
    }
    setupOutgoingLight() {
      let e = hk(Vt.rgb, this.sunNode, this.underwater);
      return this.litNode ? W(e, Vt.rgb, this.litNode) : e;
    }
  },
  _k = [
    `MeshStandardMaterial`,
    `MeshPhysicalMaterial`,
    `MeshLambertMaterial`,
    `MeshPhongMaterial`,
    `MeshToonMaterial`,
  ];
function vk(e) {
  let t = e.library.materialNodes;
  for (let e of _k) t.set(e, gk);
  GT(() => new gk());
}
async function yk(e) {
  let t = PE(e),
    n = t.vkFormat === 16;
  if ((!n && t.vkFormat !== 9) || t.pixelDepth > 1)
    throw Error(`not a 2D R8 / R8G8 KTX2 (vkFormat ${t.vkFormat})`);
  let r = null;
  if (t.supercompressionScheme === 2) ((r = new zE()), await r.init());
  else if (t.supercompressionScheme !== 0)
    throw Error(`supercompression ${t.supercompressionScheme}`);
  let i = t.levels.map((e, n) => ({
      data: r ? r.decode(e.levelData, e.uncompressedByteLength) : e.levelData,
      width: Math.max(1, t.pixelWidth >> n),
      height: Math.max(1, t.pixelHeight >> n),
    })),
    a = new Xe(i[0].data, t.pixelWidth, t.pixelHeight, n ? be : wt, N);
  return (
    (a.mipmaps = i),
    (a.generateMipmaps = i.length === 1),
    (a.colorSpace = ``),
    (a.flipY = !1),
    a
  );
}
function bk(e) {
  return fetch(e)
    .then((t) => {
      if (!t.ok) throw Error(`${t.status} ${e}`);
      return t.arrayBuffer();
    })
    .then((e) => yk(new Uint8Array(e)));
}
var xk = (e) => (
    (e.minFilter = me),
    (e.magFilter = Ce),
    (e.wrapS = Ee),
    (e.needsUpdate = !0),
    e
  ),
  Sk = null;
function Ck() {
  return (
    (Sk ??= oD(
      $h,
      bk($h)
        .then((e) => ((e.name = `globe land mask`), e))
        .catch(
          (e) => (
            console.warn(`[globe] no KTX2 mask (${e}), the WebP instead`),
            qh(Qh).ready
          ),
        )
        .then(xk),
    )),
    Sk
  );
}
var wk = null,
  Tk = null;
function Ek() {
  if (wk) return wk;
  throw (
    Tk ||
    Ck().then(
      (e) => {
        wk = e;
      },
      (e) => {
        Tk = e;
      },
    )
  );
}
(Ck(), YC().catch(() => void 0));
var Dk = class extends gk {
  setupFog(e, t) {
    let n = super.setupFog(e, t);
    return W(t, n, Ip);
  }
  setupOutgoingLight() {
    return Lt(() => {
      let e = U(Vt.rgb).toVar(`globeLit`);
      return (
        R(Fp.lessThan(1), () => {
          e.assign(W(super.setupOutgoingLight(), Vt.rgb, Fp));
        }),
        e
      );
    })();
  }
};
function Ok() {
  let e = Pp.mul(dn.normalize()).toVar(`gp`),
    t = bn(e.z, e.x.negate())
      .div(Math.PI * 2)
      .fract(),
    n = I(1).sub(Wt(e.y.clamp(-1, 1)).div(Math.PI)),
    r = B(t, n).toVar(`st`),
    i = t.add(0.5).fract(),
    a = (e, t) => P(cn(e).lessThan(cn(t)), e, t);
  return {
    p: e,
    st: r,
    gx: B(a(kt(t), kt(i)), kt(n)).toVar(`gx`),
    gy: B(a(En(t), En(i)), En(n)).toVar(`gy`),
  };
}
function kk() {
  let e = Ek(),
    t = XC(),
    n = (0, K.useMemo)(() => {
      let n = new Dk();
      return (
        (n.colorNode = Lt(() => {
          let n = Ok();
          return $m(() => pw(e, t, n), n.p);
        })()),
        (n.name = `globe`),
        n
      );
    }, [e, t]);
  return (0, q.jsx)(`mesh`, {
    material: n,
    children: (0, q.jsx)(`sphereGeometry`, { args: [1, 64, 48] }),
  });
}
var Ak = (e) => I(1).sub(sn(e.mul(-5)).mul(Ft(e.mul(3.5 * Math.PI)))),
  jk = (e) => {
    let t = I(2.70158);
    return e.mul(e).mul(t.add(1).mul(e).sub(t));
  },
  Mk = 0.8,
  Nk = 0.5,
  Pk = (e) => {
    let t = z(z(e.x, e.y), e.z).toVar(),
      n = Mt(Mt(e.x, e.y), e.z),
      r = t.sub(n),
      i = e.sub(n).div(z(r, 1e-4)),
      a = e.div(z(t, 1e-4)),
      o = L(0.03, 0.12, r.div(z(t, 1e-4))),
      s = W(a, i, o.mul(Mk)).toVar(),
      c = F(s, U(0.2126, 0.7152, 0.0722));
    return s.mul(I(Nk).div(z(c, 1e-4))).toVar();
  },
  Fk = 0.6,
  Ik = 2,
  Lk = 0.15,
  Rk = (e) => {
    let t = G(e.sub(Fk).div(0.9), 0, 1);
    return I(0.5)
      .sub(Ft(t.mul(2 * Math.PI * Ik)).mul(0.5))
      .mul(t.mul(0.5).add(0.5));
  },
  zk = 0.5,
  Bk = 1,
  Vk = (e, t, n) => {
    let r = z(z(t.x, t.y), t.z).mul(I(n)),
      i = Mt(I(Bk).div(z(r, 1e-4)), 1);
    return W(i, I(1), L(0, zk, e));
  };
function Hk({ duration: e, size: t, dotTexture: n, bloomIntensity: r }) {
  let i = new er({ transparent: !0, depthWrite: !1 }),
    a = V(e).setGroup(ng),
    o = V(t).setGroup(ng),
    s = V(r),
    c = Bn(`impactPosition`, `vec3`),
    l = Bn(`startTime`, `float`),
    u = Bn(`colour`, `float`),
    d = Gn(I()),
    f = Gn(H());
  return (
    (i.vertexNode = Lt(() => {
      let e = G(Cp.sub(l).div(a), 0, 2);
      d.assign(e);
      let t = Pk(fm(xn(u))),
        n = Rk(e).toVar();
      f.assign(H(t, 1));
      let i = d.greaterThan(0).and(d.lessThan(2)),
        s = H(0).toVar();
      return (
        R(i, () => {
          let e = I(0),
            i = I(0.6),
            a = I(1.5),
            l = I(2),
            u = G(d.sub(e).div(i.sub(e)), 0, 1),
            p = G(d.sub(a).div(l.sub(a)), 0, 1),
            m = I(1).toVar();
          R(d.lessThan(i), () => {
            m.assign(Ak(u));
          }).ElseIf(d.greaterThanEqual(a), () => {
            m.assign(I(1).sub(jk(p)));
          });
          let h = On.mul(H(c, 1)).xyz,
            g = Rt(Sn.sub(h)),
            _ = On.mul(H(0, 0, 0, 1)).xyz,
            v = F(Rt(h.sub(_)), g);
          f.assign(H(t.mul(Vk(v, t, r)), 1));
          let y = U(0, 1, 0).toVar(),
            b = Rt(qt(y, g));
          y.assign(Rt(qt(g, b)));
          let x = m.mul(n.mul(Lk).add(1)).mul(o).mul(wp).mul(eh(c)),
            S = dn.x.mul(b).mul(x).add(dn.y.mul(y).mul(x));
          s.assign(zn.mul(Cn).mul(H(h.add(S), 1)));
        }),
        s
      );
    })()),
    (i.colorNode = rg(n, d, f, s)),
    (i.mrtNode = wn({ output: on })),
    { material: i, uniforms: { duration: a, size: o, bloomIntensity: s } }
  );
}
var { clamp: Uk, lerp: Wk } = _t,
  Gk = 1,
  Kk = 6,
  qk = 10,
  Jk = 0.3,
  Yk = 9.4,
  Xk = 11500,
  Zk = 5,
  Qk = 0;
Jh(Zh);
function $k({ globePosition: e }) {
  let t = Yh(Zh),
    { material: n, uniforms: r } = (0, K.useMemo)(
      () =>
        Hk({ duration: Gk, size: qk / 1e3, dotTexture: t, bloomIntensity: Yk }),
      [t],
    ),
    i = (0, K.useMemo)(() => {
      let e = new Float32Array(Xk * Zk);
      for (let t = 0; t < Xk; t++)
        ((e[t * Zk + 0] = 0),
          (e[t * Zk + 1] = 0),
          (e[t * Zk + 2] = 0),
          (e[t * Zk + 3] = -2),
          (e[t * Zk + 4] = t));
      let t = new ct(e, Zk),
        n = Xh(new it(1, 1), Qk);
      return (
        n.setAttribute(`impactPosition`, new lt(t, 3, 0)),
        n.setAttribute(`startTime`, new lt(t, 1, 3)),
        n.setAttribute(`colour`, new lt(t, 1, 4)),
        (n.boundingSphere = new Ye(new M(0, 0, 0), 1)),
        n
      );
    }, []),
    a = (0, K.useMemo)(
      () => Array.from({ length: Xk }, () => ({ t: 2, startTime: 0 })),
      [],
    ),
    o = (0, K.useRef)(0),
    s = (0, K.useRef)(Qk);
  ((0, K.useLayoutEffect)(
    () =>
      Op((e) => {
        let t = i.attributes.impactPosition.data,
          n = t.array;
        for (let t = 0; t < Xk; t++) n[t * Zk + 3] -= e;
        (t.addUpdateRange(0, Xk * Zk), (t.needsUpdate = !0));
      }),
    [i],
  ),
    tr(({ camera: t }) => {
      let n = Sp.elapsed;
      r.bloomIntensity.value = Yk * ($p() ? 1 : Tp);
      let o = -1;
      for (let e = 0; e < s.current; e++) {
        let t = a[e];
        t.t >= 2 || ((t.t = (n - t.startTime) / Gk), t.t < 2 && (o = e));
      }
      ((s.current = o + 1), (i.instanceCount = s.current));
      let c =
        Wk(
          Kk,
          qk,
          Uk(
            (t.position.distanceTo(e) / wp.value - Jk) / 1.3499999999999999,
            0,
            1,
          ),
        ) * 1.6;
      r.size.value = c / 1e4;
    }));
  let c = (0, K.useCallback)(
    (e) => {
      if (a.length === 0) return;
      let t = i.attributes.impactPosition.data,
        n = t.array,
        r = e.length,
        c = 0,
        l = -1;
      for (let t = 0; t < r; t++) {
        for (; c < Xk && a[c].t < 2;) c++;
        if (c >= Xk) break;
        let r = a[c],
          i = e[t];
        (l < 0 && (l = c),
          (r.t = 0),
          (r.startTime = i.impactTime),
          (n[c * Zk + 0] = i.impactPosition[0]),
          (n[c * Zk + 1] = i.impactPosition[1]),
          (n[c * Zk + 2] = i.impactPosition[2]),
          (n[c * Zk + 3] = Dp(r.startTime)),
          (o.current = (o.current + 1) % 1e3),
          (n[c * Zk + 4] = i.colour ?? o.current),
          c++);
      }
      l >= 0 &&
        ((s.current = Math.max(s.current, c)),
        (i.instanceCount = s.current),
        t.addUpdateRange(l * Zk, (c - l) * Zk),
        (t.needsUpdate = !0));
    },
    [a, i],
  );
  return (
    (0, K.useLayoutEffect)(
      () => (
        (Rp.impacts = c),
        () => {
          Rp.impacts === c && (Rp.impacts = null);
        }
      ),
      [c],
    ),
    (0, q.jsx)(`mesh`, {
      geometry: i,
      material: n,
      scale: 1.002,
      renderOrder: 1,
    })
  );
}
var eA = new M(0, 1, 0),
  tA = new Oe(),
  nA = new Oe(),
  rA = new et(),
  iA = 2,
  aA = 5e6,
  oA = new Wu();
function sA(e, t, n) {
  if (n.fam === `arcs`) {
    oA.add(
      { win: n.win, index: n.index, count: n.count, items: e },
      Sp.elapsed,
    );
    return;
  }
  let { impacts: r } = Rp;
  if (!r || !e.length) return;
  let i = Math.max(1, t);
  r(
    e.map((e) => ({
      impactPosition: fh(e.sLa, e.sLo, 1),
      impactTime: Sp.elapsed + 0.01 + Math.random() * i,
    })),
  );
}
function cA() {
  let { short: e, long: t, impacts: n } = Rp;
  if (!e || !t || !n) return;
  let r = oA.tick(Sp.elapsed);
  if (!r) return;
  for (let e = r.items.length - 1; e > 0; e--) {
    let t = Math.floor(Math.random() * (e + 1));
    [r.items[e], r.items[t]] = [r.items[t], r.items[e]];
  }
  let i = r.items.length,
    a = [],
    o = [],
    s = [];
  (r.items.forEach((e, t) => {
    let n = r.start + (r.span * t) / i;
    e.dis <= 0
      ? s.push({ impactPosition: fh(e.sLa, e.sLo, 1), impactTime: n })
      : (e.dis < aA ? a : o).push({ ...e, at: n });
  }),
    n([...e(a), ...t(o), ...s]));
}
function lA({ position: e, radius: t }) {
  let n = (0, K.useRef)(null),
    r = (0, K.useRef)(null),
    i = (0, K.useRef)(0),
    a = (0, K.useMemo)(() => new M(...e), [e]),
    o = (0, K.useRef)(-1 / 0);
  return (
    (0, K.useEffect)(() => {
      wp.value = t / xp;
    }, [t]),
    (0, K.useEffect)(() => (Xf(), rp(sA)), []),
    (0, K.useEffect)(() => {
      let e = r.current;
      return (
        (Ap.group = e),
        () => {
          Ap.group === e && (Ap.group = null);
        }
      );
    }, []),
    tr(
      (e, t) => {
        if (
          (kp(t),
          cA(),
          zp.short?.(Sp.elapsed),
          zp.long?.(Sp.elapsed),
          n.current)
        ) {
          (Mp.hold === null
            ? (i.current += t * (-Np + (Mm + Np) * Mp.intro + Mp.boost))
            : (i.current = Mp.hold),
            (Mp.hold = null),
            (i.current += jp.delta),
            (jp.delta = 0),
            (Mp.turn = i.current),
            tA.setFromAxisAngle(eA, i.current),
            nA.setFromAxisAngle(jp.tiltAxis, jp.tilt));
          let e = n.current.quaternion.copy(nA).multiply(tA);
          (rA.makeRotationFromQuaternion(e),
            Pp.value.setFromMatrix4(rA).transpose());
        }
        let r = performance.now();
        (r - o.current >= 1e3 && ((o.current = r), cC($f(), Sp.elapsed)),
          sC(t));
      },
      { priority: 10 },
    ),
    (0, q.jsxs)(`group`, {
      ref: r,
      position: e,
      scale: t,
      children: [
        (0, q.jsx)(kk, {}),
        (0, q.jsxs)(`group`, {
          ref: n,
          children: [
            (0, q.jsx)(fg, { globePosition: a }),
            (0, q.jsx)(jh, {
              kind: `short`,
              numInstances: 9500,
              arcSegments: 15,
              thickness: 3,
              bloom: iA,
              minBloom: iA * 0.9,
              maxBloom: iA * 1.1,
            }),
            (0, q.jsx)(jh, {
              kind: `long`,
              numInstances: 1500,
              arcSegments: 40,
              thickness: 3,
              bloom: iA,
              minBloom: iA * 0.9,
              maxBloom: iA * 1.1,
            }),
            (0, q.jsx)($k, { globePosition: a }),
            (0, q.jsx)(Wg, {}),
            (0, q.jsx)(zT, {}),
          ],
        }),
      ],
    })
  );
}
var uA = { centre: [16.74923, 21.71081, 27.24477], radius: 11.06527 },
  dA = uA.centre,
  fA = uA.radius,
  pA = 2,
  mA = 3,
  hA = !1;
function gA() {
  let e = (0, K.useRef)({ frames: 0, quiet: 0 });
  return (
    tr(() => {
      if (hA) return;
      let t = e.current;
      ++t.frames <= pA ||
        !Ap.group ||
        ((t.quiet = Ru() === 0 ? t.quiet + 1 : 0),
        t.quiet < mA ||
          ((hA = !0),
          window.dispatchEvent(new CustomEvent(`skate-dash-ready`))));
    }),
    null
  );
}
function _A() {
  let e = (0, K.useRef)(null);
  return (
    (0, K.useLayoutEffect)(() => {
      let t = () => {
        let [t, n, r] = Eu(ju());
        (e.current?.position.set(t, n, r),
          (Ap.centre = [dA[0] + t, dA[1] + n, dA[2] + r]));
      };
      ((Ap.radius = fA), t());
      let n = ku.subscribe(t);
      return () => {
        (n(), (Ap.centre = null));
      };
    }, []),
    (0, q.jsx)(`group`, {
      ref: e,
      children: (0, q.jsxs)(K.Suspense, {
        fallback: null,
        children: [
          (0, q.jsx)(lA, { position: dA, radius: fA }),
          (0, q.jsx)(gA, {}),
        ],
      }),
    })
  );
}
var vA = { priority: 1 },
  yA = { priority: 0.5 },
  bA = { priority: 0.25 },
  xA = { priority: 0.2 },
  SA = { priority: 0.1 },
  CA = { priority: 0.05 },
  wA = { phase: `physics` },
  TA = { phase: `render` },
  EA = 1.2,
  DA = 0.03,
  OA = 1 - Math.cbrt(0.5),
  kA = 0.7,
  AA = 1.35,
  jA = 1.5,
  MA = (e) => V(e).setGroup(Rn),
  NA = {
    arc: MA(new ft(0, 0, 0, 0)),
    tip: MA(new ft(1, 0, 0, 0)),
    toward: MA(new ft(0, 1, 0, 1)),
    cut: MA(new gt(0, 0.1)),
  };
function PA(e) {
  let t = NA;
  e.positionNode = Lt(() => {
    let e = dn.toVar();
    return (
      R(t.arc.w.greaterThan(0), () => {
        let n = On,
          r = n.mul(H(dn, 1)).xyz,
          i = r.sub(t.arc.xyz),
          a = F(i, t.tip.xyz),
          o = F(i, t.toward.xyz),
          s = B(a, o).length(),
          c = s.sub(t.arc.w),
          l = F(i, i).sub(s.mul(s)).max(0).add(c.mul(c)),
          u = t.tip.w.mul(EA).add(DA);
        R(l.lessThan(u.mul(u)), () => {
          let i = bn(o, a),
            c = P(i.lessThan(-0.02), i.add(Math.PI * 2), i);
          R(c.lessThan(t.toward.w), () => {
            let i = t.arc.xyz.add(
                t.tip.xyz
                  .mul(a)
                  .add(t.toward.xyz.mul(o))
                  .mul(t.arc.w.div(s.max(1e-6))),
              ),
              l = c.max(t.cut.x),
              u = t.arc.xyz.add(
                t.tip.xyz
                  .mul(Ft(l))
                  .add(t.toward.xyz.mul(Bt(l)))
                  .mul(t.arc.w),
              ),
              d = L(t.cut.x, t.cut.x.add(t.cut.y), c),
              f = u.add(r.sub(i).mul(d)).sub(r),
              p = n.mul(H(1, 0, 0, 0)).xyz;
            e.addAssign(H(f, 0).mul(n).xyz.div(F(p, p)));
          });
        });
      }),
      e
    );
  })();
}
function FA(e, t, n) {
  let r = 1 / 0;
  if (
    (e < 1 && (r = Math.min(r, e)),
    t > 0 && (r = Math.min(r, 1 - t)),
    r === 1 / 0)
  )
    return 1 / 0;
  let i = r - OA * (1 - n);
  return n < 1e-4 ? (i < 0 ? -1 / 0 : 1 / 0) : i / n;
}
function IA(e, t, n, r) {
  let i = Math.max(t, n);
  return e <= n
    ? 1
    : e >= i
      ? 0
      : 1 - ((e - n) / (i - n)) ** (1 / Math.max(r, 0.001));
}
function LA(e) {
  let t = NA,
    n = Ap.arc,
    r = Ap.centre,
    i = FA(e.reveal, e.dash, e.lag);
  if (!n || !r || i === 1 / 0) {
    t.arc.value.w = 0;
    return;
  }
  let a = n.centre
      .clone()
      .addScaledVector(n.tip, n.radius * Math.cos(n.span))
      .addScaledVector(n.toward, n.radius * Math.sin(n.span)),
    o = Math.max(0, Math.hypot(a.x - r[0], a.y - r[1], a.z - r[2]) - Ap.radius),
    s = Math.max(e.lagNear, 0.001),
    c = Math.max(e.lagFar, s * 1.01),
    l = IA(i, kA, Math.min(1, Math.log2(o / s + 1) / Math.log2(c / s + 1)), AA),
    u = Math.max(jA / n.radius, 1e-4);
  (t.arc.value.set(n.centre.x, n.centre.y, n.centre.z, n.radius),
    t.tip.value.set(n.tip.x, n.tip.y, n.tip.z, n.tube),
    t.toward.value.set(n.toward.x, n.toward.y, n.toward.z, n.span),
    t.cut.value.set(-u + l * (n.span + u), u));
}
var RA = { x: -0.4, y: -0.25, w: 1.8, h: 1.5 },
  zA = 256,
  BA = 255,
  VA = 4096,
  HA = 2147483647,
  UA = 16807,
  WA = 127773,
  GA = 2836,
  KA = new Map();
function qA(e) {
  let t = KA.get(e);
  if (t) return t;
  let n = e;
  (n <= 0 && (n = -(n % 2147483646) + 1), n > 2147483646 && (n = 2147483646));
  let r = () => {
      let e = (n % WA) * UA - GA * Math.trunc(n / WA);
      return (e <= 0 && (e += HA), (n = e), e);
    },
    i = new Int32Array(514),
    a = [0, 1, 2, 3].map(() => new Float64Array(1028)),
    o = 0;
  for (let e = 0; e < 4; e++)
    for (o = 0; o < zA; o++) {
      i[o] = o;
      let t = a[e];
      for (let e = 0; e < 2; e++) t[o * 2 + e] = ((r() % 512) - zA) / zA;
      let n = Math.sqrt(t[o * 2] * t[o * 2] + t[o * 2 + 1] * t[o * 2 + 1]);
      ((t[o * 2] /= n), (t[o * 2 + 1] /= n));
    }
  for (; --o;) {
    let e = i[o],
      t = r() % zA;
    ((i[o] = i[t]), (i[t] = e));
  }
  for (o = 0; o < 258; o++) {
    i[zA + o] = i[o];
    for (let e = 0; e < 4; e++)
      for (let t = 0; t < 2; t++) a[e][(zA + o) * 2 + t] = a[e][o * 2 + t];
  }
  return ((t = { sel: i, grad: a }), KA.set(e, t), t);
}
var JA = (e) => e * e * (3 - 2 * e);
function YA(e, t, n, r) {
  let i = n + VA,
    a = Math.trunc(i) & BA,
    o = (a + 1) & BA,
    s = i - Math.trunc(i),
    c = s - 1;
  i = r + VA;
  let l = Math.trunc(i) & BA,
    u = (l + 1) & BA,
    d = i - Math.trunc(i),
    f = d - 1,
    p = e.sel[a],
    m = e.sel[o],
    h = e.sel[p + l],
    g = e.sel[m + l],
    _ = e.sel[p + u],
    v = e.sel[m + u],
    y = JA(s),
    b = JA(d),
    x = e.grad[t],
    S = s * x[h * 2] + d * x[h * 2 + 1],
    C = c * x[g * 2] + d * x[g * 2 + 1],
    w = S + y * (C - S);
  return (
    (S = s * x[_ * 2] + f * x[_ * 2 + 1]),
    (C = c * x[v * 2] + f * x[v * 2 + 1]),
    w + b * (S + y * (C - S) - w)
  );
}
function XA(e) {
  let t = Math.floor(e * ((3 * Math.sqrt(2 * Math.PI)) / 4) + 0.5);
  return [t, t, t];
}
function ZA(e, t, n, r, i, a, o) {
  let s, c;
  i % 2 == 1
    ? ((s = (i - 1) / 2), (c = (i - 1) / 2))
    : o === 0
      ? ((s = i / 2), (c = i / 2 - 1))
      : o === 1
        ? ((s = i / 2 - 1), (c = i / 2))
        : ((s = i / 2), (c = i / 2));
  let l = s + c + 1,
    u = a ? n : r,
    d = a ? r : n,
    f = a ? 1 : n,
    p = a ? n : 1;
  for (let n = 0; n < d; n++) {
    let r = n * p,
      i = 0;
    for (let t = -s; t <= c; t++) t >= 0 && t < u && (i += e[r + t * f]);
    for (let n = 0; n < u; n++) {
      t[r + n * f] = i / l;
      let a = n - s,
        o = n + c + 1;
      (a >= 0 && (i -= e[r + a * f]), o < u && (i += e[r + o * f]));
    }
  }
}
function QA(e, t, n, r) {
  let i = e,
    a = new Float32Array(e.length),
    o = XA(r);
  for (let e of [!0, !1])
    for (let r = 0; r < o.length; r++) {
      ZA(i, a, t, n, o[r], e, r);
      let s = i;
      ((i = a), (a = s));
    }
  return i;
}
function $A(e, t, n, r) {
  let i = new Int32Array(e.length),
    a = 0,
    o = [];
  for (let r = 0; r < e.length; r++)
    if (!i[r] && e[r] > 0)
      for (i[r] = ++a, o.push(r); o.length;) {
        let r = o.pop(),
          s = r % t,
          c = (r - s) / t;
        for (let r = Math.max(0, c - 1); r <= Math.min(n - 1, c + 1); r++)
          for (let n = Math.max(0, s - 1); n <= Math.min(t - 1, s + 1); n++) {
            let s = r * t + n;
            !i[s] && e[s] > 0 && ((i[s] = a), o.push(s));
          }
      }
  if (a < 2) return QA(e, t, n, r);
  let s = new Float32Array(e.length);
  for (let o = 1; o <= a; o++) {
    let a = new Float32Array(e.length);
    for (let t = 0; t < e.length; t++) i[t] === o && (a[t] = e[t]);
    let c = QA(a, t, n, r);
    for (let t = 0; t < e.length; t++) s[t] = Math.max(s[t], c[t]);
  }
  return s;
}
var ej = Fc * Mc * 110;
function tj(e) {
  let t = new Uint8Array(85184 * e.length * 2),
    n = Ic / (Mc * 110);
  return (
    e.forEach((e, r) => {
      let i = qA(e);
      for (let e = 0; e < 242; e++)
        for (let a = 0; a < 352; a++) {
          let o = (a - 66) * n,
            s = (e - 66) * n,
            c = Math.min(1, Math.max(0, (YA(i, 0, o, s) + 1) / 2)),
            l = Math.min(1, Math.max(0, (YA(i, 1, o, s) + 1) / 2)),
            u = ((r * 242 + e) * 352 + a) * 2;
          ((t[u] = Math.round(c * 255)), (t[u + 1] = Math.round(l * 255)));
        }
    }),
    t
  );
}
var nj = null,
  rj = () =>
    (nj ??= document
      .createElement(`canvas`)
      .getContext(`2d`, { willReadFrequently: !0 })),
  ij = (e, t) => `${e.weight} ${t}px ${e.family}`,
  aj = new Map();
function oj(e, t) {
  let n = ij(t, 100),
    r = aj.get(n + e);
  if (r === void 0) {
    let i = rj();
    ((i.font = n),
      (r = i.measureText(e).width / 100),
      nS(t.weight, t.family) && aj.set(n + e, r));
  }
  return { w: r * t.squeeze + t.track, h: t.leading, toW: r + t.track };
}
var sj = new Map(),
  cj = {
    "#": 0.6,
    $: 0.45,
    "&": 0.65,
    "%": 0.7,
    4: 0.6,
    Q: 0.5,
    "+": 0.7,
    "×": 0.65,
    X: 0.6,
  };
function lj(e, t, n) {
  let r = `${e}|${t.weight}|${t.squeeze}|${t.track}|${t.leading}|${n.soft}`,
    i = sj.get(r);
  if (i) return i;
  let a = oj(e, t),
    o = Math.ceil(a.w * 110 * RA.w),
    s = Math.ceil(a.h * 110 * RA.h),
    c = -RA.x * a.w * 110,
    l = -RA.y * a.h * 110,
    u = rj();
  ((u.canvas.width = o), (u.canvas.height = s), u.clearRect(0, 0, o, s));
  let d = new Float32Array(o * s),
    f;
  if (e.trim()) {
    u.font = ij(t, 110);
    let n = u.measureText(`H`),
      r = n.fontBoundingBoxAscent,
      i = n.fontBoundingBoxDescent,
      p = l + (a.h * 110 - (r + i)) / 2 + r;
    (u.save(),
      u.translate(c + (a.w * 110) / 2, 0),
      u.scale(t.squeeze, 1),
      (u.fillStyle = `#fff`),
      (u.textBaseline = `alphabetic`),
      u.fillText(e, (-a.toW * 110) / 2, p),
      u.restore());
    let m = u.getImageData(0, 0, o, s).data,
      h = o,
      g = -1,
      _ = s,
      v = -1;
    for (let e = 0; e < d.length; e++) {
      if (((d[e] = m[e * 4 + 3] / 255), d[e] < 0.5)) continue;
      let t = e % o,
        n = (e - t) / o;
      ((h = Math.min(h, t)),
        (g = Math.max(g, t)),
        (_ = Math.min(_, n)),
        (v = Math.max(v, n)));
    }
    g >= 0 && (f = [(h + g + 1) / 2, (_ + v + 1) / 2]);
  }
  let p = $A(d, o, s, Bc(110, 1, n).sd * (cj[e] ?? 1)),
    m;
  if (f) {
    let e = 0;
    for (let t of p) e = Math.max(e, t);
    let t = 1 / 0;
    for (let n = 0; n < p.length; n++) {
      if (p[n] < 0.9 * e) continue;
      let r = (n % o) + 0.5,
        i = Math.floor(n / o) + 0.5,
        a = (r - f[0]) ** 2 + (i - f[1]) ** 2;
      a < t && ([t, m] = [a, [r, i]]);
    }
  }
  let h = { w: o, h: s, data: pj(p), mid: f, deep: m };
  return (nS(t.weight, t.family) && sj.set(r, h), h);
}
function uj() {
  sj.clear();
}
var dj = null;
function fj(e) {
  if (dj?.look === e) return dj.field;
  let t = Bc(110, 1, e).sd,
    n = 0.33 * Mc * 110,
    r = Math.ceil(2 * (n + 3.5 * t + ej)) | 1,
    i = (r - 1) / 2,
    a = new Float32Array(r * r);
  for (let e = 0; e < r; e++)
    for (let t = 0; t < r; t++)
      a[e * r + t] = Math.min(
        1,
        Math.max(0, n - Math.hypot(t - i, e - i) + 0.5),
      );
  let o = { w: r, h: r, data: pj(QA(a, r, r, t)) };
  return ((dj = { look: e, field: o }), o);
}
var pj = (e) => {
    let t = new Uint8Array(e.length);
    for (let n = 0; n < e.length; n++)
      t[n] = Math.round(Math.min(1, Math.max(0, e[n])) * 255);
    return t;
  },
  mj = {
    weight: 750,
    family: `"ShopifyInter"`,
    squeeze: Rc,
    track: Rx.track,
    leading: $x,
  },
  hj = { ink: new j() },
  gj = [
    0, 0.08, 0.28, 0.54, 0.8, 1.01, 1.14, 1.18, 1.15, 1.09, 1.03, 0.99, 0.97,
    0.96, 0.97, 0.985, 0.995, 1, 1, 1, 1,
  ],
  _j = (e) => {
    let t = Math.min(1, Math.max(0, e)) * (gj.length - 1),
      n = Math.min(gj.length - 2, Math.floor(t));
    return gj[n] + (gj[n + 1] - gj[n]) * (t - n);
  },
  vj = [
    1, 1, 1, 1.02, 1.07, 1.08, 1.04, 0.98, 0.97, 0.985, 1.01, 1.012, 1.005, 1,
    1, 1,
  ],
  yj = (e) => {
    if (e <= 0 || e >= 1) return 1;
    let t = e * (vj.length - 1),
      n = Math.min(vj.length - 2, Math.floor(t));
    return vj[n] + (vj[n + 1] - vj[n]) * (t - n);
  };
function bj(e, t, n, r) {
  let i = (e, t, n) =>
    3 * e * n * (1 - n) ** 2 + 3 * t * n * n * (1 - n) + n ** 3;
  return (a) => {
    if (a <= 0) return 0;
    if (a >= 1) return 1;
    let o = 0,
      s = 1;
    for (let t = 0; t < 24; t++) {
      let t = (o + s) / 2;
      i(e, n, t) < a ? (o = t) : (s = t);
    }
    return i(t, r, (o + s) / 2);
  };
}
var xj = bj(0.25, 0.1, 0.25, 1),
  Sj = bj(0.34, 0, 0.24, 1.16),
  Cj = bj(0.45, -0.28, 0.25, 1),
  wj = (e) => (e < 0.6 ? 1.25 * e : 1 - 1.5625 * (1 - e) ** 2),
  Tj = (e) => 1 - wj(1 - e),
  Ej = 0.3,
  Dj = [
    [0, 0],
    [0.18, 1],
    [0.45, 1],
    [0.7, 0, Tj],
    [1, 0],
  ],
  Oj = [
    [0, 1],
    [0.45, 1],
    [0.7, 0, Tj],
    [1, 0],
  ],
  kj = [
    [0, 0],
    [Ej, 0],
    [0.6, 1],
    [1, 1],
  ];
function Aj(e, t) {
  for (let n = 1; n < e.length; n++)
    if (t <= e[n][0]) {
      let [r, i] = e[n - 1],
        [a, o, s = xj] = e[n];
      return i + (o - i) * s((t - r) / (a - r || 1));
    }
  return e[e.length - 1][1];
}
var jj = (e) => Math.min(1, Math.max(0, e)),
  Mj = (e, t, n) => e + (t - e) * n,
  Nj = 640,
  Pj = 920,
  Fj = 48,
  Ij = 120,
  Lj = 340,
  Rj = 0.5,
  zj = 0.4,
  Bj = [0.1, zj],
  Vj = 0.7,
  Hj = [0.15, 0.7];
function Uj(e, t, n) {
  if (!t.moving)
    return { tx: 0, ty: 0, rise: 0, s: 1, glyph: 1, dot: 0, core: 1 };
  let r = n - t.t0,
    i = r - (t.delay + e.i * Fj),
    a = _j(i / Pj),
    o = t.fromDot ? 0 : 0.31 * t.px * (1 - a),
    s = 0,
    c = 0,
    l = yj(i / Pj);
  if (t.fromDot && r < 460) {
    let n = Vj * xj(jj(r / Ij)),
      i = Sj(jj((r - Ij) / Lj));
    ((s = (t.cx - e.cx - e.offX) * (1 - i)),
      (c = (t.cy - e.cy - e.offY) * (1 - i)),
      (l *= Mj(n, 1, jj(i))));
  }
  if (i >= Nj)
    return { tx: s, ty: c, rise: o, s: l, glyph: 1, dot: 0, core: 1 };
  let u = jj(i / Nj),
    d = Aj(kj, u),
    f = Aj(t.fromDot ? Oj : Dj, u);
  return { tx: s, ty: c, rise: o, s: l, glyph: d, dot: f, core: d };
}
function Wj(e, t, n, r, i) {
  let a = jj((r - n.t0) / 340),
    o = wj(jj(a / Rj)),
    s = Mj(t.dot, 1, o),
    [c, l] = Bj,
    u = xj(jj((a - c) / (l - c))),
    d = Mj(t.glyph, 0, u),
    [f, p] = Hj,
    m;
  if (a < zj) {
    let e = a / zj,
      n = Math.sin(Math.min(1, e * 1.45) * Math.PI) * 0.11;
    m = Mj(t.s, Vj, e * e) + n;
  } else {
    let e = jj((a - p) / (1 - p)),
      t = Math.sin(Math.min(1, e * 2.2) * Math.PI) * 0.1 * (1 - e);
    m = Math.max(0, Mj(Vj, 0, e * e) + t);
  }
  let h = Cj(jj((a - f) / (p - f))),
    g = Mj(t.tx, i.cx - e.cx - e.offX, h),
    _ = Mj(t.ty, i.cy - e.cy - e.offY - t.rise, h),
    v = t.core * (1 - u) * (1 - o) ** 0.25;
  return { tx: g, ty: _, rise: t.rise, s: m, glyph: d, dot: s, core: v };
}
var Gj = `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!'#$%&+,-./:?×’`,
  Kj = 1024,
  qj = 160,
  Jj = null,
  Yj = new Map(),
  Xj = { noise: !1, next: 0, shelf: { x: 0, y: 0, h: 0 }, done: !1 },
  Zj = new Set(),
  Qj = !1;
function $j(e) {
  let t = Xj.shelf;
  if (
    (t.x + e.w + 1 > Kj && ((t.x = 0), (t.y += t.h + 1), (t.h = 0)),
    t.y + e.h > Kj)
  )
    return null;
  let n = [t.x, t.y, e.w, e.h],
    r = Jj.atlas.image.data;
  for (let n = 0; n < e.h; n++)
    r.set(e.data.subarray(n * e.w, (n + 1) * e.w), (t.y + n) * Kj + t.x);
  return ((t.x += e.w + 1), (t.h = Math.max(t.h, e.h)), n);
}
function eM() {
  return !Jj || !nS(mj.weight, mj.family)
    ? !1
    : (Xj.noise ||
        (Jj.warp.image.data.set(tj(Lc)),
        (Xj.noise = !0),
        $j(fj(Rx)),
        (Jj.warp.needsUpdate = !0),
        (Jj.atlas.needsUpdate = !0),
        (Qj = !1)),
      !0);
}
function tM(e) {
  if (Zj.has(e)) return !1;
  Zj.add(e);
  let t = lj(e, mj, Rx),
    n = $j(t);
  return (
    n
      ? ((Qj = !0),
        t.mid && t.deep && Yj.set(e, { cell: n, mid: t.mid, deep: t.deep }))
      : console.warn(`[talkType] no room in the atlas for "${e}"`),
    !0
  );
}
function nM() {
  if (!Xj.done && Jj) {
    for (
      ;
      Xj.next < 51 &&
      Zj.has(`ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!'#$%&+,-./:?×’`[Xj.next]);
    )
      Xj.next++;
    if (!(Xj.next < 51)) {
      for (let e of [Jj.atlas, Jj.warp]) (lx(e), (e.needsUpdate = !0));
      ((Qj = !1), uj(), (Xj.done = !0));
    }
  }
}
function rM(e) {
  if (Xj.done) return !0;
  if (!eM()) return !1;
  for (let t of hM(e))
    `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!'#$%&+,-./:?×’`.includes(t) && tM(t);
  return (Qj && Jj && ((Jj.atlas.needsUpdate = !0), (Qj = !1)), nM(), !0);
}
function iM(e) {
  if (Xj.done || !Jj) return Xj.done;
  if (!eM()) return !1;
  let t = performance.now();
  for (; Xj.next < 51 && performance.now() - t < e;) {
    let e = Gj[Xj.next++];
    tM(e);
  }
  return (nM(), Xj.done);
}
function aM() {
  Qj = !1;
  let e = new Xe(new Uint8Array(Kj * Kj), Kj, Kj, wt, N),
    t = new Xe(
      new Uint8Array(85184 * Lc.length * 2),
      352,
      242 * Lc.length,
      be,
      N,
    );
  for (let n of [e, t])
    ((n.magFilter = Ce),
      (n.minFilter = Ce),
      (n.generateMipmaps = !1),
      (n.needsUpdate = !0));
  let n = new tt(),
    r = (e, t) => {
      let r = new ne(new Float32Array(960 * t), t);
      return (r.setUsage(ce), n.setAttribute(e, r), r);
    },
    i = r(`position`, 3),
    a = r(`tLocal`, 2),
    o = r(`tCell`, 4),
    s = r(`tBox`, 4),
    c = r(`tWt`, 4),
    l = r(`tDot`, 2),
    u = fj(Rx),
    d = new er({
      transparent: !0,
      depthTest: !1,
      depthWrite: !1,
      side: 2,
      forceSinglePass: !0,
    });
  ((d.blending = 5),
    (d.blendEquation = 104),
    (d.blendSrc = 201),
    (d.blendDst = 201),
    (d.vertexNode = H(pn.xy, 0, 1)),
    (d.fragmentNode = Lt(() => {
      let n = Bn(`tLocal`, `vec2`),
        r = Bn(`tCell`, `vec4`),
        i = Bn(`tBox`, `vec4`),
        a = Bn(`tWt`, `vec4`),
        o = Bn(`tDot`, `vec2`),
        s = (e, n) => {
          let r = G(e, B(0.5), B(351.5, 241.5));
          return Ht(
            t,
            B(r.x.div(352), r.y.add(n.mul(242)).div(242 * Lc.length)),
          )
            .rg.sub(0.5)
            .mul(2 * ej);
        },
        c = i.zw,
        l = I(0.001),
        d = c.add(n.sub(c).div(z(a.x, l))),
        f = G(d.add(s(d.sub(i.xy).add(66.5), a.z)), B(0.5), r.zw.sub(0.5)),
        p = Ht(e, r.xy.add(f).div(Kj)).r.mul(ln(l, a.x)),
        m = n.sub(o).div(z(a.y, l)),
        h = G(
          m.add(s(m.add(B(176, 121)), I(0))),
          B(0.5 - u.w / 2),
          B(u.w / 2 - 0.5),
        ).add(u.w / 2),
        g = Ht(e, h.div(Kj)).r.mul(ln(l, a.y)),
        _ = (e) =>
          G(
            e
              .sub(Rx.puff)
              .div(z(mn(e), I(1e-4)))
              .add(0.5),
            0,
            1,
          ),
        v = z(_(p.add(g)), z(_(p), _(g)));
      return H(v, 0, 0, v);
    })()));
  let f = new He(n, d);
  f.frustumCulled = !1;
  let p = new pe(1, 1, {
    type: N,
    format: wt,
    depthBuffer: !1,
    magFilter: Ce,
    minFilter: Ce,
  });
  return (
    (p.texture.name = `TalkType.mask`),
    {
      atlas: e,
      warp: t,
      mesh: f,
      camera: new se(),
      rt: p,
      pos: i,
      local: a,
      cell: o,
      box: s,
      wt: c,
      dot: l,
    }
  );
}
function oM() {
  return ((Jj ??= aM()), Jj.rt);
}
var sM = typeof window < `u`;
typeof window < `u` &&
  window.addEventListener(`skate-loader-done`, () => (sM = !1), { once: !0 });
var cM = { w: 1, h: 1, bw: 1, bh: 1 },
  lM = null,
  uM = ``,
  dM = null,
  fM = !0,
  pM = !1,
  mM = { Ø: `O`, Ł: `L`, Đ: `D`, Æ: `AE`, Œ: `OE` },
  hM = (e) =>
    e
      .toUpperCase()
      .normalize(`NFD`)
      .replace(/\p{M}/gu, ``)
      .replace(/[ØŁĐÆŒ]/g, (e) => mM[e]);
function gM(e, t, n = !1, r = performance.now()) {
  let { lines: i, px: a } = cS(hM(e), cM.w, cM.h),
    o = Number(a.toFixed(1)),
    s = Qx(cM.w, cM.h).y,
    c = [],
    l = [],
    u = 0;
  i.forEach((e, t) => {
    let n = 0;
    ([...e].forEach((e, r) => {
      let i = oj(e, mj),
        a = Yj.get(e);
      if (a && c.length < qj) {
        let [e, s] = a.mid,
          [l, d] = a.deep;
        c.push({
          cx: 0,
          cy: 0,
          boxW: i.w * o,
          boxH: i.h * o,
          line: t,
          x: n,
          i: u,
          seed: r % Lc.length,
          cell: a.cell,
          ox: Math.round(-RA.x * i.w * 110),
          oy: Math.round(-RA.y * i.h * 110),
          mx: e,
          my: s,
          offX: ((e - (i.w * 110 * RA.w) / 2) * o) / 110,
          offY: ((s - (i.h * 110 * RA.h) / 2) * o) / 110,
          ix: l,
          iy: d,
        });
      }
      (u++, (n += i.w));
    }),
      l.push(n));
  });
  let d = {
    text: e,
    chars: c,
    widths: l,
    y: s,
    px: o,
    t0: r,
    moving: t,
    fromDot: t && n,
    delay: t && n ? 268 : 0,
    cx: 0,
    cy: 0,
    out: null,
    settled: !t,
  };
  return (_M(d), d);
}
function _M(e) {
  let t = $x * e.px,
    n = e.y * cM.h - (e.widths.length * t) / 2;
  for (let r of e.chars)
    ((r.cx = (cM.w - e.widths[r.line] * e.px) / 2 + r.x * e.px + r.boxW / 2),
      (r.cy = n + r.line * t + r.boxH / 2));
  ((e.cx = cM.w / 2), (e.cy = e.y * cM.h));
}
function vM(e) {
  if (((uM = e), (fM = !0), e && !rM(e))) {
    if (((dM = { text: e }), lM && !lM.out)) {
      let e = lM,
        t = performance.now();
      ((e.out = { t0: t, poses: e.chars.map((n) => Uj(n, e, t)) }),
        (e.settled = !1));
    }
  } else if (((dM = null), lM && !lM.out)) {
    let e = lM,
      t = performance.now();
    ((e.out = { t0: t, poses: e.chars.map((n) => Uj(n, e, t)) }),
      (e.settled = !1));
  } else !lM && e && (lM = gM(e, !0));
}
function yM() {
  ((pM = !0), (fM = !0));
}
function bM() {
  ((lM = null), (uM = ``), (dM = null), (pM = !1), (fM = !0));
}
var xM = new gt(),
  SM;
function CM(e, t, n) {
  if (!Jj) return;
  if (sM) {
    (Xj.done || iM(6), EM(e));
    return;
  }
  let r = pM ? e.getDrawingBufferSize(xM) : xM.set(1, 1);
  if (r.x !== cM.bw || r.y !== cM.bh || t !== cM.w || n !== cM.h) {
    let e = cM.w <= 1 && cM.h <= 1,
      i = t !== cM.w || n !== cM.h;
    ((cM = { w: t, h: n, bw: r.x, bh: r.y }),
      Jj.rt.setSize(r.x, r.y),
      lM && e
        ? (lM = gM(lM.text, lM.moving, lM.fromDot, lM.t0))
        : lM && i && !lM.out && !wM(lM, performance.now())
          ? (lM = gM(lM.text, !1))
          : lM && _M(lM),
      (fM = !0));
  }
  if (dM && rM(dM.text)) {
    let e = dM;
    ((dM = null), vM(e.text));
  }
  let i = performance.now();
  if (lM?.out && i >= lM.out.t0 + 340) {
    let e = Math.max(i - 32, lM.out.t0 + 340);
    (uM && rM(uM), (lM = uM ? gM(uM, !0, !0, e) : null), (fM = !0));
  }
  let a = lM,
    o = !!(a && wM(a, i));
  !Xj.done && !o && iM(2);
  let s = !(!a || a.settled);
  (fM || o || s) &&
    ((fM = !1),
    a && !o && (a.settled = !0),
    Qj && Jj && ((Jj.atlas.needsUpdate = !0), (Qj = !1)),
    TM(e, a ? DM(a, i) : 0));
}
function wM(e, t) {
  if (!e.moving) return !1;
  if (e.out) return !0;
  let n = e.chars[e.chars.length - 1];
  if (!n) return !1;
  let r = e.fromDot ? Nj : Pj;
  return t < e.t0 + e.delay + n.i * Fj + r;
}
function TM(e, t) {
  let n = Jj;
  ((SM = Hn.resetRendererState(e, SM)),
    e.setRenderTarget(n.rt),
    e.setClearColor(0, 0),
    t
      ? (n.mesh.geometry.setDrawRange(0, t * 6), e.render(n.mesh, n.camera))
      : e.clear(),
    Hn.restoreRendererState(e, SM));
}
function EM(e) {
  let t = Jj,
    n = [0, 0, 0, 0];
  for (let e = 0; e < 6; e++)
    (t.pos.array.set([e & 1 ? 1 : -1, e < 3 ? 1 : -1, 0], e * 3),
      t.cell.array.set([0, 0, 1, 1], e * 4),
      t.box.array.set(n, e * 4),
      t.wt.array.set(n, e * 4));
  for (let e of [t.pos, t.cell, t.box, t.wt]) e.needsUpdate = !0;
  TM(e, 1);
}
function DM(e, t) {
  let n = Jj,
    r = n.pos.array,
    i = n.local.array,
    a = n.cell.array,
    o = n.box.array,
    s = n.wt.array,
    c = n.dot.array,
    l = 2 / cM.w,
    u = 2 / cM.h,
    d = fj(Rx).w / 2,
    f = e.chars.length;
  for (let n = 0; n < f; n++) {
    let f = e.chars[n],
      p = e.out ? Wj(f, e.out.poses[n], e.out, t, e) : Uj(f, e, t),
      m = (f.boxW / e.px) * 110 * RA.w,
      h = (f.boxH / e.px) * 110 * RA.h,
      g = Math.min(0, f.mx - d, f.ix - d),
      _ = Math.max(m, f.mx + d, f.ix + d),
      v = Math.min(0, f.my - d, f.iy - d),
      y = Math.max(h, f.my + d, f.iy + d),
      b = f.mx + (f.ix - f.mx) * p.core,
      x = f.my + (f.iy - f.my) * p.core,
      S = f.cx + f.offX + p.tx,
      C = f.cy + f.offY + p.ty + p.rise,
      w = (e.px / 110) * p.s,
      T = (S + (g - f.mx) * w) * l - 1,
      E = (S + (_ - f.mx) * w) * l - 1,
      ee = 1 - (C + (v - f.my) * w) * u,
      D = 1 - (C + (y - f.my) * w) * u,
      [O, k, A, te] = f.cell,
      ne = n * 6;
    for (let e = 0; e < 6; e++) {
      let t = e === 1 || e === 4 || e === 5,
        n = e === 2 || e === 3 || e === 5,
        l = ne + e,
        u = l * 2,
        d = l * 3,
        m = l * 4;
      ((r[d] = t ? E : T),
        (r[d + 1] = n ? D : ee),
        (r[d + 2] = 0),
        (i[u] = t ? _ : g),
        (i[u + 1] = n ? y : v),
        (a[m] = O),
        (a[m + 1] = k),
        (a[m + 2] = A),
        (a[m + 3] = te),
        (o[m] = f.ox),
        (o[m + 1] = f.oy),
        (o[m + 2] = f.mx),
        (o[m + 3] = f.my),
        (s[m] = p.glyph),
        (s[m + 1] = p.dot),
        (s[m + 2] = f.seed),
        (s[m + 3] = 0),
        (c[u] = b),
        (c[u + 1] = x));
    }
  }
  let p = f * 6;
  if (p > 0)
    for (let e of [n.pos, n.local, n.cell, n.box, n.wt, n.dot])
      (e.clearUpdateRanges(),
        e.addUpdateRange(0, p * e.itemSize),
        (e.needsUpdate = !0));
  return f;
}
function OM(e) {
  hj.ink.setStyle(e, De);
}
var kM = 6,
  AM = 0.022,
  jM = 0.7,
  MM = 0.3,
  NM = { amplitude: 0, frequency: 0, speed: 1 },
  PM = ca(oa, () => jM * NM.speed, Math.PI * 2),
  FM = ca(oa, () => MM * NM.speed, Math.PI * 2),
  IM = V(0),
  LM = V(0),
  RM = V(0);
function zM(e) {
  let t = NM;
  ((IM.value = Math.max(e * AM, t.amplitude)),
    (LM.value = Math.max(e * kM, t.frequency)),
    (RM.value = t.amplitude));
}
function BM(e = jn()) {
  let t = Jn.div(Mt(Jn.x, Jn.y)),
    n = e.add(B(0.5).sub(e).mul(RM.mul(2).div(t))),
    r = n.mul(t),
    i = r.y.mul(LM).add(PM),
    a = r.x.mul(LM).add(FM),
    o = IM.mul(Ft(a));
  return n.add(
    B(Ft(i.add(a)), Bt(i.sub(a)))
      .mul(o)
      .div(t),
  );
}
var VM = 0.61803398875;
function HM(e, t, n) {
  let r = Math.floor(e * 6),
    i = e * 6 - r,
    a = n * (1 - t),
    o = n * (1 - i * t),
    s = n * (1 - (1 - i) * t);
  switch (r % 6) {
    case 0:
      return [n, s, a];
    case 1:
      return [o, n, a];
    case 2:
      return [a, n, s];
    case 3:
      return [s, a, n];
    case 4:
      return [a, o, n];
    default:
      return [n, a, o];
  }
}
var UM = [0, 0, 1],
  WM = 0.03,
  GM = 0.15,
  KM = [0, 1, 0];
function qM(e) {
  let [t, n, r] = HM((e * VM) % 1, 0.85, e % 2 == 0 ? 1 : 0.55);
  return new j(t, n, r);
}
var JM = `surfaceId`,
  YM = `inkFlags`;
function XM(e, t) {
  let n = e.userData[YM];
  typeof n == `number` && (e.userData[YM] = t ? n | 1 : n & -2);
}
var ZM = (e) => e.userData.inkWobble === !1 || e.isSkinnedMesh === !0,
  QM = (e) => e.userData.inkCharacter === !0 || e.isSkinnedMesh === !0,
  $M = (e) =>
    (ZM(e) ? 2 : 0) + (QM(e) ? 4 : 0) + (e.userData.inkFoliage === !0 ? 8 : 0),
  eN = `color_1`,
  tN = (e) => e.hasAttribute(eN),
  nN = 1,
  rN = (e) =>
    !e.isMesh || !e.material
      ? !1
      : (Array.isArray(e.material) ? e.material : [e.material]).every(
          (e) => !e.transparent,
        );
function iN(e) {
  if (
    (typeof e.userData[YM] != `number` && (e.userData[YM] = $M(e)),
    e.userData[JM] instanceof ft)
  )
    return;
  let { r: t, g: n, b: r } = qM(nN++);
  e.userData[JM] = new ft(t, n, r, +!!rN(e));
}
function aN(e) {
  return (iN(e), e.userData[JM]);
}
var oN = class extends Xt {
    static get type() {
      return `ObjectInkNode`;
    }
    updateReference(e) {
      let t = e.object;
      return (t && iN(t), super.updateReference(e));
    }
  },
  sN = (e, t) => new oN(e, t),
  cN = (e) => {
    let t = sN(YM, `float`);
    return e.mul(ln(t, 15.5));
  };
function lN(e) {
  return Array.from({ length: e }, () => qM(nN++));
}
function uN(e, t) {
  let n = e.userData[JM];
  n instanceof ft && (t.userData[JM] = n);
}
var dN = Symbol(`surfaceIdNode`);
function fN(e, t) {
  e[dN] = t;
}
var pN = (e) => {
    let t = Ut(e.add(0.5)),
      n = fn(t.mul(0.61803398875)),
      r = P(nn(t, 2).lessThan(0.5), I(1), I(0.55)),
      i = G(
        cn(
          fn(U(n).add(U(1, 2 / 3, 1 / 3)))
            .mul(6)
            .sub(3),
        ).sub(1),
        0,
        1,
      );
    return W(U(1), i, 0.85).mul(r);
  },
  mN = (e) => e?.transparent === !0 && e.alphaTest > 0 && e.depthWrite,
  hN = class extends Zn {
    static get type() {
      return `SurfaceIdNode`;
    }
    constructor() {
      super(`vec4`);
    }
    setup(e) {
      let t = e.material?.[dN];
      if (mN(e.material)) return t ? H(t, 1) : H(...KM, 1);
      let n = sN(JM, `vec4`);
      return t ? H(t, n.w) : tN(e.geometry) ? H(Bn(eN, `vec4`).xyz, n.w) : n;
    }
  },
  gN = () => {
    let e = sN(JM, `vec4`).w,
      t = sN(YM, `float`);
    return H(0.5, 0.5, t.div(16), e);
  },
  _N = (e) => {
    let t = sN(JM, `vec4`).w,
      n = sN(YM, `float`);
    return H(e, 0.5, n.div(16), t);
  },
  vN = () => wn({ output: nm(), idMask: Jt(new hN()), inkInfo: gN() }),
  yN = 0.24,
  bN = `#016986`,
  xN = 1 * yN,
  SN = [
    [`#C288F7`, `#2B0037`],
    [`#F55706`, `#FFFFFF`],
    [`#003E2D`, `#CAE5D7`],
    [`#4F6BE0`, `#FFFFFF`],
    [`#2B0037`, `#DCCBF5`],
    [`#F55706`, `#FFFFFF`],
    [`#FB6B58`, `#2B0037`],
  ],
  CN = 2.5,
  wN = 0.82;
function TN(e, t = e.length) {
  let n = Math.min(e.length, t);
  if (n === 0) return 1;
  let r = 0,
    i = 0;
  for (let t = 0; t < n; t++) {
    let n = e[t].count;
    n >= r ? ((i = r), (r = n)) : n > i && (i = n);
  }
  return i > 0 && r >= i * CN ? i / wN : Math.max(1, r);
}
function EN(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n++)
    t = Math.imul(t ^ e.charCodeAt(n), 16777619);
  return (t >>> 0) % SN.length;
}
var DN = {
    Afghanistan: `AF`,
    Åland: `AX`,
    Albania: `AL`,
    Algeria: `DZ`,
    "American Samoa": `AS`,
    Andorra: `AD`,
    Angola: `AO`,
    Anguilla: `AI`,
    Antarctica: `AQ`,
    "Antigua & Barbuda": `AG`,
    Argentina: `AR`,
    Armenia: `AM`,
    Aruba: `AW`,
    "Ashmore & Cartier Islands": `AU`,
    Australia: `AU`,
    Austria: `AT`,
    Azerbaijan: `AZ`,
    Bahamas: `BS`,
    Bahrain: `BH`,
    Bangladesh: `BD`,
    Barbados: `BB`,
    Belarus: `BY`,
    Belgium: `BE`,
    Belize: `BZ`,
    Benin: `BJ`,
    Bermuda: `BM`,
    Bhutan: `BT`,
    Bolivia: `BO`,
    "Bosnia & Herzegovina": `BA`,
    Botswana: `BW`,
    Brazil: `BR`,
    "British Indian Ocean Territory": `IO`,
    "British Virgin Islands": `VG`,
    Brunei: `BN`,
    Bulgaria: `BG`,
    "Burkina Faso": `BF`,
    Burundi: `BI`,
    "Cabo Verde": `CV`,
    Cambodia: `KH`,
    Cameroon: `CM`,
    Canada: `CA`,
    "Cayman Islands": `KY`,
    "Central African Republic": `CF`,
    Chad: `TD`,
    Chile: `CL`,
    China: `CN`,
    Colombia: `CO`,
    Comoros: `KM`,
    Congo: `CG`,
    "Cook Islands": `CK`,
    "Costa Rica": `CR`,
    "Côte d'Ivoire": `CI`,
    Croatia: `HR`,
    Cuba: `CU`,
    Curaçao: `CW`,
    Cyprus: `CY`,
    Czechia: `CZ`,
    Denmark: `DK`,
    Djibouti: `DJ`,
    Dominica: `DM`,
    "Dominican Republic": `DO`,
    "DR Congo": `CD`,
    Ecuador: `EC`,
    Egypt: `EG`,
    "El Salvador": `SV`,
    "Equatorial Guinea": `GQ`,
    Eritrea: `ER`,
    Estonia: `EE`,
    Eswatini: `SZ`,
    Ethiopia: `ET`,
    "Falkland Islands": `FK`,
    "Faroe Islands": `FO`,
    Fiji: `FJ`,
    Finland: `FI`,
    France: `FR`,
    "French Polynesia": `PF`,
    "French Southern Lands": `TF`,
    Gabon: `GA`,
    Gambia: `GM`,
    Georgia: `GE`,
    Germany: `DE`,
    Ghana: `GH`,
    Greece: `GR`,
    Greenland: `GL`,
    Grenada: `GD`,
    Guam: `GU`,
    Guatemala: `GT`,
    Guernsey: `GG`,
    Guinea: `GN`,
    "Guinea-Bissau": `GW`,
    Guyana: `GY`,
    Haiti: `HT`,
    "Heard & McDonald Islands": `HM`,
    Honduras: `HN`,
    "Hong Kong": `HK`,
    Hungary: `HU`,
    Iceland: `IS`,
    India: `IN`,
    Indonesia: `ID`,
    Iran: `IR`,
    Iraq: `IQ`,
    Ireland: `IE`,
    "Isle of Man": `IM`,
    Israel: `IL`,
    Italy: `IT`,
    Jamaica: `JM`,
    Japan: `JP`,
    Jersey: `JE`,
    Jordan: `JO`,
    Kazakhstan: `KZ`,
    Kenya: `KE`,
    Kiribati: `KI`,
    Kosovo: `XK`,
    Kuwait: `KW`,
    Kyrgyzstan: `KG`,
    Laos: `LA`,
    Latvia: `LV`,
    Lebanon: `LB`,
    Lesotho: `LS`,
    Liberia: `LR`,
    Libya: `LY`,
    Liechtenstein: `LI`,
    Lithuania: `LT`,
    Luxembourg: `LU`,
    Macao: `MO`,
    Madagascar: `MG`,
    Malawi: `MW`,
    Malaysia: `MY`,
    Maldives: `MV`,
    Mali: `ML`,
    Malta: `MT`,
    "Marshall Islands": `MH`,
    Mauritania: `MR`,
    Mauritius: `MU`,
    Mexico: `MX`,
    Micronesia: `FM`,
    Moldova: `MD`,
    Monaco: `MC`,
    Mongolia: `MN`,
    Montenegro: `ME`,
    Montserrat: `MS`,
    Morocco: `MA`,
    Mozambique: `MZ`,
    Myanmar: `MM`,
    Namibia: `NA`,
    Nauru: `NR`,
    Nepal: `NP`,
    Netherlands: `NL`,
    "New Caledonia": `NC`,
    "New Zealand": `NZ`,
    Nicaragua: `NI`,
    Niger: `NE`,
    Nigeria: `NG`,
    Niue: `NU`,
    "Norfolk Island": `NF`,
    "North Korea": `KP`,
    "North Macedonia": `MK`,
    "Northern Mariana Islands": `MP`,
    Norway: `NO`,
    Oman: `OM`,
    Pakistan: `PK`,
    Palau: `PW`,
    Palestine: `PS`,
    Panama: `PA`,
    "Papua New Guinea": `PG`,
    Paraguay: `PY`,
    Peru: `PE`,
    Philippines: `PH`,
    "Pitcairn Islands": `PN`,
    Poland: `PL`,
    Portugal: `PT`,
    "Puerto Rico": `PR`,
    Qatar: `QA`,
    Romania: `RO`,
    Russia: `RU`,
    Rwanda: `RW`,
    Samoa: `WS`,
    "San Marino": `SM`,
    "São Tomé & Príncipe": `ST`,
    "Saudi Arabia": `SA`,
    Senegal: `SN`,
    Serbia: `RS`,
    Seychelles: `SC`,
    "Sierra Leone": `SL`,
    Singapore: `SG`,
    "Sint Maarten": `SX`,
    Slovakia: `SK`,
    Slovenia: `SI`,
    "Solomon Islands": `SB`,
    Somalia: `SO`,
    "South Africa": `ZA`,
    "South Georgia": `GS`,
    "South Korea": `KR`,
    "South Sudan": `SS`,
    Spain: `ES`,
    "Sri Lanka": `LK`,
    "St Barthélemy": `BL`,
    "St Helena": `SH`,
    "St Kitts & Nevis": `KN`,
    "St Lucia": `LC`,
    "St Martin": `MF`,
    "St Pierre & Miquelon": `PM`,
    "St Vincent": `VC`,
    Sudan: `SD`,
    Suriname: `SR`,
    Sweden: `SE`,
    Switzerland: `CH`,
    Syria: `SY`,
    Taiwan: `TW`,
    Tajikistan: `TJ`,
    Tanzania: `TZ`,
    Thailand: `TH`,
    "Timor-Leste": `TL`,
    Togo: `TG`,
    Tonga: `TO`,
    "Trinidad & Tobago": `TT`,
    Tunisia: `TN`,
    Turkey: `TR`,
    Turkmenistan: `TM`,
    "Turks & Caicos": `TC`,
    UAE: `AE`,
    Uganda: `UG`,
    UK: `GB`,
    Ukraine: `UA`,
    "United States": `US`,
    Uruguay: `UY`,
    "US Virgin Islands": `VI`,
    Uzbekistan: `UZ`,
    Vanuatu: `VU`,
    Vatican: `VA`,
    Venezuela: `VE`,
    Vietnam: `VN`,
    "Wallis & Futuna": `WF`,
    "Western Sahara": `EH`,
    Yemen: `YE`,
    Zambia: `ZM`,
    Zimbabwe: `ZW`,
  },
  ON = {
    "United States": `USA`,
    "US Virgin Islands": `USVI`,
    "British Virgin Islands": `BVI`,
    "South Korea": `S. Korea`,
    "North Korea": `N. Korea`,
    "South Africa": `S. Africa`,
    "New Zealand": `NZ`,
    "Dominican Republic": `Dominican Rep.`,
    "Central African Republic": `CAR`,
    "Bosnia & Herzegovina": `Bosnia`,
    "Trinidad & Tobago": `Trinidad`,
    "Papua New Guinea": `PNG`,
    "Northern Mariana Islands": `N. Mariana Is.`,
  },
  kN = (e) => e && (ON[e] ?? e);
function AN(e) {
  let t = e.country === `United States`,
    n = e.country === `Canada`,
    r = t || n ? (e.region ?? e.city) : e.city,
    i = kN(e.country),
    a = !t && !n && e.country && i && i.length > 3 ? DN[e.country] : void 0,
    o = n ? [`Canada`, `CAN`] : a ? [i, a] : [i],
    s = r ? [r, null] : [r],
    c = [];
  for (let e of s)
    for (let t of o) {
      let n = {
          city: (e ?? ``).toUpperCase(),
          country: (t ?? ``).toUpperCase(),
        },
        r = [n.city, n.country].filter(Boolean).join(`, `);
      c.some((e) => e.place === r) || c.push({ ...n, place: r });
    }
  return c;
}
function jN(e, t = () => !0) {
  let n = AN(e);
  return (n.find((e) => t(e.place)) ?? n[n.length - 1]).place;
}
var MN = (e, t) => e != null && e - t < 6e4,
  NN = (e, t) => (e == null ? null : Math.max(0, Math.round((e - t) / 1e3)));
function PN(e) {
  let t = /([\d,]+)(st|nd|rd|th)?/i.exec(e);
  if (!t) return { figure: `MILESTONE`, big: !1 };
  let n = Number(t[1].replace(/,/g, ``));
  return {
    figure:
      n >= 1e6 ? `${Number((n / 1e6).toFixed(1))}M` : n.toLocaleString(`en-US`),
    big: n >= 1e5,
  };
}
var FN = { shown: 12, perWindow: 2, memory: 40 },
  IN = { at: null, items: [], seen: [] };
function LN(e, t, n) {
  if (e.at !== null && n === e.at) return e;
  let r = e.at !== null && n < e.at ? IN : e,
    i = r.items,
    a = new Set(r.seen),
    o = i.length ? FN.perWindow : FN.shown,
    s = [];
  for (let { name: e, count: n } of t) {
    if (s.length >= o) break;
    a.has(e) || e.startsWith(`#`) || (a.add(e), s.push({ name: e, total: n }));
  }
  return {
    at: n,
    items: [...i, ...s].slice(-FN.shown),
    seen: [...r.seen, ...s.map((e) => e.name)].slice(-FN.memory),
  };
}
var RN = class {
  newestFirst;
  known = new Map();
  shown = new Map();
  nexts = 0;
  arrivals = 0;
  constructor(e = !0) {
    this.newestFirst = e;
  }
  offer(e) {
    let t = new Set();
    for (let n of e) {
      t.add(n.id);
      let e = this.known.get(n.id);
      e ? (e.e = n) : this.known.set(n.id, { e: n, came: this.arrivals++ });
    }
    for (let e of this.known.keys())
      t.has(e) || (this.known.delete(e), this.shown.delete(e));
  }
  get fresh() {
    for (let e of this.known.keys()) if (!this.shown.has(e)) return !0;
    return !1;
  }
  next() {
    let e = null;
    for (let [t, n] of this.known)
      this.shown.has(t) ||
        ((!e ||
          n.e.rank > e.e.rank ||
          (n.e.rank === e.e.rank &&
            (this.newestFirst ? n.came > e.came : n.came < e.came))) &&
          (e = { id: t, ...n }));
    if (!e) {
      let t = 1 / 0;
      for (let [n, r] of this.known) {
        let i = this.shown.get(n);
        i < t && ((t = i), (e = { id: n, ...r }));
      }
    }
    return e ? (this.shown.set(e.id, ++this.nexts), e.e.value) : null;
  }
};
function zN(e, t = !1) {
  let n = e[0].index !== null,
    r = new Set(Object.keys(e[0].attributes)),
    i = new Set(Object.keys(e[0].morphAttributes)),
    a = {},
    o = {},
    s = e[0].morphTargetsRelative,
    c = new tt();
  c.morphTargetsRelative = s;
  let l = 0;
  for (let u = 0; u < e.length; ++u) {
    let d = e[u],
      f = 0,
      p = 0;
    if (n !== (d.index !== null))
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
            u +
            `. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`,
        ),
        null
      );
    for (let e in d.attributes) {
      if (!r.has(e))
        return (
          console.error(
            `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
              u +
              `. All geometries must have compatible attributes; make sure "` +
              e +
              `" attribute exists among all geometries, or in none of them.`,
          ),
          null
        );
      (a[e] === void 0 && (a[e] = []), a[e].push(d.attributes[e]), f++);
    }
    if (f !== r.size)
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
            u +
            `. Make sure all geometries have the same number of attributes.`,
        ),
        null
      );
    if (s !== d.morphTargetsRelative)
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
            u +
            `. .morphTargetsRelative must be consistent throughout all geometries.`,
        ),
        null
      );
    for (let t in d.morphAttributes) {
      if (!i.has(t))
        return (
          console.error(
            `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
              u +
              `.  .morphAttributes must be consistent throughout all geometries.`,
          ),
          null
        );
      if (d.morphAttributes[t].length !== e[0].morphAttributes[t].length)
        return (
          console.error(
            `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
              u +
              `. All geometries must have the same number of morph targets for the "` +
              t +
              `" morph attribute.`,
          ),
          null
        );
      (o[t] === void 0 && (o[t] = []), o[t].push(d.morphAttributes[t]), p++);
    }
    if (p !== i.size)
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
            u +
            `. Make sure all geometries have the same number of morph attributes.`,
        ),
        null
      );
    if (t) {
      let e;
      if (n) e = d.index.count;
      else if (d.attributes.position !== void 0)
        e = d.attributes.position.count;
      else
        return (
          console.error(
            `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ` +
              u +
              `. The geometry must have either an index or a position attribute`,
          ),
          null
        );
      (c.addGroup(l, e, u), (l += e));
    }
  }
  if (n) {
    let t = 0,
      n = [];
    for (let r = 0; r < e.length; ++r) {
      let i = e[r].index;
      for (let e = 0; e < i.count; ++e) n.push(i.getX(e) + t);
      t += e[r].attributes.position.count;
    }
    c.setIndex(n);
  }
  for (let e in a) {
    let t = BN(a[e]);
    if (!t)
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ` +
            e +
            ` attribute.`,
        ),
        null
      );
    c.setAttribute(e, t);
  }
  for (let e in o) {
    let t = o[e][0].length;
    if (t !== 0) {
      ((c.morphAttributes = c.morphAttributes || {}),
        (c.morphAttributes[e] = []));
      for (let n = 0; n < t; ++n) {
        let t = [];
        for (let r = 0; r < o[e].length; ++r) t.push(o[e][r][n]);
        let r = BN(t);
        if (!r)
          return (
            console.error(
              `THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ` +
                e +
                ` morphAttribute.`,
            ),
            null
          );
        c.morphAttributes[e].push(r);
      }
    }
  }
  return c;
}
function BN(e) {
  let t,
    n,
    r,
    i = -1,
    a = 0;
  for (let o = 0; o < e.length; ++o) {
    let s = e[o];
    if ((t === void 0 && (t = s.array.constructor), t !== s.array.constructor))
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`,
        ),
        null
      );
    if ((n === void 0 && (n = s.itemSize), n !== s.itemSize))
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`,
        ),
        null
      );
    if ((r === void 0 && (r = s.normalized), r !== s.normalized))
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`,
        ),
        null
      );
    if ((i === -1 && (i = s.gpuType), i !== s.gpuType))
      return (
        console.error(
          `THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`,
        ),
        null
      );
    a += s.count * n;
  }
  let o = new t(a),
    s = new ne(o, n, r),
    c = 0;
  for (let t = 0; t < e.length; ++t) {
    let r = e[t];
    if (r.isInterleavedBufferAttribute) {
      let e = c / n;
      for (let t = 0, i = r.count; t < i; t++)
        for (let i = 0; i < n; i++) {
          let n = r.getComponent(t, i);
          s.setComponent(t + e, i, n);
        }
    } else o.set(r.array, c);
    c += r.count * n;
  }
  return (i !== void 0 && (s.gpuType = i), s);
}
function VN(e, t = 1e-4) {
  t = Math.max(t, 2 ** -52);
  let n = {},
    r = e.getIndex(),
    i = e.getAttribute(`position`),
    a = r ? r.count : i.count,
    o = 0,
    s = Object.keys(e.attributes),
    c = [],
    l = new Map(),
    u = [],
    d = [`getX`, `getY`, `getZ`, `getW`],
    f = t * 0.5,
    p = 10 ** Math.log10(1 / t),
    m = f * p;
  for (let t = 0; t < a; t++) {
    let i = r ? r.getX(t) : t,
      a = ``;
    for (let t = 0, n = s.length; t < n; t++) {
      let n = s[t],
        r = e.getAttribute(n),
        o = r.itemSize;
      for (let e = 0; e < o; e++) a += `${Math.trunc(r[d[e]](i) * p + m)},`;
    }
    a in n ? u.push(n[a]) : (c.push(i), (n[a] = o), u.push(o), o++);
  }
  let h = e.clone();
  for (let t in e.attributes) h.setAttribute(t, WN(e.attributes[t], c, l));
  for (let t in e.morphAttributes)
    h.morphAttributes[t] = e.morphAttributes[t].map((e) => WN(e, c, l));
  return (h.setIndex(u), h);
}
function HN(e, t) {
  if (t === 0)
    return (
      console.warn(
        `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles.`,
      ),
      e
    );
  if (t === 2 || t === 1) {
    let n = e.getIndex();
    if (n === null) {
      let t = [],
        r = e.getAttribute(`position`);
      if (r !== void 0) {
        for (let e = 0; e < r.count; e++) t.push(e);
        (e.setIndex(t), (n = e.getIndex()));
      } else
        return (
          console.error(
            `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible.`,
          ),
          e
        );
    }
    let r = n.count - 2,
      i = [];
    if (t === 2)
      for (let e = 1; e <= r; e++)
        (i.push(n.getX(0)), i.push(n.getX(e)), i.push(n.getX(e + 1)));
    else
      for (let e = 0; e < r; e++)
        e % 2 == 0
          ? (i.push(n.getX(e)), i.push(n.getX(e + 1)), i.push(n.getX(e + 2)))
          : (i.push(n.getX(e + 2)), i.push(n.getX(e + 1)), i.push(n.getX(e)));
    return (
      i.length / 3 !== r &&
        console.error(
          `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.`,
        ),
      e.setIndex(i),
      e.clearGroups(),
      e
    );
  }
  return (
    console.error(
      `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:`,
      t,
    ),
    e
  );
}
function UN(e, t = Math.PI / 3) {
  let n = e.index ? e.toNonIndexed() : e,
    r = n.attributes.position,
    i = r.count,
    a;
  if (r.isBufferAttribute === !0 && r.itemSize === 3 && r.normalized === !1)
    a = r.array;
  else {
    a = new Float64Array(i * 3);
    for (let e = 0; e < i; e++)
      ((a[3 * e + 0] = r.getX(e)),
        (a[3 * e + 1] = r.getY(e)),
        (a[3 * e + 2] = r.getZ(e)));
  }
  let o = Math.cos(t),
    s = (1 + 1e-10) * 100,
    c = i / 3,
    l = new Float64Array(c * 3);
  for (let e = 0; e < c; e++) {
    let t = 9 * e,
      n = a[t + 0],
      r = a[t + 1],
      i = a[t + 2],
      o = a[t + 3],
      s = a[t + 4],
      c = a[t + 5],
      u = a[t + 6],
      d = a[t + 7],
      f = a[t + 8],
      p = u - o,
      m = d - s,
      h = f - c,
      g = n - o,
      _ = r - s,
      v = i - c,
      y = m * v - h * _,
      b = h * g - p * v,
      x = p * _ - m * g,
      S = 1 / (Math.sqrt(y * y + b * b + x * x) || 1);
    ((l[3 * e + 0] = y * S), (l[3 * e + 1] = b * S), (l[3 * e + 2] = x * S));
  }
  let u = new Int32Array(i),
    d = new Float64Array(i * 3),
    f = 1;
  for (; f < i * 2;) f <<= 1;
  let p = f - 1,
    m = new Int32Array(f),
    h = 0;
  for (let e = 0; e < i; e++) {
    let t = 3 * e,
      n = Math.trunc(a[t + 0] * s),
      r = Math.trunc(a[t + 1] * s),
      i = Math.trunc(a[t + 2] * s),
      o =
        (Math.imul(n, 73856093) ^
          Math.imul(r, 19349663) ^
          Math.imul(i, 83492791)) &
        p;
    for (;;) {
      let t = m[o];
      if (t === 0) {
        let t = 3 * h;
        ((d[t + 0] = n),
          (d[t + 1] = r),
          (d[t + 2] = i),
          (m[o] = h + 1),
          (u[e] = h++));
        break;
      }
      let a = 3 * (t - 1);
      if (d[a + 0] === n && d[a + 1] === r && d[a + 2] === i) {
        u[e] = t - 1;
        break;
      }
      o = (o + 1) & p;
    }
  }
  let g = new Int32Array(h + 1);
  for (let e = 0; e < i; e++) g[u[e] + 1]++;
  for (let e = 0; e < h; e++) g[e + 1] += g[e];
  let _ = new Int32Array(i),
    v = g.slice(0, h);
  for (let e = 0; e < c; e++) {
    let t = 3 * e;
    ((_[v[u[t + 0]]++] = e), (_[v[u[t + 1]]++] = e), (_[v[u[t + 2]]++] = e));
  }
  let y = new Float32Array(i * 3);
  for (let e = 0; e < c; e++) {
    let t = 3 * e,
      n = l[t + 0],
      r = l[t + 1],
      i = l[t + 2];
    for (let e = 0; e < 3; e++) {
      let a = t + e,
        s = u[a],
        c = 0,
        d = 0,
        f = 0;
      for (let e = g[s], t = g[s + 1]; e < t; e++) {
        let t = 3 * _[e],
          a = l[t + 0],
          s = l[t + 1],
          u = l[t + 2];
        n * a + r * s + i * u > o && ((c += a), (d += s), (f += u));
      }
      let p = 1 / (Math.sqrt(c * c + d * d + f * f) || 1);
      ((y[3 * a + 0] = c * p), (y[3 * a + 1] = d * p), (y[3 * a + 2] = f * p));
    }
  }
  return (n.setAttribute(`normal`, new ne(y, 3, !1)), n);
}
function WN(e, t, n = new Map()) {
  let r = e.isInterleavedBufferAttribute,
    i = r ? e.data : e,
    a = r ? i.stride : e.itemSize,
    o = r ? n.get(i) : void 0;
  if (o === void 0) {
    let s = new i.array.constructor(t.length * a);
    for (let e = 0; e < t.length; e++)
      for (let n = 0; n < a; n++) s[e * a + n] = i.array[t[e] * a + n];
    ((o = r
      ? new i.constructor(s, a, i.meshPerAttribute)
      : new e.constructor(s, e.itemSize, e.normalized, e.meshPerAttribute)),
      o.setUsage(i.usage),
      r && n.set(i, o));
  }
  let s = r ? new e.constructor(o, e.itemSize, e.offset, e.normalized) : o;
  return ((s.name = e.name), r || (s.gpuType = e.gpuType), s);
}
var GN = 4e3 / 5e3 / yN,
  KN = 0.5,
  qN = [
    { tile: [103, 103], drift: [1 / 17, 1 / 29] },
    { tile: [107, 107], drift: [1 / 19, -1 / 31] },
    { tile: [8907, 9803], drift: [1 / 101, 1 / 97] },
    { tile: [1091, 1027], drift: [-1 / 109, 1 / 113] },
  ],
  JN = 1.5,
  YN = 10,
  XN = 1 * yN,
  ZN = 9.7,
  QN = 2,
  $N = 80,
  eP = 8,
  tP = 300 * yN,
  nP = 74.7 / ZN,
  rP = tP * nP,
  iP = cD(`water normals`, {
    data: !0,
    repeat: !0,
    until: [128, 128, 255, 255],
  });
function aP(e) {
  let t = iP.node.sample(e);
  return ((t.updateMatrix = !1), t);
}
var oP = qN.map(({ drift: e }) =>
  B(ca(dD, KN * e[0], 1), ca(dD, KN * e[1], 1)),
);
function sP(e, t, n) {
  let r = e.y.greaterThan(0),
    i = I($N)
      .sub(t.y)
      .max(QN)
      .div(e.y.max(0.001))
      .min(rP * 4),
    a = t.xz.add(e.xz.mul(i)),
    o = B(a.x, a.y.negate()).mul(GN / nP),
    s = H(0);
  qN.forEach(({ tile: e }, t) => {
    s = s.add(aP(o.div(B(...e)).add(oP[t])));
  });
  let c = s.mul(0.5).sub(1),
    l = Rt(U(c.x.mul(JN), c.z.mul(YN), c.y.mul(JN))),
    u = An(e, l),
    d = n.mul(U(1, 2, 1)).mul(u.y.negate().max(0).mul(eP)),
    f = hn.mul(H(0, 0, -1, 0)).xyz,
    p = L(nP * XN, rP, i.mul(F(e, f)));
  return P(r, W(d, n, p), n);
}
var cP = new URL(`clouds-BPQ2A6dP.ktx2`, import.meta.url).href,
  lP = `#b3e1e4`,
  uP = { mesh: null, underwater: null },
  dP = {
    zenith: V(new j(`#45b2cc`)),
    horizon: V(new j(lP)),
    spread: V(0.42),
    center: V(new M()),
    sunDirection: V(new M()),
  },
  fP = (e) => 2 * Math.sin(_t.degToRad(e) / 2),
  pP = 3.5,
  mP = new j(`#fff6dc`),
  hP = fP(pP / 2);
function gP(e) {
  dP.sunDirection.value.copy(e);
}
var _P = 1e3,
  vP = 820,
  yP = [
    [-178, 14, 300, 0, !1],
    [-158, 5, 210, 3, !1],
    [-136, 19, 200, 1, !1],
    [-112, 9, 320, 4, !0],
    [-90, 23, 200, 5, !1],
    [-70, 6, 260, 2, !0],
    [-48, 15, 330, 0, !0],
    [-14, 23, 170, 1, !0],
    [-8, 4, 240, 3, !1],
    [11, 10, 280, 3, !0],
    [30, 18, 300, 4, !1],
    [42.5, 6.2, 200, 2, !1],
    [54.5, 13.5, 200, 5, !0],
    [78, 13, 340, 2, !1],
    [103.5, 12.8, 220, 0, !1],
    [110, 4, 250, 5, !1],
    [130, 10, 290, 4, !0],
    [150, 17, 210, 1, !1],
    [165, 6, 210, 3, !0],
  ];
function bP({ follow: e = !1, keepFog: t = !1, loadClouds: n = !0 } = {}) {
  let r = nr((e) => e.scene),
    i = nr((e) => e.renderer);
  (0, K.useEffect)(() => {
    if (t) return;
    let e = r.fog;
    return ((r.fog = null), () => void (r.fog = e));
  }, [r, t]);
  let a = (0, K.useRef)(null);
  tr(({ camera: t }) => {
    e &&
      a.current &&
      (a.current.position.copy(t.position), dP.center.value.copy(t.position));
  });
  let o = (0, K.useMemo)(() => {
      let e = () =>
          new er({ side: 1, depthWrite: !1, transparent: !0, fog: !1 }),
        t = e(),
        n = dP,
        r = (e) => e,
        i = r(yn).sub(n.center).normalize(),
        a = i.y.max(0),
        o = r(L(0, r(n.spread), a)).pow(0.8),
        s = r(W(r(n.horizon), r(n.zenith), o)),
        c = e();
      ((c.colorNode = sP(i, r(n.center), r(Nt(bN)))),
        (c.mrtNode = wn({ output: on })),
        (c.name = `sky-dome-underwater`));
      let l = r(jt(i, r(n.sunDirection))),
        u = r(mn(l)).mul(0.75).max(1e-6),
        d = r(I(hP)).sub(l),
        f = L(u.negate(), u, d),
        p = L(u, u.mul(3), d),
        m = r(Nt(mP));
      return (
        (t.colorNode = r(W(s, m, f)).add(m.mul(15).mul(p))),
        (t.mrtNode = wn({ output: on })),
        (t.name = `sky-dome`),
        { beach: t, underwater: c }
      );
    }, []),
    s = (0, K.useMemo)(() => {
      let e = (e) => {
          ((e.colorSpace = Se),
            (e.anisotropy = 8),
            (e.minFilter = me),
            (e.magFilter = Ce));
        },
        t = new nt();
      e(t);
      let n = Ht(t),
        r = new er({
          transparent: !0,
          depthWrite: !1,
          fog: !1,
          toneMapped: !1,
        });
      return (
        (r.colorNode = n),
        (r.name = `clouds`),
        {
          geo: zN(
            yP.map(([e, t, n, r, i]) => {
              let a = new it(n, n),
                o = a.getAttribute(`uv`),
                s = (r % 3) / 3,
                c = r < 3 ? 0.5 : 0;
              for (let e = 0; e < o.count; e++) {
                let t = i ? 1 - o.getX(e) : o.getX(e);
                o.setXY(e, s + t / 3, c + o.getY(e) / 2);
              }
              let l = (e * Math.PI) / 180,
                u = (t * Math.PI) / 180,
                d = [
                  Math.sin(l) * Math.cos(u) * vP,
                  Math.sin(u) * vP,
                  Math.cos(l) * Math.cos(u) * vP,
                ];
              return (a.rotateY(l + Math.PI), a.translate(d[0], d[1], d[2]), a);
            }),
            !1,
          ),
          m: r,
          sheet: n,
          placeholder: t,
          look: e,
        }
      );
    }, []),
    c = (0, K.useRef)(null),
    l = (0, K.useRef)(null);
  (0, K.useLayoutEffect)(() => {
    let t = () => {
      let e = Mu();
      (c.current && (c.current.material = e ? o.underwater : o.beach),
        l.current && (l.current.visible = !e));
    };
    (t(), e && ((uP.mesh = c.current), (uP.underwater = o.underwater)));
    let n = ku.subscribe(t);
    return () => {
      (n(),
        e &&
          uP.mesh === c.current &&
          ((uP.mesh = null), (uP.underwater = null)));
    };
  }, [o, e]);
  let u = (0, K.useRef)(!1);
  return (
    (0, K.useEffect)(() => {
      n &&
        !u.current &&
        ((u.current = !0),
        oD(
          cP,
          fetch(cP)
            .then((e) => {
              if (!e.ok) throw Error(`${e.status} ${cP}`);
              return e.arrayBuffer();
            })
            .then((e) => new Promise((t, n) => aD(i).parse(e, t, n)))
            .then((e) => {
              (s.look(e),
                (e.name = `clouds`),
                (s.sheet.value = e),
                s.placeholder.dispose());
            })
            .catch((e) => console.error(`[sky] no clouds:`, e)),
        ));
    }, [n, i, s]),
    (0, q.jsxs)(`group`, {
      name: `sky`,
      ref: a,
      children: [
        (0, q.jsx)(`mesh`, {
          ref: c,
          material: o.beach,
          renderOrder: -10,
          frustumCulled: !1,
          children: (0, q.jsx)(`sphereGeometry`, { args: [_P, 48, 24] }),
        }),
        (0, q.jsx)(`mesh`, {
          ref: l,
          geometry: s.geo,
          material: s.m,
          renderOrder: -5,
          frustumCulled: !1,
        }),
      ],
    })
  );
}
var xP = new URLSearchParams(window.location.search),
  SP =
    typeof navigator < `u` &&
    `gpu` in navigator &&
    xP.get(`webgl`) !== `true` &&
    xP.get(`vsm`) !== `false`,
  CP = () => nk() ?? SP;
function wP() {
  return CP() ? `virtual` : `off`;
}
var TP = { priority: -1e3 },
  EP = new Set(),
  DP = !1;
typeof window < `u` &&
  window.addEventListener(
    `skate-level-ready`,
    () => {
      DP = !0;
    },
    { once: !0 },
  );
var OP = !1;
function kP() {
  OP = !0;
}
var AP = ({ children: e }) => {
    let t = (0, K.useRef)(null);
    return (
      (0, K.useLayoutEffect)(() => {
        let e = t.current;
        if (e)
          return (
            EP.add(e),
            () => {
              EP.delete(e);
            }
          );
      }, []),
      (0, q.jsx)(`group`, { ref: t, children: e })
    );
  },
  jP = !1,
  MP = () => {
    jP ||
      ((jP = !0),
      window.dispatchEvent(new CustomEvent(`skate-shadows-pending`)));
  },
  NP = !1,
  PP = () => {
    NP ||
      ((NP = !0), window.dispatchEvent(new CustomEvent(`skate-shadows-ready`)));
  },
  FP = () => {
    let e = nr((e) => e.renderer),
      t = (0, K.useMemo)(() => rk(e), [e]),
      n = (0, K.useRef)(!1);
    return (
      (0, K.useEffect)(() => {
        (t && wP() === `virtual` && MP(), t && t.stats);
      }, [t]),
      tr(({ camera: e }) => {
        if (t) {
          if (wP() !== `virtual`) PP();
          else {
            if (DP && (!n.current || OP)) {
              ((n.current = !0), (OP = !1));
              let e = BD(EP);
              (t.setCasters(e), PP());
            }
            t.update(e, {
              maxHeight: xD.maxHeight || 1e9,
              updateEvery: xD.updateEvery,
            });
          }
        }
      }, TP),
      null
    );
  };
export {
  PA as $,
  jr as $a,
  Ba as $i,
  Ap as $n,
  ac as $r,
  hx as $t,
  cN as A,
  Ei as Aa,
  Wo as Ai,
  i_ as An,
  Ul as Ar,
  iD as At,
  GM as B,
  ii as Ba,
  Co as Bi,
  Uh as Bn,
  El as Br,
  mS as Bt,
  TN as C,
  Ui as Ca,
  Qo as Ci,
  Ov as Cn,
  ku as Cr,
  dD as Ct,
  eN as D,
  _i as Da,
  qo as Di,
  l_ as Dn,
  _u as Dr,
  oD as Dt,
  yN as E,
  vi as Ea,
  $o as Ei,
  Vv as En,
  bu as Er,
  lD as Et,
  vN as F,
  Si as Fa,
  Eo as Fi,
  a_ as Fn,
  Il as Fr,
  YT as Ft,
  BM as G,
  ni as Ga,
  Ja as Gi,
  cm as Gn,
  bl as Gr,
  Xx as Gt,
  qM as H,
  oi as Ha,
  Xa as Hi,
  vm as Hn,
  wl as Hr,
  Hx as Ht,
  aN as I,
  Ti as Ia,
  jo as Ii,
  o_ as In,
  Hl as Ir,
  _E as It,
  hj as J,
  Kr as Ja,
  Ya as Ji,
  Yp as Jn,
  _l as Jr,
  Cx as Jt,
  CM as K,
  $r as Ka,
  Ga as Ki,
  rm as Kn,
  yl as Kr,
  Ox as Kt,
  lN as L,
  ui as La,
  To as Li,
  eg as Ln,
  zl as Lr,
  KT as Lt,
  fN as M,
  yi as Ma,
  Vo as Mi,
  $g as Mn,
  ql as Mr,
  CE as Mt,
  uN as N,
  bi as Na,
  Bo as Ni,
  t_ as Nn,
  Ml as Nr,
  XT as Nt,
  _N as O,
  hi as Oa,
  Ko as Oi,
  c_ as On,
  Zl as Or,
  tD as Ot,
  pN as P,
  Ci as Pa,
  wo as Pi,
  r_ as Pn,
  Al as Pr,
  bE as Pt,
  vM as Q,
  Nr as Qa,
  eo as Qi,
  Gp as Qn,
  mc as Qr,
  Ex as Qt,
  KM as R,
  di as Ra,
  go as Ri,
  Xh as Rn,
  Fl as Rr,
  uS as Rt,
  EN as S,
  Hi as Sa,
  rs as Si,
  qv as Sn,
  Eu as Sr,
  uD as St,
  xN as T,
  Ii as Ta,
  es as Ti,
  Hv as Tn,
  xu as Tr,
  cD as Tt,
  NM as U,
  si as Ua,
  qa as Ui,
  bm as Un,
  Tl as Ur,
  Wx as Ut,
  UM as V,
  ai as Va,
  _o as Vi,
  Wh as Vn,
  Dl as Vr,
  Ux as Vt,
  zM as W,
  ci as Wa,
  Wa as Wi,
  om as Wn,
  xl as Wr,
  Kx as Wt,
  oM as X,
  Er as Xa,
  Ua as Xi,
  em as Xn,
  vc as Xr,
  Sx as Xt,
  bM as Y,
  Cr as Ya,
  Ha as Yi,
  $p as Yn,
  Oc as Yr,
  kx as Yt,
  yM as Z,
  Mr as Za,
  Qa as Zi,
  nm as Zn,
  yc as Zr,
  Nx as Zt,
  MN as _,
  ra as _a,
  ms as _i,
  Nv as _n,
  wu as _r,
  sk as _t,
  gP as a,
  ca as aa,
  Ys as ai,
  mb as an,
  yr as ao,
  sp as ar,
  TA as at,
  NN as b,
  zi as ba,
  us as bi,
  Av as bn,
  Mu as br,
  _D as bt,
  iP as c,
  fa as ca,
  ys as ci,
  iy as cn,
  _r as co,
  Xf as cr,
  bA as ct,
  UN as d,
  Gi as da,
  js as di,
  By as dn,
  ur as do,
  xf as dr,
  bk as dt,
  La as ea,
  rc as ei,
  bx as en,
  Dr as eo,
  jp as er,
  LA as et,
  HN as f,
  qi as fa,
  Cs as fi,
  zy as fn,
  pr as fo,
  tf as fr,
  _k as ft,
  PN as g,
  ea as ga,
  ds as gi,
  Cv as gn,
  Bu as gr,
  ck as gt,
  LN as h,
  ta as ha,
  ps as hi,
  sv as hn,
  Gd as hr,
  dk as ht,
  bP as i,
  oa as ia,
  qs as ii,
  Hb as in,
  br as io,
  ip as ir,
  yA as it,
  XM as j,
  xi as ja,
  Ro as ji,
  n_ as jn,
  Xl as jr,
  JE as jt,
  tN as k,
  mi as ka,
  Jo as ki,
  u_ as kn,
  Ql as kr,
  aD as kt,
  zN as l,
  sa as la,
  _s as li,
  db as ln,
  hr as lo,
  Qf as lr,
  _A as lt,
  RN as m,
  Wi as ma,
  fs as mi,
  rb as mn,
  ef as mr,
  vk as mt,
  AP as n,
  Ra as na,
  Vs as ni,
  Vb as nn,
  Or as no,
  $f as nr,
  wA as nt,
  uP as o,
  la as oa,
  Ws as oi,
  _b as on,
  gr as oo,
  _p as or,
  SA as ot,
  IN as p,
  Ji as pa,
  Ts as pi,
  Qy as pn,
  nf as pr,
  gk as pt,
  OM as q,
  Gr as qa,
  Ka as qi,
  im as qn,
  vl as qr,
  Tx as qt,
  kP as r,
  ga as ra,
  Ks as ri,
  Ub as rn,
  xr as ro,
  ap as rr,
  CA as rt,
  dP as s,
  _a as sa,
  bs as si,
  hb as sn,
  vr as so,
  np as sr,
  xA as st,
  FP as t,
  Ia as ta,
  Qs as ti,
  Zb as tn,
  Ar as to,
  ep as tr,
  vA as tt,
  VN as u,
  Ki as ua,
  gs as ui,
  ob as un,
  sr as uo,
  pp as ur,
  dA as ut,
  jN as v,
  aa as va,
  ns as vi,
  Pv as vn,
  Cu as vr,
  uk as vt,
  bN as w,
  Vi as wa,
  Xo as wi,
  Jv as wn,
  Su as wr,
  fD as wt,
  SN as x,
  Ri as xa,
  is as xi,
  $v as xn,
  Du as xr,
  pD as xt,
  AN as y,
  Pi as ya,
  ts as yi,
  jv as yn,
  ju as yr,
  ok as yt,
  WM as z,
  fi as za,
  ro as zi,
  Mh as zn,
  kl as zr,
  dS as zt,
};
//# sourceMappingURL=VirtualShadows-CWvR-76C.js.map
