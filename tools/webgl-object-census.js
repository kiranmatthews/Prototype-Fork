// Init script for tools/measure-level-return-memory.mjs: counts the page's live
// WebGL objects and roughly what each holds, by the level visit that made it.
// It keeps no object alive: the browser deletes a WebGL object whose wrapper is
// garbage-collected, so a strong reference here would change what is measured.
// window.__glCensus.summary() reports live counts and bytes per kind (and per
// visit, set through window.__glCensus.visit), plus created, deleted and
// collected (dropped without a delete call, then garbage-collected) totals.
(() => {
  if (window.__glCensus) return;
  const T = window.__glCensus = { visit: 0, seq: 0, records: new Map(), created: {}, deleted: {}, collected: {} };
  const byHandle = new WeakMap();
  const finals = new FinalizationRegistry(id => {
    const rec = T.records.get(id);
    if (!rec) return;
    T.records.delete(id);
    T.collected[rec.kind] = (T.collected[rec.kind] || 0) + 1;
  });
  const kinds = [['Texture', 'texture'], ['Buffer', 'buffer'], ['Renderbuffer', 'renderbuffer'], ['Framebuffer', 'framebuffer'],
    ['Program', 'program'], ['Shader', 'shader'], ['VertexArray', 'vertexArray'], ['Query', 'query'], ['Sampler', 'sampler']];
  // bytes per pixel for sized and unsized formats (padded the way drivers usually store them)
  const BPP = {
    0x8058: 4, 0x8051: 4, 0x8C43: 4, 0x8C41: 4, 0x881A: 8, 0x8814: 16, 0x881B: 8, 0x8815: 16, 0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822E: 4,
    0x822F: 4, 0x8230: 8, 0x8C3A: 4, 0x8C3D: 4, 0x8059: 4, 0x8056: 2, 0x8057: 2, 0x8D62: 2, 0x81A5: 2, 0x81A6: 4, 0x88F0: 4,
    0x8CAC: 4, 0x8CAD: 8, 0x8D48: 1, 0x8D9F: 4, 0x8231: 1, 0x8232: 1, 0x8233: 2, 0x8234: 2, 0x8235: 4, 0x8236: 4, 0x8237: 2, 0x8238: 2,
    0x8239: 4, 0x823A: 4, 0x823B: 8, 0x823C: 8, 0x8D8E: 4, 0x8D7C: 4, 0x8D70: 16, 0x8D76: 8, 0x8D88: 16, 0x8D82: 16,
  };
  const UNSIZED = { 0x1907: 3, 0x1908: 4, 0x1909: 1, 0x190A: 2, 0x1906: 1, 0x1902: 4, 0x84F9: 4, 0x1903: 1, 0x8227: 2 };
  const TYPE_BYTES = { 0x1401: 1, 0x1400: 1, 0x1403: 2, 0x1402: 2, 0x1405: 4, 0x1404: 4, 0x1406: 4, 0x140B: 2, 0x8D61: 2, 0x8363: 0, 0x8033: 0, 0x8034: 0, 0x84FA: 0 };
  const PACKED = new Set([0x8363, 0x8033, 0x8034]);
  // compressed formats: [block width, block height, bytes per block]
  const BLOCK = {
    0x83F0: [4, 4, 8], 0x83F1: [4, 4, 8], 0x83F2: [4, 4, 16], 0x83F3: [4, 4, 16], 0x8C4C: [4, 4, 8], 0x8C4D: [4, 4, 8], 0x8C4E: [4, 4, 16], 0x8C4F: [4, 4, 16],
    0x8D64: [4, 4, 8], 0x9270: [4, 4, 8], 0x9271: [4, 4, 8], 0x9272: [4, 4, 16], 0x9273: [4, 4, 16], 0x9274: [4, 4, 8], 0x9275: [4, 4, 8], 0x9276: [4, 4, 8],
    0x9277: [4, 4, 8], 0x9278: [4, 4, 16], 0x9279: [4, 4, 16], 0x93B0: [4, 4, 16], 0x93D0: [4, 4, 16], 0x93B1: [5, 4, 16], 0x93B2: [5, 5, 16],
    0x93B3: [6, 5, 16], 0x93B4: [6, 6, 16], 0x93B5: [8, 5, 16], 0x93B6: [8, 6, 16], 0x93B7: [8, 8, 16], 0x8E8C: [4, 4, 16], 0x8E8D: [4, 4, 16],
    0x8E8E: [4, 4, 16], 0x8E8F: [4, 4, 16], 0x8DBB: [4, 4, 8], 0x8DBC: [4, 4, 8], 0x8DBD: [4, 4, 16], 0x8DBE: [4, 4, 16],
  };
  function levelBytes(internalformat, w, h, format, type) {
    const block = BLOCK[internalformat];
    if (block) return Math.ceil(w / block[0]) * Math.ceil(h / block[1]) * block[2];
    return w * h * bpp(internalformat, format, type);
  }
  function bpp(internalformat, format, type) {
    if (BPP[internalformat]) return BPP[internalformat];
    if (UNSIZED[internalformat]) {
      if (PACKED.has(type)) return 2;
      if (type === 0x84FA) return 4;
      return UNSIZED[internalformat] * (TYPE_BYTES[type] || 1);
    }
    return 4;
  }
  const TEX_BINDING = { 0x0DE1: 0x8069, 0x8513: 0x8514, 0x806F: 0x806A, 0x8C1A: 0x8C1D };
  const bindingFor = target => (target >= 0x8515 && target <= 0x851A) ? 0x8514 : TEX_BINDING[target];
  const BUF_BINDING = { 0x8892: 0x8894, 0x8893: 0x8895, 0x8A11: 0x8A28, 0x8F36: 0x8F36, 0x8F37: 0x8F37, 0x88EB: 0x88ED, 0x88EC: 0x88EF, 0x8C8E: 0x8C8F };
  const sourceSize = s => s ? [s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0, s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0] : [0, 0];
  const sourceLabel = s => {
    if (!s || ArrayBuffer.isView(s)) return s ? 'array' : 'empty';
    if (typeof HTMLImageElement !== 'undefined' && s instanceof HTMLImageElement) return 'img:' + (s.currentSrc || s.src || '').slice(-80);
    if (typeof ImageBitmap !== 'undefined' && s instanceof ImageBitmap) return 'bitmap';
    if (typeof HTMLCanvasElement !== 'undefined' && s instanceof HTMLCanvasElement) return 'canvas';
    if (typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas) return 'offscreen';
    if (typeof ImageData !== 'undefined' && s instanceof ImageData) return 'imagedata';
    return Object.prototype.toString.call(s);
  };
  function recOf(gl, bindingEnum) {
    const handle = gl.getParameter(bindingEnum);
    return handle ? byHandle.get(handle) : undefined;
  }
  function setPart(rec, key, bytes, info) {
    if (!rec) return;
    rec.parts ??= {};
    rec.bytes += bytes - (rec.parts[key] || 0);
    rec.parts[key] = bytes;
    if (info) rec.info = info;
  }
  for (const Ctx of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Ctx) continue;
    const P = Ctx.prototype;
    for (const [Name, kind] of kinds) {
      const create = P['create' + Name], remove = P['delete' + Name];
      if (typeof create !== 'function' || typeof remove !== 'function') continue;
      P['create' + Name] = function (...args) {
        const handle = create.apply(this, args);
        if (handle && typeof handle === 'object') {
          const rec = { id: ++T.seq, kind, visit: T.visit, bytes: 0, parts: null, info: null, ref: new WeakRef(handle) };
          T.records.set(rec.id, rec); byHandle.set(handle, rec); finals.register(handle, rec.id, rec);
          T.created[kind] = (T.created[kind] || 0) + 1;
        }
        return handle;
      };
      P['delete' + Name] = function (handle) {
        const rec = handle && byHandle.get(handle);
        if (rec && T.records.delete(rec.id)) { T.deleted[kind] = (T.deleted[kind] || 0) + 1; finals.unregister(rec); }
        return remove.call(this, handle);
      };
    }
    const texImage2D = P.texImage2D;
    P.texImage2D = function (...a) {
      const [target, level, internalformat] = a;
      let w, h, format, type, label;
      if (a.length === 6) { [w, h] = sourceSize(a[5]); format = a[3]; type = a[4]; label = sourceLabel(a[5]); }
      else { w = a[3]; h = a[4]; format = a[6]; type = a[7]; label = sourceLabel(a[8]); }
      const binding = bindingFor(target);
      if (binding) setPart(recOf(this, binding), target + ':' + level, w * h * bpp(internalformat, format, type), level === 0 ? { w, h, internalformat, src: label, target } : null);
      return texImage2D.apply(this, a);
    };
    const texImage3D = P.texImage3D;
    if (texImage3D) P.texImage3D = function (...a) {
      const [target, level, internalformat, w, h, d, , format, type] = a;
      const binding = bindingFor(target);
      if (binding) setPart(recOf(this, binding), target + ':' + level, w * h * d * bpp(internalformat, format, type), level === 0 ? { w, h, d, internalformat, target, src: '3d' } : null);
      return texImage3D.apply(this, a);
    };
    const texStorage2D = P.texStorage2D;
    if (texStorage2D) P.texStorage2D = function (target, levels, internalformat, w, h) {
      const binding = bindingFor(target), faces = target === 0x8513 ? 6 : 1;
      let bytes = 0, x = w, y = h;
      for (let l = 0; l < levels; l++) { bytes += levelBytes(internalformat, x, y); x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); }
      if (binding) setPart(recOf(this, binding), 'storage', bytes * faces, { w, h, levels, internalformat, target, src: 'storage' });
      return texStorage2D.call(this, target, levels, internalformat, w, h);
    };
    const texStorage3D = P.texStorage3D;
    if (texStorage3D) P.texStorage3D = function (target, levels, internalformat, w, h, d) {
      const binding = bindingFor(target);
      let bytes = 0, x = w, y = h, z = d;
      for (let l = 0; l < levels; l++) { bytes += levelBytes(internalformat, x, y) * z; x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); if (target === 0x806F) z = Math.max(1, z >> 1); }
      if (binding) setPart(recOf(this, binding), 'storage', bytes, { w, h, d, levels, internalformat, target, src: 'storage3d' });
      return texStorage3D.call(this, target, levels, internalformat, w, h, d);
    };
    const compressedTexImage2D = P.compressedTexImage2D;
    P.compressedTexImage2D = function (...a) {
      const [target, level, internalformat, w, h, , data, srcOffset, srcLength] = a;
      let bytes = 0;
      if (typeof data === 'number') bytes = data; // imageSize with a bound pixel-unpack buffer
      else if (data) bytes = srcLength ? srcLength * (data.BYTES_PER_ELEMENT || 1) : data.byteLength - (srcOffset || 0) * (data.BYTES_PER_ELEMENT || 1);
      const binding = bindingFor(target);
      if (binding) setPart(recOf(this, binding), target + ':' + level, bytes, level === 0 ? { w, h, internalformat, target, src: 'compressed' } : null);
      return compressedTexImage2D.apply(this, a);
    };
    const compressedTexImage3D = P.compressedTexImage3D;
    if (compressedTexImage3D) P.compressedTexImage3D = function (...a) {
      const [target, level, internalformat, w, h, d, , data] = a;
      const bytes = typeof data === 'number' ? data : data ? data.byteLength : 0;
      const binding = bindingFor(target);
      if (binding) setPart(recOf(this, binding), target + ':' + level, bytes, level === 0 ? { w, h, d, internalformat, target, src: 'compressed3d' } : null);
      return compressedTexImage3D.apply(this, a);
    };
    const copyTexImage2D = P.copyTexImage2D;
    P.copyTexImage2D = function (target, level, internalformat, x, y, w, h, border) {
      const binding = bindingFor(target);
      if (binding) setPart(recOf(this, binding), target + ':' + level, w * h * bpp(internalformat), level === 0 ? { w, h, internalformat, target, src: 'copy' } : null);
      return copyTexImage2D.call(this, target, level, internalformat, x, y, w, h, border);
    };
    const generateMipmap = P.generateMipmap;
    P.generateMipmap = function (target) {
      const binding = bindingFor(target), rec = binding && recOf(this, binding);
      if (rec?.info && rec.parts) {
        const faces = target === 0x8513 ? 6 : 1;
        const base = target === 0x8513 ? (rec.parts['34069:0'] || 0) : (rec.parts[target + ':0'] || 0);
        let x = rec.info.w, y = rec.info.h, bytes = 0;
        const per = base / Math.max(1, x * y);
        while (x > 1 || y > 1) { x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); bytes += x * y * per; }
        setPart(rec, 'mips', bytes * faces);
      }
      return generateMipmap.call(this, target);
    };
    const renderbufferStorage = P.renderbufferStorage;
    P.renderbufferStorage = function (target, internalformat, w, h) {
      setPart(recOf(this, 0x8CA7), 'storage', w * h * bpp(internalformat), { w, h, internalformat, samples: 0 });
      return renderbufferStorage.call(this, target, internalformat, w, h);
    };
    const renderbufferStorageMultisample = P.renderbufferStorageMultisample;
    if (renderbufferStorageMultisample) P.renderbufferStorageMultisample = function (target, samples, internalformat, w, h) {
      setPart(recOf(this, 0x8CA7), 'storage', w * h * bpp(internalformat) * Math.max(1, samples), { w, h, internalformat, samples });
      return renderbufferStorageMultisample.call(this, target, samples, internalformat, w, h);
    };
    const bufferData = P.bufferData;
    P.bufferData = function (...a) {
      const [target, data, , srcOffset, length] = a;
      let bytes = 0, arrayType = null, count = 0;
      if (typeof data === 'number') bytes = data;
      else if (data) {
        const per = data.BYTES_PER_ELEMENT || 1;
        bytes = length ? length * per : data.byteLength - (srcOffset || 0) * per;
        arrayType = data.constructor?.name; count = data.length ?? data.byteLength;
      }
      const binding = BUF_BINDING[target];
      if (binding) setPart(recOf(this, binding), 'data', bytes, { target, arrayType, count });
      return bufferData.apply(this, a);
    };
  }
  T.summary = () => {
    const out = {};
    for (const rec of T.records.values()) {
      const k = out[rec.kind] ??= { live: 0, bytes: 0, byVisit: {} };
      k.live++; k.bytes += rec.bytes;
      const v = k.byVisit[rec.visit] ??= { live: 0, bytes: 0 };
      v.live++; v.bytes += rec.bytes;
    }
    return { kinds: out, created: { ...T.created }, deleted: { ...T.deleted }, collected: { ...T.collected } };
  };
})();
