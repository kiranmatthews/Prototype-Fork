// Stations measured along the centreline. Each chase is measured from its
// release cue to the first safe threshold (the lip for the final stone).
export const START = 44, WINCH = 488, CUT = WINCH + 180, WELL = 1145, SPAN = WELL + 228;
export const TRUSS = 1730, BRINK = 1842.5, LAND = BRINK + 68, ESCAPE = LAND + 22, END = ESCAPE + 77;
export const runs = [
  { from: 29, at: 99.5, end: WINCH, drop: 0, pace: 27.5, change: [210, 395, 24.5] },
  { from: CUT + 9, at: CUT + 30, end: WELL, drop: 16, pace: 22.5, change: [790, 997, 23.5] },
  { from: SPAN + 9, at: SPAN + 24, end: BRINK, drop: 21, pace: 22.4, change: [1518, 1660, 23.6] },
];

// The main fruit line doubles as a steering reference for the play check.
export const lines = [
  [[62,0],[118,0],[144,2.5],[166,1.5],[204,-2.5],[237,-2.6],[270,1.4],[310,.6],
    [342,-1],[375,2.8],[403,2.5],[439,-1],[476,0]],
  [[CUT+6,0],[714,-2],[755,-3.2],[797,.3],[874,.7],[926,3.4],[971,3.5],[1016,1.1],
    [1044,-3.4],[1063,-3.1],[1105,2.8],[1135,0]],
  [[SPAN+4,0],[1479,0],[1525,-3.55],[1560,-2.1],[1627,3.45],[1656,3.5],[1694,-.5],[1750,0]],
];
export const route = { WINCH, CUT, WELL, SPAN, BRINK, LAND, ESCAPE, lines };
