// The release of decoded model pictures after their upload (src/decodedImageRelease.ts),
// against Three's real Texture and a page made of deterministic stand-ins.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import * as THREE from 'three';

// The module leans on three things Three does. A Three upgrade that changes
// one of them must fail here, not quietly stop releasing memory.
const three = file => readFile(new URL(`../node_modules/three/${file}`, import.meta.url), 'utf8');
const textureSource = await three('src/textures/Texture.js');
assert.ok(textureSource.includes('this.onUpdate = null;'), 'Three no longer assigns onUpdate in the Texture constructor');
assert.ok(textureSource.indexOf('this.source = new Source( image );') > 0 &&
  textureSource.indexOf('this.source = new Source( image );') < textureSource.indexOf('this.onUpdate = null;'),
  'Three no longer gives a texture its picture before it assigns onUpdate');
assert.ok(textureSource.includes('set image( value = null )'), 'Three no longer takes a later picture through the image setter');
assert.equal((await three('src/renderers/webgl/WebGLTextures.js')).split('if ( texture.onUpdate ) texture.onUpdate( texture );').length, 3,
  'Three no longer reports each upload through texture.onUpdate');
const bitmapLoader = await three('src/loaders/ImageBitmapLoader.js');
assert.ok(bitmapLoader.includes("this.options = { premultiplyAlpha: 'none' };") && bitmapLoader.includes("{ colorSpaceConversion: 'none' }"),
  'GLTFLoader no longer decodes with straight alpha and no colour conversion');

// ---- the page ----
class Bitmap {
  constructor(width, height) { this.width = width; this.height = height; this.closes = 0; }
  close() { this.closes++; this.width = this.height = 0; }
}
const addresses = new Map(), revoked = [], images = [];
class Image {
  constructor() { images.push(this); this.naturalWidth = this.naturalHeight = 0; this.onload = this.onerror = null; }
  set src(address) { this.address = address; }
  /** The browser finishing this element's load, as its own later task. */
  load(size = addresses.get(this.address)?.pixels) {
    assert.ok(!revoked.includes(this.address), 'the file was let go before its <img> had loaded');
    [this.naturalWidth, this.naturalHeight] = size; this.onload?.();
  }
  fail() { this.onerror?.(); }
}
let decodes = 0;
const host = {
  Blob, Image,
  URL: {
    createObjectURL(file) { const address = `blob:test/${addresses.size}`; addresses.set(address, file); return address; },
    revokeObjectURL(address) { revoked.push(address); },
  },
  createImageBitmap(file, ...rest) {
    assert.equal(this, host, 'the browser refuses a decode called on anything but the window');
    decodes++;
    if (file?.broken) return Promise.reject(new Error('undecodable'));
    return Promise.resolve(new Bitmap(...(file.pixels ?? [8, 8])));
  },
};
const picture = (width, height) => Object.assign(new Blob(['x']), { pixels: [width, height] });
const MODEL = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; // GLTFLoader's
/** What WebGLTextures.uploadTexture does once a texture's picture is on the chip. */
const upload = texture => { if (texture.onUpdate) texture.onUpdate(texture); };

const server = await createServer({ logLevel: 'silent', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { installDecodedImageRelease, decodedImageDiagnostics, standsInForDecodedImage } = await server.ssrLoadModule('/src/decodedImageRelease.ts');
  assert.deepEqual(decodedImageDiagnostics(), { tracked: 0, released: 0, releasedBytes: 0, kept: 0, pending: 0, redecoded: 0 },
    'nothing is installed outside a page');

  // A texture made before the watch keeps Three's own property and is left alone.
  const early = new THREE.Texture();
  assert.equal(Object.hasOwn(early, 'onUpdate'), true);

  const nativeDecode = host.createImageBitmap;
  const diagnostics = installDecodedImageRelease(host);
  const wrapped = host.createImageBitmap;
  assert.notEqual(wrapped, nativeDecode);
  installDecodedImageRelease(host);
  assert.equal(host.createImageBitmap, wrapped, 'a second installation wraps nothing twice');
  assert.equal(early.onUpdate, null, 'an earlier texture is unwatched');

  // Three's constructor assignment lands on the watch, for every kind of texture.
  for (const texture of [new THREE.Texture(), new THREE.CanvasTexture({ width: 1, height: 1 }), new THREE.DataTexture(new Uint8Array(4), 1, 1),
    new THREE.CubeTexture(), new THREE.Texture().clone()]) {
    assert.equal(typeof texture.onUpdate, 'function');
    assert.equal(Object.hasOwn(texture, 'onUpdate'), false);
    upload(texture); // nothing to release, and nothing thrown
  }
  assert.equal(images.length, 0);

  // ---- a model's picture: decoded, uploaded, replaced, closed ----
  const file = picture(1024, 512);
  const decoded = await host.createImageBitmap(file, MODEL);
  assert.equal(diagnostics().tracked, 1);
  const texture = new THREE.Texture(decoded); texture.flipY = false; texture.needsUpdate = true; // as GLTFLoader leaves it
  const sibling = texture.clone(); // a second glTF texture of the same image shares the source
  assert.equal(sibling.source, texture.source);
  assert.equal(images.length, 0, 'nothing happens before the upload');
  upload(texture);
  assert.equal(images.length, 1);
  assert.deepEqual([diagnostics().pending, decoded.closes, texture.image], [1, 0, decoded], 'the decoded copy stays until its replacement has loaded');
  assert.equal(standsInForDecodedImage(images[0]), false, 'a replacement counts once it is the texture\'s picture');
  upload(sibling); upload(texture);
  assert.equal(images.length, 1, 'one replacement for a source, however many textures upload it');
  images[0].load();
  assert.equal(texture.image, images[0]); assert.equal(sibling.image, images[0]);
  assert.deepEqual([images[0].naturalWidth, images[0].naturalHeight], [1024, 512], 'the replacement reports the picture\'s size');
  assert.equal(decoded.closes, 1);
  assert.equal(decoded.complete, false, 'Three skips a stray upload of the closed copy instead of throwing');
  // Tests tell a replacement from any other loader's blob-addressed <img> by asking.
  assert.deepEqual([images[0], new Image(), decoded, null, 'blob:test/0'].map(standsInForDecodedImage), [true, false, false, false, false]);
  images.pop();
  assert.deepEqual(revoked, ['blob:test/0']);
  assert.deepEqual([images[0].onload, images[0].onerror], [null, null]);
  assert.deepEqual(diagnostics(), { tracked: 1, released: 1, releasedBytes: 1024 * 512 * 4, kept: 0, pending: 0, redecoded: 0 });
  // A graphics reset, or a clone with its own sampling, uploads from the replacement.
  upload(texture); upload(sibling.clone());
  assert.equal(images.length, 1); assert.equal(decoded.closes, 1);
  assert.equal(diagnostics().redecoded, 2);

  // ---- decodes an <img> would not reproduce are never tracked ----
  for (const rest of [[], [undefined], [{}], [{ premultiplyAlpha: 'none' }], [{ colorSpaceConversion: 'none' }],
    [{ ...MODEL, imageOrientation: 'flipY' }], [{ ...MODEL, resizeWidth: 64 }], [{ ...MODEL, resizeHeight: 64 }],
    [{ ...MODEL, premultiplyAlpha: 'premultiply' }], [0, 0, 4, 4, MODEL], [0, 0, 4, 4]]) {
    const other = await host.createImageBitmap(picture(64, 64), ...rest), map = new THREE.Texture(other);
    upload(map);
    assert.equal(map.image, other, JSON.stringify(rest));
  }
  const canvasDecode = await host.createImageBitmap({ pixels: [32, 32] }, MODEL); // not a file: nothing to rebuild it from
  upload(new THREE.Texture(canvasDecode));
  await assert.rejects(host.createImageBitmap(Object.assign(picture(4, 4), { broken: true }), MODEL), /undecodable/);
  assert.equal(images.length, 1); assert.equal(diagnostics().tracked, 1);
  assert.equal((await host.createImageBitmap(picture(64, 64), { ...MODEL, imageOrientation: 'from-image' })).width, 64);
  assert.equal(diagnostics().tracked, 2, 'the default orientation, spelled out, is the same decode');

  // ---- a texture an <img> would upload differently keeps its decoded copy ----
  for (const flag of ['flipY', 'premultiplyAlpha']) {
    const kept = await host.createImageBitmap(picture(256, 256), MODEL), map = new THREE.Texture(kept);
    map.flipY = false; map[flag] = true;
    const before = diagnostics().kept;
    upload(map); images.at(-1).load();
    assert.equal(map.image, kept, flag); assert.equal(kept.closes, 0, flag);
    assert.equal(diagnostics().kept, before + 1, flag);
    upload(map); assert.equal(diagnostics().redecoded, 2, flag);
  }
  // ...also when the flagged texture is a later sibling of the one that uploaded first.
  {
    const kept = await host.createImageBitmap(picture(256, 256), MODEL), map = new THREE.Texture(kept); map.flipY = false;
    const flipped = map.clone(); flipped.flipY = true;
    upload(map); upload(flipped); images.at(-1).load();
    assert.equal(map.image, kept); assert.equal(kept.closes, 0);
  }

  // ---- one decoded picture under two texture sources is shared: it stays open ----
  // Closing it for the first to upload would leave the other nothing to send.
  const sharedCases = {
    'a second texture built from it, before any upload': async decoded => {
      const a = new THREE.Texture(decoded), b = new THREE.Texture(decoded); a.flipY = b.flipY = false;
      assert.notEqual(a.source, b.source);
      upload(a); images.at(-1).load();
      return [a, b];
    },
    'a second texture built from it while the replacement loads': async decoded => {
      const a = new THREE.Texture(decoded); a.flipY = false;
      upload(a);
      const b = new THREE.Texture(decoded); b.flipY = false;
      images.at(-1).load();
      return [a, b];
    },
    'a texture handed it afterwards, before any upload': async decoded => {
      const a = new THREE.Texture(decoded), b = new THREE.Texture(); a.flipY = b.flipY = false;
      b.image = decoded;
      upload(b); images.at(-1).load();
      return [a, b];
    },
    'a texture handed it while the replacement loads': async decoded => {
      const a = new THREE.Texture(decoded), b = new THREE.Texture(); a.flipY = b.flipY = false;
      upload(a);
      b.image = decoded;
      images.at(-1).load();
      return [a, b];
    },
    'a second source that only shows itself by uploading': async decoded => {
      const a = new THREE.Texture(decoded), b = new THREE.Texture(); a.flipY = b.flipY = false;
      b.source = new THREE.Source(decoded);
      upload(a); upload(b); images.at(-1).load();
      return [a, b];
    },
  };
  for (const [name, share] of Object.entries(sharedCases)) {
    const shared = await host.createImageBitmap(picture(128, 128), MODEL), before = diagnostics();
    const [a, b] = await share(shared);
    assert.equal(shared.closes, 0, name); assert.equal(a.image, shared, name); assert.equal(b.image, shared, name);
    assert.deepEqual(diagnostics(), { ...before, kept: before.kept + 1 }, name);
    upload(a); upload(b); // later uploads find it open, and ask for nothing more
    assert.deepEqual(diagnostics(), { ...before, kept: before.kept + 1 }, name);
  }
  // A clone shares its texture's source: that is one holder, and it is released.
  {
    const lone = await host.createImageBitmap(picture(128, 128), MODEL), map = new THREE.Texture(lone); map.flipY = false;
    const copy = map.clone(); copy.onUpdate = null; copy.image = map.image;
    upload(copy); images.at(-1).load();
    assert.equal(lone.closes, 1); assert.equal(map.image, images.at(-1));
  }

  // ---- the level left while the replacement was loading ----
  {
    const gone = await host.createImageBitmap(picture(128, 128), MODEL), map = new THREE.Texture(gone); map.flipY = false;
    upload(map);
    map.dispose(); gone.close(); // assetLifetime's disposeTextures
    const before = diagnostics();
    images.at(-1).load();
    assert.equal(map.image, gone, 'a disposed texture is not given a new picture');
    assert.equal(gone.closes, 1, 'and its copy is not closed twice');
    assert.equal(Object.hasOwn(gone, 'complete'), false);
    assert.deepEqual(diagnostics(), { ...before, pending: before.pending - 1 });
  }
  // ...or replaced the picture with another.
  {
    const first = await host.createImageBitmap(picture(128, 128), MODEL), map = new THREE.Texture(first); map.flipY = false;
    upload(map);
    const second = new Bitmap(128, 128); map.image = second;
    images.at(-1).load();
    assert.equal(map.image, second); assert.equal(first.closes, 0);
  }

  // ---- a replacement that does not load, or is not the same size, changes nothing ----
  {
    const stays = await host.createImageBitmap(picture(128, 128), MODEL), map = new THREE.Texture(stays); map.flipY = false;
    const before = diagnostics().kept;
    upload(map); images.at(-1).fail();
    assert.equal(map.image, stays); assert.equal(stays.closes, 0); assert.equal(diagnostics().kept, before + 1);
    upload(map);
    assert.equal(images.at(-1).address, 'blob:test/' + (addresses.size - 1), 'a failed replacement is not retried every upload');
    const odd = await host.createImageBitmap(picture(128, 128), MODEL), oddMap = new THREE.Texture(odd); oddMap.flipY = false;
    upload(oddMap); images.at(-1).load([64, 128]);
    assert.equal(oddMap.image, odd); assert.equal(odd.closes, 0); assert.equal(diagnostics().kept, before + 2);
  }
  assert.equal(diagnostics().pending, 0);
  assert.equal(revoked.length, addresses.size, 'every file address is let go once its <img> has settled');

  // ---- an upload callback set by other code still runs, and can be cleared ----
  {
    const calls = [], map = new THREE.Texture(await host.createImageBitmap(picture(16, 16), MODEL)); map.flipY = false;
    map.onUpdate = value => calls.push(value);
    upload(map); images.at(-1).load();
    assert.deepEqual(calls, [map]); assert.equal(map.image, images.at(-1));
    map.onUpdate = null; upload(map);
    assert.equal(calls.length, 1);
  }
  assert.equal(decodes > 20, true);
  console.log('PASS decoded pictures are released after upload: one replacement a source, flagged, shared, disposed and failed cases keep theirs, other decodes and callbacks are untouched');
} finally {
  await server.close();
}
