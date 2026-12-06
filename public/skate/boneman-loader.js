// The captured app has a tightly coupled asynchronous renderer startup.
// Load the optional second runtime only after its first simulation/render
// cycle has settled, as with the archive's browser-verification harness.
(() => {
  const start = () => {
    if (window.sim?.stepCount > 120 && window.rider?.root) {
      import('./boneman-runtime.js').catch(error => console.error('BoneMan adapter could not start', error));
    } else setTimeout(start, 200);
  };
  start();

  // That wait is long, and BoneMan is slow to arrive after it: his code is
  // several megabytes, the main game's part of it takes seconds to run, and
  // his recorded motion is two more downloads. When this visit asks for
  // BoneMan, do that work while the archive is still starting. The adapter
  // itself still starts above, when the archive is ready for it.
  let wanted = new URLSearchParams(location.search).get('player') === 'boneman';
  try { wanted ||= localStorage.getItem('solProtoShopifyBoneMan') === 'on'; } catch { /* Storage is unavailable. */ }
  if (!wanted) return;
  const here = document.currentScript.src, site = new URL('../', here);
  // The same paths as src/shopifySkate/motionData.ts, which takes these over.
  // Reading each to the end is what makes the browser download all of it now.
  const motion = {};
  for (const path of ['motion-study/jak/motion.json.gz', 'motion-study/skate/gameplay.json.gz'])
    motion[path] = fetch(new URL(path, site)).then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
  // The build lists the runtime's chunks, and which of them can run this early.
  const runtime = fetch(new URL('assets/boneman-preload.json', here)).then(response => response.ok ? response.json() : null).then(list => {
    if (!list) return null;
    for (const file of list.modules) {
      const link = document.createElement('link');
      link.rel = 'modulepreload'; link.href = new URL(file, here).href; link.fetchPriority = 'low';
      document.head.append(link);
    }
    return Promise.all(list.early.map(file => import(new URL(file, here).href))).then(run => run.length);
  });
  // The development server builds no list: the adapter imports the runtime itself.
  runtime.catch(() => {});
  window.boneManEarly = {motion, runtime};
})();
