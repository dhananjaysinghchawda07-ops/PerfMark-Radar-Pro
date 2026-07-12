// PerfMark Radar — content script
// Injected into the active tab on demand (via chrome.scripting.executeScript).
// Scrapes visible on-page signals a media buyer wants at a glance:
// URL/domain, meta title/description, headings, CTA text, nav labels,
// and FAQ-style questions. Runs in the page context; the return value is
// read directly by popup.js (no messaging needed for a one-shot scrape).

(function scrapePage() {
  const getText = (el) => (el ? el.innerText.trim().replace(/\s+/g, " ") : "");

  // --- Domain / URL / meta ---
  const url = window.location.href;
  const domain = window.location.hostname.replace(/^www\./, "");
  const metaTitle = document.title ? document.title.trim() : "";
  const metaDescEl = document.querySelector('meta[name="description"]');
  const metaDescription = metaDescEl ? (metaDescEl.getAttribute("content") || "").trim() : "";

  // --- Headings (capped so a huge page doesn't flood the popup) ---
  const collectHeadings = (selector, max) =>
    Array.from(document.querySelectorAll(selector))
      .map(getText)
      .filter(Boolean)
      .slice(0, max);

  const h1 = collectHeadings("h1", 3);
  const h2 = collectHeadings("h2", 8);
  const h3 = collectHeadings("h3", 10);

  // --- FAQ-style headings: anything phrased as a question ---
  const questionLike = /^(how|what|why|can|do|does|is|are|will|should|which|who)\b|\?$/i;
  const faqHeadings = Array.from(
    document.querySelectorAll("h2, h3, h4, dt, summary")
  )
    .map(getText)
    .filter((text) => text && questionLike.test(text))
    .slice(0, 12);

  // --- Navigation labels ---
  const navLabels = Array.from(
    document.querySelectorAll('nav a, header a, [role="navigation"] a')
  )
    .map(getText)
    .filter((text) => text && text.length <= 30)
    .slice(0, 20);

  // --- CTA detection (buttons + prominent links) ---
  const ctaKeywords = [
    "book demo", "book a demo", "get started", "sign up", "signup",
    "get quote", "get a quote", "request quote", "start free trial",
    "free trial", "try free", "try it free", "buy now", "shop now",
    "learn more", "contact us", "request a demo", "get access",
    "join now", "subscribe", "download", "start now", "apply now"
  ];

  const candidateEls = Array.from(document.querySelectorAll("button, a")).filter((el) => {
    const text = getText(el);
    return text && text.length > 0 && text.length < 60;
  });

  const ctaTexts = [];
  const seenCta = new Set();

  // Keyword-matched CTAs first (highest confidence).
  for (const el of candidateEls) {
    const text = getText(el);
    const lower = text.toLowerCase();
    if (ctaKeywords.some((kw) => lower.includes(kw)) && !seenCta.has(lower)) {
      ctaTexts.push(text);
      seenCta.add(lower);
    }
    if (ctaTexts.length >= 6) break;
  }

  // Fallback: first couple of plain buttons if nothing keyword-matched.
  if (ctaTexts.length === 0) {
    document.querySelectorAll("button").forEach((el) => {
      const text = getText(el);
      const lower = text.toLowerCase();
      if (text && !seenCta.has(lower) && ctaTexts.length < 3) {
        ctaTexts.push(text);
        seenCta.add(lower);
      }
    });
  }

  // --- Combined text blob for repeated-phrase / keyword frequency analysis ---
  // Pulls from headings, CTAs, nav, and meta so the popup can spot repeated
  // words/phrases without re-touching the DOM.
  const combinedTextParts = [
    metaTitle,
    metaDescription,
    ...h1,
    ...h2,
    ...h3,
    ...navLabels,
    ...ctaTexts,
    ...faqHeadings
  ].filter(Boolean);

  return {
    url,
    domain,
    metaTitle,
    metaDescription,
    h1,
    h2,
    h3,
    faqHeadings,
    navLabels,
    ctaTexts,
    combinedTextParts
  };
})();
