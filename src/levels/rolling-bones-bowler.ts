// Transform from each independently editable, non-solid shot marker into
// the performance space (+Z forward, +X Boneman’s left). No world offsets
// from a previous shot carry into a later one, including the repeated ones.
interface Marker {
  offset: [number, number, number];
  yaw: number;
  scale?: number;
  name?: string;
  rack?: number;
  release?: number;
}

export const BOWLER_SHOTS: Record<string, Marker> = {
  'setter': { rack: 4, offset: [5, 8, -77], yaw: 180 },
  'arm back': { rack: 3, offset: [3, -43, 1], yaw: 166 },
  'bends down': { offset: [-1.5, 9, 4], yaw: 178, name: 'He bends down to him' },
  'let go': { release: 0, rack: 3, offset: [7, -37, 5], yaw: 168 },
  // These two flashes can overlap. The stance foot stays in one place.
  'finish': { rack: 3, offset: [17, 0, 26], yaw: 168 },
  'english': { rack: 3, offset: [7, -64.453, -1], yaw: -170, scale: 1.35 },
  'strike': { rack: 3, offset: [4, -64.406, -3], yaw: -171 },
  'astride': { rack: 3, offset: [6, -40.944, -4], yaw: 180 },
  'overhead': { release: 1, rack: 3, offset: [7, -45.35, -2], yaw: 180 },
  'one eye': { offset: [6.88, -53.765, -18.07], yaw: 204 },
  'upside down': { offset: [-5.76, -59.098, -6.214], yaw: 155 },
  'lid': { offset: [-11.7, -70, -9.65], yaw: 0 },
  'palm': { offset: [-2.2, 11, -2.65], yaw: 20, scale: 1.15, name: 'His face over it' },
  'ear': { offset: [-5.2, 6.5, -5.65], yaw: 20, scale: 1.05, name: 'He listens' },
  'turned': { offset: [2.3, 9, -5.65], yaw: -16, scale: 1.12, name: 'He has turned his head' },
  'fist': { offset: [-4.2, -47, -6.65], yaw: 0 },
  'stride 1': { release: 2, offset: [-0.698, -38.798, 5.349], yaw: 90 },
  'stride 2': { offset: [0.302, -42.812, 5.349], yaw: 90 },
  'stride 3': { offset: [0.302, -45.37, 5.349], yaw: 90 },
  'stride 4': { offset: [0.302, -41.426, 5.349], yaw: 90 },
  'slap': { offset: [2.302, -42.933, -8.651], yaw: -90 },
  'his hand': { offset: [-7.698, -36.519, -0.651], yaw: -90 },
  'howl': { offset: [2.302, -46.502, -4.651], yaw: -90 },
  'rim': { offset: [1.302, -56.555, 11.949], yaw: 87 },
  'two stones': { release: 3, offset: [-4.7633, -55.44, -1.0647], yaw: 0.236 },
  'cheers': { offset: [-9.035, -91.496, -14.589], yaw: 321.474 },
  'spare': { offset: [-11.219, -86.056, -11.465], yaw: 334.315 },
  // One stance throughout the idea, the handoff and the wind-up.
  'puzzled': { offset: [-2.98, -61.8, 7.6], yaw: 0 },
  'offer': { offset: [-4.98, -47.8, -0.4], yaw: 0 },
  'his arm': { release: 4, offset: [-14.98, -55.8, -21.4], yaw: 0 },
  'it lands': { offset: [-5.984, -41, -4.4], yaw: 8 },
  'fours': { offset: [-18, -23.5, -16], yaw: -110 },
  'blind': { offset: [-1.007, -44.5, -5.011], yaw: -82 },
  'like a pin': { offset: [-6.807, -45, -1.511], yaw: 0 },
  'the break': { offset: [-4, -2.2, 7], yaw: 161, scale: 1.62 },
  towers: { offset: [-16.76, -6.098, -5.214], yaw: 155, name: 'Two dark towers' },
  'window 2': { offset: [88.7, 28, 108.5], yaw: 90, scale: .9, name: 'Hills behind the house' },
  'palm outside': { offset: [-1, 1.4, -2], yaw: 0, name: 'His palm at the window' },
  eye: { offset: [-15, 1.2, -15.6], yaw: 3, name: 'The eye at the window' },
  waits: { rack: 3, offset: [3, -43, 1], yaw: 166 },
  apart: { offset: [-5.807, -46, -1.511], yaw: 0 },
};
