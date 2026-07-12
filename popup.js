// PerfMark Radar — popup script
// Injects the content script into the active tab, then runs everything
// locally in this file: hook classification, keyword-signal extraction,
// and rule-based idea generation. No external API calls are made — this
// file is the single place where local "AI-lite" analysis happens, so it
// can later be swapped for a real AI call without touching the scraping
// or rendering code.

// ---------- Ad library URLs ----------
// General/global entry points. Google Ads Transparency Center, Meta Ad
// Library, and TikTok Ads Library are opened at their landing/search pages
// — search by brand name manually once there. LinkedIn has no public ad
// library, so this is a placeholder you can swap for your preferred ad-spy
// tool.
const AD_LIBRARY_URLS = {
  google: "https://adstransparency.google.com/",
  meta: "https://www.facebook.com/ads/library/",
  linkedin: "https://www.linkedin.com/ad-library/home",
  tiktok: "https://library.tiktok.com/ads"
};

// ---------- Hook keyword dictionary ----------
const HOOK_RULES = [
  { label: "Price/Discount hook", keywords: ["discount", "save", "offer", "deal", "% off", "sale", "free"] },
  { label: "Speed hook", keywords: ["fast", "quick", "instant", "in minutes", "same day"] },
  { label: "Quality hook", keywords: ["quality", "premium", "best", "top-rated", "top rated"] },
  { label: "Social proof hook", keywords: ["trusted", "verified", "rated", "reviews", "customers", "5-star", "5 star"] },
  { label: "Guarantee hook", keywords: ["guarantee", "guaranteed", "risk-free", "risk free", "money back", "no commitment"] }
];

function classifyHooks(text) {
  const lower = text.toLowerCase();
  return HOOK_RULES.filter((rule) => rule.keywords.some((kw) => lower.includes(kw))).map((rule) => rule.label);
}

function classifyCtaType(ctaText) {
  if (!ctaText) return "Not detected";
  const lower = ctaText.toLowerCase();

  if (lower.includes("demo")) return "Book a demo";
  if (lower.includes("quote")) return "Get a quote";
  if (lower.includes("sign up") || lower.includes("signup")) return "Sign up";
  if (lower.includes("trial")) return "Free trial";
  if (lower.includes("buy") || lower.includes("shop")) return "Purchase";
  if (lower.includes("subscribe")) return "Subscribe";
  if (lower.includes("download")) return "Download";
  if (lower.includes("contact")) return "Contact sales";
  if (lower.includes("apply")) return "Apply";
  if (lower.includes("join")) return "Join / Sign up";
  if (lower.includes("learn more")) return "Learn more (soft CTA)";

  return `Custom ("${ctaText}")`;
}

// ---------- Keyword signal extraction (local, no AI) ----------
// Category keyword dictionaries used to bucket extracted words/phrases.
// This is heuristic keyword matching only — it labels *signals visible on
// the page*, never claims to know actual paid search keywords.
const CATEGORY_RULES = [
  {
    key: "product",
    label: "Product",
    keywords: ["platform", "software", "app", "tool", "service", "solution", "system", "product", "suite", "dashboard"]
  },
  {
    key: "benefit",
    label: "Benefit",
    keywords: ["save", "faster", "easier", "boost", "increase", "improve", "grow", "results", "roi", "efficient", "simplify", "automate", "scale"]
  },
  {
    key: "painPoint",
    label: "Pain Point",
    keywords: ["struggle", "problem", "hard", "difficult", "frustrat", "stress", "complicated", "manual", "slow", "expensive", "waste", "hassle", "overwhelm"]
  },
  {
    key: "audience",
    label: "Audience",
    keywords: ["marketers", "agencies", "agency", "freelancers", "teams", "businesses", "startups", "enterprise", "developers", "founders", "ecommerce", "b2b", "b2c", "small business"]
  },
  {
    key: "trust",
    label: "Trust",
    keywords: ["trusted", "verified", "secure", "guarantee", "certified", "rated", "reviews", "testimonial", "case study", "award", "compliant", "5-star", "5 star"]
  },
  {
    key: "cta",
    label: "CTA",
    keywords: ["sign up", "signup", "get started", "book", "buy", "try", "download", "contact", "request", "subscribe", "join", "learn more", "get quote", "free trial"]
  }
];

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "for", "with", "your", "our", "you",
  "we", "to", "of", "in", "on", "at", "is", "are", "be", "it", "this", "that",
  "from", "as", "by", "us", "all", "more", "get", "how", "what", "why", "can",
  "do", "does", "will", "who", "which", "into", "than", "up", "out", "not",
  "no", "so", "if", "about", "now", "today"
]);

// Splits text into candidate keyword "phrases": single significant words
// plus adjacent word bigrams, so multi-word themes (e.g. "free trial") are
// captured, not just isolated words.
function extractCandidatePhrases(textParts) {
  const words = [];
  textParts.forEach((part) => {
    part
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => words.push(w));
  });

  const phrases = {};
  const addPhrase = (phrase) => {
    if (!phrase || phrase.length < 3) return;
    phrases[phrase] = (phrases[phrase] || 0) + 1;
  };

  words.forEach((word, i) => {
    if (!STOPWORDS.has(word)) addPhrase(word);
    if (i < words.length - 1) {
      const bigram = `${word} ${words[i + 1]}`;
      if (!STOPWORDS.has(word) || !STOPWORDS.has(words[i + 1])) {
        addPhrase(bigram);
      }
    }
  });

  return phrases;
}

// Categorizes extracted phrases into product/benefit/pain point/audience/
// trust/CTA buckets. Anything that repeats often but doesn't match a known
// category is surfaced as an "Inferred keyword theme" — clearly labeled as
// inferred, never presented as an actual/exact paid keyword.
function buildKeywordSignals(pageData) {
  const phrases = extractCandidatePhrases(pageData.combinedTextParts || []);
  const entries = Object.entries(phrases).sort((a, b) => b[1] - a[1]);

  const categorized = {};
  CATEGORY_RULES.forEach((rule) => (categorized[rule.key] = new Set()));
  const inferred = new Set();
  const matchedPhrases = new Set();

  entries.forEach(([phrase, count]) => {
    let matched = false;
    for (const rule of CATEGORY_RULES) {
      if (rule.keywords.some((kw) => phrase.includes(kw))) {
        categorized[rule.key].add(phrase);
        matched = true;
      }
    }
    if (matched) matchedPhrases.add(phrase);
  });

  // Repeated phrases (appear 2+ times) that weren't already categorized
  // become "inferred keyword themes" — signals worth noting but not tied
  // to a specific marketing category.
  entries
    .filter(([phrase, count]) => count >= 2 && !matchedPhrases.has(phrase))
    .slice(0, 8)
    .forEach(([phrase]) => inferred.add(phrase));

  const result = {};
  CATEGORY_RULES.forEach((rule) => {
    const list = Array.from(categorized[rule.key]).slice(0, 6);
    if (list.length) result[rule.label] = list;
  });
  if (inferred.size) {
    result["Inferred keyword themes"] = Array.from(inferred);
  }

  return result;
}

// ---------- Idea generation (rule-based, local) ----------
// Generates 5-10 practical, performance-marketing-flavored suggestions by
// checking what's present/missing in the scraped signals. Always pads with
// evergreen ideas so the list never comes up short.
function generateIdeas(pageData, hooks, ctaType, keywordSignals) {
  const ideas = [];
  const hasCategory = (label) => Boolean(keywordSignals[label] && keywordSignals[label].length);

  if (!hasCategory("Trust")) {
    ideas.push("No trust signals detected on this page — add testimonials, review scores, or client logos near your CTA.");
  }
  if (!hooks.includes("Social proof hook")) {
    ideas.push("Competitor doesn't lean on social proof — a \"trusted by X customers\" line could be a differentiator for your page.");
  }
  if (!hooks.includes("Guarantee hook")) {
    ideas.push("No guarantee/risk-reversal messaging found — consider a money-back guarantee or free-cancellation line to reduce friction.");
  }
  if (ctaType === "Learn more (soft CTA)" || ctaType === "Not detected") {
    ideas.push("Their primary CTA is soft or unclear — test a stronger, action-specific CTA (e.g. \"Get my free audit\") on your own page.");
  }
  if (hasCategory("Price")) {
    ideas.push("They're leading with price/discount — you could compete on value or speed instead of matching on price.");
  }
  if (!pageData.faqHeadings || pageData.faqHeadings.length === 0) {
    ideas.push("No FAQ section found on their page — adding one on yours can capture long-tail search intent and pre-handle objections.");
  } else {
    ideas.push("They have an FAQ section — mirror this with your own FAQ targeting the objections your sales team hears most.");
  }
  if (hasCategory("Pain Point")) {
    ideas.push("Their headline leans on pain-point language — test a headline on your site naming the same pain point more specifically.");
  } else {
    ideas.push("Their headline is feature/benefit-led with little pain-point framing — a pain-point-first headline could stand out by contrast.");
  }
  if (hasCategory("Audience")) {
    ideas.push(`They explicitly call out an audience segment — consider a dedicated landing page variant for that same segment.`);
  }

  // Evergreen ideas to top up the list if fewer than 5 were triggered.
  const evergreen = [
    "Add a comparison page (\"Us vs. [Competitor]\") targeting people evaluating both brands.",
    "Test placing a testimonial or review quote directly beside your main CTA button.",
    "Create a lead-capture offer (checklist, calculator, or free audit) above the fold.",
    "Add a short \"how it works\" 3-step visual near the hero to reduce perceived complexity.",
    "Run an A/B test on your headline swapping benefit language for outcome-specific numbers (e.g. \"in 14 days\")."
  ];

  let i = 0;
  while (ideas.length < 5 && i < evergreen.length) {
    ideas.push(evergreen[i]);
    i++;
  }

  return ideas.slice(0, 10);
}

// ---------- Rendering ----------
function renderKeywordSignals(keywordSignals) {
  const container = document.getElementById("keyword-groups");
  container.innerHTML = "";

  const groupKeys = Object.keys(keywordSignals);
  if (groupKeys.length === 0) {
    container.innerHTML = '<p class="hint">No keyword signals detected.</p>';
    return;
  }

  groupKeys.forEach((groupLabel) => {
    const wrapper = document.createElement("div");

    const title = document.createElement("p");
    title.className = "keyword-group-title";
    title.textContent = groupLabel;
    wrapper.appendChild(title);

    const tagsWrap = document.createElement("div");
    tagsWrap.className = "keyword-tags";
    keywordSignals[groupLabel].forEach((phrase) => {
      const tag = document.createElement("span");
      tag.className = "keyword-tag";
      tag.textContent = phrase;
      tagsWrap.appendChild(tag);
    });
    wrapper.appendChild(tagsWrap);

    container.appendChild(wrapper);
  });
}

function renderIdeas(ideas) {
  const list = document.getElementById("idea-list");
  list.innerHTML = "";
  ideas.forEach((idea) => {
    const li = document.createElement("li");
    li.className = "idea-item";
    li.textContent = idea;
    list.appendChild(li);
  });
}

// ---------- Shared state ----------
// Populated once per popup session so the Screenshot/Share section can
// reuse the same brand context that Brand Snapshot / Keyword Signals show,
// without re-scraping the page.
const state = {
  tabId: null,
  pageData: null,
  hooks: [],
  ctaType: "",
  keywordSignals: {},
  mainHeading: "",
  screenshotDataUrl: null,
  screenshotIsFullPage: false,
  auditLinks: [],
  auditFilter: "all"
};

function renderPageData(data) {
  document.getElementById("domain").textContent = data.domain || "Unknown";

  const mainHeading = (data.h1 && data.h1[0]) || data.metaTitle || "No H1 found on this page";
  document.getElementById("headline").textContent = mainHeading;

  const mainOffer = data.metaDescription || (data.h2 && data.h2[0]) || "No offer description found";
  document.getElementById("offer").textContent = mainOffer;

  const primaryCta = (data.ctaTexts && data.ctaTexts[0]) || "";
  const ctaType = classifyCtaType(primaryCta);
  document.getElementById("cta").textContent = ctaType;

  const combinedText = [
    ...(data.h1 || []),
    ...(data.h2 || []),
    ...(data.ctaTexts || [])
  ].join(" ");
  const hooks = classifyHooks(combinedText);

  const hooksEl = document.getElementById("hooks");
  hooksEl.innerHTML = "";
  if (hooks.length === 0) {
    const tag = document.createElement("span");
    tag.className = "tag tag-muted";
    tag.textContent = "No signals detected";
    hooksEl.appendChild(tag);
  } else {
    hooks.forEach((hookLabel) => {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = hookLabel;
      hooksEl.appendChild(tag);
    });
  }

  const keywordSignals = buildKeywordSignals(data);
  renderKeywordSignals(keywordSignals);

  const ideas = generateIdeas(data, hooks, ctaType, keywordSignals);
  renderIdeas(ideas);

  // Cache for reuse by the Screenshot/Share section.
  state.pageData = data;
  state.hooks = hooks;
  state.ctaType = ctaType;
  state.keywordSignals = keywordSignals;
  state.mainHeading = mainHeading;

  document.getElementById("status").textContent = "";
}

function renderError(message) {
  document.getElementById("status").textContent = message;
  document.getElementById("idea-list").innerHTML = `<li class="idea-item">${message}</li>`;
}

// ---------- Ad library buttons ----------
function wireLibraryButtons() {
  document.getElementById("btn-google").addEventListener("click", () => {
    chrome.tabs.create({ url: AD_LIBRARY_URLS.google });
  });
  document.getElementById("btn-meta").addEventListener("click", () => {
    chrome.tabs.create({ url: AD_LIBRARY_URLS.meta });
  });
  document.getElementById("btn-linkedin").addEventListener("click", () => {
    chrome.tabs.create({ url: AD_LIBRARY_URLS.linkedin });
  });
  document.getElementById("btn-tiktok").addEventListener("click", () => {
    chrome.tabs.create({ url: AD_LIBRARY_URLS.tiktok });
  });
}

// ---------- Screenshot: capture ----------
// captureVisibleTab is unlocked by the "activeTab" permission for the tab
// the user just invoked the extension on — no extra permission needed.
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function captureVisible() {
  const dataUrl = await chrome.tabs.captureVisibleTab(undefined, { format: "png" });
  return dataUrl;
}

// Reads scroll/height metrics from the page (runs in page context).
function readPageMetrics() {
  const doc = document.documentElement;
  return {
    scrollHeight: Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0),
    clientHeight: window.innerHeight,
    clientWidth: window.innerWidth,
    devicePixelRatio: window.devicePixelRatio || 1,
    originalScrollX: window.scrollX,
    originalScrollY: window.scrollY
  };
}

// Scrolls the page to a given Y position and waits a frame for repaint
// (runs in page context).
function scrollPageTo(y) {
  window.scrollTo(0, y);
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

// Basic full-page capture: scrolls in viewport-height steps, capturing a
// screenshot at each step, then stitches the slices into one tall canvas.
// Known limitation (labeled "basic" in the UI): sticky/fixed headers or
// cookie banners will repeat in every slice since they stay pinned while
// scrolling. Good enough for a quick competitor reference image.
async function captureFullPage(tabId) {
  const [{ result: metrics }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: readPageMetrics
  });

  const { scrollHeight, clientHeight, originalScrollY } = metrics;
  const steps = Math.max(1, Math.ceil(scrollHeight / clientHeight));
  const slices = [];

  for (let i = 0; i < steps; i++) {
    const targetY = Math.min(i * clientHeight, Math.max(0, scrollHeight - clientHeight));

    await chrome.scripting.executeScript({
      target: { tabId },
      func: scrollPageTo,
      args: [targetY]
    });

    // captureVisibleTab is rate-limited (~2/sec) — small delay avoids errors.
    await delay(350);

    const dataUrl = await captureVisible();
    slices.push({ dataUrl, y: targetY });
  }

  // Restore original scroll position.
  await chrome.scripting.executeScript({
    target: { tabId },
    func: scrollPageTo,
    args: [originalScrollY]
  });

  return stitchSlices(slices, scrollHeight);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function stitchSlices(slices, scrollHeight) {
  const images = await Promise.all(slices.map((s) => loadImage(s.dataUrl)));
  const width = images[0].width;

  // Each captured slice image is rendered at devicePixelRatio, so convert
  // the CSS-pixel scroll offsets we recorded into image-pixel offsets using
  // the ratio between captured image height and CSS viewport height.
  const pixelRatio = images[0].height / (window.innerHeight || images[0].height);
  const finalHeight = Math.min(
    Math.round(scrollHeight * pixelRatio) || images[0].height * images.length,
    32000 // Canvas height ceiling most browsers enforce.
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = finalHeight;

  const ctx = canvas.getContext("2d");
  images.forEach((img, i) => {
    const yOffset = Math.min(Math.round(slices[i].y * pixelRatio), finalHeight - img.height);
    ctx.drawImage(img, 0, Math.max(0, yOffset));
  });

  return canvas.toDataURL("image/png");
}

// ---------- Screenshot: render preview + context summary ----------
function renderScreenshotSummary() {
  const wrap = document.getElementById("screenshot-summary");
  const p = state.pageData || {};
  const keywordLine = Object.entries(state.keywordSignals || {})
    .map(([label, words]) => `${label}: ${words.slice(0, 3).join(", ")}`)
    .join(" · ") || "None detected";

  wrap.innerHTML = `
    <div><strong>Domain:</strong> ${p.domain || "Unknown"}</div>
    <div><strong>Heading:</strong> ${state.mainHeading || "—"}</div>
    <div><strong>CTA:</strong> ${state.ctaType || "—"}</div>
    <div><strong>Hooks:</strong> ${state.hooks.length ? state.hooks.join(", ") : "None detected"}</div>
    <div><strong>Keywords:</strong> ${keywordLine}</div>
  `;
}

function showScreenshotPreview(dataUrl) {
  const previewWrap = document.getElementById("screenshot-preview-wrap");
  const img = document.getElementById("screenshot-preview");
  img.src = dataUrl;
  previewWrap.classList.remove("hidden");
  renderScreenshotSummary();

  document.getElementById("btn-download").disabled = false;
  document.getElementById("btn-copy").disabled = false;
  document.getElementById("btn-share-toggle").disabled = false;
}

// ---------- Screenshot: download / copy ----------
function buildFileBaseName() {
  const domain = (state.pageData && state.pageData.domain) || "page";
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `perfmark-radar_${domain}_${timestamp}`;
}

function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function copyImageToClipboard(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

// ---------- Share text + links ----------
// No official compose APIs exist for WhatsApp/Slack/Email without OAuth,
// so this builds share-ready text and opens the platform's own prefilled
// link where one exists (WhatsApp, mailto). For Slack, text is copied to
// the clipboard for the user to paste into any channel/DM.
function buildShareText() {
  const p = state.pageData || {};
  const keywordLine = Object.entries(state.keywordSignals || {})
    .map(([label, words]) => `${label}: ${words.slice(0, 3).join(", ")}`)
    .join(" | ") || "None detected";

  return [
    `Competitor Brief — ${p.domain || "Unknown"}`,
    `Heading: ${state.mainHeading || "—"}`,
    `CTA: ${state.ctaType || "—"}`,
    `Hook signals: ${state.hooks.length ? state.hooks.join(", ") : "None detected"}`,
    `Keyword signals: ${keywordLine}`,
    `URL: ${p.url || ""}`,
    "",
    "(Screenshot captured separately in PerfMark Radar — attach the downloaded PNG.)"
  ].join("\n");
}

async function copyTextToClipboard(text) {
  await navigator.clipboard.writeText(text);
}

// ---------- Wiring ----------
function setScreenshotStatus(message) {
  document.getElementById("screenshot-status").textContent = message;
}

function wireScreenshotSection() {
  const captureBtn = document.getElementById("btn-capture");
  const downloadBtn = document.getElementById("btn-download");
  const copyBtn = document.getElementById("btn-copy");
  const shareToggleBtn = document.getElementById("btn-share-toggle");
  const shareMenu = document.getElementById("share-menu");

  captureBtn.addEventListener("click", async () => {
    if (!state.tabId) {
      setScreenshotStatus("No active tab to capture.");
      return;
    }

    const mode = document.querySelector('input[name="capture-mode"]:checked').value;
    captureBtn.disabled = true;
    setScreenshotStatus(mode === "fullpage" ? "Capturing full page…" : "Capturing…");

    try {
      const dataUrl = mode === "fullpage" ? await captureFullPage(state.tabId) : await captureVisible();
      state.screenshotDataUrl = dataUrl;
      state.screenshotIsFullPage = mode === "fullpage";
      showScreenshotPreview(dataUrl);
      setScreenshotStatus(
        mode === "fullpage"
          ? "Full-page capture done (basic — fixed headers may repeat)."
          : "Capture complete."
      );
    } catch (err) {
      setScreenshotStatus("Capture failed — this page may block screenshots.");
    } finally {
      captureBtn.disabled = false;
    }
  });

  downloadBtn.addEventListener("click", () => {
    if (!state.screenshotDataUrl) return;
    downloadDataUrl(state.screenshotDataUrl, `${buildFileBaseName()}.png`);
    setScreenshotStatus("Downloaded as PNG.");
  });

  copyBtn.addEventListener("click", async () => {
    if (!state.screenshotDataUrl) return;
    try {
      await copyImageToClipboard(state.screenshotDataUrl);
      setScreenshotStatus("Screenshot copied to clipboard.");
    } catch (err) {
      setScreenshotStatus("Copy failed — your browser may block clipboard image writes here.");
    }
  });

  shareToggleBtn.addEventListener("click", () => {
    shareMenu.classList.toggle("hidden");
  });

  document.getElementById("btn-share-text").addEventListener("click", async () => {
    await copyTextToClipboard(buildShareText());
    setScreenshotStatus("Share text copied — paste it anywhere.");
  });

  document.getElementById("btn-share-whatsapp").addEventListener("click", () => {
    const url = `https://wa.me/?text=${encodeURIComponent(buildShareText())}`;
    chrome.tabs.create({ url });
  });

  document.getElementById("btn-share-slack").addEventListener("click", async () => {
    await copyTextToClipboard(buildShareText());
    setScreenshotStatus("Slack-ready text copied — paste into any channel or DM.");
  });

  document.getElementById("btn-share-email").addEventListener("click", () => {
    const p = state.pageData || {};
    const subject = `Competitor Brief — ${p.domain || "Unknown"}`;
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildShareText())}`;
    chrome.tabs.create({ url });
  });
}

// ---------- Tabs ----------
function wireTabs() {
  const tabButtons = document.querySelectorAll(".tab-btn");
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });
}

// ---------- Website Audit: page-context scan function ----------
// Injected into the active tab via chrome.scripting.executeScript({ func }).
// Must be fully self-contained (no closures over popup.js variables) since
// it runs in the page's own execution context, not this file's.
function extractLinksForPage() {
  const MAX_LINKS = 150; // v1 cap — full-site crawling across pages is a future upgrade.
  const pageHostname = window.location.hostname.replace(/^www\./, "");
  const seen = new Set();
  const results = [];

  const anchors = Array.from(document.querySelectorAll("a[href]"));
  for (const a of anchors) {
    const href = a.href;
    if (!href || !/^https?:\/\//i.test(href)) continue; // skip mailto:, tel:, javascript:

    try {
      const u = new URL(href);
      const current = new URL(window.location.href);
      // Skip pure same-page fragment links (not real navigation targets).
      if (u.origin === current.origin && u.pathname === current.pathname && u.search === current.search && u.hash) {
        continue;
      }
      const key = u.origin + u.pathname + u.search;
      if (seen.has(key)) continue;
      seen.add(key);

      const hostname = u.hostname.replace(/^www\./, "");
      const text = (a.innerText || a.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 80);
      results.push({ url: u.href, text, internal: hostname === pageHostname, kind: "link" });
    } catch (e) {
      continue;
    }
  }

  const imgs = Array.from(document.querySelectorAll("img[src]"));
  for (const img of imgs) {
    const src = img.currentSrc || img.src;
    if (!src || !/^https?:\/\//i.test(src)) continue;
    try {
      const u = new URL(src);
      const key = "img:" + u.origin + u.pathname + u.search;
      if (seen.has(key)) continue;
      seen.add(key);
      const hostname = u.hostname.replace(/^www\./, "");
      results.push({
        url: u.href,
        text: img.alt ? img.alt.trim().slice(0, 80) : "(image)",
        internal: hostname === pageHostname,
        kind: "image"
      });
    } catch (e) {
      continue;
    }
  }

  return {
    pageHostname,
    total: results.length,
    truncated: results.length > MAX_LINKS,
    links: results.slice(0, MAX_LINKS)
  };
}

// ---------- Website Audit: link status checking ----------
async function checkAllLinks(items, onProgress) {
  const CONCURRENCY = 6;
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      const item = items[i];
      let result;
      try {
        result = await chrome.runtime.sendMessage({ type: "CHECK_LINK", url: item.url });
      } catch (err) {
        result = { ok: false, error: "Network error" };
      }
      Object.assign(item, classifyLinkResult(result));
      onProgress(item);
    }
  }

  const workerCount = Math.min(CONCURRENCY, items.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
}

function classifyLinkResult(result) {
  if (!result || !result.ok) {
    return { status: "broken", code: (result && result.error) || "Error" };
  }
  if (result.redirected) {
    return result.status >= 400 ? { status: "broken", code: result.status } : { status: "redirect", code: result.status };
  }
  return result.status >= 400 ? { status: "broken", code: result.status } : { status: "working", code: result.status };
}

function explainLink(item) {
  if (item.status === "checking") {
    return { explanation: "Checking…", action: "" };
  }
  if (item.status === "broken") {
    return {
      explanation: item.internal
        ? "Broken internal link — visitors and search engines can hit a dead end on your own site."
        : "Broken external link — the destination is unreachable or returning an error.",
      action: "Fix this broken link to improve user trust and SEO."
    };
  }
  if (item.status === "redirect") {
    return {
      explanation: "This link redirects before reaching its final destination — extra hops slow load time and can dilute SEO value.",
      action: "Update the link to point directly to the final URL."
    };
  }
  return { explanation: "Working correctly.", action: "No action needed." };
}

function statusLabel(item) {
  if (item.status === "checking") return "Checking…";
  if (item.status === "broken") return `Broken (${item.code})`;
  if (item.status === "redirect") return `Redirect (${item.code})`;
  return `Working (${item.code})`;
}

function buildAuditSummaryText(items) {
  const broken = items.filter((i) => i.status === "broken").length;
  const redirects = items.filter((i) => i.status === "redirect").length;
  const working = items.filter((i) => i.status === "working").length;
  return `Scanned ${items.length} links — ${working} working, ${redirects} redirects, ${broken} broken.`;
}

function setAuditStatus(message) {
  document.getElementById("audit-status").textContent = message;
}

function renderAuditList() {
  const list = document.getElementById("audit-list");
  list.innerHTML = "";

  const filtered = state.auditLinks.filter((item) => {
    if (state.auditFilter === "all") return true;
    return item.status === state.auditFilter;
  });

  if (!filtered.length) {
    list.innerHTML = '<li class="audit-empty">No links match this filter.</li>';
    return;
  }

  filtered.forEach((item) => {
    const { explanation, action } = explainLink(item);
    const li = document.createElement("li");
    li.className = "audit-item";

    const top = document.createElement("div");
    top.className = "audit-item-top";

    const statusBadge = document.createElement("span");
    statusBadge.className = `audit-badge audit-badge-${item.status}`;
    statusBadge.textContent = statusLabel(item);
    top.appendChild(statusBadge);

    const scopeBadge = document.createElement("span");
    scopeBadge.className = "audit-badge audit-badge-scope";
    scopeBadge.textContent = item.internal ? "Internal" : "External";
    top.appendChild(scopeBadge);

    if (item.kind === "image") {
      const kindBadge = document.createElement("span");
      kindBadge.className = "audit-badge audit-badge-scope";
      kindBadge.textContent = "Image";
      top.appendChild(kindBadge);
    }

    const urlEl = document.createElement("div");
    urlEl.className = "audit-url";
    urlEl.title = item.url;
    urlEl.textContent = item.url;

    const explainEl = document.createElement("div");
    explainEl.className = "audit-explain";
    explainEl.textContent = explanation;

    li.appendChild(top);
    li.appendChild(urlEl);
    li.appendChild(explainEl);

    if (action) {
      const actionEl = document.createElement("div");
      actionEl.className = "audit-action";
      actionEl.textContent = `👉 ${action}`;
      li.appendChild(actionEl);
    }

    list.appendChild(li);
  });
}

async function runAudit() {
  const scanBtn = document.getElementById("btn-scan-audit");
  if (!state.tabId) {
    setAuditStatus("No active tab to scan.");
    return;
  }

  scanBtn.disabled = true;
  state.auditLinks = [];
  renderAuditList();
  setAuditStatus("Scanning links on this page…");

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: state.tabId },
      func: extractLinksForPage
    });

    if (!result || !result.links.length) {
      setAuditStatus("No links found on this page.");
      return;
    }

    state.auditLinks = result.links.map((l) => ({ ...l, status: "checking", code: null }));
    renderAuditList();
    setAuditStatus(
      `Checking ${state.auditLinks.length} links${result.truncated ? " (capped at 150 for v1 — full-site scanning is a future upgrade)" : ""}…`
    );

    await checkAllLinks(state.auditLinks, () => renderAuditList());

    setAuditStatus(buildAuditSummaryText(state.auditLinks));
  } catch (err) {
    setAuditStatus("Scan failed — this page may block scripting.");
  } finally {
    scanBtn.disabled = false;
  }
}

function wireAuditSection() {
  document.getElementById("btn-scan-audit").addEventListener("click", runAudit);

  const filterBtns = document.querySelectorAll(".audit-filter-btn");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.auditFilter = btn.dataset.filter;
      renderAuditList();
    });
  });
}

// ---------- Tracking Tags: page-context scan function ----------
// Self-contained for the same reason as extractLinksForPage: it runs
// injected into the page, not in popup.js's own context. Detection is based
// on script src/inline text patterns (readable via the DOM regardless of
// the content-script world), so it works without extra permissions.
function detectTagsInPage() {
  const scripts = Array.from(document.scripts);
  const srcList = scripts.map((s) => s.src).filter(Boolean);
  const inlineText = scripts.filter((s) => !s.src).map((s) => s.textContent || "").join("\n");
  const noscriptText = Array.from(document.querySelectorAll("noscript")).map((n) => n.innerHTML || "").join("\n");
  const srcText = srcList.join("\n");
  const allText = srcText + "\n" + inlineText + "\n" + noscriptText;

  const firstMatch = (re, text) => {
    const m = text.match(re);
    return m ? m[1] : null;
  };

  const results = [];

  const ga4Id =
    firstMatch(/googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/i, srcText) ||
    firstMatch(/gtag\(\s*['"]config['"]\s*,\s*['"](G-[A-Z0-9]+)['"]/i, inlineText) ||
    firstMatch(/(G-[A-Z0-9]{6,})/, allText);
  results.push({ key: "ga4", name: "Google Analytics 4", detected: !!ga4Id, id: ga4Id });

  const gtmId =
    firstMatch(/googletagmanager\.com\/gtm\.js\?id=(GTM-[A-Z0-9]+)/i, srcText) ||
    firstMatch(/(GTM-[A-Z0-9]+)/, allText);
  results.push({ key: "gtm", name: "Google Tag Manager", detected: !!gtmId, id: gtmId });

  const adsId = firstMatch(/(AW-[0-9]+)/, allText);
  results.push({ key: "gads", name: "Google Ads Tag", detected: !!adsId, id: adsId });

  const metaPixelId =
    firstMatch(/fbq\(\s*['"]init['"]\s*,\s*['"]?(\d{6,})/i, inlineText) ||
    firstMatch(/facebook\.com\/tr\?id=(\d{6,})/i, allText);
  const metaScriptPresent = /connect\.facebook\.net\/.*fbevents\.js/i.test(srcText) || /fbq\(/.test(inlineText);
  results.push({ key: "meta", name: "Meta Pixel", detected: !!metaPixelId || metaScriptPresent, id: metaPixelId });

  const liId =
    firstMatch(/_linkedin_partner_id\s*=\s*["'](\d+)["']/i, inlineText) ||
    firstMatch(/px\.ads\.linkedin\.com\/collect\/\?pid=(\d+)/i, allText);
  const liScriptPresent = /snap\.licdn\.com\/li\.lms-analytics\/insight\.min\.js/i.test(srcText);
  results.push({ key: "linkedin", name: "LinkedIn Insight Tag", detected: !!liId || liScriptPresent, id: liId });

  const ttqId =
    firstMatch(/ttq\.load\(\s*['"]([A-Z0-9]+)['"]/i, inlineText) ||
    firstMatch(/sdkid=([A-Z0-9]+)/i, srcText);
  const ttqScriptPresent = /analytics\.tiktok\.com\/i18n\/pixel\/events\.js/i.test(srcText);
  results.push({ key: "tiktok", name: "TikTok Pixel", detected: !!ttqId || ttqScriptPresent, id: ttqId });

  return results;
}

const TAG_ADVICE = {
  ga4: {
    detected: "Tracking traffic and engagement with GA4.",
    missing: "Add GA4 before launching paid campaigns so you can measure results."
  },
  gtm: {
    detected: "Tag Manager is installed — makes future tag changes easier without code edits.",
    missing: "Consider adding Google Tag Manager to manage tags without code changes."
  },
  gads: {
    detected: "Google Ads conversion tracking tag found.",
    missing: "Add the Google Ads tag before running Google Ads campaigns to track conversions."
  },
  meta: {
    detected: "Meta Pixel found — enables Facebook/Instagram ad tracking and retargeting.",
    missing: "Add Meta Pixel before running Facebook/Instagram ads to enable retargeting."
  },
  linkedin: {
    detected: "LinkedIn Insight Tag found — enables LinkedIn ad tracking and retargeting.",
    missing: "Add LinkedIn Insight Tag if you plan to run LinkedIn ads."
  },
  tiktok: {
    detected: "TikTok Pixel found — enables TikTok ad tracking and retargeting.",
    missing: "Add TikTok Pixel before running TikTok ads."
  }
};

function setTagsStatus(message) {
  document.getElementById("tags-status").textContent = message;
}

function renderTagResults(tags) {
  const wrap = document.getElementById("tags-list");
  wrap.innerHTML = "";

  tags.forEach((tag) => {
    const advice = TAG_ADVICE[tag.key] || {};
    const card = document.createElement("div");
    card.className = `tag-card ${tag.detected ? "tag-detected" : "tag-missing"}`;

    const top = document.createElement("div");
    top.className = "tag-card-top";

    const nameEl = document.createElement("span");
    nameEl.className = "tag-name";
    nameEl.textContent = tag.name;

    const badge = document.createElement("span");
    badge.className = `tag-status-badge ${tag.detected ? "badge-good" : "badge-warn"}`;
    badge.textContent = tag.detected ? "Detected" : "Missing";

    top.appendChild(nameEl);
    top.appendChild(badge);
    card.appendChild(top);

    if (tag.id) {
      const idEl = document.createElement("div");
      idEl.className = "tag-id";
      idEl.innerHTML = `ID: <code></code>`;
      idEl.querySelector("code").textContent = tag.id;
      card.appendChild(idEl);
    }

    const noteEl = document.createElement("div");
    noteEl.className = "tag-note";
    noteEl.textContent = tag.detected ? advice.detected || "Detected on this page." : advice.missing || "Not detected on this page.";
    card.appendChild(noteEl);

    wrap.appendChild(card);
  });
}

async function runTagScan() {
  const scanBtn = document.getElementById("btn-scan-tags");
  if (!state.tabId) {
    setTagsStatus("No active tab to scan.");
    return;
  }

  scanBtn.disabled = true;
  setTagsStatus("Scanning tracking tags…");

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: state.tabId },
      func: detectTagsInPage
    });

    renderTagResults(result || []);
    const detectedCount = (result || []).filter((t) => t.detected).length;
    setTagsStatus(`Scan complete — ${detectedCount} of ${(result || []).length} tags detected.`);
  } catch (err) {
    setTagsStatus("Scan failed — this page may block scripting.");
  } finally {
    scanBtn.disabled = false;
  }
}

function wireTagsSection() {
  document.getElementById("btn-scan-tags").addEventListener("click", runTagScan);
}

// ---------- Main ----------
async function init() {
  wireTabs();
  wireLibraryButtons();
  wireScreenshotSection();
  wireAuditSection();
  wireTagsSection();

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!activeTab || !activeTab.id) {
      renderError("No active tab found.");
      return;
    }

    // Restricted pages (chrome://, the Chrome Web Store, etc.) can't be scripted.
    if (!activeTab.url || !/^https?:\/\//i.test(activeTab.url)) {
      renderError("This page can't be analyzed (unsupported URL).");
      return;
    }

    state.tabId = activeTab.id;

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      files: ["contentScript.js"]
    });

    if (!result) {
      renderError("Could not read data from this page.");
      return;
    }

    renderPageData(result);
  } catch (err) {
    renderError("Unable to analyze this page.");
  }
}

document.addEventListener("DOMContentLoaded", init);
