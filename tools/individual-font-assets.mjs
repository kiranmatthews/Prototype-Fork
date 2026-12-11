import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { cp, mkdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import { fontArchiveEntries } from './release-assets.mjs';

const directory = 'art/roo-locale-font/runtime';
const descriptor = 'fonts/roo-locales/individual-source.json';
const embeddedBase = '../roo-individual/';
const pageName = /\/fonts\/roo-locales\/(glyphs-\d+\.avif|lights-\d+\.webp)$/;
const filename = /\/fonts\/roo-individual\/(painted-(?:(?:common|jp|sc)-u[0-9a-f]{4,6}|loading-(?:de|ja|zh-hans|fr|es|pt-br))-[0-9a-f]{12}(?:-cap(?:128|256))?\.webp)$/;

/** Serve the exact same native paintings from the checkout, a standalone build or the game's immutable repository revision. */
export function individualFontAssets() {
  let root, output, embed, remote;
  const local = (server, sourceManifest) => {
    server.middlewares.use(async (req, res, next) => {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname.endsWith('/' + descriptor)) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({base: embeddedBase, pages: './'}));
        return;
      }
      const version = sourceManifest && pathname.match(/\/fonts\/roo-image-font-v(\d+)\.manifest\.json$/)?.[1];
      if (version) {
        try {
          const fonts = path.join(root, 'public/fonts');
          const archive = await readFile(path.join(fonts, 'roo-image-font-v' + version + '.zip'));
          const entries = await fontArchiveEntries(fonts, archive);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({v:1,version:Number(version),entries}));
        } catch (error) { next(error); }
        return;
      }
      const painting = pathname.match(filename)?.[1], page = pathname.match(pageName)?.[1];
      if (!painting && !page) return next();
      const asset = painting ? path.join(root, directory, painting) : path.join(root, 'public/fonts/roo-locales', page);
      try {
        const info = await stat(asset);
        res.setHeader('Content-Type', asset.endsWith('.avif') ? 'image/avif' : 'image/webp');
        res.setHeader('Content-Length', info.size);
        res.setHeader('Cache-Control', painting ? 'public, max-age=31536000, immutable' : 'no-cache');
        createReadStream(asset).on('error', next).pipe(res);
      } catch { next(); }
    });
  };
  return {
    name: 'individual-boneman-art',
    configResolved(config) {
      root = config.root;
      output = path.resolve(root, config.build.outDir);
      embed = config.mode === 'standalone';
      let revision = process.env.GITHUB_SHA;
      if (!revision && !embed) {
        try { revision = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(); }
        catch { embed = true; }
      }
      if (!embed && !/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid game asset revision');
      const repo = process.env.GITHUB_REPOSITORY || 'kiranmatthews/Prototype-Fork';
      remote = `https://raw.githubusercontent.com/${repo}/${revision}/`;
    },
    configureServer(server) { local(server, true); },
    configurePreviewServer(server) { local(server, false); },
    generateBundle() {
      const source = embed ? {base:embeddedBase, pages:'./'} : {
        base:remote + directory + '/', pages:remote + 'public/fonts/roo-locales/',
      };
      this.emitFile({type:'asset',fileName:descriptor,source:JSON.stringify(source)});
    },
    async writeBundle() {
      if (embed) {
        const target = path.join(output, 'fonts/roo-individual');
        await mkdir(target, {recursive:true});
        await cp(path.join(root,directory), target, {recursive:true});
      }
    },
  };
}
