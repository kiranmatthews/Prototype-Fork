// Stations measured along the centreline. Each chase is measured from its
// release cue to the first safe threshold (the lip for the final stone).
// Keep the full pursuit lengths. Each direction change has its own piece
// of track on the safe side of the doors or before the next launch pad.
export const START = 44, BEND = 50;
export const WINCH_DOOR = 488, WINCH = WINCH_DOOR + BEND, CUT = WINCH + 180 + BEND;
export const WELL_DOOR = 1245, WELL = WELL_DOOR + BEND, SPAN = WELL + 228 + BEND;
export const TRUSS = 1930, BRINK = 2042.5, LAND = BRINK + 68, BANK = LAND + 22;
export const ESCAPE = BANK + BEND, END = ESCAPE + 77;
export const bends = [
  { at: WINCH_DOOR, entering: true }, { at: WINCH + 153, entering: false },
  { at: WELL_DOOR, entering: true }, { at: WELL + 186, entering: false },
  { at: BANK, entering: true },
];
export const runs = [
  { from: 29, at: 99.5, end: WINCH_DOOR, drop: 0, pace: 27.5, change: [210, 395, 24.5] },
  { from: CUT + 9, at: CUT + 30, end: WELL_DOOR, drop: 16, pace: 22.5, change: [890, 1097, 23.5] },
  { from: SPAN + 9, at: SPAN + 24, end: BRINK, drop: 21, pace: 22.4, change: [1718, 1860, 23.6] },
];

// The main fruit line doubles as a steering reference for the play check.
export const lines = [
  [[62,0],[118,0],[144,2.5],[166,1.5],[204,-2.5],[237,-2.6],[270,1.4],[310,.6],
    [342,-1],[375,2.8],[403,2.5],[439,-1],[476,0]],
  [[CUT+6,0],[814,-2],[855,-3.2],[897,.3],[974,.7],[1026,3.4],[1071,3.5],[1116,1.1],
    [1144,-3.4],[1163,-3.1],[1205,2.8],[1235,0]],
  [[SPAN+4,0],[1679,0],[1725,-3.55],[1760,-2.1],[1827,3.45],[1856,3.5],[1894,-.5],[1950,0]],
];
export const route = { WINCH, CUT, WELL, SPAN, BRINK, LAND, ESCAPE, BEND, bends, lines };
