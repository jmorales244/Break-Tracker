// inject-main.js — runs in the page's own JS context (not the isolated
// content-script world) so it can see console.log calls made by the page's
// bundle. It does NOT read any application state directly, just watches the
// text the page already logs, and relays matching lines via postMessage to
// content.js, which is the only thing with access to extension APIs.

(function () {
  if (window.__breakBudgetHooked) return;
  window.__breakBudgetHooked = true;

  const originalLog = console.log.bind(console);

  function safeStringify(value) {
    if (typeof value === "string") return value;
    try {
      return JSON.stringify(value);
    } catch (e) {
      return String(value);
    }
  }

  console.log = function (...args) {
    try {
      const line = args.map(safeStringify).join(" ");
      const match = line.match(/Agent State Changed to\s+(.+)$/i);
      if (match) {
        window.postMessage({ __breakBudget: true, newState: match[1].trim() }, "*");
      }
    } catch (e) {
      // Never let this hook break the page's own logging.
    }
    return originalLog(...args);
  };
})();
