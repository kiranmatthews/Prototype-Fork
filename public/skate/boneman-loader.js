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

  // That wait is long, and BoneMan's code is several megabytes. When this
  // visit asks for BoneMan, have the browser fetch the code meanwhile. A
  // preloaded module does not run: the import above still decides when.
  let wanted = new URLSearchParams(location.search).get('player') === 'boneman';
  try { wanted ||= localStorage.getItem('solProtoShopifyBoneMan') === 'on'; } catch { /* Storage is unavailable. */ }
  if (!wanted) return;
  const here = document.currentScript.src;
  fetch(new URL('boneman-preload.json', here)).then(response => response.ok ? response.json() : []).then(files => {
    for (const file of files) {
      const link = document.createElement('link');
      link.rel = 'modulepreload'; link.href = new URL(file, here).href; link.fetchPriority = 'low';
      document.head.append(link);
    }
  }).catch(() => { /* The development server builds no list. */ });
})();
