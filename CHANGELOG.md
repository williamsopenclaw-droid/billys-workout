# CHANGELOG — billys-workout

The dated history of the app, **newest first**. Moved out of CLAUDE.md on 2026-09-24 to keep the rulebook short; rules still in force were folded into CLAUDE.md's **Current state** and **House rules**. "Rule #N" below means the House rules in CLAUDE.md.

When you ship something, add an entry at the top.

---

## 2026-12-29 — v67 (not yet deployed): "Reverse Fly" becomes "Dumbbell Reverse Fly"

William's request. **William is batching changes before the next deploy to save Netlify credits: commit locally, push only when he says.** Bump the version once for the whole batch (this one is v67).

- The plan uses **Dumbbell Reverse Fly**, a new catalog entry: Deltoids, 12–15, top 15, default 20 lb, the same as the old one. It's Face Pull's no-cable replacement in `CABLE_ALTS`, with the same cue.
- The old **Reverse Fly** stays in the catalog because exercise names identify history (logged days, Trends, "Last time"). It's listed in `RETIRED_NAMES` and `pickable()` keeps it out of every picker (`EX_BY_GROUP`, the slot editor and the fallbacks in the exercise and add modals). Days already logged with it still show it and keep their history.
- **The working weight carries over once:** on load, `RENAMED_FROM` copies the saved `Reverse Fly` weight to `Dumbbell Reverse Fly` if the save has no entry for the new name yet. After the next save the new name has its own weight. No saved data is edited.

Validation: syntax and 1,591 assertions passed. 9 deliberate mutations from a scratch copy of every tracked file (baseline checked first): all caught after a redundant `typeof` guard found by the first run was removed.

### Also in v67: add your own exercise

William's request: pick a muscle group, then **＋ Add your own…** at the end of that group's list.

- **Where:** the Add Exercise sheet (day editor) and the custom-workout "Add to …" sheet, as the last option of the Exercise dropdown (the name / rep target / bodyweight fields appear when it's picked). The Exercise settings swap list also has a **＋ Add your own…** chip, which opens a sheet with the muscle group preset, then swaps to the new exercise (respecting "Just this day / From now on").
- **Stored** in the current mode's progression (`PROGRESSION` or `TRAVEL_PROGRESSION`) as `{group, range, top, weight: '' | 'BW', custom: true}`. That's already saved wholesale, synced, backed up and restored, so no new storage is needed. `buildExByGroup()` now runs after loading saved data, so custom exercises appear in every picker for their group (and retired names stay hidden).
- **Checks** (`addCustomExercise`): the group must exist; the name is 2–40 characters with spaces collapsed and control characters dropped; it can't start with `= + - @` (no spreadsheet formulas in the CSV); a name that already exists (any case) is just used, not duplicated; a retired name is refused; the rep target must be `8-12`, `10`, `30-60 sec` or `8-12 / leg|arm|side` (`parseOwnRange`). Nothing is added on a bad entry.
- Names are user text, so they're escaped everywhere. This fixed the Add sheet's option list, which printed names raw.
- Not built: editing or deleting a custom exercise. They stay in the list once made.

Validation: 1,656 assertions; 18 deliberate mutations, all caught. Browser check at 375px on localhost (fetch stubbed, no sync code): picking "＋ Add your own…" shows the fields, Add puts the new exercise on the day and in saved data, it appears in the group's swap list, and the swap-list path replaces the slot. No overflow, no console errors, no sync calls.

## 2026-12-29 — v66: Wide and neutral pull-ups as separate exercises

William's request: split Upper A's "Pull-ups (Wide/Neutral)" into two exercises, **2 sets each, back to back** (his choice). Upper A is now: Barbell Bench Press, **Pull-ups (Wide Grip)**, **Pull-ups (Neutral Grip)**, Seated Cable Row, Seated Dumbbell Press, Face Pull, Tricep Pushdown (rope). Both grips already existed in the catalog (v53), so no new exercises were needed.

- **Saved plan choices don't shift.** Slot choices (`planSettings.slots`) are keyed by a slot's position, and inserting a slot would have moved every later choice onto the wrong exercise. `SLOT_KEYS` / `slotKey()` keep the original keys: Upper A is `[0, 1, '1n', 2, 3, 4, 5]`, so Neutral Grip gets the new key `'1n'` and Seated Cable Row is still key `2`. No saved data is rewritten, and an older build reading the same synced settings still agrees. A choice made on the old combined slot now applies to Wide Grip. **Any future inserted slot needs a new key the same way.**
- **History:** days already logged or edited keep "Pull-ups (Wide/Neutral)" (their pinned plan snapshot), and that history stays under the old name. The two grips start fresh in Trends and "Last time". Only untouched upcoming Upper A days show the pair.
- Tests that pinned Upper A positions were moved to the new layout (cable row 2→3, etc.), with the stored-key checks left on key `2`, which is the point.

Validation: syntax and 1,571 assertions passed. New tests cover the new template, unique keys per slot, choices saved under the old layout landing on the same exercises with the saved data unchanged, the `'1n'` key being saved and reset, pinned history keeping the combined name, and an untouched day getting the pair. 9 deliberate mutations from a scratch copy of every tracked file (baseline checked first): all caught. Browser check on localhost, fetch stubbed, at 375px: the next Upper A shows both grips, the More plan card lists both, no overflow, no console errors, no sync calls.

## 2026-12-16 — v65: Warm-up sets in the logger

William's request, with the design he approved: warm-ups on every exercise, sized per muscle group rather than "the first two lifts".

- **Where they come from:** 2 warm-ups on the first heavy compound lift for a muscle group (bench, squats, deadlifts, presses, rows, pulldowns, hip thrust, lunges: `isCompoundLift`), 1 on a later compound for a muscle already worked that day, 0 on everything else and on bodyweight/band loads (`defaultWarmups`). A normal Upper A: bench 2, pull-ups 0, cable row 1, dumbbell press 2, face pulls 0, pushdowns 0.
- **In the logger:** warm-ups come first, as amber outlined dots before the set dots ("Warm-up 1 of 2 · ~50% of 150 lb · then 2 working sets"). Suggested ~50% × 8 then ~70% × 5 of the working weight (40/60/80% with 3, rounded to the exercise's weight step); the steppers change them like any set. **Done · warm-up** logs it and starts a **1:00** rest; after the last warm-up the logger moves to set 1 at the working weight. Tapping a logged warm-up dot edits it (no rest).
- **Warm-ups −/＋ and Skip →** (0–4, this day only, saved on the day's plan entry as `warmups`) show only until the first working set is logged; − never drops below a logged warm-up. Logging a working set ends the warm-ups for that exercise.
- **Kept apart from working sets:** stored as `sess.warmup = [{weight, reps}]` (unknown fields kept); `logWarmup` never touches `sess.reps`, `sess.weight`, `done`, the progression weight or `syncProgression`. Trends, the history chart, "Last time", the CSV and `hasLog` read only working sets, so none of them change.
- Test harness: tests written before warm-ups get none by default (`defaultWarmups=()=>0`, like the Mon–Fri schedule pin); pass `{warmups:true}` to `app()` for the real default.

Validation: syntax and 1,550 assertions passed. 19 deliberate warm-up mutations from a scratch copy of every tracked file (baseline checked first), all caught after two gaps found by the first run were closed (band exercises whose names look compound; a weight that doesn't round evenly). One redundant draft check found the same way was removed instead. The v64 mutation set still passes (same one known-equivalent survivor). Browser check on localhost, fetch stubbed, no sync code, at 320/375/414px: real Upper A suggestions as above, warm-up → 1:00 rest → warm-up 2, no overflow, no console errors, no sync calls.

## 2026-12-16 — v64: Add / remove sets, screen stays on, ✨ estimate a typed meal

William's requests (his choices in brackets).

- **＋ Add set / − Remove set** above the Done button in the logger (just today). Same as Exercise settings → Sets: changes this day's plan through `editPlan` (pins the day), 1–6 sets; the saved routine is untouched. Adding a set to a finished exercise reopens it and prefills from the set before. **Remove never deletes a logged set** — it only removes an empty last set (and marks the exercise done again if the rest are logged). Both rerun `syncProgression`, so an approved raise rolls back when a new empty set means not every set is at the top.
- **Screen stays on in the logger** (10 minutes after the last tap). Screen Wake Lock: any click or typing while the logger is showing asks for it and restarts the 10 minutes; leaving the logger (any way, the back button included, via `render()` → `awakeAfterRender()`) or 10 quiet minutes releases it; coming back to the app inside the window asks again (phones drop the lock when the app is hidden). "☀ Screen stays on" shows under the exercise count while it's held. Phones that refuse or lack the API just time out as before. Session-only: nothing saved or synced.
- **✨ Estimate "…"** at the top of food search once 3+ letters are typed (AI with offline backup). With Sync and a connection, the words go to `/api/analyze-food`, which now accepts a **description with no photo** (same sync-code auth, its own text prompt, same strict schema and clamping). Anything else — no Sync, offline, any server error such as the AI not being set up — falls back to `roughEstimate()`, a built-in table of ~110 dishes and ~80 parts (typical single servings): whole dishes first, parts for the rest, a dish's own carb isn't counted twice ("chicken carbonara and spaghetti" = 950 kcal, once), amounts and sizes read ("2 slices", "half", "large"); nothing recognised → a plain 500 kcal "average meal". Either way the result only fills the open editor as editable rows; nothing saves until Save. AI rows are `source: 'ai'` as with photos; built-in rows are `source: 'est'`, **calories only** (protein/carbs/fat 0, labelled "Rough estimate · calories only"). The banner says which was used and why the AI wasn't.

Not done yet (waiting on William): warm-up sets. He asked why warm-ups would only be on the first two lifts; the answer (no specific study — coaching practice is per muscle group, and his plans train a new muscle with almost every exercise) and a proposal are in chat.

Validation: syntax and 1,461 assertions passed. 23 deliberate mutations from a scratch copy of every tracked file (baseline checked first): 22 caught; the survivor drops the "editor closed while waiting" guard in `fsEstimate`, which is equivalent (the late answer lands on a discarded draft that can't be saved) — same as the known photo guard. Browser check on localhost, fetch stubbed, no sync code, at 320/375/414px: Add set → 3 sets, "☀ Screen stays on" shown and released on leaving, estimate row and rough result render, no overflow, no sync calls; only console error is the pre-existing favicon 404. **The AI text estimate itself is unproven live** — like photo estimates, it depends on the Netlify AI Gateway env vars, which can't be checked from here without his sync code.

## 2026-12-15 — v63: History chart in the workout logger

William's request: see past results for the exercise you're on, weight and best set on one chart, on the same screen, below "How to · video · settings" and above the exercise list.

- `loggerHistoryChart(name, ds, i)` draws the last 10 sessions up to the day shown: **weight** as a solid lime line (left scale) and **best set** as a dashed sky line with square points (right scale, reps or seconds). Each line has its own scale, labelled with your real lowest and highest. The key shows the latest of each; tapping a point shows its date and value; **All sessions** opens Trends.
- Same numbers as Trends (`workoutTrendData`): a text weight (BW, a band, mixed loads) is a gap, never a point; sessions measured in reps and in seconds never share a line. Today's logged sets join as you go. Read-only: drawing it saves nothing.

Validation: syntax and 1,351 assertions passed; 16 deliberate mutations all caught (one survivor on the first run led to a reps-vs-seconds test). Browser check on localhost with sample history (no sync code): chart sits in the requested spot, today's set joined the line, no overflow at 320 or 375px, no console errors.

## 2026-12-15 — v62: Every exercise on Today, and one-tap check-ins

William's requests.

- **Today lists every exercise** (it showed the first three): number, name, sets × target, and the weight to use; done ones fade.
- **Start workout asks "How do you feel?"** — Strong / Normal / Weak, or Skip — then opens the workout. Only for today's workout before anything is logged, and not again once answered or skipped (the skip is remembered until the app is reopened, never saved).
- **Logging the final set asks "How did this workout go?"** — Great / Average / Poor, or Skip. "Workout finished" asks too if it wasn't answered. Today only; back-filling an old day never pops up.
- **The check-in is now these one-tap answers** (William chose to replace the Energy / Feeling dropdowns), saved as `checkIns[date].start|end.rating` beside the note. Older Energy / Feeling / sick answers are kept untouched and shown as "Earlier check-in: …"; Trends lists the new answer first.

Validation: syntax and 1,320 assertions passed (the v55 check-in UI tests were rewritten deliberately for the buttons; their storage checks still run). 18 deliberate mutations: 17 caught; the survivor removes a redundant index guard whose input the save check also refuses. The v60 and v61 mutation sets still pass. Browser check on localhost (no sync code): Start → Normal saved and opened the workout; final set → Great saved; no overflow at 320 or 375px; no console errors.

## 2026-12-15 — v61: New programme, and plan settings you control

Revamp gate 4 of 4, approved by William: fat loss while keeping strength, 3–5 days, ~1 hour, now using the rack's cable attachment and the heavier dumbbells.

- **Programme** (`GYM_TEMPLATES`): Upper A bench / pull-ups / seated cable row / seated DB press / face pull / rope pushdown; Lower A back squat / RDL (3 sets) / Bulgarian split squat / calf raise (3) / cable crunch; Upper B DB overhead press (3) / lat pulldown / DB bench / DB row / lateral raise / curl; Lower B front squat / hip thrust / sliding hamstring curl / reverse lunge / calf raise / dead bug. Existing names kept where possible so trends carry on; the catalog's old saved weights for the returning exercises were kept, as William asked (Lat Pulldown 200, Seated Cable Row 175, Face Pull 35, Pushdown 80, Cable Crunch 140, Hip Thrust 150, Front Squat 115).
- **History is safe:** gym days snapshot their exercise list when first logged or edited (`pinIfNeeded`), so the new plan only reaches days not yet touched.
- **Plan settings** (More → Workout plan, or Calendar → Plan settings), stored in `store.gym.planSettings` and synced:
  - **Training days** (`trainingDays`; default Mon/Tue/Thu/Fri, William's pick). The rotation fills those days; misses slide to the next one.
  - **Cable working / broken** (`cableOut`). While broken, every cable exercise on an untouched day shows its replacement (`CABLE_ALTS`: cable row → chest-supported DB row, face pull → reverse fly, pushdown → overhead DB extension, cable crunch → hanging leg raises, lat pulldown → chin-ups). (William’s cable wire is broken as of this release; he switches it to Broken himself — the app never changes it on its own.)
  - **Each slot's exercise and sets, from now on** (`slots`), with Reset to plan. Exercise settings on a workout day now offers **Just this day** (default) or **From now on**.
- Unknown fields in the settings survive edits and older builds; bad values fall back to the plan.

Validation: syntax and 1,277 assertions passed (old tests that pinned the previous plan's contents were updated deliberately; the Mon–Fri schedule tests run on a harness default, and new tests cover the real default). 28 new deliberate mutations caught (four survivors on the first run led to new tests), and the v60 logger set still passes. Browser check at 375px on localhost (no sync code): Broken swapped today's and upcoming cable exercises, a training-day tap moved the rotation, the slot sheet opens, no overflow or console errors.

## 2026-12-15 — v60: Log one exercise at a time

Revamp gate 3 of 4. A workout day now opens on a logger instead of the spreadsheet:

- **One exercise at a time:** "Upper A · 1 of 5", the name, "Set 1 of 2 · target 6-10", set dots (tap one to fix that set), and "Last time, Sep 23: 155 × 9, 8".
- **Big −/+ steppers** for weight (the exercise's own step: 5 lb barbell, 2.5 lb dumbbells) and reps (5 s for timed exercises like Plank). The numbers can also be typed. They start from what's logged, else the set before, else last session's same set, else the bottom of the range. Bodyweight and band exercises show a label, not a weight stepper.
- **Done · rest** logs the set through `logSet()` (pins the day and today's load, validates reps 0–999 and weight 0–2000/BW/bands, runs `syncProgression`, saves). The last set ticks the exercise done and moves to the next unfinished one. Editing an earlier set says "Save set N" and doesn't start a rest.
- **Rest timer:** 2:30 after the first two exercises of the day (main lifts), 1:15 after accessories, with +30 and Skip. Deadline-based, so it stays right if the phone sleeps; buzzes (where the phone allows) and says "Rest done".
- **Gym approval kept:** when every set hits the top, a button offers "raise the weight next time?" (opens Exercise settings); nothing rises on its own.
- **Folded away:** "How to · video · settings" (cue, form video, Trends, Exercise settings) and "Table view" (the old spreadsheet, day rules, edit day). Check-ins, notes and Add Exercise are unchanged.
- **Fix (pre-existing):** an exercise name with a double quote or backslash could break the table's weight handler and the swap list's onclick. Names there are now escaped for JS and then HTML.

Nothing new is stored: the logger writes the same `sessionLog` fields as the table; which exercise is on screen, the stepper numbers and the timer are session-only.

Validation: syntax and 1,204 assertions passed; 26 deliberate mutations caught from a passing tracked-file copy (two survivors on the first run led to new tests for day pinning without a weight change and progression roll-back). Browser check at 320 and 375px on localhost (no sync code): real taps through +reps, Done, rest countdown, next exercise; data survived a reload; table view matches; no overflow; no console errors. Header crowding beside the timer was fixed there.

## 2026-12-15 — v59: New look ("Night shift"), Today home screen, bottom tabs

Revamp gate 2 of 4 (William picked design B from the mockups). Look only; the workout logging table, food, sync and data are unchanged.

- **Theme:** near-black ground, lime accent (#C6F432, dark text on it), orange = upper body, sky = lower body. Barlow / Barlow Condensed from Google Fonts; `sw.js` keeps a copy after the first load so it looks the same offline (system font if never loaded). Theme/manifest colour #0E1012.
- **Bottom tab bar:** Today / Calendar / Food / More, replacing the header and the top Workout/Food/Admin switch. Section ids: `today` (new), `workout` (labelled Calendar), `food`, `admin` (labelled More, keeps `id="admin-seg"`). The sync badge (📴/⚠️) is now a small badge on More (`#admin-badge`).
- **Today (new home, `renderToday()`):** today's workout (or the next one on a rest day, as Preview) with sets count, first three working weights and a big Start / Continue / Review button; Food today (kcal left, protein to go, eaten vs burned); this week's workouts as a progress bar. A fresh install opens here; the remembered tab still wins.
- **Calendar tab:** a week list (this week and next, Mon–Sun) by default; Week/Month switch (`viewState.calView`, per device in the view prefs) to the existing month grid. Screen headings are a kicker + big condensed title, set by `screenHeading()`.
- **Workout day:** opening one (from Today or the Calendar) switches to the Calendar tab; the on-screen ← (`screenBack()`) goes where Android back would. Switching to the Calendar tab always shows the calendar, not a day left open.

Validation: syntax and 1,133 assertions passed (old assertions for the removed header/labels/default tab were updated deliberately; new ones cover the tabs, Today, the fuel numbers, escaping, back/Start, week list, Week/Month prefs and badge). Fifteen deliberate mutations caught from a passing tracked-file copy. Browser check at 320 and 375px on localhost (no sync code; the local-copy guard blocks Supabase): no horizontal overflow on any tab, sheets cover the tab bar, no console errors; fixed a week-list overflow and clipped Food sub-tabs found there.

## 2026-10-03 — v58: Simpler calendar navigation

Removed the Weekly workout view and renamed Monthly to Calendar. Calendar, Gym and Travel share one control row. Previous/next arrows flank the month name; Today sits below the heading. The daily workout screen and Gym/Travel histories are unchanged. Month navigation handles year boundaries and month-end dates without saving synced data.

Validation: syntax and 1072 assertions passed; seven deliberate mutations caught from a passing tracked-file copy. Browser checks passed at 320, 375 and 414px (including the longest Admin badge): no horizontal overflow, controls share a row, month arrows/Today/Gym/Travel work, no page errors. Screenshot reviewed and Today alignment corrected. Browser ran on isolated localhost with external requests blocked, fetch stubbed, and no sync code.

## 2026-10-02 — v57: Tap an exercise for its trends

Exercise names in daily/weekly workout rows now open the selected exercise's trends directly. Exercise settings remains available from that sheet for swaps, set counts, guidance and progression. Changing chart metrics retains the original date/slot context. Exercises with no history stay selected and show an empty state rather than silently switching to a different exercise. The overall Workout trends button remains available.

Validation: syntax and 1052 assertions passed; five deliberate mutations caught from a passing full tracked-file copy. Checks cover the rendered click handler, selected exercise, empty history, chart changes, settings access and read-only state. Phone-browser verification remains blocked by the previously confirmed browser-install/localhost limitations.

## 2026-10-02 — v56: Workout trends

Workout now offers a trends sheet with a logged-exercise selector, best-set or recorded-weight chart, latest-session comparison, and the latest 20 sessions with before/after check-ins. Exact exercise names and Gym/Travel data remain separate. Entered sets only; zero is valid, blanks/invalid values are omitted. Timed sets use seconds. Missing historical weights are not inferred from current progression; mixed loads and partial sessions are labelled. Comparisons report weight and rep changes independently instead of declaring stronger/weaker from mixed changes. Trends navigation is read-only and Android Back closes the sheet.

Logging reps today now pins the displayed load in the session so future weight edits cannot shift history. Past-day edits never infer an old load. Existing fields survive.

Validation: syntax and 1040 assertions passed, including historical loads, duplicates/mixed loads, variants, mode isolation, timed sets, check-ins/escaping, read-only navigation, Back, and weight snapshots/reload. Fifteen deliberate mutations caught from a complete tracked-file copy after an unmodified baseline pass. Phone layout check remains blocked: both the full and headless Chromium downloads return invalid archives; the cloud browser blocks localhost. No live user data was accessed.

## 2026-10-02 — v55: How are you feeling?

Replaced the yes/no sickness selector in both workout check-ins with Great, Okay, Bad and Sick under “How are you feeling?”. Not recorded remains available. The new feeling field preserves legacy sickness entries: yes displays as Sick; no stays documented as not sick without inventing a feeling. Explicit blank feelings override legacy entries so clearing stays cleared.

Validation: the initial implementation passed syntax and the 989-assertion Node suite before the execution service stalled. Reconstructed that change against current main via GitHub; full app syntax and 149 exercise/check-in assertions passed in an independent JavaScript runtime, including save/reload and old-entry compatibility. Seven targeted mutations were caught after the unmutated baseline passed. Added the compatibility assertions to the existing Node suite. Full Node rerun and phone browser verification remain blocked by the execution/browser environment.

## 2026-10-02 — v54: Optional before/after workout check-ins

Collapsible Before workout and After workout controls now surround each workout's exercise list. Energy is Weak / Okay / Good / Strong; feeling sick is Yes / No with an explicit Not recorded state; notes are optional and capped at 500 characters. Changes save immediately. Entries remain independent by date, phase and Gym/Travel mode, are included in normal backups/sync, and preserve unknown fields. Saving pins the workout but does not mark it completed. Past entries can be edited; future dates and rest days cannot receive check-ins. Feeling data does not change weights or scheduling rules.

Validation: syntax check, 989 assertions, 13 caught mutations from a baseline-verified full tracked-file copy. The phone browser check remains unavailable: the browser download failed and the available cloud browser blocks localhost (verified during v53). No live user workout/food data was read or edited.

## 2026-10-02 — v53: Separate exercise variations

Added narrow, wide and neutral pull-ups; bent-over and chest-supported dumbbell rows; reverse crossover dumbbell lunges; and dumbbell pullovers (upper-body squat). Available in Swap exercise, Add Exercise and custom workout templates. New dumbbell working weights start blank. Catalog cues explain grip and logging units. Legacy names and all existing templates remain intact to preserve historical identity; each new name has independent progression and previous-session lookup.

Validation: syntax check, 952 assertions, and eight caught mutations from a baseline-verified copy of all tracked files. Visual phone verification blocked: Chromium download returned an invalid archive and the available browser blocked localhost. Existing picker layout is reused. No live workout or nutrition data was accessed or edited.

## 2026-09-30 — v52: Nutrition calendar (local, not published)

Food now has a Calendar tab, matching the workout calendar's Sunday-first month grid. Dates show calories in, total burned, protein and the difference when both calorie values exist. Missing entries stay blank, with dashes rather than zero. Month controls, This month, accessible date buttons and a List history link reuse existing food and burn data. Future dates are disabled. Calendar position is session-only, participates in Android back navigation and never writes synced data.

Validation: syntax and logic suite, plus isolated mutation checks. Browser layout checks remain pending: this environment's browser blocks localhost and its Chromium download failed. No live data or Samsung Health values changed.

## 2026-09-26 — v51: Android back button, calories burned

**Back button.** William kept pressing Android's back button expecting the previous screen, and it closed the app (an installed web app has no history of its own). Now back steps out of whatever is open, innermost first: a picked search result, the search, an open item card, then the sheet — asking "Discard this meal?" only if the meal was changed. With no sheet open it retraces screens (Workout/Food/Admin, Food tabs, a past food day, a workout day) in reverse. At the first screen it shows "Press back again to close"; a second press within 2 s closes the app. The on-screen "Back to today" / calendar buttons don't make back bounce between two screens. Screen history is session-only, never saved or synced.

**Calories burned.** He tracks energy burned in Samsung Health and wanted it next to what he ate. A web app can't read Samsung Health or Health Connect (Android only exposes them to installed native apps), so there are two ways in, as he chose: tap **🔥 + Add calories burned** on the Day screen and type the day's total, or put "Burned: N" in the daily list and Claude sends it through the inbox (`burnedKcal` on a day, with or without meals; the review sheet shows it and "replaces …" if it changes an existing number). Each day then reads "2,150 eaten · 2,650 burned · 500 under" on the Day screen and in History. Stored in `food.burnedByDay`, synced; older builds keep the field untouched.

Testing notes: the harness gained a `history` stub whose `back()` fires `popstate` like the phone does, and stub elements now track their classes (the old stub always said "no" to `classList.contains`, so nothing could test whether a sheet was open). Tests: 837 assertions; 43 mutations caught from a baseline-verified copy. One mutation survived at first and pointed at dead code (a "restoring" flag that guarded nothing), which was removed; another showed typing into the burned box was never tested, now covered. Browser check at 375px on localhost with Supabase blocked: real back presses through tabs, a food day, the meal editor's discard question and the close-on-second-press; the live row was checked afterwards and holds none of the test data.

---

## 2026-09-25 — v50: search-first meal editor, custom meal types

William's design, from his notes and the layout he picked: the meal type is a **dropdown** with "＋ Add another…" for his own types (`food.customCategories`, synced; listed after the built-ins everywhere — Day view, History, import, inbox); the **time fills in** for a new meal today (blank on a past day); **search is the main action** (a big search bar, with ✏️ Add manually and 📷 Photo under it); items are **cards** with calories and macros (tap to edit, with labelled fields — previously five tiny unlabelled boxes); a **running total** updates as you type; name and notes fold under **More details**; the photo box only appears after tapping Photo. No empty starter row. A save blocked by a bad number opens the card with the problem. Fits on one phone screen with three items.

Testing notes: while re-running every older mutation script from a verified baseline, found that five of them had been passing for the wrong reason since v48 (their scratch copies lacked `sw.js`, so every run failed on the missing file). All scripts now copy `git ls-files` and refuse to run on a failing baseline; with that, every mutation is caught except the one known-equivalent photo guard. Two new real test gaps closed: an empty manual row must be replaced by a search or photo result. Tests: 718 assertions; 23 editor mutations caught.

---

## 2026-09-25 — v49: food search, and local test copies can't sync

**Food search.** William used to log food in Samsung Health and wanted its search. 🔎 **Search food** in the meal (and saved-meal) editor searches, in order: **your foods** (every item you've logged, saved, or used as a recipe ingredient with grams — offline, with your own numbers; recent ones show before you type), Health Canada's **Canadian Nutrient File** (5,690 plain foods with Canadian metric serving sizes; no key; the name list is cached per device and searched on the phone; nutrients fetched on pick), and **Open Food Facts, Canada** for packaged brands (through a new relay, `/api/food-search`, because its search blocks browser calls and parses query syntax). He asked for the Canadian source over USDA; CNF needs no key, so there was nothing for him to set up.

Pick → choose grams or a serving chip ("1 medium (18–20 cm) = 118 g", "1 serving (1 Shake (325 ml)) = 325 g") → an editable row with a live macro preview. Nothing saves until Save. Crowd-sourced OFF entries whose calories don't match their macros (one Premier Protein listing claims 0.2 kcal/100 g) are flagged ⚠️; the relay also blanks out-of-range numbers, strips query syntax, adds the Canada filter, and never logs the search text. Verified live: relay against real OFF (Premier Protein, Gatorade Zero, Dempster's), and the app in a real browser against real CNF — "banana" → "Banana, raw" → 1 medium = 105 kcal.

**Incident, and the guard for it.** During the v48 browser test a fake sync code was put into the `localhost` test copy and not removed. The app syncs on page load, before a test can stub `fetch`, so later reloads created a junk row (`bw-000…`) in William's Supabase. His own row was never touched. Now `isLocalTestCopy()` makes every sync request from a local copy fail — FAILURE-MODES §9. With his OK, the junk row and an old `bw-TES…` test row (2026-08-08) were deleted the same day (migration `delete_test_sync_rows`, previewed first, his row excluded explicitly); his row was confirmed unchanged afterwards (5 food days, 50 gym days, same `updated_at`).

Also: food-search results with equal dates sorted unpredictably (comparator never returned 0) — fixed. Tests: 653 assertions; 33 food-search mutations and 6 guard mutations caught from baseline-verified copies.

---

## 2026-09-25 — v48: Admin tab

William asked for an Admin tab holding CSV, Backup, Restore and Sync. **⚙️ Admin** joins Workout and Food; the header toolbar keeps only Install (and the hidden restore file input, which stays outside the re-rendered area so it always exists). The page gathers Sync (status, last synced, unsynced changes, Sync now, Sync settings), the Claude inbox (waiting count, Review, Check now), Backup & restore with a one-line explanation of each, the workout CSV (current mode; says food isn't included), and the app version. Every button calls the same function as before.

Moving the Sync button would have hidden sync problems, so `setSyncStatus()` now badges the tab label (📴 offline, ⚠️ error/conflict) and redraws the Admin page when it's open. Navigation rules unchanged: Admin is per-device view state.

`APP_VERSION` is now the one place the version is written in `index.html` (label, backup `appVersion`, Admin), and a test fails if it differs from `sw.js`.

Found in browser testing and fixed: with a badge showing, the three top tabs ran 10px past a 320px phone — narrow screens now get tighter padding (FAILURE-MODES §8). Tests: 542 assertions; 13 Admin mutations caught from a baseline-verified scratch copy; Gate 1a/2 mutations re-run, all caught.

---

## 2026-09-24 — docs split, and the public site limited to the app

- **Docs:** CLAUDE.md was ~60 KB, mostly dated entries. The history moved here (newest first); rules still in force were condensed into CLAUDE.md's new **Current state** section. A line-by-line check confirmed every old line is either carried over verbatim or deliberately rewritten (stale facts corrected: "no database", Rule #11's script line numbers, the "can't push from here" deploy note). New: **README.md** (William's plain-language guide) and **FAILURE-MODES.md** (repeat bugs by shape, with a pre-ship checklist).
- **Hiding rule:** the site publishes the repo folder, so docs, tests, tools and config were readable at the app's address. `netlify.toml` now 404s all of them. A test fails if a top-level file or folder is neither an app asset nor listed there, and if an app asset is ever hidden — both proven by breaking them.

---

## 2026-09-24 — v47: inbox cleanup retry

First real use (Sep 24): William accepted Tue + Wed on his phone while it had no connection. The meals were safe locally and uploaded when he tapped Sync now, but the rows' deletes had been fire-and-forget, so they'd have lingered on the server. `checkInbox()` now retries the delete for any row it receives whose id is already in `food.inbox.done` — and **only** those (a mutation that deleted every returned row, i.e. unreviewed suggestions too, is caught by the tests). Those rows were never shown again either way; this is tidiness, not correctness.

**Logging workflow as it actually ran:** William pastes the day's list in chat → Claude checks what's already on that date (a names/categories-only `execute_sql` read via the connector is fine) → writes the day JSON with real label/USDA numbers, every estimate spelled out in meal `notes` → `node tools/food-inbox.mjs post …` → he Accepts in the app → verify the server copy (`workout_state` meal counts/kcal per day) and `pending` is empty. If he says he accepted but the server doesn't show it, the accepting device is offline or unsynced: have him open ☁️ Sync → Sync now.

**Don't confuse the two keys.** On 2026-09-24 William first put his **sync code** (`bw-…`) into `BILLYS_INBOX_KEY`. The script rejected it (inbox keys start `ib-`) and nothing was written with it. The sync code therefore appeared in chat; he chose to rotate it later. Never use a `bw-` code, even if it's handed over.

---

## 2026-09-24 — v46: Claude inbox (how Claude logs food for William)

**This is the way to "add today's meals" when William asks.** Claude must not use or ask for the sync code. Instead Claude posts *suggestions* to the inbox; William reviews and accepts them in the app.

**Posting (Claude):**
1. Write the day as JSON (format at the top of `tools/food-inbox.mjs`; same item fields as saved-meal import, plus per-meal `category`, `name`, `notes`, `time`). Use real label/USDA numbers only — never invent values; leave a number out (= 0) and say so in `notes` when unknown.
2. `node tools/food-inbox.mjs post day.json --note "Sep 24 — from your list"` → prints what was posted. `pending` lists what he hasn't reviewed; don't re-post a day that's still pending.
3. Tell William it's waiting in the app (Food tab banner "📥 N meals from Claude").

The key comes from `BILLYS_INBOX_KEY` (Windows user environment variable; the script reads the registry if the shell predates it). Never print it, put it in a URL, or paste it in chat. `node tools/food-inbox.mjs selftest` checks the table and its row security with two throwaway keys — it never touches the real inbox.

**Server:** table `public.food_inbox` (`supabase/food_inbox.sql`, applied 2026-09-24 through the Supabase MCP connector as migration `food_inbox`, with William's go-ahead). Verified live: selftest 5/5 PASS, edits refused (no UPDATE policy), no rows left behind, security advisor silent on the new table. RLS scopes insert/select/delete to rows whose `inbox_key` equals the `X-Inbox-Key` header; there's no update policy; payload < 256 KB. The inbox key can't read or change `workout_state`.

**App:** Sync panel → 📥 Claude inbox → Set up (key `ib-` + 48 hex, stored in `food.inbox.key` so it syncs) / Check now / Turn off (deletes pending rows, forgets the key). `checkInbox()` runs on open and on returning to the foreground (throttled 60 s, single-flight, silent on any failure, skipped offline). It only *shows* suggestions: a banner on the Food screen opens the review sheet (days, categories, items, macros, notes, "already logged?" flags). **Nothing reaches the log until Accept.** `parseInboxPayload()` re-validates with the same rules as import (dates must be real and not in the future, ≤ 14 days, ≤ 20 meals/day); unusable ones can only be dismissed. Accept/Reject record the row id in `food.inbox.done` (synced, capped at 200) *before* deleting the row, so a failed delete or another device can never apply one twice. Accepted meals carry `addedBy: 'claude-inbox'`.

Tests: 455 assertions, including a fake Supabase enforcing the same per-key rules; the selftest is proven to catch each kind of leak separately. 26 mutations, all caught. Found in browser testing and fixed: Accept didn't redraw the day behind the review sheet.

**Mutation-testing gotcha (for whoever runs these next):** scratch copies of the repo must include every file the tests import (`tools/` since v46). A missing file makes *every* mutation "fail", which reads as "all caught" — check an unmutated copy passes first.

---

## 2026-09-23 — v45: import saved meals

**Why it exists:** Claude can't write into William's data (it lives on his devices and behind his sync code, which Claude must not use). Import is the hand-off: Claude prepares text, William pastes it in the app (on any device — sync carries it to the others).

**Saved tab → ⤓ Import saved meals** → paste text or Choose file → **Check** (preview: each meal marked New or Replace, with item count, kcal and protein) → **Import N saved meals**. Format — also documented in the code above `parseSavedMealsImport()`:

```json
{ "savedMeals": [ { "name": "Breakfast coffee", "category": "Breakfast",
    "items": [ { "name": "Whey isolate (1 scoop)", "kcal": 120, "proteinG": 27, "carbsG": 2, "fatG": 0.5, "grams": 32 } ] } ] }
```

A bare array works too. `category` may be a label ("After Work / Workout") or id (`post-workout`); `protein`/`carbs`/`fat` are accepted aliases; missing numbers are 0. Rules: JSON.parse only; **all-or-nothing** with specific messages ("Meal 2 ("A"), item 1: kcal must be a number from 0 to 10000"); limits 50 meals, 30 items each, 200k chars, per-item caps; duplicate names within one import rejected. **A name matching an existing saved meal (case-insensitive) replaces it in place** — id and unknown fields kept — so pasting the same text twice doesn't duplicate. Apply re-parses the current text, and editing the text clears the preview. Logged meals are never touched. When giving William import text, put mL amounts in the item name (the `grams` field is grams).

Tests: 376 assertions — the fixture is the exact three-meal text given to William on 2026-09-23. 19 mutations, all caught.

---

## 2026-09-23 — v44: new saved meal from scratch

**+ New saved meal** on the Saved tab opens the same saved-mode editor empty (`openSavedMealEditor(null)`, `savedId: null`); Save calls `addSavedMeal()` and logs nothing. Same rules: a name or category, at least one item, validated numbers. "+ Saved Meal from Recent" is still there as the second button.

Tests: 287 assertions; 4 more mutations on this path, all caught.

---

## 2026-09-23 — v43: edit saved meals

✎ on each saved meal opens the **meal editor in saved mode** (`openSavedMealEditor()`, `_mealEditor.kind === 'saved'`) — same category chips, item rows and number checks, but no date, time, notes or photo. Save goes through `updateSavedMeal()`, which updates in place, keeps unknown fields, drops an invalid/cleared category, and refuses (rather than re-creating) a saved meal another device deleted meanwhile. At least one item is required. **Meals already logged from it are copies and don't change** — the sheet says so. Saved-meal chips now show their category.

Tests: 274 assertions; 10 mutations, all caught.

---

## 2026-09-23 — v42: Food tab bar fits on phones

The four Food tabs used the Workout/Food switch's style (16px side padding, sized to content), which needed ~360px — more than a 375px phone has, so "Recipes" was clipped. `#food-tab-nav` now has its own CSS: full width, four equal tabs, 4px padding, and 12px text below 360px. Measured in the browser at 279, 320, 375 and 414px: every tab's text fits, no page overflow. The Workout/Food switch is unchanged. CSS only.

---

## 2026-09-23 — v41: recipe partial portions

- **Log any amount.** Recipe cards have **Log 1 portion** (unchanged) and **Log amount…**, a sheet with Portions / Grams, a live macro preview, and limits (0 < portions ≤ 20, 0 < grams ≤ 5000). Everything goes through `logRecipeAmount(id, portions, grams)`, which logs to `foodDay()` and records `meal.recipe = {id, portions, grams?}` (additive).
- **Per-ingredient portion count** (`ing.portions`, optional): an ingredient divides by its own count instead of the recipe's — the beef & cabbage stir-fry makes 8 portions but its rice made 7. `recipeScaledItems(r, n)` takes `n / ingPortions` of each ingredient; `recipePerPortion()` drives the card.
- **By weight** needs `r.cookedWeightG`, the cooked weight of the whole batch, weighed once. grams ÷ (cooked ÷ portions) = portions, then the same maths. Raw ingredient grams can't stand in for this, so the Grams tab explains instead of guessing when it's missing.
- Old recipes (no cooked weight, no ingredient portions) compute exactly as before. The recipe editor now keeps unknown ingredient fields on save (same fix as meals in v40), and blank cooked weight / ingredient portions remove the field.

Tests: 250 assertions; 16 mutations, all caught (one — accepting 0 — only after adding a check that the user is told why).

---

## 2026-09-23 — v40, Gate 3: AI photo estimates

**Flow.** Meal editor → 📷 Estimate from photo (+ optional description) → the phone resizes to ≤1280 px JPEG (`compressPhoto()`, typically 0.2–0.5 MB, strips metadata) → `POST /api/analyze-food` → the result is loaded into the **open editor as ordinary editable rows** (`applyAiResult()`), replacing only an untouched starter row, with a banner plus the model's assumptions and warnings. **Nothing is saved until the user taps Save — never write an AI result directly.** Saved items keep `source: 'ai'` + `confidence`; the meal gets `aiAssisted: true` (additive). The photo is never stored or synced. A result that arrives after the editor was closed is dropped.

**Auth is the sync code — no separate token.** The app sends `X-Sync-Key`; the function checks it with the same RLS-gated Supabase read that sync uses, and **fails closed** if Supabase can't be reached (paused project → photo analysis unavailable, manual logging unaffected). So photo analysis needs Sync set up on the device. No new secret exists anywhere in the public page. The key is never sent to the AI gateway and never logged.

**Server config (Netlify env vars):** `OPENAI_API_KEY` + `OPENAI_BASE_URL` — provided by Netlify AI Gateway when it's enabled for the team; if missing the function answers 503 `not_configured`. Optional `FOOD_AI_MODEL` (default `gpt-4o-mini`) and `FOOD_AI_DISABLED=1` as a kill switch. `ANALYZE_FOOD_TOKEN` is no longer used. **Never put a model key in `index.html`.**

**Hardening.** Only base64 JPEG/PNG/WebP, ≤4 MB. The model's output is never passed through: every number clamped (≥0, per-item caps), strings cut, ≤25 items, totals recomputed; the client re-validates the same way. Errors are a stable `error` code plus a plain `message`; upstream bodies are never returned or logged (status only). `sw.js` now ignores non-GET requests.

**Also fixed:** `mealSaveDraft()` rebuilt items from a fixed field list, dropping any other field (the AI markers, or a newer build's fields). It now keeps them. And the test suite now **fails if it never reaches the end** — a hung async test used to exit 0, which looks like a pass.

Tests: 208 assertions. 26 Gate 3 mutations: 25 caught; the 26th (removing the stale-result guard) is behaviourally equivalent because the late result is written to the closed draft object, never the open one. The real end-to-end call needs Billy's phone with Sync set up — it can't be exercised from here without a real sync code.

---

## 2026-09-23 — v39, Gate 2: meal categories and editable goals

- **Categories are stable ids on the meal** (`meal.category`: `breakfast`, `am-snack`, `lunch`, `pm-snack`, `post-workout`, `dinner`, `evening-snack`), defined once in `MEAL_CATEGORIES`. Store the id, never the label, so labels can be reworded freely. Unknown or junk ids read as Other.
- **Additive, no migration.** Meals from before v39 have no `category` and are **never rewritten**: `mealCategory()` groups them at render time by name ("Breakfast", "After Work" …) or under Other. Editing and saving such a meal writes the category for real. Older builds keep the field on edit because `updateMeal()` merges with `Object.assign`.
- **Defaults.** A new meal logged for today defaults by time of day (`categoryForNow()`, hour thresholds in `MEAL_CATEGORIES[].from`); a past day defaults to none. Saved meals remember their category; recipe portions take the time default today, none on a past day. A blank name takes the category label, so older builds still show "Breakfast".
- **Day view groups by category** in the fixed order, with a subtotal per group; the card title is the item list when the name just repeats the category. **History lists what was eaten under each category.**
- **Goals are editable** (Edit goals on the Day progress card), stored in `food.goals` so they sync. Validated as calories 500–10000 and protein 0–500 (typo guards, not advice), rounded to whole numbers; unknown goal fields are kept.

Tests: 149 assertions. Thirteen Gate 2 mutations were each caught. One mutation (removing `esc()` on category headings) is undetectable because labels are fixed text — it's kept as a guard in case labels ever become editable.

---

## 2026-09-23 — v38, Gate 1a: sync you can trust, Food on any day

William is developing Food in gates: **1** reliable manual Food (1a done here), **2** meal categories + editable goals, **3** AI photo analysis. Don't start a later gate's work early. His Sept 22–23 food log goes in through the app/data layer once macros are known — never hard-coded, and never with invented numbers.

- **Screen/tab position is per-device and never synced.** Stored in `caprica_workout_v2_view` (`saveViewPrefs()`/`applyViewPrefs()`); `switchSection()` and `setFoodTab()` no longer call `saveState()`. Before v38 they did, and `viewState` rode in the synced blob, so merely switching tabs marked the device dirty and turned the other device's next change into a conflict. A v36–v37 blob's `viewState` is read only as a first-load fallback. **Don't route navigation through `saveState()` again.** (`workoutMode` — gym/travel — is still in the blob, as it always was.)
- **Foreground/background sync.** `visibilitychange` → visible calls `resumeSync()` (skipped while a modal is open, because a clean pull reloads the page and would lose a half-typed meal); → hidden flushes a pending push immediately instead of waiting out the 3s debounce. Conflict handling is unchanged (Rule #12).
- **Food on any past day.** `foodDay()` is the day the Food screen shows and logs to (`viewState.foodDay`, null = today, session-only, clamped to ≤ today in both `setFoodDay()` and `foodDay()`). Day arrows, "Back to today", tappable History cards, and History paging by week (`viewState.foodHistoryPage`). Log Meal, saved meals and recipes all log to `foodDay()`; Saved/Recipes show "Logging to …" when it isn't today.
- **Deletes confirm** (meal, saved meal, recipe). **Numbers are validated** on save (`foodRowError()`): blank = 0, otherwise a finite number ≥ 0; recipe portions > 0. **Meal time is escaped** — it was the one unescaped Food field.
- Logging a saved meal now always gives items fresh ids (it reused the saved meal's, so repeated logs shared ids).

Tests: 115 assertions. Each Gate 1a behaviour was mutation-checked — thirteen deliberate breakages, each made the suite fail. (The Food tab bar clipping noted here was fixed in v42.)

---

## 2026-09-23 — v36 food tracking, v37 hardening

**v36 (Sept 21–23, built outside Claude, commits `90a60e5`, `651e301`, `a921380`)** added a Food section beside Workout: meals per day, daily kcal/protein goals, saved one-tap meals, and meal-prep recipes logged one portion at a time. State is a **top-level `food` object** in the same `caprica_workout_v2` blob (not inside `store`), so it rides along with save, backup, restore and sync. Totals are always recomputed from items (`mealMacros()`); a stored `totals` is ignored. All food UI is event-delegated via `data-act`/`data-input` — no user text in inline `onclick`. `90a60e5` shipped a parse error (blank app) that `651e301` fixed a day later — the syntax check (`node tests/check_syntax.cjs`) exists to prevent a repeat.

**The app is no longer network-free.** `netlify/functions/analyze-food.js` serves `POST /api/analyze-food`. *(v36–v39 notes about `ANALYZE_FOOD_TOKEN` / `X-Food-Token` are superseded — see the v40 section above.)*

**v37 fixes (`sw.js` → v37, app label → v37):**
- `saveState()` now carries **unknown top-level keys** through every save (`unknownTopKeys`, filled in `loadState()` for schema ≥ 4 only — v3 blobs' top-level keys are the old schema and must not be carried). Before this, a build older than the data dropped anything newer at the top level — which is exactly how pre-v36 devices drop `food`, and would have repeated with the next top-level addition.
- `applyRemote()` keeps this device's `food` when the incoming synced copy has **no `food` key at all** (written by a pre-v36 build), and marks the device dirty so the next sync repairs the server. A copy that *has* `food`, even an empty one, wins as normal. This only mitigates the pre-v36 client problem on the receiving end; it can't stop an old build from pushing a food-less copy.
- Conflict and restore prompts show meal counts alongside workout counts (`countMeals()`), so a food-only difference is visible.
- `analyze-food.js`: fail closed without the token; `notes` added to the strict schema's `required` (strict mode needs every property listed, or the API rejects the request — it would have failed every call).

Tests: `node tests/workout.test.cjs` now covers food mutations and totals, persistence, the top-level key carry-through, the sync food guard, and the function's auth and schema (77 assertions). Each new check was confirmed to fail against the pre-v37 code.

---

## 2026-09-20 — v35

Gym now forecasts Monday–Friday from September 21, using separate built-in types `Upper A`, `Lower A`, `Upper B`, `Lower B`. `gymProjection()` skips weekends and carries missed workouts to the next weekday. Existing pinned days (including legacy/custom ones) remain intact; only the new types advance the new cycle. Travel still uses the original every-other-day Upper/Lower/Arms forecast and 10-week A/B blocks.

`GYM_TEMPLATES` contains the cable-free routines and per-plan rep targets/cues. Legacy `TEMPLATES` and the original progression targets remain for history. New lifts have blank working weights or BW; existing lifts retain saved weights. `pinIfNeeded()` freezes new plans before logging so exercise names, ranges and set counts cannot change under existing reps. Custom plan copies preserve this metadata, and swaps clear it to use the replacement exercise's targets.

New routines start at two working sets. From October 5 onward, the calendar offers a recovery-based switch to regular set counts (and back); `store.gym.fullVolumeFrom` only affects untouched plans. This additive field is included by existing save/backup/sync without backend changes.

New gym progression is explicitly confirmed in the exercise modal after all target reps are logged. Default increments: 5 lb for barbells, 2.5 lb for dumbbells, adjustable to match the equipment. Bodyweight does not auto-progress. Existing rep-edit and swap/removal rollback still applies. Legacy sessions and Travel retain the old progression behavior. The older rules below describe those legacy paths where they mention +10%, 10-week blocks, or three-day gym rotation.

Validation: `node tests/workout.test.cjs` checks scheduling, skips, pins, history, v3 migration, Travel, ramp-up, persistence and reversible progression. Browser verification uses a separate localhost origin, never real synced workout data. Syntax-check the full script and bump the service-worker version on deployment as before.

---

## 2026-08-06 → 2026-08-08 — v17 to v34 (formerly "Recent changes")

- **2026-08-08 — build a custom workout from scratch (`sw.js` → v34, app label → v34).**

  Follow-up to v33: **+ New custom workout** in the manage screen starts from a blank list, and **Edit exercises** reopens any saved one. Previously the only route was to set a day to Upper/Lower/Arms and delete what you didn't want, which is backwards for a workout with nothing in common with the templates.

  `openTemplateEditor()` edits the saved template directly — add, remove, and set counts. It reuses `updateAddExercises()` and `modAddSets()` from the day flow, so the picker is the same one, but keeps its own add/remove rather than reworking the day/session code.

  Verified: creation starts empty, exercises add with the chosen group and set count, sets clamp at 1–6, removal works, and a day set to that workout picks up the list. Edge cases checked — a day set to an *empty* custom workout still renders and opens, and template edits reach untouched days while hand-edited days keep their own copy.

- **2026-08-08 — custom workouts (`sw.js` → v33, app label → v33).**

  Named, reusable exercise lists that sit alongside Upper/Lower/Arms. Build a day however you like, then **Save as custom workout** in the day modal — it reuses the existing per-day exercise editing rather than adding a second exercise picker. **Manage custom workouts** renames and deletes. Stored per mode in `store[mode].customTypes`, so they ride along with backup, restore and sync for free.

  They deliberately don't join the rotation — see Rule #13 for the `isRotationType()` guard that keeps `nextType()` from resetting the cycle. Verified: inserting a custom day preserved the order `Lower > Arms > Upper > Lower > Arms` and only shifted the dates out by the normal spacing; with a custom day in the past the anchor still resolved to the last real rotation workout.

  **Also fixed a latent sync hazard in `loadState()`.** It whitelisted the five known store keys, so a device on an older build would drop anything newer, then save it back without it and push that loss to every other device. It now preserves unknown keys. Verified a synthetic future key survives load, re-save and backup. This mattered immediately — `customTypes` is exactly such a key, and v32 clients would have deleted it.

  Two self-inflicted problems worth recording. A PowerShell find-and-replace corrupted every emoji in `index.html` and added a BOM; reverted with `git checkout` and redone through the Edit tool — see Rule #11. And the same bulk replace rewrote `TYPE_LABEL[t]` *inside* the new `typeLabel()` helper, making it call itself; caught by a stack-overflow in testing.

- **2026-08-08 — keep-alive for the free Supabase project (no app change, no `sw.js` bump).**

  `.github/workflows/keep-supabase-awake.yml` runs twice daily and makes three queries against `workout_state`, keeping the project above the Free-plan activity threshold. Sync was confirmed working across William's phone and laptop first — the keep-alive was only worth adding once there was something to keep alive.

  **No secrets.** It sends the publishable key that's already public in `index.html` and deliberately sends *no* `X-Sync-Key`, so RLS returns `[]` every time. Verified by running the script body locally: three 200s and an empty-list body, so nothing of Billy's can reach the workflow logs.

  It distinguishes failure modes rather than just failing: `540` reports the project as paused with the dashboard link and the 90-day deadline, `401/403` points at a rotated key needing updating in two places, and `000` means unreachable.

  One bug caught before it shipped: `[ "$fail" = "1" ] && exit 1` under `set -euo pipefail` aborts the job on a *successful* query, because the false test makes the AND-list return non-zero. Rewritten as an `if`. There's a comment in the file so it doesn't get "tidied" back.

- **2026-08-08 — Supabase sync (`sw.js` → v32, app label → v32).**

  Automatic two-way sync across devices, chosen over manual push/pull because it never silently loses data. `☁️ Sync` in the toolbar: create a sync code on the first device, paste it on the others.

  Pull on open when the server is ahead and this device is clean; debounced push 3s after a save. When both sides have moved, it stops and asks — see Rule #12 for the compare-and-swap that makes that detection reliable, and don't touch it without reading that rule.

  Schema, RLS and constraints were applied by William through the dashboard SQL Editor (the MCP connector can't see this project) and verified from here over HTTP: reading with the publishable key and no sync header returns `[]`; cross-key reads and writes are refused; deletes leave the row; the size and key-length caps reject bad input.

  Sync verified end to end against the live database: round trip preserved workout counts; a stale compare-and-swap was detected instead of overwriting; server-ahead-and-clean pulled; server-ahead-and-dirty prompted and left the server untouched; "keep this device" advanced the server and cleared the dirty flag; with no sync key every entry point no-ops. **Offline: with `fetch` failing outright, logging still saved, the app still rendered, the change stayed pending, and it uploaded once the network returned.**

  Not done: nothing keeps the free project awake. See Open work.

- **2026-08-08 — backup/restore, and stop hiding logged data (`sw.js` → v31, app label → v31).**

  Prompted by William opening the app on his laptop and finding an Arms workout he'd logged on his phone "missing." Nothing was wrong — `localStorage` is per-device and there is no sync — but it surfaced that a lost phone meant a lost training history, with no copy anywhere.

  **💾 Backup / ♻️ Restore.** `exportBackup()` writes the whole `LS_KEY` blob wrapped with `_backup`/`exportedAt` metadata; `importBackup()` accepts that wrapper or a bare state blob, validates it has `store` + `_schemaVersion`, and shows a confirm listing what's in the file *and* what's on the device before overwriting. Restore is destructive, so it first copies the current blob to `caprica_workout_v2_pre_restore`.

  It ends with `location.reload()` rather than re-hydrating in place — deliberate. `loadState()` uses `Object.assign` into the live `PROGRESSION` objects, so a swap without a reload leaves stale exercise keys from the outgoing data. Don't "optimise" the reload away.

  **CSV export was hiding real data.** It skipped any day whose type read `Rest`, but an unpinned day still holds its logged sets — so a day that dropped its pin vanished from the export while its reps sat in storage. Now any day with logged data is exported regardless of type, labelled `Unpinned (has logged data)`.

  **`setDayType(ds,'auto')` now freezes the plan first.** A logged day's plan is usually a template derived from its type; unpinning discarded the type, leaving reps with nothing naming the exercises. It now materialises the plan into `dayPlans` before dropping the pin — but only when the day actually has logged data, so genuine rest days don't accumulate plans. Before this, the rescued CSV rows read `(unknown — plan not stored)`.

  Verified: full round trip (3 logged workouts across gym + travel, wiped, restored, reps and weights identical); junk/CSV/wrong-shape files rejected; both wrapped and bare blobs accepted; unpinned days now export with real exercise names; genuine rest days still excluded; re-pinning restores everything.

- **2026-08-08 — repaint on modal close; fixes the swap regression (`sw.js` → v30, app label → v30).**

  **Swapping an exercise looked like it did nothing.** The plan saved correctly, but closing the modal left the old exercise name on screen until some unrelated action happened to redraw. Reproduced on the live site: the list still read the old name while `getPlan()` returned the new one.

  Cause was fix #6 from 2026-08-07 (below). Removing `render()` from `swapExercise` looked like it was deleting a wasted repaint hidden behind the modal — but `closeModal()` only strips a CSS class and never redraws, so nothing repainted the list at all.

  **`closeModal()` now calls `render()`.** This keeps the original intent — one repaint when the modal actually closes, instead of one per modal action behind a covering overlay — while guaranteeing the list is correct when the user sees it again. **Don't remove this `render()`**, and don't put one back in `swapExercise`; the comment on `closeModal` says why.

  Verified: swap now shows the new exercise on close, `removeExercise` still updates, day view survives a close-triggered render, back-to-month works, and closing a modal from the monthly view is fine.

- **2026-08-07 — standalone day view (`sw.js` → v29, app label → v29).**

  New `'day'` view mode: tapping a day opens it on its own page rather than scrolling to it inside the weekly list. `goToDay()` sets `viewState.dayAnchor` and `mode = 'day'`; `renderDayView()` wraps the existing `renderDay()` with a "← Calendar" back bar; `backToMonth()` returns to monthly. The view bar and mode toggle are hidden in day mode and restored on the way back. Rest days get the same treatment with a "Change day" button. Both "Open workout" and the "Next up" card route through it.

  Note `render()` skips scroll restoration in day mode and `updateNavLabels()` returns early — day mode has no week/month nav to label.

- **2026-08-07 — v28 review fixes (six cleanups, `sw.js` → v28).**

  Applied all six recommended fixes from the v28 review:

  1. **Removed duplicate CSS blocks** — `.month-grid` and `.month-day` were defined twice (lines 64-77 and lines 220-236). The first set was dead — the second always won. Removed the first, file went from 1612 → 1598 lines.

  2. **Bumped `sw.js` VERSION from v18 to v28** — it was 10 versions behind. Without this, PWA users who installed pre-v28 would keep the old cached app.

  3. **`changeSets` now truncates `sess.reps` when reducing sets** — if an exercise drops from 5 sets to 3, set 4 and 5 rep values are now discarded. Before they stuck around in localStorage forever (invisible in the UI but alive in exports).

  4. **Escape key closes the modal** — `document.addEventListener('keydown', ...)` added. Small but makes desktop use feel responsive.

  5. **`saveState` now shows a toast on failure** — instead of silently swallowing a full-storage error, it tells the user. The console.error stays (for debugging).

  6. **`swapExercise` no longer calls `render()` before reopening the modal** — it was doing a full-page render that got immediately covered by the modal. Now it just saves and opens the modal, saving a render cycle. ⚠️ **This one caused a regression — see the 2026-08-08 entry.** The render looked wasted but was the only thing repainting the list underneath.

- **2026-08-06 — progression rollback fix, plus two small cleanups (`sw.js` → v18).**

  **`swapExercise` and `removeExercise` left progression bumps stranded.** Reproduced in the browser against the live site: Incline Barbell Press at 135, all sets logged at the top of the range, correctly bumped to 150 — then swapping the exercise out left it at **150 permanently**, with `progressedFrom: 135` orphaned on the session. `removeExercise` did the same and was worse: it deletes the session entry, so nothing remembered 135 at all. Real-world effect is Billy's working weight creeping up for a session he didn't actually complete.

  Root cause is that `syncProgression()` recomputes from the *current* plan, so it cannot undo an award after the plan entry has changed — the rollback has to happen first. Added `revertProgression(ds, exIdx, name)` and called it at the top of both functions, before the mutation. Rule #5 now documents the constraint. Verified fixed for both paths (135 → 150 → 135), with a control check that ordinary rep-edit-down rollback still works.

  **`manifest.json` description** updated — it still advertised a 2-week rotation that hasn't existed since v28.

  **Added `.gitattributes`** with `* text=auto` and `*.png binary`, so Windows CRLF churn stops burying real changes in diffs. This is the thing the v28 commit had to clean up by hand.

- **2026-08-06 — CLAUDE.md reviewed and corrected (docs only, no app change).** Every house rule was re-checked against `index.html` and they all hold: no `ROTATION_START` or week indices survive, `toISOString` appears zero times, `pinIfNeeded` is called from exactly the four paths Rule #4 names, `bumpWeight` matches Rule #6, `sw.js` is on v17. Four things were wrong and are now fixed:

  **The on-disk path was wrong** — it claimed `D:\GitHub Repo\`, but the clone is inside OneDrive, the very thing the line below it warns against. **Rule #11's syntax check couldn't run** — it assumed `python3`, `node` and `/tmp`, none of which exist on William's Windows machine; a PowerShell version and a browser fallback were added. **The `_v3_backup` key** is assembled from `LS_KEY` and so can't be found by searching for it, which reads like it doesn't exist. **The docs-current hash** was stale.

  Also recorded: a directory listing returned the repo one commit behind and reported `CLAUDE.md` as nonexistent, while PowerShell saw it correctly at the same moment. **This was first written up as OneDrive sync lag. That was wrong** — checked the same day, no file carries the `Offline`/`ReparsePoint` attributes that mark cloud placeholders, and the OneDrive client wasn't running. It was a stale sandbox snapshot. The corrected guidance is under "On disk"; the lesson is to cross-check with PowerShell before recording an absence as fact.

- **2026-08-06 — v28: rotation-driven schedule, editable day types, 10% progression (`d2ba4de`, `sw.js` → v17).** Three changes William asked for, plus one bug found on the way in.

  **Schedule is now driven by what was actually logged.** Upper → Lower → Arms, where the next workout lands the day after the last one completed and slides forward if it's skipped. Previously the split was pinned to Mon/Wed/Fri by day-of-week, so missing a Wednesday desynced the rotation until the next week. Beyond the next workout the calendar sketches an every-other-day forecast so the month isn't blank — that's a forecast, not a commitment (Rule #3).

  **State re-keyed from `[weekIndex][dayOfWeek]` to dates**, with a v3 migration and a backup of the old blob (Rules #1, #9).

  **Monthly view is now the default, and it renders.** It didn't before: `renderMonth` referenced an undefined `centerMonday`, so the v27 monthly tab threw a `ReferenceError` on every click. Nobody had reported it, which suggests the tab was never really used.

  **Tap any day to set it** to Upper / Lower / Arms / Rest, or back to auto. Manual picks pin and the rotation resumes around them.

  **Progression:** all sets at the top of the rep range → +10% next session, rounded to nearest 5 lb, reversible if reps are edited down (Rules #5, #6). Replaces a flat +5 lb that only triggered off a single stored `reps` value.

  **A/B variants moved from weekly alternation to 10-week blocks** at William's request.

  Verified with 137 assertions across two headless harnesses (Rule #12) — rotation, sliding, overrides, rounding, migration, persistence, rendering. Deployed and confirmed live.

- **2026-08-06 — Netlify auto-deploy linked to GitHub.** The site had been deployed by hand since it was created; pushes did nothing to the live URL. Now git-linked on `main`. Also cleared a stale `.git/index.lock` (0 bytes, no git process holding it) that was blocking commits, and reverted CRLF-only churn in `.gitignore`, `manifest.json` and `netlify.toml` so the v28 commit touched only real changes. A `.gitattributes` with `* text=auto` would stop the line-ending noise recurring — not added yet.

---

## Resolved open-work items (formerly in CLAUDE.md)

- ~~Auto-deploy is linked but unproven.~~ **Resolved 2026-08-06 — it works.** Pushing `32978a4` produced deploy `6a7540d4d128f70008f191ed` on its own: `commit_ref` matches the pushed commit, `branch: main`, `manual_deploy: false`, `committer: williamsopenclaw-droid`, published 4s after build. No further action.
  **Caveat for whoever checks this next:** `deploy_source` still reads `"api"` even on a genuine push-triggered deploy, so it is *not* a reliable signal and the earlier reading of it was a false alarm. Judge by `commit_ref` matching HEAD, `manual_deploy: false`, and `committer` instead.
- ~~`manifest.json` description is stale.~~ Fixed 2026-08-06 — now "Upper/Lower/Arms workout tracker. Works offline."
- ~~No data export/import beyond CSV.~~ **Resolved 2026-08-08** — 💾 Backup / ♻️ Restore move the whole state as a JSON file. Still no automatic sync: `localStorage` is per-device, so the file *is* the transfer mechanism and moving it is a manual step.
- ~~No automatic cross-device sync.~~ **Built 2026-08-08** — see Rule #12 and "Where things live".
- ~~Free-tier pausing is unmitigated.~~ **Handled 2026-08-08** by `.github/workflows/keep-supabase-awake.yml` — see Recent changes.
- ~~Suspected: `swapExercise` skips the progression rollback.~~ **Confirmed and fixed 2026-08-06** — and `removeExercise` had it too. See Rule #5 and Recent changes.
