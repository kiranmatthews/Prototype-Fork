// Offline mono foley renderer. Time in seconds, frequency in Hz, decay to -60 dB.
const sampleRate = 44100;
function take(key, seconds, loop = false) {
  const frames = Math.round(seconds * sampleRate);
  const out = new Float32Array(frames);
  let seed = 2166136261;
  for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const range = (a, b) => a + (b - a) * rand();
  const vary = (depth = 0.1) => range(1 - depth, 1 + depth);
  // Sum every tail crossing the loop boundary back onto the beginning.
  function put(at, duration, signal) {
    const from = Math.round(at * sampleRate);
    const end = Math.min(Math.round(duration * sampleRate), loop ? Infinity : frames - from);
    for (let i = 0; i < end; i++) out[(from + i) % frames] += signal(i / sampleRate, i);
  }
  function mode(at, hz, decay, amp, endHz = hz, rise = 0.0007) {
    const k = 2 * Math.PI;
    const sweep = decay * 0.072;
    put(
      at,
      decay,
      (t) =>
        amp *
        Math.min(1, t / rise) *
        Math.exp((-6.91 * t) / decay) *
        Math.sin(k * (endHz * t + (hz - endHz) * sweep * (1 - Math.exp(-t / sweep)))),
    );
  }
  // A band of turbulent noise. Two one-poles remove the hiss above each body's resonance.
  function friction(at, low, high, length, amp, attack = 0.001, shape = 2) {
    const lp = 1 - Math.exp((-2 * Math.PI * high) / sampleRate);
    const hp = 1 - Math.exp((-2 * Math.PI * low) / sampleRate);
    let x = 0,
      y = 0,
      z = 0;
    const gain = amp * Math.sqrt(sampleRate / high);
    put(at, length, (t) => {
      x += lp * (rand() * 2 - 1 - x);
      y += lp * (x - y);
      z += hp * (y - z);
      return gain * (y - z) * Math.min(1, t / attack) * Math.pow(1 - t / length, shape);
    });
  }
  function scatter(start, length, count, grain) {
    for (let i = 0; i < count; i++) grain(start + (length * (i + rand())) / count, i);
  }
  function finish(target = 0.12) {
    // Circular DC blocker, then normalize the most energetic 30 ms. Keep transient crest.
    const pole = Math.exp((-2 * Math.PI * 34) / sampleRate);
    let dc = 0,
      peak = 0,
      energy = 0,
      loudest = 0;
    const window = Math.round(0.03 * sampleRate);
    if (loop) for (const x of out) dc += (1 - pole) * (x - dc);
    for (let i = 0; i < frames; i++) {
      dc += (1 - pole) * (out[i] - dc);
      let x = out[i] - dc;
      if (!loop) x *= Math.min(1, (frames - i - 1) / (0.02 * sampleRate));
      out[i] = x;
      peak = Math.max(peak, Math.abs(x));
      energy += x * x;
      if (i >= window) energy -= out[i - window] ** 2;
      loudest = Math.max(loudest, energy);
    }
    if (!(peak > 1e-6)) throw Error('Empty or invalid audio ' + key);
    const gain = Math.min(0.86 / peak, target / Math.sqrt(loudest / window));
    for (let i = 0; i < frames; i++) out[i] *= gain;
    return out;
  }
  return { rand, range, vary, mode, friction, scatter, finish };
}
// Texture bands, grain count per step, tap strength, ring time, resonant modes and fine structure.
// The material signature stays recognizable under a sneaker, urethane wheel or hand.
const materials = {
  concrete: [430, 5300, 22, 0.45, 0.056, [215, 490, 1140, 2250], 'grit'],
  asphalt: [270, 3700, 42, 0.52, 0.043, [165, 535, 1270], 'grit'],
  stone: [590, 6700, 19, 0.6, 0.109, [295, 860, 1770, 3440], 'chip'],
  dirt: [180, 2300, 33, 0.24, 0.04, [127, 323, 965], 'grit'],
  sand: [620, 6300, 78, 0.11, 0.026, [155, 705, 1210], 'sift'],
  grass: [460, 4700, 39, 0.16, 0.038, [130, 487, 1210], 'leaf'],
  wood: [180, 2700, 11, 0.78, 0.195, [138, 278, 493, 886, 1630], 'knock'],
  metal: [810, 7300, 10, 0.68, 0.37, [311, 720, 1570, 2360, 4120], 'ring'],
  ice: [1230, 9050, 17, 0.49, 0.23, [412, 1230, 3020, 4690], 'crack'],
  cloud: [145, 1600, 7, 0.15, 0.34, [294, 440, 660, 1176], 'puff'],
  water: [350, 4900, 31, 0.34, 0.108, [171, 531, 892], 'splash'],
  mud: [95, 1280, 16, 0.34, 0.105, [96, 211, 570], 'suck'],
  snow: [430, 4200, 55, 0.2, 0.047, [133, 625, 1300], 'pack'],
  rubber: [150, 1760, 8, 0.38, 0.075, [112, 262, 794], 'squeak'],
};
function contact(surface, action, variant = 0) {
  const [lo, hi, density, hardness, tail, tones, kind] = materials[surface];
  const rolling = action === 'roll',
    sliding = action === 'scrape';
  const loop = rolling || sliding;
  const heavy = action === 'fall',
    soft = action === 'palm',
    run = action === 'run';
  const seconds = loop ? (rolling ? 2.41 : 1.89) : heavy ? 0.72 : soft ? 0.32 : 0.46;
  const { rand, range, vary, mode, friction, scatter, finish } = take(
    surface + '-' + action + '-' + variant,
    seconds,
    loop,
  );
  const tuning = vary(0.062);
  const loose = ['leaf', 'pack', 'sift', 'splash', 'suck'].includes(kind);
  function strike(time, level, pitch = 1) {
    for (let i = 0; i < tones.length; i++) {
      const hz = tones[i] * pitch * tuning * vary(0.017);
      mode(
        time + 0.0003 * i,
        hz,
        (tail * vary(0.13)) / (1 + 0.24 * i),
        (hardness * level) / (1 + 0.52 * i),
        hz,
        0.0006 + i * 0.0002,
      );
    }
    friction(time, lo, hi, 0.022 + 0.026 * (1 - hardness), level * 0.46);
  }
  function speck(t, gain) {
    const f = range(0.67, 1.24);
    const g = gain * range(0.24, 1);
    const d = range(0.004, 0.021);
    switch (kind) {
      case 'splash':
      case 'suck': {
        const root = (kind === 'suck' ? 120 : 430) * range(0.73, 3);
        mode(t, root, d * 4, g * 0.8, root * range(1.17, 2.32), 0.001);
        friction(t, lo, hi, d * 1.7, g * 0.46);
        break;
      }
      case 'knock':
      case 'ring':
        mode(t, tones[1] * vary(0.03), tail * 0.3, g * 0.62);
        friction(t, lo, hi * f, d, g * 0.7);
        break;
      case 'crack':
      case 'chip':
        friction(t, lo, hi * f, 0.006, g);
        mode(t, tones[2] * f, d * 3, g * 0.42);
        if (kind === 'crack' && rand() < 0.22) mode(t + 0.004, 2650 * f, 0.085, g * 0.37, 1850 * f);
        break;
      case 'puff':
        mode(t, tones[Math.floor(rand() * 4)] * 0.999, 0.19, g * 0.48, undefined, 0.019);
        friction(t, 610, 2200, 0.126, g * 0.55, 0.03, 1.6);
        break;
      case 'leaf':
      case 'pack':
        friction(t, lo, hi * f, d * 2.4, g, 0.003);
        if (rand() < 0.28) friction(t + 0.009, 180, 1030, d * 1.9, g * 0.89);
        break;
      case 'squeak':
        mode(t, 750 * f, 0.036, g * 0.34, 1170 * f, 0.003);
        break;
      default:
        friction(t, lo * f, hi * f, d, g, 0.00045);
        if (kind === 'grit' && rand() < 0.42) mode(t, range(720, 2280), d, g * 0.6);
    }
  }
  if (!loop) {
    const sit = soft ? 0.52 : heavy ? 1.3 : run ? 1.18 : 0.84;
    const toe = range(0.046, 0.084) * (heavy ? 1.5 : soft ? 0.48 : run ? 0.52 : 1);
    // Leading sole or palm, then weight transfer across the surface.
    const force = heavy ? 1.4 : soft ? 0.48 : run ? 1.14 : 0.78;
    const start = heavy ? 167 : soft ? 278 : run ? 192 : 221;
    mode(
      0,
      start * vary(),
      heavy ? 0.22 : 0.115,
      force * (kind === 'puff' ? 0.32 : loose ? 0.7 : 1),
      heavy ? 60 : run ? 80 : 102,
      0.0018,
    );
    friction(0, 65, soft ? 1100 : 710, 0.098, force * (loose ? 0.43 : 0.67), 0.002);
    if (kind === 'puff') friction(0.005, 145, 1050, 0.28, 0.66, 0.064);
    if (kind === 'sift') friction(0.012, 310, 3350, 0.2, 0.39, 0.055);
    if (kind === 'suck') mode(0.091, 98, 0.12, 0.29, 316);
    if (run) friction(0.009, 290, 4000, 0.081, 0.24, 0.005);
    strike(0.001, sit);
    strike(toe, sit * range(0.29, 0.51), 1.06);
    friction(
      toe * 0.44,
      lo * 0.7,
      hi * (soft ? 0.55 : 0.83),
      loose ? 0.21 : 0.123,
      loose ? 0.46 : 0.18,
      loose ? 0.047 : 0.02,
      2,
    );
    const count = Math.ceil(density * sit * vary(0.14));
    scatter(0, 1, count, (u) =>
      speck(0.004 + u * u * (heavy ? 0.335 : loose ? 0.198 : 0.119), (0.36 - 0.24 * u) * sit),
    );
    if (heavy) {
      strike(0.148, 0.42, 0.84);
      mode(0.146, 114, 0.21, 0.49, 70);
      friction(0.082, lo, hi, 0.47, 0.32, 0.048, 2.4);
    }
  } else {
    // Independently phased layers and scattered grains keep the loop free of rhythmic pulsing.
    scatter(0, seconds, Math.round(seconds * 26), (t) => {
      friction(t, lo * 0.58, hi * (rolling ? 0.44 : 0.83), range(0.09, 0.191), range(0.14, 0.26), 0.04, 1.3);
    });
    scatter(0, seconds, Math.round(seconds * (rolling ? 12 : 9) * density), (t) =>
      speck(t, rolling ? 0.31 : 0.4),
    );
    if (rolling) {
      // Staggered axle contacts plus a low wheel-bearing rasp.
      scatter(0, seconds, Math.floor(seconds * 41), (t) => {
        const g = range(0.14, 0.37);
        const f = range(0.88, 1.1);
        mode(t, 124 * f, 0.075, g, 92 * f);
        mode(t, 230 * f, 0.039, g * 0.48);
        friction(t, 95, 800, 0.076, g * 0.49, 0.006);
      });
      if (!loose && kind !== 'puff')
        scatter(0, seconds, 7, (t) => {
          const g = range(0.05, 0.16);
          strike(t, g);
          strike(t + range(0.038, 0.046), g * 0.7);
        });
    }
    if (sliding && ['squeak', 'crack', 'ring', 'knock'].includes(kind))
      scatter(0, seconds, 21, (t) =>
        mode(t, tones[2] * vary(0.16), 0.145, 0.086, tones[2] * vary(0.11), 0.027),
      );
  }
  return finish(loop ? 0.106 : soft ? 0.086 : heavy ? 0.175 : run ? 0.155 : 0.119);
}
export { take, materials, contact, sampleRate };
