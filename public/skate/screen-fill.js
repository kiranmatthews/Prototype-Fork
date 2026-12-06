// An iPhone Home Screen app can be told about a viewport that stops short of
// the screen. The page is drawn behind the status bar, or behind the status
// rail of a phone held on its side, yet its width or height leaves out a strip
// that deep at the far edge, and nothing paints the strip. The screen knows its
// real size, so the game is sized to that. Controls keep to the viewport the
// page was told about, which is clear of the strip.
(function () {
  var doc = document.documentElement, probe = null, readout = null;
  // No status bar, status rail or home-indicator strip is deeper than this.
  var STRIP = 140;
  // ?screeninfo prints what the device reports, for a screen nobody can emulate.
  var show = /[?&]screeninfo\b/.test(location.search);

  function insets() {
    if (!probe && document.body) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) ' +
        'env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.appendChild(probe);
      // The safe areas can change with no resize event at all.
      if (typeof ResizeObserver === 'function') new ResizeObserver(fill).observe(probe, { box: 'border-box' });
    }
    if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 };
    var style = getComputedStyle(probe);
    return {
      top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0,
    };
  }

  function set(name, value) {
    if (value) doc.style.setProperty(name, value + 'px'); else doc.style.removeProperty(name);
  }

  function fill() {
    var w = window.innerWidth, h = window.innerHeight, overX = 0, overY = 0, edge = insets();
    if (w > 0 && h > 0 && navigator.standalone === true && window.screen) {
      var long = Math.max(screen.width, screen.height), short = Math.min(screen.width, screen.height);
      var gapX = (w > h ? long : short) - w, gapY = (w > h ? short : long) - h;
      // Only a strip the page is already drawn behind: one no deeper than the
      // safe areas on that axis. A page kept clear of the status bar has a
      // gap too, but nothing it draws can reach into it.
      if (gapX > 0 && gapX <= STRIP && edge.left + edge.right >= gapX - 2) overX = gapX;
      if (gapY > 0 && gapY <= STRIP && edge.top + edge.bottom >= gapY - 2) overY = gapY;
    }
    set('--skate-screen-w', overX && w + overX); set('--skate-screen-h', overY && h + overY);
    set('--skate-over-x', overX); set('--skate-over-y', overY);
    if (show) report(w, h, edge, overX, overY);
  }

  function report(w, h, edge, overX, overY) {
    if (!document.body) return;
    if (!readout) {
      readout = document.createElement('pre');
      readout.style.cssText = 'position:fixed;z-index:99999;margin:0;padding:4px 6px;pointer-events:none;' +
        'left:max(4px,env(safe-area-inset-left,0px));top:max(4px,env(safe-area-inset-top,0px));' +
        'font:11px/1.35 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.72)';
      document.body.appendChild(readout);
    }
    var view = window.visualViewport, turn = window.screen && screen.orientation;
    readout.textContent =
      'home screen app ' + (navigator.standalone === true) + '   viewport ' + w + 'x' + h +
      '   screen ' + (window.screen ? screen.width + 'x' + screen.height : 'none') + '\n' +
      'visual ' + (view ? Math.round(view.width) + 'x' + Math.round(view.height) + ' at ' +
        Math.round(view.offsetLeft) + ',' + Math.round(view.offsetTop) + ' x' + view.scale : 'none') +
      '   page ' + doc.clientWidth + 'x' + doc.clientHeight +
      '   turned ' + (turn ? turn.angle : window.orientation) + '\n' +
      'safe areas top ' + edge.top + ' right ' + edge.right + ' bottom ' + edge.bottom + ' left ' + edge.left +
      '   sized past viewport by ' + overX + ',' + overY;
  }

  // A turned or unfolded phone settles after its resize event, not before it.
  var pending = [];
  function settle() {
    fill();
    while (pending.length) clearTimeout(pending.pop());
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fill);
    [120, 400, 1000].forEach(function (wait) { pending.push(setTimeout(fill, wait)); });
  }
  ['resize', 'orientationchange', 'pageshow', 'load'].forEach(function (name) { window.addEventListener(name, settle); });
  document.addEventListener('DOMContentLoaded', settle);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', settle);
  settle();
})();
