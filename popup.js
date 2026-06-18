const CIRC = 2 * Math.PI * 50; // 314.159...

const statusDot = document.getElementById("statusDot");
const statusLabel = document.getElementById("statusLabel");
const timeLeft = document.getElementById("timeLeft");
const usedToday = document.getElementById("usedToday");
const budgetTotal = document.getElementById("budgetTotal");
const ringFg = document.getElementById("ringFg");
const actions = document.getElementById("actions");
const resetBtn = document.getElementById("resetBtn");
const settingsBtn = document.getElementById("settingsBtn");

function fmt(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function fmtSigned(seconds) {
  const sign = seconds < 0 ? "-" : "";
  return sign + fmt(Math.abs(seconds));
}

function send(type) {
  return chrome.runtime.sendMessage({ type });
}

async function render() {
  const { cfg, state, used } = await send("getStatus");
  const budgetSeconds = cfg.budgetMinutes * 60;
  const remaining = budgetSeconds - used;
  const fraction = Math.min(1, Math.max(0, used / budgetSeconds));

  ringFg.setAttribute("stroke-dashoffset", String(CIRC * fraction));
  ringFg.style.stroke = remaining <= 10 * 60
    ? "var(--red)"
    : remaining <= 20 * 60
      ? "var(--amber)"
      : "var(--green)";

  timeLeft.textContent = fmtSigned(remaining);
  usedToday.textContent = fmt(used);
  budgetTotal.textContent = fmt(budgetSeconds);

  statusDot.className = "status-dot";
  if (state.sessionStart) statusDot.classList.add("break");
  if (remaining <= 0) statusDot.classList.add("over");

  if (state.sessionType === "break") statusLabel.textContent = "On break";
  else if (state.sessionType === "lunch") statusLabel.textContent = "On lunch";
  else statusLabel.textContent = "Working";

  renderActions(Boolean(state.sessionStart));
}

function renderActions(inSession) {
  actions.innerHTML = "";
  if (inSession) {
    const btn = document.createElement("button");
    btn.className = "primary";
    btn.textContent = "I'm back";
    btn.onclick = async () => { await send("resume"); render(); };
    actions.appendChild(btn);
  } else {
    const breakBtn = document.createElement("button");
    breakBtn.textContent = "Start break";
    breakBtn.onclick = async () => { await send("startBreak"); render(); };

    const lunchBtn = document.createElement("button");
    lunchBtn.textContent = "Start lunch";
    lunchBtn.onclick = async () => { await send("startLunch"); render(); };

    actions.appendChild(breakBtn);
    actions.appendChild(lunchBtn);
  }
}

resetBtn.onclick = async () => {
  if (confirm("Reset today's used break time back to 0?")) {
    await send("manualReset");
    render();
  }
};

settingsBtn.onclick = () => chrome.runtime.openOptionsPage();

render();
setInterval(render, 1000);
