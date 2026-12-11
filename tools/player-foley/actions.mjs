import { take, sampleRate } from './synthesis.mjs';

// The deck has a maple body, two independently rattling trucks and a bright grip-tape attack.
export function* actions() {
  for (const [name, body, truck, spacing] of [
    ['ollie', 1, 0.8, 0.021],
    ['skateTransition', 0.66, 0.86, 0.036],
    ['crunch', 1.22, 0.35, 0.062],
    ['ledgeGrab', 0.45, 0, 0.028],
    ['railLand', 0.66, 1.12, 0.014],
    ['ropeCatch', 0.48, 0, 0.041],
    ['bodySlam', 1.37, 0.16, 0.049],
    ['boardCatch', 0.63, 0.57, 0.035],
    ['manual', 0.29, 0.6, 0.018],
    ['crateBreak1', 0.93, 0, 0.076],
    ['crateBreak2', 1.08, 0, 0.085],
    ['crateBounce', 0.86, 0, 0.036],
    ...Array.from({ length: 6 }, (_, i) => ['boardDown' + (i + 1), 0.86, 0.8, 0.029]),
  ]) {
    const { friction, mode, range, vary, scatter, finish } = take(name, 0.5);
    const steel = name === 'railLand',
      breaks = name.startsWith('crateBreak');
    const bass = name === 'crunch' || name === 'bodySlam';
    const root = (bass ? 86 : steel ? 319 : name === 'ledgeGrab' ? 262 : 183) * vary(0.09);
    for (const [at, level] of [
      [0, body],
      [spacing * vary(0.32), body * 0.66],
    ]) {
      friction(at, 130, 4600, 0.039, level * 0.48);
      for (const [ratio, amp] of [
        [1, 0.8],
        [1.76, 0.47],
        [3.83, 0.31],
        [7.6, 0.17],
      ])
        mode(at, root * ratio * vary(0.03), (0.16 / Math.sqrt(ratio)) * vary(0.2), level * amp);
      if (truck)
        for (const f of [896, 1670, 2917, 4811])
          mode(at + 0.002, f * vary(0.05), steel ? 0.335 : 0.067, 0.19 * truck);
    }
    if (bass) {
      mode(0, 179, 0.305, 1.31, 51);
      friction(0.004, 74, 460, 0.224, 0.73, 0.009);
      scatter(0.02, 0.18, 12, (t) => mode(t, range(232, 1100), 0.045, 0.16));
    } else if (breaks) {
      scatter(0, 0.31, 48, (t) => {
        friction(t, 490, 4600, 0.026, 0.49 - t);
        mode(t, range(330, 2260), range(0.027, 0.12), 0.35 - t);
      });
    } else if (truck) {
      scatter(0.008, 0.153, 14, (t) => friction(t, 1240, 6500, 0.009, (0.17 - t) * truck));
    } else friction(0.015, 182, 1430, 0.205, 0.19, 0.023);
    if (name === 'ropeCatch') mode(0.003, 311, 0.405, 0.45, 123);
    yield [name, finish(0.147)];
  }
  for (let i = 1; i <= 6; i++)
    for (const kind of ['Push', 'Scuff']) {
      const name = 'board' + kind + i;
      const { friction, mode, vary, scatter, finish } = take(name, 0.29);
      if (kind === 'Push') {
        mode(0.002, 193 * vary(), 0.115, 0.7, 83);
        friction(0, 114, 860, 0.066, 0.43);
      } else mode(0.01, 870 * vary(), 0.091, 0.14, 1360, 0.004);
      friction(0.01, 520, 4350, 0.184, 0.42, 0.042);
      scatter(0.005, 0.126, 35, (t) => friction(t, 940, 7200, 0.012, 0.17 * vary(0.5)));
      yield [name, finish()];
    }
  for (const [name, len, start, end] of [
    ['jump', 0.26, 320, 675],
    ['doubleJump', 0.31, 461, 1140],
    ['slideJump', 0.35, 165, 800],
    ['woosh', 0.28, 410, 183],
    ['woosh2', 0.42, 124, 490],
    ['woosh3', 0.49, 383, 117],
    ['spin1', 0.37, 236, 89],
    ['spin2', 0.41, 264, 119],
    ['spin3', 0.33, 330, 120],
    ['slide', 0.39, 366, 92],
    ['skateHalt', 0.28, 1220, 485],
    ['revert', 0.24, 715, 1095],
    ['wallKick', 0.29, 184, 442],
    ['dash', 0.51, 103, 689],
    ['dismount', 0.39, 272, 131],
    ['flip', 0.22, 771, 221],
    ['getUp', 0.32, 160, 409],
  ]) {
    const { mode, friction, scatter, vary, finish } = take(name, len);
    const skid = name === 'skateHalt' || name === 'revert',
      spin = name.startsWith('spin');
    if (end > start && !skid) mode(0.001, 192, 0.11, 0.41, 78);
    scatter(0, len * 0.87, 56, (t) => {
      const u = t / len,
        f = start * (end / start) ** u;
      const g = Math.sin(Math.PI * (u + 0.034)) ** 2;
      friction(t, f * 0.45, f * (skid ? 4 : 3.5), len * 0.23, g * 0.29, len * 0.047, 1.6);
      if (skid) mode(t, f * vary(0.061), 0.051, g * 0.16, f * 1.09, 0.004);
    });
    if (spin)
      for (const t of [0.004, 0.09, 0.19]) {
        friction(t, 360, 3760, 0.124, 0.38, 0.023);
        mode(t, 920 * vary(), 0.07, 0.17, 253);
      }
    if (name === 'flip') for (const t of [0.002, 0.082]) mode(t, 427, 0.067, 0.4, 304);
    yield [name, finish(0.127)];
  }
  // Tiny musical gestures for tactile pick-ups. Each belongs to the same A major 6/9 family.
  for (const [name, notes, beat] of [
    ['wumpa1', [880, 1108], 0.049],
    ['wumpa2', [1108, 1318], 0.046],
    ['wumpa3', [1318, 1760], 0.043],
    ['fruitSpun', [880, 659, 440], 0.057],
    ['maskGet', [330, 440, 659, 830], 0.072],
    ['maskLoss', [659, 392, 277, 165], 0.063],
    ['lifeGet', [554, 659, 880, 1108, 1318], 0.077],
    ['crystalGet', [440, 659, 880, 988, 1108, 1318, 1760], 0.088],
    ['checkpoint', [440, 554, 880], 0.069],
    ['gate', [220, 330, 440, 554, 659, 880], 0.09],
    ['portal', [220, 330, 554, 830], 0.046],
    ['bouncyBounce', [165, 330], 0.052],
    ['trampoline', [196, 392, 587], 0.064],
    ['pad', [330, 494, 659], 0.039],
    ['specialTrick', [110, 330, 440, 659, 880, 1318], 0.072],
  ]) {
    const bounce = ['bouncyBounce', 'trampoline'].includes(name);
    const length = name.startsWith('wumpa') ? 0.25 : 0.55;
    const { mode, friction, finish } = take(name, length + beat * notes.length);
    notes.forEach((freq, i) => {
      const t = i * beat;
      mode(t, freq * (bounce ? 0.42 : 0.96), length, 0.69, freq, 0.003);
      mode(t, freq * 2.005, length * 0.57, 0.19, freq * 2, 0.004);
      mode(t, freq * 3.02, 0.094, 0.12);
      friction(t, 680, 6400, 0.032, 0.094);
    });
    if (bounce) mode(0, 104, 0.39, 0.83, 286);
    yield [name, finish(0.128)];
  }
  for (const [name, len, amount] of [
    ['splash', 0.75, 117],
    ['swimExit', 0.53, 76],
    ['stroke1', 0.4, 38],
    ['stroke2', 0.41, 37],
  ]) {
    const { mode, friction, range, scatter, finish } = take(name, len);
    mode(0.001, 248, 0.196, 0.9, 67);
    friction(0.002, 86, 870, len * 0.67, 0.6, 0.025);
    friction(0.018, 460, 5600, len * 0.83, 0.277, 0.066);
    scatter(0, len * 0.87, amount, (t) => {
      const f = range(310, 2440);
      mode(t, f, range(0.009, 0.08), 0.26 * (1 - t / len), f * range(1.26, 2.32));
    });
    yield [name, finish(0.117)];
  }
  for (const name of ['truckGrind', 'ropeSlide', 'windRush', 'swimWake']) {
    const len = 2.72,
      { mode, friction, range, vary, scatter, finish } = take(name, len, true);
    const wind = name === 'windRush',
      rope = name === 'ropeSlide',
      water = name === 'swimWake';
    scatter(0, len, 96, (t) =>
      friction(
        t,
        wind ? 54 : rope ? 273 : water ? 120 : 530,
        wind ? 520 : rope ? 1850 : water ? 2160 : 6140,
        0.163,
        range(0.19, 0.31),
        0.06,
        1.1,
      ),
    );
    if (!wind)
      scatter(0, len, water ? 311 : 830, (t) => {
        const f = water
          ? range(390, 1530)
          : rope
            ? range(232, 689)
            : [640, 1238, 2260, 3790][Math.floor(range(0, 4))] * vary(0.04);
        mode(t, f, range(0.019, 0.095), range(0.043, 0.25), water ? f * 1.52 : f);
        friction(t, 570, 3500, 0.009, range(0.035, 0.18));
      });
    if (!wind && !water) scatter(0, len, 9, (t) => mode(t, rope ? 129 : 442, 0.18, 0.41));
    yield [name, finish(0.103), true];
  }
}

// Pitch-synchronous overlap/add. Grab neighbouring glottal pulses of a vowel from
// the authored Storm line, preserving its vocal tract while drawing new contours.
// No dialogue words or looped exclamations. The second vowel shapes the release.
export function* reactions(source) {
  function vowel(time, hz) {
    const period = Math.round(sampleRate / hz);
    let center = Math.round(time * sampleRate);
    const strongest = (i, r) => {
      let peak = i - r;
      for (let k = peak + 1; k <= i + r; k++) if (source[k] > source[peak]) peak = k;
      return peak;
    };
    center = strongest(center, Math.ceil(period / 2));
    const pulses = [center];
    for (let i = 1; i <= 4; i++) {
      pulses.unshift(strongest(pulses[0] - period, Math.round(period * 0.18)));
      pulses.push(strongest(pulses.at(-1) + period, Math.round(period * 0.18)));
    }
    return (data, at, phase, gain) => {
      const idx = ((phase % 16) + 16) % 16;
      const offset = pulses[Math.min(idx, 16 - idx)];
      for (let i = -period; i < period; i++)
        if (at + i >= 0 && at + i < data.length)
          data[at + i] += source[offset + i] * (0.5 + 0.5 * Math.cos((Math.PI * i) / period)) * gain;
    };
  }
  const ah = vowel(3.87, 209),
    ay = vowel(7.625, 233),
    oh = vowel(5.585, 215);
  const uh = vowel(5.305, 207),
    closed = vowel(4.455, 124),
    oo = vowel(4.965, 209);
  for (const [name, a, b, len, freq] of [
    ['grunt1', closed, uh, 0.257, [112, 188, 146, 107, 83]],
    ['grunt2', uh, closed, 0.311, [153, 236, 162, 127, 89]],
    ['grunt3', oh, closed, 0.236, [133, 191, 172, 103, 86]],
    ['yelp1', oh, ah, 0.492, [168, 263, 345, 318, 221, 146, 121]],
    ['yelp2', ay, oo, 0.535, [196, 346, 312, 278, 302, 143, 109]],
    ['yelp3', uh, ay, 0.47, [155, 287, 388, 307, 268, 201, 97]],
    ['death', oh, ah, 0.89, [166, 287, 394, 402, 362, 323, 256, 179, 132, 95]],
  ]) {
    const { friction, finish, vary } = take(name, len);
    friction(0, 510, 3610, 0.085, 0.035, 0.012);
    friction(len * 0.52, 220, 2680, 0.47 * len, 0.039, 0.21 * len);
    const data = finish(0.016),
      N = data.length;
    let peak = 0;
    for (let i = 0, j = 0; i < N; i++, j++) {
      const p = i / N,
        k = p * (freq.length - 1),
        l = Math.floor(k);
      const f = (freq[l] + (freq[l + 1] - freq[l]) * (k - l)) * vary(0.026);
      const voice = Math.min(1, p * 14, (1 - p) * 2.5) * (1 + 0.105 * Math.sin(38 * p)) * vary(0.09);
      const mix = Math.min(1, Math.max(0, (p - 0.23) * 2.1));
      a(data, i, j, voice * (1 - mix));
      b(data, i, j, voice * mix);
      i += Math.round(sampleRate / f) - 1;
    }
    for (let i = 0; i < N; i++) {
      data[i] = Math.tanh(data[i] * 1.94) * Math.min(1, (N - 1 - i) / 880, i / 110);
      peak = Math.max(peak, Math.abs(data[i]));
    }
    for (let i = 0; i < N; i++) data[i] *= 0.77 / peak;
    yield [name, data];
  }
}
