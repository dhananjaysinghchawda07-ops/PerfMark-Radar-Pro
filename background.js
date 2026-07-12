// PerfMark Radar Pro — service worker
// Runs link-status checks from the extension's own context so requests are
// not blocked by the target page's CORS policy (extension fetches are
// governed by host_permissions, not page CORS). Kept in a single small
// module so the audit feature stays easy to extend (e.g. add caching or a
// full-site crawl queue later).

const REQUEST_TIMEOUT_MS = 8000;

async function checkLink(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response;
    try {
      // HEAD is cheapest — most servers support it for a quick status check.
      response = await fetch(url, { method: "HEAD", redirect: "follow", signal: controller.signal });
      if (response.status === 405 || response.status === 501) {
        response = await fetch(url, { method: "GET", redirect: "follow", signal: controller.signal });
      }
    } catch (headErr) {
      // Some servers reject HEAD outright with a network-level error — retry with GET.
      response = await fetch(url, { method: "GET", redirect: "follow", signal: controller.signal });
    }

    clearTimeout(timer);
    return {
      ok: true,
      status: response.status,
      redirected: response.redirected,
      finalUrl: response.url
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      error: err && err.name === "AbortError" ? "Timeout" : "Network error"
    };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "CHECK_LINK" && message.url) {
    checkLink(message.url).then(sendResponse);
    return true; // Keep the message channel open for the async response.
  }
  return false;
});
