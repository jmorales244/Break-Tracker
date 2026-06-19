(function () {

  // ── 1. Console hook relay ──────────────────────────────────────────────────

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.__breakBudget !== true || data.event !== "stateChange") return;

    const state = String(data.state || "").trim().toLowerCase();
    console.debug("[BreakBudget] state change:", JSON.stringify(state));

    if (state === "available") {
      chrome.runtime.sendMessage({ type: "available" });
      chrome.runtime.sendMessage({ type: "resume" });
      return;
    }

    if (state.includes("break")) {
      chrome.runtime.sendMessage({ type: "startBreak" });
      return;
    }

    if (state.includes("lunch")) {
      chrome.runtime.sendMessage({ type: "startLunch" });
      return;
    }

    // ANY other unavailable reason (tab switch, reject, bare "Unavailable", etc.)
    // pauses the work timer without touching the break budget.
    chrome.runtime.sendMessage({ type: "pauseWork" });
  });

  // ── 2. Click detection — Log Out + fallback ────────────────────────────────

  const LOG_OUT_RE = /\blog\s*out\b/i;
  const BREAK_RE   = /\bbreak\b/i;
  const LUNCH_RE   = /\blunch\b/i;
  const AVAIL_RE   = /\bavailable\b/i;

  function getButtonText(el) {
    let node = el;
    for (let i = 0; i < 6; i++) {
      const tag  = node.tagName || "";
      const role = node.getAttribute && node.getAttribute("role");
      if (tag === "BUTTON" || tag === "A" || role === "button") {
        return (node.innerText || node.textContent || "").trim();
      }
      if (!node.parentElement) break;
      node = node.parentElement;
    }
    return (el.innerText || el.textContent || "").trim();
  }

  document.addEventListener("click", (e) => {
    const text = getButtonText(e.target);
    if (!text) return;
    console.debug("[BreakBudget] click text:", JSON.stringify(text));

    if (LOG_OUT_RE.test(text)) { chrome.runtime.sendMessage({ type: "logout" });     return; }
    if (BREAK_RE.test(text))   { chrome.runtime.sendMessage({ type: "startBreak" }); return; }
    if (LUNCH_RE.test(text))   { chrome.runtime.sendMessage({ type: "startLunch" }); return; }
    if (AVAIL_RE.test(text)) {
      chrome.runtime.sendMessage({ type: "available" });
      chrome.runtime.sendMessage({ type: "resume" });
    }
  }, true);

})();
