/** Same ad and tracker sites the desktop Vortex ad blocker stops. */
export const AD_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'google-analytics.com',
  'amazon-adsystem.com',
  'adnxs.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'criteo.net',
  'scorecardresearch.com',
  'moatads.com',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'adsrvr.org',
  'quantserve.com',
  'zedo.com',
  'media.net',
] as const;

export const BLOCK_MESSAGE = '{"type":"vortex-blocked"}';

export function isAdUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return AD_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function shouldBlockRequest(url: string, enabled: boolean): boolean {
  return enabled && isAdUrl(url);
}

/** Only the fixed block ping is accepted. A page cannot smuggle a URL through this. */
export function parseBlockMessage(raw: string): boolean {
  return raw === BLOCK_MESSAGE;
}

/**
 * Script injected before page scripts. It blocks known ad hosts inside the page
 * and never sends the page address, title, or text back to Vortex.
 */
export function blockingScript(): string {
  return `(function () {
  var domains = ${JSON.stringify(AD_DOMAINS)};
  var ping = ${JSON.stringify(BLOCK_MESSAGE)};
  function hostOf(url) {
    try { return new URL(String(url)).hostname.toLowerCase(); } catch (e) { return ''; }
  }
  function isAd(url) {
    var host = hostOf(url);
    if (!host) return false;
    for (var i = 0; i < domains.length; i++) {
      var domain = domains[i];
      if (host === domain || host.slice(-(domain.length + 1)) === '.' + domain) return true;
    }
    return false;
  }
  function report() {
    try {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(ping);
    } catch (e) {}
  }
  if (window.fetch) {
    var origFetch = window.fetch;
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (isAd(url)) { report(); return new Promise(function () {}); }
      return origFetch.apply(this, arguments);
    };
  }
  if (window.XMLHttpRequest && XMLHttpRequest.prototype) {
    var origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      if (isAd(String(url || ''))) { report(); return; }
      return origOpen.apply(this, arguments);
    };
  }
  function scrub(node) {
    if (!node || node.nodeType !== 1) return;
    var src = node.getAttribute && (node.getAttribute('src') || node.getAttribute('href'));
    if (src && isAd(src)) { report(); if (node.remove) node.remove(); return; }
  }
  try {
    var obs = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) scrub(added[j]);
      }
    });
    var root = document.documentElement;
    if (root) obs.observe(root, { childList: true, subtree: true });
  } catch (e) {}
})();
true;`;
}
