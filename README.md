# Billy's Workout

A personal workout and food tracker that lives on your phone's home screen and works offline.

**App:** https://workout-tracker-app-403.netlify.app — open it once in Chrome on your phone and choose **Install** / **Add to Home screen**.

Everything you log is saved on the device first, so the app keeps working with no signal. **Sync** copies it between your phone and laptop whenever there's a connection.

---

## Everyday use

### Getting around
The tabs along the bottom: **Today**, **Calendar**, **Food** and **More** (sync, backups and exports). Android's back button retraces your steps.

### Today
The app opens here. It shows today's workout (or, on a rest day, the next one), your key weights, and a big **Start workout** button — it becomes **Continue** once you've logged a set. Below that: calories left, protein to go, eaten vs burned, and how many of this week's workouts are done.

### Calendar tab
**Week** lists this week and next; **Month** shows the month grid (the arrows move between months; **Today** returns to this month). **Gym / Travel** sits beside it. Tap a workout to open it; the ← at the top goes back to where you came from.

### Your plan (More → Workout plan)
- **Training days:** tap the weekdays you train (3–5 works best). The four workouts rotate through those days, and a missed one moves to the next training day.
- **Cable attachment:** set **Broken / unavailable** while it's out — cable exercises on upcoming days switch to dumbbell or bodyweight ones (seated cable row → chest-supported dumbbell row, face pull → reverse fly, pushdown → overhead dumbbell extension, cable crunch → hanging leg raises, lat pulldown → chin-ups). Set **Working** when it's fixed. Days you've already logged keep what you did.
- **Change an exercise or its sets for good:** tap **Change** next to it. **Reset to plan** undoes it.
- During a workout, **Exercise settings → Swap exercise** asks **Just this day** or **From now on**.

The Calendar's **Plan settings** button goes to the same place.

### Quick check-ins
**Start workout** first asks **How do you feel?** (Strong / Normal / Weak). Logging your last set asks **How did this workout go?** (Great / Average / Poor). Tap one, or **Skip**. You can change either answer, or add a note, under **Before workout** / **After workout** on the workout screen (tap the same answer again to clear it).

### Your history while you lift
Under **How to · video · settings** on the workout screen, **Your history** charts the exercise you're on over your last 10 sessions. The solid green line is the **weight** (scale on the left); the dashed blue line is your **best set** in reps or seconds (scale on the right). Tap a point for its date and number, or **All sessions** for the full list.

### Logging a workout
Tap **Start workout** on Today (or a workout in the Calendar). You get one exercise at a time:
- The weight and reps start where you left off last time. Use the big **−** / **+** buttons (or tap a number to type it).
- Tap **Done · rest** after each set. It saves the set and starts a rest timer (2½ min after the first two lifts, 1¼ min after the rest; **+30** adds time, **Skip** ends it).
- After the last set it moves to the next exercise. Tap any exercise in the list to jump to it, or tap a set's bar to fix it.
- **How to · video · settings** has the coaching cue, a form video, trends and swaps. **Table view** at the bottom is the old spreadsheet, if you'd rather edit there.
- When every set hits the top of the range, a button asks if you want to raise the weight next time — it never goes up on its own.

The calendar shows what's next (weekday Upper A / Lower A / Upper B / Lower B in gym mode; Travel has its own schedule). Tap a day to open it, log reps and weights, and the app suggests weight increases once you hit every target — you confirm them.

Tap an exercise name → **Exercise settings** → **Swap exercise** to choose a variation, or use **Add Exercise**. Under **Back** you'll find narrow/wide/neutral pull-ups, bent-over/chest-supported dumbbell rows, and the dumbbell pullover (upper-body squat). The reverse crossover dumbbell lunge is under **Quads**. Each variation has its own working weight and previous-session history. New dumbbell weights start blank. Existing workouts retain their original exercise names.

**Workout check-ins:** open **Before workout** above the exercise list or **After workout** below it. Choose energy (Weak / Okay / Good / Strong), choose how you feel (Great / Okay / Bad / Sick), and add a note. Each field saves automatically; choose Not recorded or clear the note to remove an answer. Check-ins are optional, available for today and past workouts, and do not mark exercises completed. Gym and Travel keep separate entries.

**Workout trends:** tap an exercise name on a daily workout to open its trends directly, or tap **📈 Workout trends** for the full exercise list. **Exercise settings** keeps swaps, set counts and progression controls available from the daily shortcut. Pick a logged exercise, then chart its best set (reps or seconds) or recorded weight. Compare the latest two sessions and review the latest 20 sessions with before/after check-ins. Exercise variations and Gym/Travel stay separate. Missing old weights appear as Not recorded; they are never guessed from today's working weight. Logging reps today now saves the displayed load for that session. Partly logged sessions are labelled.

### Food tab
- **Day** — today's meals grouped by Breakfast, Morning Snack, Lunch, and so on, with your calorie and protein progress. **‹ ›** moves between days. **Edit goals** changes your daily targets.
- **🔥 Calories burned** — under your progress on the Day screen. Tap it and type the day's total calories burned from Samsung Health, or put "Burned: 2650" in the list you send Claude. The day then shows "2,150 eaten · 2,650 burned · 500 under". Tap it again to change or remove it.
- **Calendar** — a monthly grid like Workout, showing calories In, calories Out and protein (P) for each day. Tap a date to open its meals and edit total calories burned. Dashes mean not logged; under/over uses logged intake and may be incomplete. Use **List history** for the original daily list.
- **History** — each day's totals and what you ate (and eaten vs burned, when you've added it). Tap a day to open it.
- **Saved** — one-tap meals you have regularly. ✎ edits one; **+ New saved meal** builds one; **⤓ Import** takes a list Claude prepares.
- **Recipes** — meal-prep batches. **Log amount…** logs part of a portion or a weight (weigh the whole cooked batch once and enter it under Edit).

### Logging a meal
Food → **+ Log Meal**:
- **Meal type** is a dropdown (Breakfast … Evening Snack). **＋ Add another…** at the bottom adds your own, like "Pre-bed snack"; it appears on all your devices.
- **Time** fills in by itself when you log for today. You can change it.
- **🔎 Search food…** is the main way to add food (below). Under it: **✏️ Add manually** to type an item in yourself, and **📷 Photo** to estimate from a picture.
- Each food shows as a card with its calories and macros. **Tap a card to change its numbers.** The bar at the top shows what the whole meal adds up to.
- A name and notes are optional — they're under **More details**.

### Searching for a food
In any meal, tap **🔎 Search food…** and start typing:
- **Your foods** — anything you've logged before, with your own numbers (works offline).
- **Canadian Nutrient File** — Health Canada's plain foods (fruit, vegetables, meat, grains, dairy), with Canadian serving sizes like "1 medium banana" or "250 mL".
- **Packaged foods** — brands sold in Canada, from Open Food Facts. Anyone can add to it, so a ⚠️ means the numbers don't add up — check the package.

Tap a result, choose grams or a serving size, and tap **Add to meal**. It's added as a normal row you can still edit; nothing is saved until you tap Save.

### The back button
Android's back button goes back one step inside the app: it closes whatever is open (a search, a food card, a sheet), then returns to the screen you were on before. If you've changed a meal and haven't saved it, it asks before throwing it away. On the first screen it says **"Press back again to close"** — press back again to leave the app.

### More tab (was Admin)
Sync (status, **Sync now**, and **Sync settings** with your codes), the Claude inbox, **Backup**, **Restore** and the workout **CSV** all live here. If sync needs attention, the More tab shows 📴 (no connection) or ⚠️ (a problem), so you'll see it from any screen.

### Logging food with Claude
1. Send Claude your list for the day (like the ones you've been sending).
2. Claude looks up anything it doesn't know, then sends the meals to your **Claude inbox**.
3. In the app, the Food tab shows **"📥 N meals from Claude — tap to review"**. Check the numbers and tap **Accept** (or **Reject**).

Nothing is added to your log until you tap Accept. Anything Claude had to estimate is written in that meal's notes. You can edit any meal afterwards by tapping it.

---

## Your two keys

| | Starts with | What it does | Who should have it |
|---|---|---|---|
| **Sync code** | `bw-` | Links your devices and opens your **entire** history | Only your devices. Never send it to anyone, including Claude. |
| **Inbox key** | `ib-` | Lets Claude *suggest* meals for you to review. It can't see or change your log. | Your devices, and the Windows setting `BILLYS_INBOX_KEY` on the PC where Claude runs |

Both are shown in the app under **More → Sync settings**.

---

## When something looks off

| What you see | What to do |
|---|---|
| An update didn't show up | Fully close the app (swipe it away) and reopen it. Don't clear its data. |
| Meals or workouts missing on one device | On the device where you entered them: **More → Sync now** (it needs a connection). Then open the other device. |
| A **"Sync conflict"** box | Both devices changed while apart. Pick the side showing **more** workouts and meals. The other side is kept as a one-time backup. |
| Claude's meals don't appear | **More → Claude inbox → Check now.** If still nothing, ask Claude to check the inbox. |
| A ⚠️ or 📴 on the **More** tab | Open More: it says what's wrong. 📴 = no connection (changes upload later); ⚠️ = a sync problem or a conflict to resolve with **Sync now**. |
| Sync says "last synced over a week ago" | Tell Claude — the free Supabase project may have paused. Your data on the device is safe either way. |

---

## Backups

All on the **More** tab.

- **💾 Backup** saves everything (workouts and food) as a file. Worth doing now and then.
- **♻️ Restore** replaces everything on that device with a backup file. It keeps one safety copy of what was there, in case you picked the wrong file.
- **CSV** exports workouts for a spreadsheet. It's a report, not a backup.

---

## Changing your sync code

If your sync code has been seen by someone else (for example, pasted into a chat), ask Claude to walk you through changing it. It takes a few minutes: make a new code on one device, link your other devices to it, then Claude removes the old copy from Supabase with your OK.

---

## For whoever works on the code

- `CLAUDE.md` — the rulebook: how the app works and the rules for changing it.
- `FAILURE-MODES.md` — bugs that keep repeating, and the checklist to run before shipping.
- `CHANGELOG.md` — the full history, newest first.

Tests: `node tests/check_syntax.cjs` and `node tests/workout.test.cjs`. Pushing to `main` deploys to Netlify automatically.
