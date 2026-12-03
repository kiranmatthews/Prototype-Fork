import {readFile} from 'node:fs/promises';

/** Keep the archived app intact; the optional native BoneMan adapter shares
 * the main game's Rollup chunks instead of shipping another copy of it. */
export function shopifyBoneManBuild() {
  return {
    name: 'shopify-boneman',
    async buildStart() {
      if (this.meta.watchMode) return;
      this.emitFile({type: 'chunk', id: 'src/shopifySkate/main.ts', fileName: 'skate/boneman-runtime.js'});
      // crateArt preloads the shared life portrait with an Image (outside
      // Three's URL modifier), even in a map without crates.
      this.emitFile({type:'asset',fileName:'skate/bone-head.png',source:await readFile(new URL('../public/bone-head.png',import.meta.url))});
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
