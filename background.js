// background.js — single source of truth for the break budget.

const CONFIG_DEFAULTS = {
  budgetMinutes: 50,
  siteFilter: "",
  breakPhrases: ["break"],
  lunchPhrases: ["lunch"],
  resumePhrases: ["available", "resume", "back"]
};

const STATE_DEFAULTS = {
  usedSeconds: 0,
  sessionStart: null,
  sessionType: null, // "break" | "lunch" | null
  lastResetDate: null
};

function todayString() {
  return new Date().toDateString();
}

async function getConfig() {
  return chrome.storage.sync.get(CONFIG_DEFAULTS);
}

async function getState() {
  return chrome.storage.local.get(STATE_DEFAULTS);
}

async function setState(partial) {
  await chrome.storage.local.set(partial);
}

// Resets the budget if the calendar day has rolled over since the last check.
async function checkDailyReset() {
  const state = await getState();
  const today = todayString();
  if (state.lastResetDate !== today) {
    const fresh = {
      usedSeconds: 0,
      sessionStart: null,
      sessionType: null,
      lastResetDate: today
    };
    await setState(fresh);
    return fresh;
  }
  return state;
}

async function startSession(type) {
  const state = await checkDailyReset();
  if (state.sessionStart) return; // already mid-session, ignore duplicate trigger
  await setState({ sessionStart: Date.now(), sessionType: type });
  await updateBadge();
}

async function endSession() {
  const state = await checkDailyReset();
  if (!state.sessionStart) return;
  const elapsed = (Date.now() - state.sessionStart) / 1000;
  await setState({
    usedSeconds: state.usedSeconds + elapsed,
    sessionStart: null,
    sessionType: null
  });
  await updateBadge();
}

async function manualReset() {
  await setState({
    usedSeconds: 0,
    sessionStart: null,
    sessionType: null,
    lastResetDate: todayString()
  });
  await updateBadge();
}

async function getCurrentUsedSeconds() {
  const state = await checkDailyReset();
  let used = state.usedSeconds;
  if (state.sessionStart) used += (Date.now() - state.sessionStart) / 1000;
  return used;
}

async function updateBadge() {
  const cfg = await getConfig();
  const used = await getCurrentUsedSeconds();
  const budgetSeconds = cfg.budgetMinutes * 60;
  const remaining = budgetSeconds - used;
  const remainingMinutes = Math.ceil(remaining / 60);

  let color;
  if (remaining <= 0) color = "#D93025";
  else if (remainingMinutes <= 10) color = "#D93025";
  else if (remainingMinutes <= 20) color = "#F2A65A";
  else color = "#2E9E5B";

  await chrome.action.setBadgeText({ text: String(remainingMinutes) });
  await chrome.action.setBadgeBackgroundColor({ color });
}

async function handleMessage(msg) {
  switch (msg.type) {
    case "startBreak":
      await startSession("break");
      return { ok: true };
    case "startLunch":
      await startSession("lunch");
      return { ok: true };
    case "resume":
      await endSession();
      return { ok: true };
    case "manualReset":
      await manualReset();
      return { ok: true };
    case "getStatus": {
      const cfg = await getConfig();
      const state = await checkDailyReset();
      const used = await getCurrentUsedSeconds();
      return { cfg, state, used };
    }
    default:
      return { ok: false };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  handleMessage(msg).then(sendResponse);
  return true; // keep the message channel open for the async response
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "heartbeat") updateBadge();
});

async function init() {
  await checkDailyReset();
  chrome.alarms.create("heartbeat", { periodInMinutes: 0.5 });
  await updateBadge();
}

chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(init);
