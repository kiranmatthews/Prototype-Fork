import * as THREE from 'three';

// The sheets the toon parks' surface shader reads (shopifyParkShaders.ts: grain, broad noise, stains, plywood) and a
// sheet of clouds for their sky, all made here in code. A park of our own takes no picture from the archive's files.
// Each sheet has the measure of the one it stands in for (mean, spread, size of its marks), because the shader's own
// numbers were chosen for those. The bytes are kept, so a level opened again makes nothing twice.

type Random = () => number;
type Bytes = Uint8Array<ArrayBuffer>;
/** A small seeded random (mulberry32): the same sheet every time. */
export const seeded = (seed: number): Random => () => {
  seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const byte = (v: number): number => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
const add = (into: Float32Array, from: Float32Array): Float32Array => { for (let i = 0; i < into.length; i++) into[i] += from[i]; return into; };
/** A field brought to the mean and spread asked for. */
function level(field: Float32Array, mean: number, spread: number): Float32Array {
  let sum = 0, square = 0;
  for (const v of field) { sum += v; square += v * v; }
  const m = sum / field.length, k = spread / Math.sqrt(Math.max(1e-12, square / field.length - m * m));
  for (let i = 0; i < field.length; i++) field[i] = mean + (field[i] - m) * k;
  return field;
}
/** Value noise on a lattice of nx by ny that closes on itself. */
function octave(w: number, h: number, nx: number, ny: number, spread: number, rand: Random): Float32Array {
  const grid = Float32Array.from({ length: nx * ny }, () => rand() * 2 - 1), out = new Float32Array(w * h);
  const axis = (size: number, n: number) => {
    const a = new Int32Array(size), b = new Int32Array(size), f = new Float32Array(size);
    for (let i = 0; i < size; i++) { const u = (i + .5) * n / size - .5, k = Math.floor(u), t = u - k; a[i] = (k + n) % n; b[i] = (k + 1) % n; f[i] = t * t * (3 - 2 * t); }
    return { a, b, f };
  };
  const X = axis(w, nx), Y = axis(h, ny);
  for (let y = 0, o = 0; y < h; y++) {
    const p = Y.a[y] * nx, q = Y.b[y] * nx, v = Y.f[y];
    for (let x = 0; x < w; x++, o++) {
      const i = X.a[x], j = X.b[x], u = X.f[x], top = grid[p + i] + (grid[p + j] - grid[p + i]) * u, foot = grid[q + i] + (grid[q + j] - grid[q + i]) * u;
      out[o] = top + (foot - top) * v;
    }
  }
  return level(out, 0, spread);
}
/** Gradient noise on a lattice of n by n that closes on itself: rounder than value noise, for blobs. */
function blobs(size: number, n: number, spread: number, rand: Random): Float32Array {
  const gx = new Float32Array(n * n), gy = new Float32Array(n * n), out = new Float32Array(size * size);
  for (let i = 0; i < n * n; i++) { const a = rand() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0, o = 0; y < size; y++) {
    const v = (y + .5) * n / size, j = Math.floor(v), fy = v - j, sy = ease(fy), j1 = (j + 1) % n;
    for (let x = 0; x < size; x++, o++) {
      const u = (x + .5) * n / size, i = Math.floor(u), fx = u - i, sx = ease(fx), i1 = (i + 1) % n, a = j * n + i, b = j * n + i1, c = j1 * n + i, d = j1 * n + i1;
      const p = gx[a] * fx + gy[a] * fy, q = gx[b] * (fx - 1) + gy[b] * fy, r = gx[c] * fx + gy[c] * (fy - 1), t = gx[d] * (fx - 1) + gy[d] * (fy - 1);
      const top = p + (q - p) * sx, foot = r + (t - r) * sx; out[o] = top + (foot - top) * sy;
    }
  }
  return level(out, 0, spread);
}

/** Concrete's grain (one channel, 4.5 of the look's metres to a tile): mean .5668, spread .030, most of it in the finest
 * three octaves over a faint mottling, and pits: one point in a hundred clearly darker. */
function concrete(size = 1024): Bytes {
  const rand = seeded(11), field = new Float32Array(size * size);
  for (const [cells, spread] of [[5, .0045], [12, .0075], [26, .0085], [64, .0095], [150, .011], [340, .0145]]) add(field, octave(size, size, cells, cells, spread, rand));
  for (let i = 0; i < field.length; i++) field[i] += (rand() - .5) * .046;
  for (let k = 0; k < size * size / 340; k++) {
    const x = rand() * size | 0, y = rand() * size | 0, deep = .04 + rand() * rand() * .2, r = rand() < .8 ? 0 : 1;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) field[((y + b + size) % size) * size + (x + a + size) % size] -= deep * (a || b ? .45 : 1);
  }
  return Uint8Array.from(level(field, .5668, .030), byte);
}
/** Broad noise (red, green, blue; mean .5): red and blue blobs six or so to a tile (spread .16), green cloudier and finer (.10). */
function noise(size = 256): Bytes {
  const rand = seeded(23), blob = () => level(add(add(blobs(size, 3, .07, rand), blobs(size, 8, .14, rand)), blobs(size, 17, .025, rand)), .5, .16);
  const r = blob(), b = blob(), g = new Float32Array(size * size), data = new Uint8Array(size * size * 4);
  for (const [n, s] of [[3, .04], [8, .07], [16, .045], [32, .022], [64, .009]]) add(g, blobs(size, n, s, rand));
  level(g, .5, .10);
  for (let i = 0; i < size * size; i++) data.set([byte(r[i]), byte(g[i]), byte(b[i]), 255], i * 4);
  return data;
}
/** Spots on the ground (red and green; nothing almost everywhere): red small ones, 51 to a tile of 5.6 m and 2 to 12 cm
 * across; green large ones, 16 to a tile of 18.9 m and up to 46 cm. Each a lopsided soft ellipse of its own strength. */
function stains(size = 1024): Bytes {
  const rand = seeded(37), data = new Uint8Array(size * size * 2);
  for (const [channel, count, metres, least, most] of [[0, 51, 5.6, .02, .125], [1, 16, 18.9, .04, .46]]) for (let k = 0; k < count; k++) {
    const r = (least + (most - least) * rand() ** 1.6) / 2 / metres * size, squash = .55 + rand() * .45, turn = rand() * Math.PI, cx = rand() * size, cy = rand() * size, strength = .25 + rand() * .42;
    const lobes = [rand() * 6.28, rand() * 6.28, rand() * 6.28], c = Math.cos(turn), s = Math.sin(turn), reach = Math.ceil(r * 1.6 + 2);
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
      const u = (x * c + y * s) / r, v = (y * c - x * s) / (r * squash), a = Math.atan2(v, u);
      const edge = 1 + .16 * Math.sin(a * 2 + lobes[0]) + .1 * Math.sin(a * 3 + lobes[1]) + .06 * Math.sin(a * 5 + lobes[2]);
      const cover = Math.min(1, Math.max(0, (edge - Math.hypot(u, v)) * r / 1.6 + .5));
      if (cover > 0) { const at = (((cy + y | 0) + size) % size * size + ((cx + x | 0) + size) % size) * 2 + channel; data[at] = Math.max(data[at], byte(cover * strength)); }
    }
  }
  return data;
}
/** Plywood's grain (one channel, one sheet of 2.44 by 1.22 m): mean .5, spread .064: thin dark rings with a pale one beside
 * each, drawn out along the sheet. */
function plywood(w = 1024, h = 512): Bytes {
  const rand = seeded(51), hill = add(add(octave(w, h, 3, 5, .55, rand), octave(w, h, 7, 11, .14, rand)), octave(w, h, 16, 24, .025, rand)), tone = octave(w, h, 6, 2, .03, rand), field = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    // (nine rings down the sheet besides those the hills make: the sheet still closes on itself)
    const rings = hill[i] * 6 + y / h * 9, f = rings - Math.floor(rings), right = hill[y * w + (x + 1) % w], below = hill[((y + 1) % h) * w + x];
    const slope = Math.max(Math.hypot((right - hill[i]) * 6, (below - hill[i]) * 6 + 9 / h), .004), d = (f - .5) / slope / 1.5;
    field[i] = tone[i] - .19 * Math.exp(-(d * d)) + .085 * Math.exp(-((d - 4.2) ** 2) * .16);
  }
  return Uint8Array.from(level(field, .5, .064), byte);
}

function sheet(data: Bytes, w: number, h: number, format: THREE.PixelFormat): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, w, h, format, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8; texture.generateMipmaps = true; texture.colorSpace = THREE.NoColorSpace; texture.unpackAlignment = 1; texture.needsUpdate = true;
  return texture;
}
let kept: { concrete: Bytes; noise: Bytes; stains: Bytes; plywood: Bytes } | null = null;
export interface ToonSheets { concrete: THREE.DataTexture; noise: THREE.DataTexture; stains: THREE.DataTexture; plywood: THREE.DataTexture }
/** The four sheets, as textures of the caller's own to dispose of. */
export function toonSheets(): ToonSheets {
  kept ??= { concrete: concrete(), noise: noise(), stains: stains(), plywood: plywood() };
  return { concrete: sheet(kept.concrete, 1024, 1024, THREE.RedFormat), noise: sheet(kept.noise, 256, 256, THREE.RGBAFormat),
    stains: sheet(kept.stains, 1024, 1024, THREE.RGFormat), plywood: sheet(kept.plywood, 1024, 512, THREE.RedFormat) };
}

/** Six toon clouds, three across and two down, straight alpha, for the parks' sky (shopifyParkSky.ts): each a heap of lobes
 * on a flat, pointed foot in three flat tones, lit from the right. Null where nothing can be painted. */
export function cloudSheet(tones: readonly [string, string, string] = ['#faf8f5', '#cbdfec', '#b1cde0'], seed = 9, cell = 384): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas'); canvas.width = cell * 3; canvas.height = cell * 2;
  const sky = canvas.getContext('2d'), rand = seeded(seed);
  if (!sky) return null;
  // (how wide and how tall a heap is, in cells; where its crown stands; how many wisps beside it)
  const shapes: readonly (readonly [number, number, number, number])[] = [[.84, .30, -.10, 2], [.92, .70, .08, 0], [.80, .42, -.12, 1], [.84, .33, .12, 2], [.88, .52, .05, 1], [.92, .27, -.2, 0]];
  shapes.forEach(([wide, tall, crown, wisps], k) => {
    const layer = document.createElement('canvas'); layer.width = layer.height = cell; const d = layer.getContext('2d')!;
    const foot = cell * .86, half = wide * cell / 2, mid = cell / 2, lobes: [number, number, number, number, number][] = [], levels = Math.round(3 + tall * 9);
    for (let l = 0; l <= levels; l++) {
      const up = l / levels, reach = half * (.86 - .62 * up ** .8), n = Math.max(3, Math.round(9 - 6 * up));
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) * 2 - 1 + (rand() - .5) * .3, r = cell * (.036 + .034 * rand()) * (1.25 - .35 * Math.abs(t)) * (1 + .35 * tall);
        // (none may reach the edge of its card, where it would be cut off straight)
        lobes.push([Math.min(cell - r - 4, Math.max(r + 4, mid + t * reach + crown * up * half)), foot - r * .5 - up * tall * cell * .92 * (1 - .22 * t * t), r, t, up]);
      }
    }
    const heap = (tone: string, dx: number, dy: number, shrink: number, keep: (t: number, up: number) => boolean) => {
      d.fillStyle = tone; for (const [x, y, r, t, up] of lobes) if (keep(t, up)) { d.beginPath(); d.arc(x + dx * r, y + dy * r, r * shrink, 0, 7); d.fill(); }
    };
    heap(tones[2], 0, 0, 1, () => true);
    // the foot: a lens drawn out to points
    d.beginPath(); d.moveTo(mid - cell * .47, foot); d.quadraticCurveTo(mid, foot - cell * .057, mid + cell * .47, foot); d.quadraticCurveTo(mid, foot + cell * .044, mid - cell * .47, foot); d.fill();
    d.globalCompositeOperation = 'source-atop';
    heap(tones[1], .12, -.22, .95, (t, up) => t > -.75 - .5 * up || rand() < .5);
    heap(tones[0], .22, -.30, .92, (t, up) => t * .8 + up * .7 > -.02 + (rand() - .5) * .3 && up > .1);
    heap(tones[0], .14, -.26, .86, (t, up) => t < -.45 && up < .4 && up > .05);
    d.globalCompositeOperation = 'destination-out'; d.fillStyle = '#000'; d.beginPath(); d.moveTo(0, foot); d.quadraticCurveTo(mid, foot + cell * .044, cell, foot); d.lineTo(cell, cell); d.lineTo(0, cell); d.fill();
    d.globalCompositeOperation = 'source-over';
    for (let i = 0; i < wisps; i++) {
      const x = mid + (i ? 1 : -1) * cell * (.30 + .1 * rand()), y = foot - cell * (.30 + .2 * rand()), w = cell * (.045 + .04 * rand());
      d.fillStyle = tones[0]; for (const [a, r] of [[-.25, .3], [.2, .2]]) { d.beginPath(); d.arc(x + a * w, y, r * w, Math.PI, 0); d.fill(); }
      d.fillStyle = tones[1]; d.beginPath(); d.moveTo(x - w, y); d.quadraticCurveTo(x, y - w * .25, x + w, y); d.quadraticCurveTo(x, y + w * .3, x - w, y); d.fill();
    }
    sky.drawImage(layer, (k % 3) * cell, (k / 3 | 0) * cell);
  });
  // (what is clear is white, a two hundred and fifty-fifth of it: black there would draw a dark hair round every cloud)
  sky.globalCompositeOperation = 'destination-over'; sky.fillStyle = 'rgba(255, 255, 255, .0039)'; sky.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}
