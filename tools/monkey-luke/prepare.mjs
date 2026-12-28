// Rebuild the ten fitted skins and render the level preview on a fresh checkout.
// No authoring dependencies or source textures are served to players.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, statSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { createServer } from 'vite';

const here = 'tools/monkey-luke';
const art = 'public/enemies/monkey-luke';
const skins = ['face', 'mane', 'crown', 'torso', 'coat', 'wrap', 'hand-l', 'hand-r', 'cuff-l', 'cuff-r'];
const preview = 'caldera-vert.jpg';
const files = new Map(['masonry.webp', 'reliefs.webp', 'horizon.webp', 'moss.webp'].map(f => [f, join(art, f)]));
files.set(preview, 'public/level-previews/' + preview);

function fit() {
  const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const cache = resolve('node_modules/.cache/monkey-luke');
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', OPENBLAS_NUM_THREADS: '1',
    PYTHONPATH: [cache, process.env.PYTHONPATH].filter(Boolean).join(delimiter) };
  const probe = spawnSync(python, ['-c', 'import numpy, scipy'], { env });
  if (probe.error) throw Error('Monkey Luke requires Python 3 with NumPy and SciPy. See ' + art + '/README.md');
  if (probe.status !== 0) {
    // Isolate the compiler dependencies from the system Python installation.
    execFileSync(python, ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input',
      '--only-binary=:all:', '--target', cache,
      'numpy==2.2.6; python_version < "3.11"', 'scipy==1.15.3; python_version < "3.11"',
      'numpy==2.3.5; python_version >= "3.11"', 'scipy==1.16.3; python_version >= "3.11"'],
    { stdio: 'inherit' });
  }
  execFileSync(python, [here + '/dress.py'], { env, stdio: 'inherit' });
}

async function cards() {
  const chrome = [process.env.CHROME_PATH, process.env.CHROMIUM_PATH, 'google-chrome', 'chromium',
    'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && spawnSync(p, ['--version'], { stdio: 'ignore' }).status === 0);
  if (!chrome) throw Error('Set CHROME_PATH to a Chrome or Chromium executable to render Monkey Luke.');
  const key = randomUUID();
  const profile = mkdtempSync(join(tmpdir(), 'monkey-luke-'));
  const results = new Map();
  let done, fail;
  const finished = new Promise((resolve, reject) => { done = resolve; fail = reject; });
  // Only a loopback browser with this per-run key can submit a frame. Keep
  // images in memory until the complete scene has rendered successfully.
  const app = await createServer({
    configFile: false, appType: 'custom', logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, cors: false, hmr: false, watch: null, open: false },
    optimizeDeps: { entries: [here + '/cards.mjs'] },
    plugins: [{
      name: 'luke-render',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = req.url || '';
          if (url === '/render') {
            res.setHeader('Content-Type', 'text/html');
            res.end(`<!doctype html><meta charset=utf-8><script type=module>
              try {
                const {render} = await import('/tools/monkey-luke/cards.mjs');
                await render();
                await fetch('/' + location.hash.slice(1) + '/done', {method: 'POST'});
              } catch (e) {
                await fetch('/' + location.hash.slice(1) + '/error', {method: 'POST', body: String(e) + '\\n' + (e.stack || '')});
              }
            </script>`);
            return;
          }
          const name = url.split('/').at(-1);
          if (url === '/enemies/monkey-luke/' + name && results.has(name)) {
            res.setHeader('Content-Type', 'image/webp');
            res.end(results.get(name));
            return;
          }
          if (!url.startsWith('/' + key + '/') || req.method !== 'POST') return next();
          try {
            const chunks = [];
            let bytes = 0;
            for await (const chunk of req) {
              if ((bytes += chunk.length) > 4 * 1024 * 1024) throw Error('Oversized texture');
              chunks.push(chunk);
            }
            const data = Buffer.concat(chunks);
            if (name === 'error') throw Error(data.toString().slice(0, 2048));
            if (name === 'done') {
              if (results.size !== files.size) throw Error('Incomplete set of images');
              done();
            } else {
              if (!files.has(name) || !(name === preview ? data.readUInt16BE() === 0xffd8 : data.toString('ascii', 8, 12) === 'WEBP'))
                throw Error('Invalid card');
              results.set(name, data);
            }
            res.end('ok');
          } catch (error) {
            res.writeHead(400).end();
            fail(error);
          }
        });
      },
    }],
  });
  let browser, timer;
  try {
    await app.listen();
    const address = 'http://127.0.0.1:' + app.httpServer.address().port;
    browser = spawn(chrome, ['--headless=new', '--no-first-run', '--disable-background-networking',
      '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio',
      '--user-data-dir=' + profile, address + '/render#' + key], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    browser.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-1600); });
    browser.once('error', fail);
    browser.once('exit', code => fail(Error('Chrome exited ' + code + ': ' + stderr)));
    timer = setTimeout(() => fail(Error('Timed out rendering the island: ' + stderr)), 150000);
    await finished;
    for (const [name, file] of files) {
      writeFileSync(file, results.get(name));
      console.log('Monkey Luke rendered', name, results.get(name).length, 'bytes');
    }
  } finally {
    clearTimeout(timer);
    if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
      const stopped = new Promise(resolve => browser.once('exit', resolve));
      browser.kill();
      await stopped;
    }
    await app.close();
    // Chrome helpers can finish writing their caches after the browser exits.
    // Retry the full directory walk rather than repeatedly removing a busy parent.
    for (let attempt = 1; ; ++attempt) {
      try {
        await rm(profile, { recursive: true, force: true });
        break;
      } catch (err) {
        if (attempt === 6 || !['ENOTEMPTY', 'EBUSY', 'EPERM'].includes(err.code)) {
          console.warn('Temporary Chrome profile cleanup:', err.message);
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 250 * attempt));
      }
    }
  }
}

mkdirSync(art, { recursive: true });
// A checkout that has already played the fight can still have the old,
// untracked face and hands. The fitted face now carries the tooth ranges.
const changed = Math.max(...['bind.mjs', 'dress.py', 'fit.py', 'body.py', 'face.py', 'occlusion.mjs']
  .map(file => statSync(join(here, file)).mtimeMs));
const rebuild = process.argv.includes('--force') || skins.some(name =>
  (statSync(join(art, name + '.glb'), { throwIfNoEntry: false })?.mtimeMs ?? 0) < changed);
if (rebuild) fit();
if (rebuild || [...files.values()].some(path => !existsSync(path))) await cards();
