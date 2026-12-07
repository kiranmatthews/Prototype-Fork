import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {posix} from 'node:path';

const RUNTIME = 'skate/boneman-runtime.js';
const PRELOAD = 'skate/assets/boneman-preload.json';
/** crateArt preloads every life portrait with an Image (outside Three's URL
 * modifier), relative to the page, even in a map without crates. The park's
 * page is a folder below the site, so it needs its own copy of each one. */
const PORTRAITS = [...readFileSync(new URL('../src/lifePortrait.ts', import.meta.url), 'utf8')
  .matchAll(/\bfile:\s*'([^']+)'/g)].map(match => match[1]);

/** Keep the archived app intact; the optional native BoneMan adapter shares
 * the main game's Rollup chunks instead of shipping another copy of it. */
export function shopifyBoneManBuild() {
  return {
    name: 'shopify-boneman',
    async buildStart() {
      if (this.meta.watchMode) return;
      this.emitFile({type: 'chunk', id: 'src/shopifySkate/main.ts', fileName: RUNTIME});
      for (const file of PORTRAITS)
        this.emitFile({type:'asset',fileName:'skate/'+file,source:await readFile(new URL('../public/'+file,import.meta.url))});
    },
    generateBundle(_options, bundle) {
      // BoneMan's code is imported only once the archive has started. It is
      // several megabytes, and the main game's part of it takes seconds to
      // run. List its chunks, so the loader can fetch them while the archive
      // starts, and name the ones it can also run then: those that do not
      // lead back to the adapter, which starts when the loader says. The
      // page's network guard lets the loader fetch from skate/assets/.
      const runtime = bundle[RUNTIME];
      if (runtime?.type !== 'chunk') return;
      const native = runtime.dynamicImports.map(name => bundle[name])
        .find(chunk => chunk?.type === 'chunk' && chunk.facadeModuleId?.replaceAll('\\', '/').endsWith('/src/shopifySkate/native.ts'));
      // Without the list the park still works; BoneMan only arrives later.
      if (!native) this.warn('The BoneMan adapter no longer imports its native runtime as a chunk of its own: nothing but the adapter is preloaded.');
      /** A chunk and every chunk it imports, directly or not. */
      const closure = name => {
        const chunks = new Set();
        const collect = each => {
          const chunk = bundle[each];
          if (chunk?.type !== 'chunk' || chunks.has(each)) return;
          chunks.add(each);
          chunk.imports.forEach(collect);
        };
        collect(name);
        return chunks;
      };
      const modules = new Set([...closure(RUNTIME), ...(native ? closure(native.fileName) : [])]);
      const early = native ? native.imports.filter(name => bundle[name]?.type === 'chunk' && !closure(name).has(RUNTIME)) : [];
      const fromPage = name => posix.relative('skate', name);
      this.emitFile({type: 'asset', fileName: PRELOAD,
        source: JSON.stringify({modules: [...modules].map(fromPage), early: early.map(fromPage)})});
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
        if (url.pathname.startsWith('/skate/') && PORTRAITS.includes(url.pathname.slice(7))) req.url = url.pathname.slice(6);
        next();
      });
    },
  };
}
