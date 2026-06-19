const DEFAULTS = { budgetMinutes: 50, workGoalSeconds: 25798, dailyResetHour: 12 };

const els = {
  budgetMinutes:  document.getElementById("budgetMinutes"),
  workGoalHours:  document.getElementById("workGoalHours"),
  dailyResetHour: document.getElementById("dailyResetHour"),
  saveBtn:        document.getElementById("saveBtn"),
  savedMsg:       document.getElementById("savedMsg")
};

async function load() {
  const cfg = await chrome.storage.sync.get(DEFAULTS);
  els.budgetMinutes.value  = cfg.budgetMinutes;
  els.workGoalHours.value  = (cfg.workGoalSeconds / 3600).toFixed(3);
  els.dailyResetHour.value = cfg.dailyResetHour;
}

async function save() {
  const hours = parseFloat(els.workGoalHours.value) || 7.166;
  await chrome.storage.sync.set({
    budgetMinutes:  Math.max(1, parseInt(els.budgetMinutes.value) || 50),
    workGoalSeconds: Math.round(hours * 3600),
    dailyResetHour:  Math.min(23, Math.max(0, parseInt(els.dailyResetHour.value) || 12))
  });
  els.savedMsg.textContent = "Saved ✓";
  setTimeout(() => (els.savedMsg.textContent = ""), 1800);
}

els.saveBtn.addEventListener("click", save);
load();
