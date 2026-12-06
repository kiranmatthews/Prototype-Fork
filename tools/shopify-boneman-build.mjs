import {readFile} from 'node:fs/promises';
import {posix} from 'node:path';

const RUNTIME = 'skate/boneman-runtime.js';

/** Keep the archived app intact; the optional native BoneMan adapter shares
 * the main game's Rollup chunks instead of shipping another copy of it. */
export function shopifyBoneManBuild() {
  return {
    name: 'shopify-boneman',
    async buildStart() {
      if (this.meta.watchMode) return;
      this.emitFile({type: 'chunk', id: 'src/shopifySkate/main.ts', fileName: RUNTIME});
      // crateArt preloads the shared life portrait with an Image (outside
      // Three's URL modifier), even in a map without crates.
      this.emitFile({type:'asset',fileName:'skate/bone-head.png',source:await readFile(new URL('../public/bone-head.png',import.meta.url))});
    },
    generateBundle(_options, bundle) {
      // BoneMan's code is only imported once the archive has started, and it
      // is several megabytes. List the chunks that import evaluates, so the
      // loader can have the browser fetch them while the archive starts.
      const runtime = bundle[RUNTIME];
      if (runtime?.type !== 'chunk') return;
      const native = runtime.dynamicImports.map(name => bundle[name])
        .find(chunk => chunk?.type === 'chunk' && chunk.facadeModuleId?.replaceAll('\\', '/').endsWith('/src/shopifySkate/native.ts'));
      // Without the list the park still works; BoneMan only arrives later.
      if (!native) this.warn('The BoneMan adapter no longer imports its native runtime as a chunk of its own: nothing but the adapter is preloaded.');
      const chunks = new Set();
      const collect = name => {
        const chunk = bundle[name];
        if (chunk?.type !== 'chunk' || chunks.has(name)) return;
        chunks.add(name);
        chunk.imports.forEach(collect);
      };
      collect(RUNTIME);
      if (native) collect(native.fileName);
      this.emitFile({type: 'asset', fileName: 'skate/boneman-preload.json',
        source: JSON.stringify([...chunks].map(name => posix.relative('skate', name)))});
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname === '/skate/') {
          // Directory URLs belong to the archived app's routing. Vite's SPA
          // fallback would otherwise serve BoneMan's main index at this URL.
          readFile(new URL('../public/skate/index.html',import.meta.url)).then(html=>{
            res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);
          }).catch(next);
          return;
        }
        if (url.pathname === '/skate/boneman-runtime.js') req.url = '/src/shopifySkate/main.ts' + url.search;
        if (url.pathname === '/skate/bone-head.png') req.url = '/bone-head.png';
        next();
      });
    },
  };
}
