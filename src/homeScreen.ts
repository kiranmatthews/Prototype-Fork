declare const __BUILD_TAG__: string;

// A Home Screen window on the unfolded Duo can be 867 points wide on a
// 951-point screen with *zero* horizontal safe-area insets. Insets describe
// where controls can go. They don't measure how much of the screen is missing.
const MAX_STRIP = 140;
// The Duo's status column is 84 points. The landscape sensor inset on a
// conventional iPhone is smaller (up to 59 points).
const MIN_STATUS_INSET = 76;

function isHomeScreen(): boolean {
  const ios = navigator as Navigator & { standalone?: boolean };
  return ios.standalone === true ||
    (/iPhone|iPad|iPod/.test(ios.userAgent) && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
}

// WebKit can apply the initial viewport before it knows the Home Screen
// window's insets. Reapply cover after the startup screen's first layout
// only on a narrow launch, before any game surface can influence page zoom.
export function deferHomeScreenCover() {
  if (!isHomeScreen()) return;
  const gap = window.outerWidth - document.documentElement.clientWidth;
  if (gap <= 0 || gap > MAX_STRIP) return;
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!viewport) return;
  const cover = viewport.content;
  viewport.content = cover.replace(/,\s*viewport-fit[^,]*/g, '');
  return () => { viewport.content = cover; };
}

export function installHomeScreen(resize: () => void) {
  if (!isHomeScreen()) return null;

  document.documentElement.setAttribute('data-home-screen', '');
  // Large CSS viewport units can settle separately from screen and innerWidth
  // on rotation. Keep the probe independent of the size we assign to #app.
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;' +
    'width:100vw;height:100vh;width:100lvw;height:100lvh;' +
    'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.append(probe);
  if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(probe);
  window.addEventListener('pageshow', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resize(); });
  installScreenReadout(probe);

  // Some versions clip everything outside the app window. A real fullscreen
  // request needs a user gesture. Try once on the title menu, only if narrow.
  if (document.fullscreenEnabled) {
    window.addEventListener('click', function enterFullscreen(event) {
      if (!event.isTrusted || !(event.target instanceof Element) ||
          !event.target.closest('.game-launch-card button:not([data-game-update-action])')) return;
      if (innerWidth <= innerHeight || measure(innerWidth, innerHeight).w <= innerWidth) return;
      window.removeEventListener('click', enterFullscreen, true);
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
    }, true);
  }

  return measure;
  function measure(width: number, height: number) {
    // A restored page can report the zoomed-out *document* as innerWidth
    // and innerHeight. On the Duo 951 × 734 is 867 × 669 scaled uniformly.
    // Undo that fit before comparing the window and screen, otherwise the
    // inflated height gets written straight back into the next frame.
    const cssWidth = probe.offsetWidth, cssHeight = probe.offsetHeight;
    const fitted = cssWidth > 0 && cssHeight > 0 && width > cssWidth && height > cssHeight &&
      Math.abs(height * cssWidth / width - cssHeight) < 1;
    if (fitted) {
      width = cssWidth;
      height = cssHeight;
    }
    let w = width, h = height;
    function include(x: number, y: number) {
      // Ignore unrelated screen sizes during a fold, in a small window or
      // while the keyboard is open. Never add an inset to a full viewport.
      if (Math.abs(x - width) <= MAX_STRIP && Math.abs(y - height) <= MAX_STRIP) {
        w = Math.max(w, x);
        h = Math.max(h, y);
      }
    }
    const long = Math.max(screen.width, screen.height);
    const short = Math.min(screen.width, screen.height);
    if (width > height) include(long, short);
    else include(short, long);
    include(cssWidth, cssHeight);
    include(window.outerWidth, window.outerHeight);
    const visual = window.visualViewport;
    if (!fitted && visual?.scale === 1) include(Math.round(visual.width), Math.round(visual.height));
    // A restored innerWidth can already include the column. Compare to
    // the page itself. Other launches expose a full page and a large inset.
    const extraWidth = Math.max(0, w - (document.documentElement.clientWidth || width));
    const statusColumn = w > h && (extraWidth > 0 ||
      parseFloat(getComputedStyle(probe).paddingRight) >= MIN_STATUS_INSET);
    return { w, h, extraWidth, statusColumn };
  }
}

// Home Screen launches can drop query parameters. Holding the title gives
// a local, temporary readout on the actual device without a debug URL.
function installScreenReadout(probe: HTMLElement): void {
  let timer = 0;
  const cancel = () => window.clearTimeout(timer);
  window.addEventListener('pointerup', cancel, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('pointerdown', event => {
    cancel();
    if (!(event.target instanceof Element) || !event.target.closest('.game-logo')) return;
    timer = window.setTimeout(() => {
      const canvas = document.querySelector('#app canvas')?.getBoundingClientRect();
      const visual = window.visualViewport;
      const style = getComputedStyle(probe);
      const info = document.createElement('pre');
      info.lang = 'en';
      info.translate = false;
      info.id = 'game-screen-info';
      info.style.cssText = 'position:absolute;left:calc(var(--vw,100vw) / 2);top:calc(var(--vh,100vh) / 2);transform:translate(-50%,-50%);z-index:150;' +
        'pointer-events:none;background:#111e;color:white;font:12px/1.5 monospace;margin:0;padding:12px';
      info.textContent = [
        'Build ' + __BUILD_TAG__,
        'Screen ' + screen.width + ' × ' + screen.height + '   DPR ' + devicePixelRatio,
        'Window ' + innerWidth + ' × ' + innerHeight + '   Outer ' + outerWidth + ' × ' + outerHeight,
        'Large ' + probe.offsetWidth + ' × ' + probe.offsetHeight + '   Page ' + document.documentElement.clientWidth,
        visual ? 'Visible ' + Math.round(visual.width) + ' × ' + Math.round(visual.height) + '   Scale ' + visual.scale.toFixed(3) : 'Visual viewport unavailable',
        'Fullscreen ' + (document.fullscreenElement ? 'active' : document.fullscreenEnabled ? 'available' : 'unavailable'),
        'Safe T/R/B/L ' + [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(' '),
        'Canvas ' + canvas?.width + ' × ' + canvas?.height,
      ].join('\n');
      document.getElementById(info.id)?.remove();
      document.body.append(info);
      window.setTimeout(() => info.remove(), 15000);
    }, 1500);
  }, true);
}
