import type { CustomComponent, CustomLevelData } from "../level";

/**
 * Practice and showcase course for the on-foot Mid-Air Spin Glide mechanic
 * (hold Spin in mid-air off the skateboard to catch your fall, slow descent,
 * and steer forward, backward or laterally across wide obstacles).
 *
 * Stations escalate one variable at a time (design bible, laws 12, 20–22):
 *
 *  1A  Safe debut trench (8.5 m over a harmless −1.5 m floor with a return ramp):
 *      feel the air-catch and forward stretch beyond a plain 5.85 m running jump.
 *  1B  First chasm (10.5 m lethal pit): beyond both a plain jump (5.85 m) and a
 *      double jump (9.15 m); a single jump + held spin glide clears cleanly.
 *  2A  Barrier wrap (8.5 m gap blocked by an 8.8 m wide wall): jump out right,
 *      spin-glide, and hook laterally back around the wall onto the far deck.
 *  2B  S-curve double slalom (9.5 m gap, staggered left/right walls): curve
 *      right around wall 1, then cut left mid-glide past wall 2.
 *  3   Out-and-back switch (forward/backward & lateral return): leap 4.3 m out
 *      over a 17 m chasm, spin-smash the floating '!' switch, and pull backward
 *      during the glide to return safely to the launch court — then cross the
 *      materialised stepping stone. Optional life cluster sits 4.2 m off the
 *      left edge for a lateral out-and-back glide.
 *  4   Sky drop & Nitro weave (7 m drop across a 14.5 m chasm): normal fall
 *      gravity spikes you ~4 m short even with a double jump; spin-gliding
 *      slows descent into a 3:1 float while weaving laterally around a floating
 *      3-high Nitro pillar.
 *  5   Finale gauntlet: 22 m mega-chasm split by a permanent floating arrow
 *      bounce pad (re-arms double jump and spin glide mid-flight), followed by
 *      a slow lateral moving ferry (9.4 m + 9.4 m glides) to the finish gate.
 */
const FLOOR = "#7b8f9c";
const REST = "#8c9eaa";
const LAUNCH = "#e6a73c";
const WALL = "#c25b4e";
const TRENCH = "#5c6f7a";
const SKY_DECK = "#6fa4b8";
const MOVER = "#d49b42";
const PLAZA = "#7fa38a";

const floor = (
  zNear: number,
  len: number,
  w: number,
  x: number,
  top: number,
  grp: number,
  nm: string,
  color = FLOOR,
  tex = "pavement",
): CustomComponent => ({
  t: "platform",
  p: [x, top - 0.5, zNear - len / 2],
  s: [w, 1, len],
  tex,
  color,
  grp,
  nm,
});

const launchLip = (
  zEdge: number,
  w: number,
  x: number,
  top: number,
  grp: number,
  nm: string,
): CustomComponent => ({
  t: "platform",
  p: [x, top + 0.01, zEdge + 0.6],
  s: [w, 0.02, 1.2],
  tex: "solid",
  color: LAUNCH,
  edgeGrinding: false,
  grp,
  nm,
});

const pitGap = (
  zNear: number,
  len: number,
  w: number,
  x: number,
  grp: number,
  nm: string,
  y = -6,
): CustomComponent => ({
  t: "pit",
  p: [x, y, zNear - len / 2],
  s: [w, 1, len],
  grp,
  nm,
});

const fruitLine = (
  pts: ReadonlyArray<[number, number, number]>,
  grp: number,
): CustomComponent[] =>
  pts.map((p) => ({
    t: "wumpa" as const,
    p: [p[0], p[1], p[2]] as [number, number, number],
    grp,
  }));

export const SPIN_GLIDE_LAB_LEVEL: CustomLevelData = {
  v: 1,
  name: "Spin Glide Lab",
  spawn: [0, 0.12, 8],
  killY: -18,
  sky: "day",
  groups: [
    { id: 1, nm: "1A safe debut trench" },
    { id: 2, nm: "1B forward chasm" },
    { id: 3, nm: "2 lateral wall wraps" },
    { id: 4, nm: "3 out-and-back court" },
    { id: 41, nm: "3 switch bridge" },
    { id: 5, nm: "4 sky drop weave" },
    { id: 6, nm: "5 finale chain" },
    { id: 7, nm: "victory plaza" },
  ],
  components: [
    // ---- 1A. SAFE DEBUT TRENCH (z +12 -> -10.5) ----------------------------
    // Generous start pad + warm-up crate trio + harmless 8.5 m sunken trench.
    floor(12, 14, 12, 0, 0, 1, "Start pad", REST),
    launchLip(-2, 12, 0, 0, 1, "Debut launch lip"),
    { t: "crate", p: [3.2, 0, 2.0], kind: "wood", grp: 1, nm: "Warm-up left" },
    { t: "crate", p: [4.16, 0, 2.0], kind: "mystery", grp: 1, nm: "Warm-up right" },
    { t: "crate", p: [3.68, 0.96, 2.0], kind: "wood", grp: 1, nm: "Warm-up top" },
    // Sunken non-lethal floor underneath the 8.5 m debut gap, plus a return ramp back up.
    floor(-2, 8.5, 12, 0, -1.5, 1, "Safe debut trench", TRENCH, "stone"),
    { t: "ramp", p: [-4.4, -1.5, -4.0], len: 4, rise: 1.5, w: 3.2, yaw: 180, color: REST, grp: 1, nm: "Trench return ramp" },
    ...fruitLine(
      [
        [0, 2.4, -3.5],
        [0, 2.9, -5.0],
        [0, 2.7, -6.5],
        [0, 2.2, -8.0],
        [0, 1.5, -9.5],
      ],
      1,
    ),

    // ---- 1B. FIRST FORWARD SPIN-GLIDE CHASM (z -10.5 -> -39) ---------------
    // 8 m run-up -> 10.5 m lethal pit (plain jump 5.85 m, double jump 9.15 m,
    // single jump + spin glide ~11.8 m).
    floor(-10.5, 8, 10, 0, 0, 2, "Forward chasm runway"),
    launchLip(-18.5, 10, 0, 0, 2, "Chasm launch lip"),
    pitGap(-18.5, 10.5, 26, 0, 2, "Forward chasm pit"),
    ...fruitLine(
      [
        [0, 2.5, -20.5],
        [0, 3.0, -22.5],
        [0, 2.6, -24.5],
        [0, 2.0, -26.5],
        [0, 1.3, -28.0],
      ],
      2,
    ),
    floor(-29.0, 10, 12, 0, 0, 2, "Checkpoint 1 deck", REST),
    { t: "checkpoint", p: [0, 0, -34.5], grp: 2, nm: "Checkpoint 1" },
    { t: "crate", p: [3.2, 0, -34.5], kind: "wood", grp: 2 },
    { t: "crate", p: [4.16, 0, -34.5], kind: "mystery", grp: 2 },
    { t: "crate", p: [3.68, 0.96, -34.5], kind: "wood", grp: 2 },

    // ---- 2A. LATERAL WRAP AROUND BARRIER WALL (z -39 -> -63.5) -------------
    // 8.8 m wide solid wall blocks straight flight across an 8.5 m pit (wider
    // than the 8 m deck); jump outward around the corner and spin-glide
    // laterally back around the wall onto the far pad.
    floor(-39.0, 7, 8, 0, 0, 3, "Wrap take-off pad"),
    launchLip(-46.0, 8, 0, 0, 3, "Wrap launch lip"),
    pitGap(-46.0, 8.5, 28, 0, 3, "Wrap pit"),
    { t: "wall", p: [0, -1, -49.0], s: [8.8, 10, 1.2], color: WALL, grp: 3, nm: "Center barrier wall" },
    ...fruitLine(
      [
        [3.8, 2.3, -47.2],
        [5.1, 2.8, -48.6],
        [5.4, 2.7, -50.1],
        [4.7, 2.3, -51.7],
        [3.4, 1.7, -53.0],
        [2.0, 1.2, -54.0],
      ],
      3,
    ),
    floor(-54.5, 9, 8, 0, 0, 3, "Wrap mid rest pad", REST),
    launchLip(-63.5, 8, 0, 0, 3, "Slalom launch lip"),

    // ---- 2B. DOUBLE SLALOM S-CURVE (z -63.5 -> -84) ------------------------
    // Two staggered walls across a 9.5 m pit (~12 m curved path): jump right
    // past wall 1, then cut left mid-spin-glide around wall 2 onto Checkpoint 2.
    pitGap(-63.5, 9.5, 28, 0, 3, "Slalom pit"),
    { t: "wall", p: [-3.75, -1, -66.2], s: [8.5, 10, 1.0], color: WALL, grp: 3, nm: "Slalom wall left" },
    { t: "wall", p: [3.75, -1, -70.6], s: [8.5, 10, 1.0], color: WALL, grp: 3, nm: "Slalom wall right" },
    ...fruitLine(
      [
        [2.0, 2.6, -65.0],
        [2.1, 3.0, -66.5],
        [0.1, 2.7, -68.4],
        [-1.8, 2.2, -70.3],
        [-2.0, 1.5, -72.0],
      ],
      3,
    ),
    floor(-73.0, 11, 10, 0, 0, 3, "Checkpoint 2 deck", REST),
    { t: "checkpoint", p: [0, 0, -79.0], grp: 3, nm: "Checkpoint 2" },
    { t: "crate", p: [-3.2, 0, -79.0], kind: "wood", grp: 3 },
    { t: "crate", p: [-4.16, 0, -79.0], kind: "mask", grp: 3, nm: "Mask before out-and-back & Nitro" },
    { t: "crate", p: [-3.68, 0.96, -79.0], kind: "wood", grp: 3 },

    // ---- 3. OUT-AND-BACK SWITCH & SIDE REWARD (z -84 -> -121) --------------
    // 17 m chasm is too wide to jump directly. Jump 4.3 m OUT over the left
    // side of the pit to spin-smash the floating '!' switch cluster, then pull
    // BACKWARD during the spin glide to return to the court and cross the
    // materialised right-lane stepping stone.
    floor(-84.0, 10, 10, 0, 0, 4, "Out-and-back court"),
    launchLip(-94.0, 10, 0, 0, 4, "Court front launch lip"),
    // Side launch strip highlighting the optional left out-and-back life risk.
    { t: "platform", p: [-4.4, 0.01, -89.0], s: [1.2, 0.02, 5.0], tex: "solid", color: LAUNCH, edgeGrinding: false, grp: 4, nm: "Side reward launch lip" },
    pitGap(-94.0, 17.0, 32, 0, 4, "Out-and-back main pit"),
    // Side abyss pits flanking the court so the optional life cluster is genuine risk.
    pitGap(-84.0, 10.0, 10, -10, 4, "Left reward abyss"),
    pitGap(-84.0, 10.0, 10, 10, 4, "Right side abyss"),
    // Floating '!' switch cluster 4.3 m out over the chasm (forward -> spin -> glide backward!).
    { t: "crate", p: [-3.46, 1.65, -98.3], kind: "wood", grp: 4, nm: "Switch flank left" },
    { t: "crate", p: [-2.5, 1.65, -98.3], kind: "bang", grp: 41, nm: "Bridge switch (!)" },
    { t: "crate", p: [-1.54, 1.65, -98.3], kind: "wood", grp: 4, nm: "Switch flank right" },
    ...fruitLine(
      [
        [-2.5, 2.3, -95.4],
        [-2.5, 2.7, -96.9],
        [-2.5, 3.0, -98.3],
      ],
      4,
    ),
    // Materialised permanent stepping stone halfway across the 17 m pit on the right lane (top lid at y = +0.20).
    { t: "crate", p: [2.04, -0.95, -102.5], kind: "metal", outline: true, grp: 41, nm: "Bridge left" },
    { t: "crate", p: [3.0, -0.95, -102.5], kind: "metalbounce", outline: true, grp: 41, nm: "Bridge arrow bounce" },
    { t: "crate", p: [3.96, -0.95, -102.5], kind: "metal", outline: true, grp: 41, nm: "Bridge right" },
    ...fruitLine(
      [
        [3.0, 2.4, -96.8],
        [3.0, 2.6, -99.6],
        [3.0, 3.8, -105.4],
        [3.0, 2.4, -108.4],
      ],
      4,
    ),
    // Optional high-risk lateral out-and-back life cluster 4.2 m left of the court.
    { t: "crate", p: [-9.2, 1.65, -89.96], kind: "wood", grp: 4, nm: "Side reward north" },
    { t: "crate", p: [-9.2, 1.65, -89.0], kind: "life", grp: 4, nm: "Optional out-and-back life" },
    { t: "crate", p: [-9.2, 1.65, -88.04], kind: "wood", grp: 4, nm: "Side reward south" },
    ...fruitLine(
      [
        [-6.4, 2.2, -89.0],
        [-7.8, 2.7, -89.0],
      ],
      4,
    ),
    floor(-111.0, 10, 10, 0, 0, 4, "Checkpoint 3 deck", REST),
    { t: "checkpoint", p: [0, 0, -116.0], grp: 4, nm: "Checkpoint 3" },

    // ---- 4. SKY DROP & NITRO WEAVE (z -121 -> -170.5) ----------------------
    // Climb 7 m to the sky perch, then glide 14.5 m down to the valley deck
    // while weaving around a floating 3-high Nitro pillar. Normal fall gravity
    // (119) spikes even a double jump ~4 m short; spin-gliding floats across.
    { t: "ramp", p: [0, 0, -128.0], len: 14, rise: 7.0, w: 8, yaw: 0, color: SKY_DECK, grp: 5, nm: "Sky perch ramp" },
    floor(-135.0, 9, 10, 0, 7.0, 5, "Sky perch", SKY_DECK),
    launchLip(-144.0, 10, 0, 7.0, 5, "Sky perch launch lip"),
    pitGap(-144.0, 14.5, 32, 0, 5, "Sky drop chasm pit"),
    // Floating 3-stack Nitro hazard dead-center in the glide path.
    { t: "crate", p: [0, 5.2, -151.0], kind: "nitro", grp: 5, nm: "Sky Nitro bottom" },
    { t: "crate", p: [0, 6.16, -151.0], kind: "nitro", grp: 5, nm: "Sky Nitro mid" },
    { t: "crate", p: [0, 7.12, -151.0], kind: "nitro", grp: 5, nm: "Sky Nitro top" },
    // Sweeping left-side fruit arc showing the weave & gentle descent angle.
    ...fruitLine(
      [
        [-1.0, 9.4, -146.2],
        [-2.7, 9.0, -148.6],
        [-3.2, 7.8, -151.0],
        [-2.4, 6.0, -153.6],
        [-1.0, 3.6, -156.0],
      ],
      5,
    ),
    floor(-158.5, 12, 12, 0, 0, 5, "Checkpoint 4 valley deck", REST),
    { t: "checkpoint", p: [0, 0, -165.0], grp: 5, nm: "Checkpoint 4" },
    { t: "crate", p: [3.2, 0, -165.0], kind: "wood", grp: 5 },
    { t: "crate", p: [4.16, 0, -165.0], kind: "mystery", grp: 5 },
    { t: "crate", p: [3.68, 0.96, -165.0], kind: "wood", grp: 5 },

    // ---- 5A. FINALE MEGA-CHASM BOUNCE-CHAIN (z -170.5 -> -204.5) -----------
    // 22 m pit split by a permanent metal + arrow-bounce island 11 m out.
    // Spin-glide to reach the arrow -> stomp re-arms double jump & spin glide
    // -> spin-glide the second 11 m to the mid-island.
    floor(-170.5, 6, 10, 0, 0, 6, "Finale launch deck"),
    launchLip(-176.5, 10, 0, 0, 6, "Finale launch lip"),
    pitGap(-176.5, 22.0, 32, 0, 6, "Mega-chasm pit"),
    { t: "crate", p: [-0.96, -1.0, -187.5], kind: "metal", grp: 6, nm: "Mid-air step left" },
    { t: "crate", p: [0, -1.0, -187.5], kind: "metalbounce", grp: 6, nm: "Mid-air re-arm bounce" },
    { t: "crate", p: [0.96, -1.0, -187.5], kind: "metal", grp: 6, nm: "Mid-air step right" },
    ...fruitLine(
      [
        [0, 2.7, -179.5],
        [0, 2.7, -182.5],
        [0, 2.0, -185.2],
        [0, 4.4, -190.5],
        [0, 3.6, -193.5],
        [0, 2.2, -196.2],
      ],
      6,
    ),
    floor(-198.5, 6, 8, 0, 0, 6, "Finale mid-island", REST),
    launchLip(-204.5, 8, 0, 0, 6, "Ferry launch lip"),

    // ---- 5B. MOVING FERRY GLIDE & VICTORY PLAZA (z -204.5 -> -244) ---------
    // 9.4 m spin-glide onto a gentle lateral mover (peak speed 2.8 m/s), then
    // 9.4 m spin-glide onto the Victory Plaza.
    pitGap(-204.5, 23.0, 32, 0, 6, "Ferry chasm pit"),
    {
      t: "mover",
      p: [0, 0, -216.0],
      s: [4.2, 0.6, 4.2],
      axis: "x",
      amp: 3.5,
      speed: 0.8,
      color: MOVER,
      grp: 6,
      nm: "Lateral hover ferry",
    },
    ...fruitLine(
      [
        [0, 2.5, -208.0],
        [0, 2.0, -211.2],
        [0, 2.5, -221.2],
        [0, 1.8, -224.6],
      ],
      6,
    ),
    floor(-227.5, 16.5, 14, 0, 0, 7, "Victory plaza", PLAZA, "checker"),
    { t: "crate", p: [3.5, 0, -231.5], kind: "nitrobang", grp: 7, nm: "Nitro detonator" },
    { t: "crate", p: [-3.2, 0, -231.5], kind: "wood", grp: 7 },
    { t: "crate", p: [-4.16, 0, -231.5], kind: "mystery", grp: 7 },
    { t: "crate", p: [-3.68, 0.96, -231.5], kind: "wood", grp: 7 },
    { t: "gate", p: [0, 0, -239.0], grp: 7, nm: "Finish gate" },
  ],
};
