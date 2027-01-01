// Fresh profile and user course for each native-resolution browser run.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/').href;

export async function withPlatformCourse(fixture, { visible, source }, test) {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(360000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text().slice(0,300)); } });
  const api = (method,...args) => page.evaluate(([m,a]) => window.__game.editorApi[m](...a), [method,args]);
  // Loading MAX/native shaders twice can be slow under software rendering.
  const ready = () => page.waitForFunction(
    () => window.__game && !__game.gameFlow.blocksGameplay && __game.player.grounded,
    null, {timeout:Number(process.env.EDITOR_READY_TIMEOUT_MS ?? 600000)},
  );
  const panel = page.locator('#level-editor-inspector');
  const button = name => panel.getByRole('button',{name,exact:true});
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
  try {
    const id = source ?? 'deck-lab';
    if (!source) await page.addInitScript(entry => {
      if (localStorage.getItem('solProtoUserLevels') === null)
        localStorage.setItem('solProtoUserLevels', JSON.stringify([entry]));
    }, {id,name:fixture.name,data:fixture});
    await page.goto(url + '?playtest&level=' + id + (visible ? '&tool=editor&section=playtest' : ''), {waitUntil:'domcontentloaded'});
    if (source) console.log('Waiting for a playable',source);
    await ready();
    if (source) console.log('Rider ready on',source);
    await test({page, api, panel, button, frame, ready, id});
    assert.deepEqual(errors,[]);
  } catch(error) {
    console.error(error);
    if (source) console.error(await page.evaluate(()=>({
      loaded:!!window.__game, blocked:window.__game?.gameFlow?.blocksGameplay,
      state:window.__game?.player?.state, grounded:window.__game?.player?.grounded,
      editor:window.__game?.editor?.active,
    })).catch(()=>null));
    console.error(await panel.innerText({timeout:2000}).catch(()=>null));
    if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT});
    throw error;
  } finally { await browser.close(); }
}
