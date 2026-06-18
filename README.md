# Break Budget Tracker

Tracks a daily break/lunch budget (50 min by default) for InterpreterConnect
(`interpreterconnect.myllsworld.com`). It detects clicks on the platform's
own "Break", "Lunch", and "Go Available" buttons and starts/stops the timer
automatically — you don't click anything but your platform's own controls.

## Install / update (load unpacked)

1. Unzip this folder somewhere permanent.
2. Go to `chrome://extensions`, turn on **Developer mode**.
3. **First install:** click **Load unpacked**, select this folder.
   **Updating an existing install:** find the extension's card and click the
   circular reload icon (↻) — Chrome does NOT pick up file changes on its
   own, you have to reload it every time the files change.
4. The toolbar icon should show "50".

## How detection works

Two independent checks both feed the timer, so if one stops matching the
other still works:

1. **Click detection** — finds the nearest real button under whatever you
   clicked and checks its visible label: "Break" → break, "Lunch" → lunch,
   "Available" → back to work (matched as a whole word, so it correctly
   ignores "Unavailable").
2. **Console hook** — mirrors the "Agent State Changed to ..." line the
   page already logs, as a backup signal.

## Verifying it's working

Open DevTools on the InterpreterConnect tab (F12 → Console tab), click
Break or Lunch, and look for a line like:

    [BreakBudget] click on: "Break" -> action: startBreak

If you see that line and the popup/badge still doesn't update, the message
isn't reaching the background script — check `chrome://extensions` for a
red "Errors" link on this extension's card and send me what it says.

If you see no `[BreakBudget]` line at all, the click isn't reaching the
content script — possible causes: the extension wasn't reloaded after the
last update (see step 3 above), or the button lives inside an embedded
frame from a different domain (let me know and I'll widen what the
extension is allowed to watch).

## Day to day

- The toolbar badge always shows whole minutes remaining today (green →
  amber → red as it runs low; goes negative/red if you go over).
- Click the icon any time for an exact mm:ss countdown, today's total used,
  and manual Start Break / Start Lunch / I'm Back buttons — a fallback if a
  click is ever missed.
- The budget resets automatically at local midnight. There's also a manual
  "Reset today's budget" link in the popup.

## Notes

- Break and Lunch both draw from the same combined daily budget.
- If InterpreterConnect ever moves to a different domain, update the
  `matches` and `host_permissions` entries in `manifest.json` and reload
  the extension.
