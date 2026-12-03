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
})();
