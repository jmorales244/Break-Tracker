// content.js — isolated world. Two independent detection paths feed the
// same background messages, so if one ever breaks the other still works:
//
//  1) Click detection: finds the nearest real button/link ancestor of
//     whatever was clicked, and checks its visible label against
//     whole-word patterns for "break", "lunch", and "available" (word
//     boundaries mean "available" does NOT match inside "Unavailable").
//  2) Console hook relay: listens for the message posted by inject-main.js,
//     which mirrors the page's own "Agent State Changed to ..." log line.
//
// Open DevTools on the work site and look for lines starting with
// "[BreakBudget]" to see exactly what this script is detecting.

(function () {
  const BREAK_RE = /\bbreak\b/i;
  const LUNCH_RE = /\blunch\b/i;
  const AVAILABLE_RE = /\bavailable\b/i;

  function findClickableAncestor(el, maxDepth) {
    let node = el;
    let depth = 0;
    while (node && depth <= maxDepth) {
      const role = node.getAttribute && node.getAttribute("role");
      if (node.tagName === "BUTTON" || node.tagName === "A" || role === "button") {
        return node;
      }
      node = node.parentElement;
      depth++;
    }
    return el;
  }

  function classify(text) {
    if (AVAILABLE_RE.test(text)) return "resume";
    if (BREAK_RE.test(text)) return "startBreak";
    if (LUNCH_RE.test(text)) return "startLunch";
    return null;
  }

  document.addEventListener(
    "click",
    (e) => {
      const target = findClickableAncestor(e.target, 6);
      const text = (target.innerText || target.textContent || "").trim();
      if (!text) return;

      const action = classify(text);
      console.debug("[BreakBudget] click on:", JSON.stringify(text), "-> action:", action);

      if (action) chrome.runtime.sendMessage({ type: action });
    },
    true
  );

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.__breakBudget !== true) return;

    const newState = String(data.newState || "").trim();
    console.debug("[BreakBudget] console-hook state:", JSON.stringify(newState));

    const action = classify(newState);
    if (action) chrome.runtime.sendMessage({ type: action });
  });
})();
