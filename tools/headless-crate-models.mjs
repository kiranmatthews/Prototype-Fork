import { readFileSync } from 'node:fs';

const nativeFetch = globalThis.fetch;
// The shared headless DOM has no asset server. Give the crate loader its
// local models, including the pieces used when a hit knocks out a stack.
export function prepareCrateModels() {
  window.location.search = '';
  window.location.href = 'http://headless.invalid/';
  globalThis.self = globalThis;
  navigator.userAgent = 'Headless board test';
  globalThis.ProgressEvent ??= class {
    constructor(type, data) {
      this.type = type;
      Object.assign(this, data);
    }
  };
  globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() {} });
  const fallback = globalThis.fetch;
  globalThis.fetch = async (request) => {
    const url = new URL(typeof request === 'string' ? request : request.url, window.location.href);
    if (url.protocol === 'blob:') return nativeFetch(request);
    const model = url.pathname.match(/props\/crate-family\/[\w-]+\.glb$/);
    if (!model) return fallback(request);
    return new Response(readFileSync(new URL('../public/' + model[0], import.meta.url)));
  };
}
