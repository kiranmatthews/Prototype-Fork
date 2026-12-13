// Reads the park BoneMan rides in the archived Shopify skate build, and packs
// it for the main game: every collider he can touch there, its rails and
// copings, the sea and where a rider starts.
//
// The archive builds these at run time from its level model, so they are read
// from the running page, exactly as the adapter (src/shopifySkate/native.ts)
// reads them each visit. Static model solids omitted from that list are packed alongside it.
//
//   node tools/extract-shopify-park.mjs http://127.0.0.1:4173/Prototype-Fork/ [map]
//
// Writes public/shopify-park/<map>.park.gz. Rebuild when the archive under
// public/skate or the dry park selection in src/shopifyAtlantis.ts changes.
import {mkdir, writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {parkModelSolids, readParkGeometry} from './park-model-solids.mjs';
import {prepareAtlantis} from '../src/shopifyAtlantis.ts';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv[2] || 'http://127.0.0.1:4173/Prototype-Fork/').replace(/\/?$/, '/');
const wanted = process.argv[3] || 'beach';
const launch = {headless: true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']};

const joined = (parts, Type, count) => { const all = new Type(count); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };
// Corners: the three axes apart, every number as its step from the one before (as the 32 bits it is stored
// in), and the four bytes of every step apart. Neighbouring corners share most of their bits, so the steps
// are mostly zeros.
const packCorners = floats => {
  const words = new Uint32Array(floats.buffer, floats.byteOffset, floats.length), count = words.length;
  const apart = new Uint32Array(count);
  let at = 0;
  for (let axis = 0; axis < 3; axis++) for (let i = axis; i < count; i += 3) apart[at++] = words[i];
  const out = Buffer.alloc(count * 4);
  for (let i = 0, previous = 0; i < count; i++) {
    const step = (apart[i] - previous) >>> 0; previous = apart[i];
    out[i] = step & 255; out[count + i] = step >>> 8 & 255; out[2 * count + i] = step >>> 16 & 255; out[3 * count + i] = step >>> 24;
  }
  return out;
};
// Faces: every index as its step from the one before (down as odd numbers, up as even), in as few bytes as
// it needs, seven bits to a byte.
const packFaces = indices => {
  const out = [];
  for (let i = 0, previous = 0; i < indices.length; i++) {
    const step = indices[i] - previous; previous = indices[i];
    let code = step < 0 ? -step * 2 - 1 : step * 2;
    while (code >= 128) { out.push(code % 128 + 128); code = Math.floor(code / 128); }
    out.push(code);
  }
  return Buffer.from(out);
};

const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage({viewport: {width: 640, height: 360}, deviceScaleFactor: 1, serviceWorkers: 'block'});
  page.on('pageerror', error => console.warn('page error:', error.message));
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  await page.goto(base + 'skate/?webgl=true&level=' + encodeURIComponent(wanted), {waitUntil: 'domcontentloaded', timeout: 120000});
  // The adapter's panel arrives once the archive has run its first steps: its host is then ready to read.
  await page.waitForFunction(() => window.shopifyBoneMan?.diagnostics.ready && window.sim?.stepCount > 240, null, {timeout: 600000, polling: 250});
  const park = await page.evaluate(() => {
    const host = window.shopifyBoneMan.host, sim = window.sim;
    const pack = array => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    };
    const point = p => [p.x, p.y, p.z];
    const colliders = [];
    const mask = sim.world.groups;
    sim.world.world.forEachCollider(collider => {
      // The same colliders the adapter imports: all that Shopify's own rider would touch.
      if (collider.parent()?.handle === sim.rb.handle || collider.isSensor()) return;
      const groups = collider.collisionGroups();
      if (!((groups >>> 16) & (mask & 65535)) || !((mask >>> 16) & (groups & 65535))) return;
      const meta = collider.userData ?? {}, shape = collider.shape, at = collider.translation(), turn = collider.rotation();
      const entry = {name: meta.boneManName || `Shopify collider ${collider.handle}`, mirrored: meta.boneManMirrored === true,
        ramp: Boolean(meta.boneManRamp), moving: Boolean(collider.parent() && !collider.parent().isFixed()),
        position: point(at), rotation: [turn.x, turn.y, turn.z, turn.w]};
      if (shape.vertices?.length) {
        entry.vertices = pack(Float32Array.from(shape.vertices));
        if (shape.indices?.length) entry.indices = pack(Uint32Array.from(shape.indices));
      } else if (shape.halfExtents) entry.halfExtents = point(shape.halfExtents);
      else if (shape.radius) { entry.radius = shape.radius; if (shape.halfHeight) entry.halfHeight = shape.halfHeight; }
      else return;
      colliders.push(entry);
    });
    const line = source => ({name: source.name || '', loop: source.isLoop === true, moving: Boolean(source.step), rope: source.isRope === true,
      points: source.waypoints.flatMap(point), ...(source.rights?.length ? {rights: source.rights.flatMap(point)} : {})});
    // The archive keeps its water as boxes on the map, each with a height, and answers with the highest over a
    // point. They are found again here from its answers: every line across the map on which the answer changes,
    // to a tenth of a millimetre, and then the answer inside each cell those lines make.
    const water = [];
    // Atlantis is a dry park in BoneMan. Its seabed is ordinary rideable ground.
    if (host.level() === 'beach' && host.sea) {
      const span = {min: [Infinity, Infinity], max: [-Infinity, -Infinity]};
      sim.world.world.forEachCollider(collider => {
        const at = collider.translation();
        span.min[0] = Math.min(span.min[0], at.x); span.max[0] = Math.max(span.max[0], at.x);
        span.min[1] = Math.min(span.min[1], at.z); span.max[1] = Math.max(span.max[1], at.z);
      });
      // (the archive's rails run the other way up in z from its colliders: the box is taken wide enough for either)
      const reach = Math.max(Math.abs(span.min[1]), Math.abs(span.max[1]));
      const x0 = Math.floor(span.min[0]) - 2000, x1 = Math.ceil(span.max[0]) + 2000, z0 = -Math.ceil(reach) - 2000, z1 = Math.ceil(reach) + 2000;
      const read = (x, z) => { const y = host.sea(x, z); return typeof y === 'number' && Number.isFinite(y) ? y : null; };
      const edge = (at, a, b, across) => {
        const va = across ? read(a, at) : read(at, a);
        for (let i = 0; i < 40 && b - a > 5e-5; i++) {
          const mid = (a + b) / 2;
          if ((across ? read(mid, at) : read(at, mid)) === va) a = mid; else b = mid;
        }
        return Math.round(((a + b) / 2) * 1e4) / 1e4;
      };
      const xs = new Set([x0, x1]), zs = new Set([z0, z1]), step = 2, fine = .25;
      // Coarse lines find every box wider than the step; the ground the park stands on is then gone over finely.
      const sweep = (from, to, by, lines, across) => {
        for (const line of lines) {
          let before = across ? read(from, line) : read(line, from);
          for (let v = from + by; v <= to; v += by) {
            const now = across ? read(v, line) : read(line, v);
            if (now !== before) (across ? xs : zs).add(edge(line, v - by, v, across));
            before = now;
          }
        }
      };
      const lines = (from, to, by) => { const list = []; for (let v = from; v <= to; v += by) list.push(v + by * .37); return list; };
      sweep(x0, x1, step, lines(z0, z1, step), true);
      sweep(z0, z1, step, lines(x0, x1, step), false);
      const nearX0 = Math.floor(span.min[0]) - 60, nearX1 = Math.ceil(span.max[0]) + 60, nearZ = Math.ceil(reach) + 60;
      sweep(nearX0, nearX1, fine, lines(-nearZ, nearZ, fine), true);
      sweep(-nearZ, nearZ, fine, lines(nearX0, nearX1, fine), false);
      const sx = [...xs].sort((a, b) => a - b), sz = [...zs].sort((a, b) => a - b);
      // One box to each run of cells along x with one answer, joined to the like run in the next row.
      const open = new Map();
      for (let k = 0; k + 1 < sz.length; k++) {
        const z = (sz[k] + sz[k + 1]) / 2, row = new Map();
        for (let i = 0; i + 1 < sx.length;) {
          const y = read((sx[i] + sx[i + 1]) / 2, z);
          let j = i + 1;
          while (j + 1 < sx.length && read((sx[j] + sx[j + 1]) / 2, z) === y) j++;
          if (y !== null) {
            const key = `${sx[i]},${sx[j]},${y}`, above = open.get(key);
            if (above && above.maxZ === sz[k]) { above.maxZ = sz[k + 1]; row.set(key, above); }
            else { const box = {minX: sx[i], maxX: sx[j], minZ: sz[k], maxZ: sz[k + 1], y}; water.push(box); row.set(key, box); }
          }
          i = j;
        }
        open.clear(); for (const [key, box] of row) open.set(key, box);
      }
      // (a sheet that runs to the edge of what was read runs on: the sea has no shore out there)
      for (const box of water) {
        if (box.minX === x0) box.minX = -1e9; if (box.maxX === x1) box.maxX = 1e9;
        if (box.minZ === z0) box.minZ = -1e9; if (box.maxZ === z1) box.maxZ = 1e9;
      }
    }
    return {map: host.level(), bodyOffset: host.bodyOffset, fixedStep: host.fixedStep,
      marker: sim.marker ? {foot: point(sim.marker.foot), forward: point(sim.marker.forward)} : null,
      colliders, rails: host.rails().map(line), copings: host.copings().map(line), water};
  });
  if (park.map !== wanted) throw new Error(`The archive opened on "${park.map}", not "${wanted}"`);

  if (park.map === 'atlantis') {
    // The archive keeps both parks live, with Atlantis translated 2 km west of
    // the beach. Its collider vertices are model-local, its lines and start are not.
    const origin = park.colliders.find(c => c.name === 'atlantis')?.position[0];
    if (origin !== -2000 || !park.marker) throw new Error('Missing Atlantis origin or start');
    const model = await readParkGeometry(park.map);
    prepareAtlantis(model);
    // One collider per rideable primitive. A rock and its coral share the same
    // node name but have different face counts.
    const pieces = new Set();
    for (const node of model.scene.children) node.traverse(mesh => {
      if (mesh.geometry?.userData.rideable) pieces.add(node.userData.name + ':' + mesh.geometry.index.count);
    });
    park.colliders = park.colliders.filter(c => c.position[0] === origin && c.indices &&
      pieces.delete(c.name + ':' + Buffer.byteLength(c.indices, 'base64') / Uint32Array.BYTES_PER_ELEMENT));
    if (pieces.size) throw new Error('Missing Atlantis colliders: ' + [...pieces].join(', '));
    for (const collider of park.colliders) collider.position[0] -= origin;
    for (const key of ['rails', 'copings']) {
      park[key] = park[key].filter(line => line.points[0] < origin / 2);
      for (const {points} of park[key]) for (let i = 0; i < points.length; i += 3) points[i] -= origin;
    }
    park.marker.foot[0] -= origin;
  } else {
    park.modelSolids = await parkModelSolids(park.map);
  }

  // One file: a JSON header, then every collider's corners (32-bit floats) and faces (32-bit indices),
  // each packed so the file is about half the size and unpacks to the same numbers
  // (src/shopifyParkCollision.ts, `unpackCorners` and `unpackFaces`).
  const floats = [], indices = [];
  let floatCount = 0, indexCount = 0;
  const unpack = (text, Type) => { const bytes = Buffer.from(text, 'base64'); return new Type(bytes.buffer, bytes.byteOffset, bytes.byteLength / Type.BYTES_PER_ELEMENT); };
  for (const collider of park.colliders) {
    if (collider.vertices) {
      const data = unpack(collider.vertices, Float32Array);
      collider.vertices = [floatCount, data.length]; floats.push(data); floatCount += data.length;
    }
    if (collider.indices) {
      const data = unpack(collider.indices, Uint32Array);
      collider.indices = [indexCount, data.length]; indices.push(data); indexCount += data.length;
    }
  }
  const round = value => Math.round(value * 1e5) / 1e5;
  for (const line of [...park.rails, ...park.copings]) { line.points = line.points.map(round); if (line.rights) line.rights = line.rights.map(round); }
  const corners = packCorners(joined(floats, Float32Array, floatCount)), faces = packFaces(joined(indices, Uint32Array, indexCount));
  const header = Buffer.from(JSON.stringify({version: 2, ...park, floats: floatCount, indices: indexCount, indexBytes: faces.length}));
  const padded = Math.ceil(header.length / 4) * 4;
  const out = Buffer.alloc(8 + padded + corners.length + faces.length);
  out.write('BMPK', 0, 'latin1'); out.writeUInt32LE(padded, 4); header.copy(out, 8); out.fill(32, 8 + header.length, 8 + padded);
  corners.copy(out, 8 + padded); faces.copy(out, 8 + padded + corners.length);
  const packed = gzipSync(out, {level: 9});
  const folder = new URL('../public/shopify-park/', import.meta.url);
  await mkdir(folder, {recursive: true});
  await writeFile(new URL(`${wanted}.park.gz`, folder), packed);
  const moving = park.colliders.filter(collider => collider.moving).length;
  console.log(`${wanted}: ${park.colliders.length} colliders (${moving} moving), ${indexCount / 3} faces, ${park.rails.length} rails, ${park.copings.length} copings, ` +
    `${park.water.length} sheets of water (${[...new Set(park.water.map(sheet => sheet.y))].join(', ')}); ${out.length} bytes, ${packed.length} packed`);
  console.log('moving: ' + park.colliders.filter(collider => collider.moving).map(collider => collider.name).join(', '));
  console.log('rails that move: ' + [...park.rails, ...park.copings].filter(line => line.moving).map(line => `${line.name || '(unnamed)'}${line.rope ? ' (rope)' : ''}`).join(', '));
  console.log('water: ' + JSON.stringify(park.water));
  console.log('start: ' + JSON.stringify(park.marker));
} finally { await browser.close(); }
