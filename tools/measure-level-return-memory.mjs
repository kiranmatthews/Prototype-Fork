// Leave levels and come back, the way the menu does, and after each arrival
// report what the graphics process and the page hold: proportional memory of
// every browser process (Linux /proc), live WebGL objects and their bytes
// (tools/webgl-object-census.js), Three's counts and the level-change sweep
// (src/graphicsResidency.ts). docs/MOBILE_STABILITY_AUDIT.md has the results.
//
// usage: node tools/measure-level-return-memory.mjs [base URL] [route, comma separated] [report.json]
// The route's first level is loaded directly; each later one through
// gameFlow.transition + switchLevel. Defaults to the audit's route on the
// preview server (npm run build, then vite preview --port 5194).
// SETTLE_MS (default 8000) waits after the sweep before the garbage collection
// and sample; EXTRA_QUERY adds to the address (e.g. keepgraphics).
// CHROME_PATH picks a browser binary; CHROME_ARGS adds launch flags (comma separated).
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:5194/';
const route = (process.argv[3] || 'drowned-crown,warproom,drowned-crown,codex-lab,drowned-crown,warproom,drowned-crown').split(',');
const out = process.argv[4] || join(tmpdir(), 'level-return-memory.json');
const extraQuery = process.env.EXTRA_QUERY ? '&' + process.env.EXTRA_QUERY : '';
const settleMs = Number(process.env.SETTLE_MS || 8000);
const profile = mkdtempSync(join(tmpdir(), 'level-return-memory-'));

/** Proportional memory of each process of this browser, by Chrome process type. */
function processes() {
  // Chrome rewrites a child's command line into one string, and only the
  // browser process names the profile: walk the tree down from it.
  const all = new Map();
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const cmd = readFileSync(`/proc/${name}/cmdline`, 'utf8').replace(/\0/g, ' ');
      const stat = readFileSync(`/proc/${name}/stat`, 'utf8');
      all.set(Number(name), { cmd, ppid: Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]) });
    } catch { /* gone */ }
  }
  const tree = new Set([...all].filter(([, p]) => p.cmd.includes(profile) && !p.cmd.includes('--type=')).map(([pid]) => pid));
  for (let grew = true; grew;) {
    grew = false;
    for (const [pid, p] of all) if (!tree.has(pid) && tree.has(p.ppid)) { tree.add(pid); grew = true; }
  }
  const rows = [];
  for (const pid of tree) {
    const { cmd } = all.get(pid), rollup = {};
    try {
      for (const line of readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8').split('\n')) {
        const match = /^(\w+):\s+(\d+) kB/.exec(line);
        if (match) rollup[match[1]] = Math.round(Number(match[2]) / 1024);
      }
    } catch { continue; }
    const type = /--type=(\S+)/.exec(cmd)?.[1] || 'browser', utility = /--utility-sub-type=(\S+)/.exec(cmd)?.[1];
    rows.push({ pid, type: utility ? `${type}:${utility}` : type, pss: rollup.Pss, pssAnon: rollup.Pss_Anon, pssShmem: rollup.Pss_Shmem });
  }
  return rows;
}

const context = await chromium.launchPersistentContext(profile, {
  ...devices['Pixel 7 landscape'],
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: (process.env.CHROME_ARGS || '').split(',').filter(Boolean),
});
const rows = [], problems = [];
try {
  await context.addInitScript({ path: new URL('./webgl-object-census.js', import.meta.url).pathname });
  const page = context.pages()[0] ?? await context.newPage();
  page.on('pageerror', error => problems.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
  const cdp = await context.newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  const collect = async () => {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
      await page.waitForTimeout(1500); // finalisation callbacks
    }
  };
  const settle = async () => {
    await page.waitForFunction(() => window.__game && !window.__game.gameFlow.blocksGameplay &&
      !document.body.classList.contains('game-startup-loading'), null, { timeout: 600000 });
    // Decoded pictures are released after their first upload; wait for that to stop.
    await page.waitForFunction(() => {
      const now = window.__game.getDecodedImageDiagnostics(), key = `${now.released}/${now.kept}/${now.pending}`;
      const settled = now.pending === 0 && key === window.__settleKey;
      window.__settleKey = key;
      return settled;
    }, null, { timeout: 600000, polling: 2000 });
    // The level-change sweep runs once the level has been drawn for a moment.
    await page.waitForFunction(() => window.__game.getGraphicsResidencyDiagnostics?.()?.pending !== true, null, { timeout: 600000, polling: 500 });
    await page.waitForTimeout(settleMs);
    await collect();
  };
  const sample = async label => {
    const inPage = await page.evaluate(() => {
      const game = window.__game, renderer = game.renderer;
      return {
        level: game.getCurrentLevel().id,
        three: { ...renderer.info.memory, programs: renderer.info.programs?.length ?? null },
        webgl: window.__glCensus.summary(),
        images: game.getDecodedImageDiagnostics(),
        residency: game.getGraphicsResidencyDiagnostics?.() ?? null,
      };
    });
    const heap = await cdp.send('Runtime.getHeapUsage'), procs = processes();
    const row = { label, ...inPage, heapMiB: Math.round(heap.usedSize / 1048576), procs };
    rows.push(row);
    const kinds = inPage.webgl.kinds, mib = bytes => (bytes / 1048576).toFixed(1);
    const pss = type => procs.filter(p => p.type === type).map(p => p.pss).join('+');
    console.log(`${label.padEnd(18)} graphics ${pss('gpu-process')} MiB, page ${pss('renderer')} MiB | Three: ${inPage.three.geometries} geometries, ` +
      `${inPage.three.textures} textures, ${inPage.three.programs} programs | WebGL: ${kinds.texture?.live ?? 0} textures ${mib(kinds.texture?.bytes ?? 0)} MiB, ` +
      `${kinds.buffer?.live ?? 0} buffers ${mib(kinds.buffer?.bytes ?? 0)} MiB, ${kinds.program?.live ?? 0} programs, ${kinds.vertexArray?.live ?? 0} vertex arrays` +
      (inPage.residency?.last ? ` | swept ${inPage.residency.last.programsDeleted} programs, ${inPage.residency.last.texturesReleased} textures ` +
        `(${mib(inPage.residency.last.texturesReleasedBytes)} MiB) in ${inPage.residency.last.ms} ms over ${inPage.residency.last.frames} frames` : ''));
  };
  await page.goto(`${base}?playtest&level=${route[0]}${extraQuery}`, { waitUntil: 'domcontentloaded', timeout: 600000 });
  await settle();
  console.log('WebGL renderer:', await page.evaluate(() => {
    const gl = window.__game.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  }));
  await sample(`0 ${route[0]}`);
  for (let i = 1; i < route.length; i++) {
    await page.evaluate(async ({ id, visit }) => {
      window.__glCensus.visit = visit;
      const game = window.__game;
      await game.gameFlow.transition(() => { if (!game.switchLevel(id)) throw Error(`switch to ${id} failed`); game.gameFlow.hide(); });
    }, { id: route[i], visit: i });
    await settle();
    await sample(`${i} ${route[i]}`);
  }
} finally {
  writeFileSync(out, JSON.stringify({ base, route, rows, problems }, null, 1));
  console.log(problems.length ? `console errors: ${JSON.stringify(problems.slice(0, 20))}` : 'console clean');
  console.log(`report: ${out}`);
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
