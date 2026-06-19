const CIRC = 2 * Math.PI * 50; // 314.159

// Elements
const statusDot     = document.getElementById("statusDot");
const statusLabel   = document.getElementById("statusLabel");
const workTimer     = document.getElementById("workTimer");
const goalBadge     = document.getElementById("goalBadge");
const workFill      = document.getElementById("workFill");
const workPct       = document.getElementById("workPct");
const breakTimeLeft = document.getElementById("breakTimeLeft");
const ringFg        = document.getElementById("ringFg");
const usedToday     = document.getElementById("usedToday");
const budgetTotal   = document.getElementById("budgetTotal");
const actions       = document.getElementById("actions");
const resetBtn      = document.getElementById("resetBtn");
const settingsBtn   = document.getElementById("settingsBtn");

function fmtHMS(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function fmtMS(seconds) {
  const s = Math.floor(Math.abs(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return (seconds < 0 ? "-" : "") + `${m}:${String(r).padStart(2, "0")}`;
}

function send(type) {
  return chrome.runtime.sendMessage({ type });
}

async function render() {
  const { cfg, state, used, workUsed } = await send("getStatus");

  const budgetSec = cfg.budgetMinutes * 60;
  const goalSec   = cfg.workGoalSeconds;
  const remaining = budgetSec - used;

  // ── Work timer ──────────────────────────────────────────────────────────────
  workTimer.textContent = fmtHMS(workUsed);

  const goalH = Math.floor(goalSec / 3600);
  const goalM = Math.floor((goalSec % 3600) / 60);
  goalBadge.textContent = `/ ${goalH}h ${goalM}m`;

  const pct = Math.min(100, Math.round((workUsed / goalSec) * 100));
  workFill.style.width = pct + "%";
  workFill.className = "progress-bar-fill" + (pct >= 100 ? " red" : pct >= 80 ? " amber" : "");
  workPct.textContent = pct + "%";

  // ── Break ring ──────────────────────────────────────────────────────────────
  const fraction = Math.min(1, Math.max(0, used / budgetSec));
  ringFg.setAttribute("stroke-dashoffset", String(CIRC * fraction));
  ringFg.style.stroke = remaining <= 0 ? "var(--red)"
    : remaining <= 600  ? "var(--red)"
    : remaining <= 1200 ? "var(--amber)"
    : "var(--amber)";

  breakTimeLeft.textContent = fmtMS(remaining);
  usedToday.textContent     = fmtMS(used);
  budgetTotal.textContent   = fmtMS(budgetSec);

  // ── Status header ───────────────────────────────────────────────────────────
  statusDot.className = "status-dot";
  if (state.loggedOut) {
    statusDot.classList.add("out");
    statusLabel.textContent = "Logged out";
  } else if (state.sessionType === "break") {
    statusDot.classList.add("break");
    statusLabel.textContent = "On break";
  } else if (state.sessionType === "lunch") {
    statusDot.classList.add("break");
    statusLabel.textContent = "On lunch";
  } else if (state.workSessionStart) {
    statusDot.classList.add("working");
    statusLabel.textContent = "Working — Available";
  } else if (state.workStarted) {
    statusDot.classList.add("working");
    statusLabel.textContent = "Working — Unavailable";
  } else {
    statusLabel.textContent = "Not started";
  }

  if (remaining <= 0) statusDot.classList.add("over");

  renderActions(state);
}

function renderActions(state) {
  actions.innerHTML = "";

  if (state.loggedOut) {
    // Nothing to show — shift is over.
    return;
  }

  if (state.sessionStart) {
    // Mid break/lunch — only "I'm back"
    const btn = document.createElement("button");
    btn.className = "primary";
    btn.textContent = "I'm back";
    btn.onclick = async () => { await send("resume"); render(); };
    actions.appendChild(btn);
  } else {
    // Manual fallbacks
    const bBreak = document.createElement("button");
    bBreak.textContent = "Start break";
    bBreak.onclick = async () => { await send("startBreak"); render(); };

    const bLunch = document.createElement("button");
    bLunch.textContent = "Start lunch";
    bLunch.onclick = async () => { await send("startLunch"); render(); };

    const bAvail = document.createElement("button");
    bAvail.className = "primary";
    bAvail.textContent = state.workStarted ? "Go Available" : "Start shift";
    bAvail.onclick = async () => {
      await send("available");
      await send("resume");
      render();
    };

    actions.appendChild(bBreak);
    actions.appendChild(bLunch);
    actions.appendChild(bAvail);
  }
}

resetBtn.onclick = async () => {
  if (confirm("Reset today's break time back to 0?")) {
    await send("manualReset");
    render();
  }
};

settingsBtn.onclick = () => chrome.runtime.openOptionsPage();

render();
setInterval(render, 1000);
