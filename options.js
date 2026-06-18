const DEFAULTS = {
  budgetMinutes: 50,
  breakKeywords: ["break"],
  lunchKeywords: ["lunch"],
  resumeLabel: "available"
};

const els = {
  budgetMinutes: document.getElementById("budgetMinutes"),
  breakKeywords: document.getElementById("breakKeywords"),
  lunchKeywords: document.getElementById("lunchKeywords"),
  resumeLabel: document.getElementById("resumeLabel"),
  saveBtn: document.getElementById("saveBtn"),
  savedMsg: document.getElementById("savedMsg")
};

function toCsv(arr) {
  return (arr || []).join(", ");
}

function fromCsv(str) {
  return str
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function load() {
  const cfg = await chrome.storage.sync.get(DEFAULTS);
  els.budgetMinutes.value = cfg.budgetMinutes;
  els.breakKeywords.value = toCsv(cfg.breakKeywords);
  els.lunchKeywords.value = toCsv(cfg.lunchKeywords);
  els.resumeLabel.value = cfg.resumeLabel;
}

async function save() {
  const cfg = {
    budgetMinutes: Math.max(1, Number(els.budgetMinutes.value) || DEFAULTS.budgetMinutes),
    breakKeywords: fromCsv(els.breakKeywords.value),
    lunchKeywords: fromCsv(els.lunchKeywords.value),
    resumeLabel: (els.resumeLabel.value || "available").trim().toLowerCase()
  };
  await chrome.storage.sync.set(cfg);
  els.savedMsg.textContent = "Saved ✓";
  setTimeout(() => (els.savedMsg.textContent = ""), 1800);
}

els.saveBtn.addEventListener("click", save);
load();
