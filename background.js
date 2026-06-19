// background.js
// Manages two independent clocks:
//
//  BREAK BUDGET  — counts UP during Break/Lunch, capped at budgetMinutes (50).
//  WORK TIMER    — counts UP whenever agent is logged in and Available.
//                  Starts on the FIRST "Available" after login.
//                  Pauses ONLY when a Break or Lunch session begins.
//                  Resumes when "Available" again after Break/Lunch.
//                  Stops permanently when "Log Out" is clicked.
//                  Any other unavailable reason (reject, tab switch…) does
//                  NOT pause the work timer.
//
// Daily reset fires at noon (configurable). A shift spanning midnight
// (e.g. 4:30pm – 12:30am) sits inside the same logical day because noon
// is always outside the shift window.

const CONFIG_DEFAULTS = {
  budgetMinutes: 50,
  workGoalSeconds: 25798,   // 7.166 hours exactly = 7h 9m 58s
  dailyResetHour: 12        // noon
};

const STATE_DEFAULTS = {
  // Break / lunch budget
  usedSeconds: 0,
  sessionStart: null,       // timestamp when current break/lunch started
  sessionType: null,        // "break" | "lunch" | null

  // Work timer
  workSeconds: 0,
  workSessionStart: null,   // timestamp when current "available" block started
  workStarted: false,       // true after first Available click ever today
  loggedOut: false,         // true once Log Out is clicked; freezes work timer

  lastResetKey: null
};

// Logical-day key: shifts the day boundary to dailyResetHour so a shift
// spanning midnight never gets split.
function logicalDayKey(resetHour) {
  const shifted = new Date(Date.now() - resetHour * 3_600_000);
  return shifted.toDateString();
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

async function checkDailyReset() {
  const cfg = await getConfig();
  const state = await getState();
  const key = logicalDayKey(cfg.dailyResetHour);
  if (state.lastResetKey !== key) {
    const fresh = { ...STATE_DEFAULTS, lastResetKey: key };
    await setState(fresh);
    return fresh;
  }
  return state;
}

// ── Break / lunch budget ──────────────────────────────────────────────────────

async function startBreakSession(type) {
  const state = await checkDailyReset();

  // Pause the work timer first (only pause for break/lunch).
  if (state.workSessionStart && !state.loggedOut) {
    const elapsed = (Date.now() - state.workSessionStart) / 1000;
    await setState({
      workSeconds: (state.workSeconds || 0) + elapsed,
      workSessionStart: null
    });
  }

  // Start the break/lunch clock (ignore if one is already running).
  if (!state.sessionStart) {
    await setState({ sessionStart: Date.now(), sessionType: type });
  }

  await updateBadge();
}

async function endBreakSession() {
  const state = await checkDailyReset();

  // Bank break/lunch time.
  if (state.sessionStart) {
    const elapsed = (Date.now() - state.sessionStart) / 1000;
    await setState({
      usedSeconds: (state.usedSeconds || 0) + elapsed,
      sessionStart: null,
      sessionType: null
    });
  }

  // Resume the work timer (if not logged out and work was already started).
  const fresh = await getState();
  if (fresh.workStarted && !fresh.loggedOut && !fresh.workSessionStart) {
    await setState({ workSessionStart: Date.now() });
  }

  await updateBadge();
}

async function manualResetBudget() {
  const cfg = await getConfig();
  await setState({
    usedSeconds: 0,
    sessionStart: null,
    sessionType: null,
    lastResetKey: logicalDayKey(cfg.dailyResetHour)
  });
  await updateBadge();
}

async function getCurrentBreakUsedSeconds() {
  const state = await checkDailyReset();
  let used = state.usedSeconds || 0;
  if (state.sessionStart) used += (Date.now() - state.sessionStart) / 1000;
  return used;
}

// ── Work timer ────────────────────────────────────────────────────────────────

// Called on any non-break/lunch unavailable state (tab switch, reject, etc.)
// Pauses the work timer without touching the break budget.
async function pauseWorkOnly() {
  const state = await checkDailyReset();
  if (!state.workSessionStart || state.loggedOut) return;
  const elapsed = (Date.now() - state.workSessionStart) / 1000;
  await setState({
    workSeconds: (state.workSeconds || 0) + elapsed,
    workSessionStart: null
  });
  await updateBadge();
}

// Called on every "Agent State Changed to Available".
async function handleAvailable() {
  const state = await checkDailyReset();
  if (state.loggedOut) return;                   // frozen after logout
  if (state.workSessionStart) return;             // already running

  // If there's a break/lunch session open, don't start the work timer yet —
  // that will happen when endBreakSession() is called.
  if (state.sessionStart) return;

  await setState({ workStarted: true, workSessionStart: Date.now() });
  await updateBadge();
}

// Called when Log Out button is clicked.
async function handleLogout() {
  const state = await checkDailyReset();

  // Bank any ongoing break/lunch time.
  if (state.sessionStart) {
    const elapsed = (Date.now() - state.sessionStart) / 1000;
    await setState({
      usedSeconds: (state.usedSeconds || 0) + elapsed,
      sessionStart: null,
      sessionType: null
    });
  }

  // Bank and freeze work timer.
  const fresh = await getState();
  if (fresh.workSessionStart) {
    const elapsed = (Date.now() - fresh.workSessionStart) / 1000;
    await setState({
      workSeconds: (fresh.workSeconds || 0) + elapsed,
      workSessionStart: null,
      loggedOut: true
    });
  } else {
    await setState({ loggedOut: true });
  }

  await updateBadge();
}

async function getCurrentWorkSeconds() {
  const state = await checkDailyReset();
  let used = state.workSeconds || 0;
  if (state.workSessionStart) used += (Date.now() - state.workSessionStart) / 1000;
  return used;
}

// ── Badge: always shows break minutes remaining ───────────────────────────────

async function updateBadge() {
  const cfg = await getConfig();
  const used = await getCurrentBreakUsedSeconds();
  const budgetSeconds = cfg.budgetMinutes * 60;
  const remaining = Math.ceil((budgetSeconds - used) / 60);

  const color = remaining <= 0 ? "#D93025"
    : remaining <= 10 ? "#D93025"
    : remaining <= 20 ? "#F2A65A"
    : "#2E9E5B";

  await chrome.action.setBadgeText({ text: String(remaining) });
  await chrome.action.setBadgeBackgroundColor({ color });
}

// ── Message routing ───────────────────────────────────────────────────────────

async function handleMessage(msg) {
  switch (msg.type) {
    case "available":  await handleAvailable();            return { ok: true };
    case "pauseWork":  await pauseWorkOnly();              return { ok: true };
    case "startBreak": await startBreakSession("break");   return { ok: true };
    case "startLunch": await startBreakSession("lunch");   return { ok: true };
    case "resume":     await endBreakSession();            return { ok: true };
    case "logout":     await handleLogout();               return { ok: true };
    case "manualReset": await manualResetBudget();         return { ok: true };
    case "getStatus": {
      const cfg   = await getConfig();
      const state = await checkDailyReset();
      const used  = await getCurrentBreakUsedSeconds();
      const workUsed = await getCurrentWorkSeconds();
      return { cfg, state, used, workUsed };
    }
    default: return { ok: false };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  handleMessage(msg).then(sendResponse);
  return true;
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
