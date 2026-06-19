// inject-main.js — MAIN world (runs inside the page's own JS context).
// Hooks console.log to intercept agent state lines and forwards them via
// postMessage to content.js, which has access to chrome.runtime.

(function () {
  if (window.__breakBudgetHooked) return;
  window.__breakBudgetHooked = true;

  const originalLog = console.log.bind(console);

  console.log = function (...args) {
    try {
      const line = args.map(a => typeof a === "string" ? a : "").join(" ");

      // "Agent State Changed to Available"
      // "Agent State Changed to Unavailable/Break"
      // "Agent State Changed to Unavailable/Lunch"
      // "Agent State Changed to Unavailable" (bare — login, reject, tab switch…)
      const match = line.match(/Agent State Changed to\s+(.+)$/i);
      if (match) {
        window.postMessage({ __breakBudget: true, event: "stateChange", state: match[1].trim() }, "*");
      }
    } catch (_) {}
    return originalLog(...args);
  };
})();
