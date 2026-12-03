// Defense in depth: gameplay needs local static assets only.
(() => {
 const nativeFetch = window.fetch.bind(window);
 // Relative to this script, so /repo/skate/ and custom-domain paths both work.
 const assetRoot = new URL('./assets/', document.currentScript.src);
 const allowed = input => { const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href); return ['blob:', 'data:'].includes(u.protocol) || (u.origin === assetRoot.origin && u.pathname.startsWith(assetRoot.pathname)); };
 window.fetch = (input, init) => allowed(input) ? nativeFetch(input, init) : Promise.reject(new Error('Offline archive: request disabled'));
 for (const name of ['WebSocket','WebTransport','EventSource','RTCPeerConnection']) if (name in window) window[name] = class { constructor() { throw new Error('Offline archive: networking disabled'); } };
 navigator.sendBeacon = () => false;
 const open = XMLHttpRequest.prototype.open;
 XMLHttpRequest.prototype.open = function(method, url, ...rest) { if (!allowed(url)) throw new Error('Offline archive: request disabled'); return open.call(this,method,url,...rest); };
})();
