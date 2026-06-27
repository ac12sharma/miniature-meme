# ProgressLog 🏋️

> A local-first mobile workout tracker that enforces **progressive overload** — it remembers what you lifted last time, tells you exactly what to beat, and reminds you when it's gym day.

ProgressLog is a polished, offline-capable React Native app for people who train with a structured split. You define your own routine (Push / Pull / Legs, Upper / Lower, whatever you like), and every session the app shows last week's numbers inline and computes a concrete next target using a **double-progression** rule. It detects PRs, charts your estimated 1RM over time, and tells you on the home screen what today is in your split.

Built with Expo + TypeScript, fully typed, with the progression and scheduling logic isolated into pure, unit-tested functions.

---

## 📸 Screenshots

> _Run the app in Expo Go and drop screenshots/GIFs here._

| Today | Logging (progressive overload) | Progress |
| :---: | :---: | :---: |
| _`docs/today.png`_ | _`docs/logging.png`_ | _`docs/progress.png`_ |

| Split builder | Per-exercise charts | Daily reminder |
| :---: | :---: | :---: |
| _`docs/split.png`_ | _`docs/exercise.png`_ | _`docs/reminder.png`_ |

---

## ✨ Features

- **Custom split builder** — create a split from scratch, add an ordered list of training and rest days, and assign exercises to each day with a target set count and rep range (e.g. 3 × 8–12). Ships with a seeded exercise library (compounds + isolation) and an editable example PPL split so it's usable on first launch.
- **Two scheduling modes** (chosen per split):
  - **Rotating** — the split cycles in order (Push → Pull → Legs → Rest → repeat) and advances only when you complete a workout. The rotation pointer is persisted.
  - **Fixed weekly** — map specific weekdays to specific days (Mon = Push, …).
- **"Today" home screen** — big date header, which split day it is today, the planned exercises, a prominent **Start workout** button, an encouraging rest-day state, and a 7-day consistency strip with a streak counter.
- **Workout logging with progressive overload** — each exercise shows **last session's sets** inline plus a **suggested next target** from a configurable double-progression rule. Quick set entry (reps · weight · optional RPE), tap-to-copy the previous set, and warmup flags.
- **PR detection** — heaviest weight, best estimated 1RM (Epley), and most reps at a weight are detected and celebrated when you log them.
- **Progress & history** — per-exercise charts (estimated 1RM over time, volume per session), an all-time PR list, a scrollable workout history, and a dashboard (workouts this week/month, volume trend, current streak).
- **Split-aware daily reminder** — a local notification at a time you choose, with copy that reflects today's split day ("Today is Push day 💪") or a rest-day variant. Permissions are requested and handled gracefully.
- **Local-first** — everything is stored on-device in SQLite and works with no network.

---

## 🧱 Tech stack

| Concern | Choice |
| --- | --- |
| Framework | **Expo** (managed) + **React Native**, **TypeScript** (strict) |
| Navigation | **Expo Router** (file-based) |
| Persistence | **expo-sqlite** (async API, local-first) |
| State | **Zustand** |
| Notifications | **expo-notifications** |
| Charts | **react-native-chart-kit** + react-native-svg |
| Dates | **date-fns** |
| Testing | **Jest** (pure logic, no native deps) |

---

## 🏗️ Architecture

The codebase is organised into clear layers, with a hard rule: **all business logic lives in pure functions in `src/lib`** — never buried in components. That's what makes the interesting parts trivially unit-testable.

```
src/
├── app/                # Expo Router routes (screens only — thin views)
│   ├── (tabs)/         # Today · History · Progress · Settings
│   ├── splits.tsx      # Manage splits
│   ├── split/[id].tsx  # Edit a split (schedule + days)
│   ├── day/[id].tsx    # Edit a day's exercises & targets
│   ├── exercises.tsx   # Exercise library
│   ├── workout/        # active.tsx (logging) · [id].tsx (review)
│   └── exercise/[id]   # Per-exercise progress
├── components/         # Reusable design-system UI (Button, Card, Text, …)
├── db/                 # SQLite: schema, row↔domain mappers, repositories
│   ├── schema.ts       # DDL + versioning
│   ├── rows.ts         # Raw-row types + mappers (quarantines snake_case / 0|1)
│   ├── seed.ts         # First-run seed data
│   └── exercises.ts · splits.ts · workouts.ts · settings.ts   # repositories
├── lib/                # 🧠 Pure, unit-tested logic (no React, no I/O)
│   ├── progression.ts  # Double progression, Epley 1RM, PR detection
│   ├── scheduling.ts   # "What day is today", streak, consistency
│   ├── analytics.ts    # Session series for charts, all-time PRs
│   ├── format.ts       # Presentation helpers
│   └── notificationText.ts  # Split-aware reminder copy
├── services/           # Impure side-effect wrappers (notifications)
├── store/              # Zustand stores (app state, active workout session)
├── theme/              # Design tokens (colours, spacing, typography)
└── types/              # Domain model
```

**Data flow.** Screens read shared state (active split, reminder, workout dates) from a small Zustand store and fetch screen-local data directly from the repositories. The repositories are the only code that touches SQLite; they map raw rows into the idiomatic domain types in `src/types` so no screen ever sees a `0 | 1` boolean or a snake_case column. The active-workout session is its own Zustand store that orchestrates the progression lookups on start and the persist + PR-detection + rotation-advance on finish — leaving the logging screen as a thin view.

### Data model (SQLite)

`exercises`, `splits`, `split_days`, `split_day_exercises`, `workouts`, `sets`, plus a `settings` key/value table. Foreign keys cascade so deleting a split or workout tidies up its children. Schema is versioned via SQLite's `user_version` pragma to leave room for migrations.

### The progression engine (double progression)

Given last session's sets, the configured rep range, target set count, and the per-exercise weight increment:

- **Hit the top of the range on every working set** → add the increment and reset to the bottom of the range.
- **Inside the range** → keep the weight, chase one more rep.
- **Below the range** → keep the weight, rebuild to the bottom.
- **No history** → establish a baseline.

Estimated 1RM uses the **Epley formula** (`weight × (1 + reps/30)`). PRs are detected by comparing the just-finished session against all prior history, and intentionally suppressed on the very first session for an exercise so you don't get spammed with trivial "records".

---

## 🚀 Getting started

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npx expo start

# 3. Open it
#    • Scan the QR code with Expo Go (iOS/Android), or
#    • press "a" / "i" for an Android/iOS simulator
```

The app seeds an exercise library and an example **Push / Pull / Legs** split on first launch, so you can start logging immediately. Edit or delete it from the **Splits** screen. To wipe everything back to the sample data, use **Settings → Reset app data**.

> Notifications and SQLite run on a real device or simulator (Expo Go works). The daily reminder asks for notification permission the first time you enable it.

---

## ✅ Testing

The progression and scheduling rules — the logic the whole app trusts — are covered by Jest unit tests. They import only pure modules (no React Native), so the suite runs fast and deterministically in plain Node.

```bash
npm test            # run once
npm run test:watch  # watch mode
npm run typecheck   # tsc --noEmit (strict, no `any`)
```

```
Test Suites: 2 passed, 2 total
Tests:       35 passed, 35 total
```

Coverage includes Epley 1RM, every branch of the double-progression rule, PR detection edge cases, fixed/rotating day resolution, rotation wrap-around, and streak/consistency calculations.

---

## 🧠 Notable engineering decisions

- **Pure logic, isolated and tested.** The progression and scheduling rules are pure functions in `src/lib` with zero React/SQLite imports. This made them easy to test exhaustively (35 tests) and keeps the screens dumb.
- **Repository pattern with a row/domain boundary.** All SQL is confined to `src/db`. A dedicated `rows.ts` maps raw SQLite rows (`is_active: 0|1`, `weekday_map: TEXT`) into clean domain types, so the boundary between storage and the app is explicit and the UI never deals with persistence quirks.
- **Right-sized state management.** Only genuinely cross-cutting state (active split, reminder, workout dates) lives in Zustand; screen-local data is fetched on focus. This keeps the global store tiny and the re-render surface tight. The in-progress workout is modelled as its own store so the logging screen stays declarative.
- **Strict TypeScript, no `any`.** Booleans, enums, and nullable columns are modelled precisely end-to-end.
- **Graceful states everywhere.** Empty, loading, and permission-denied states are handled (e.g. notifications degrade quietly if denied; charts show a placeholder until there's enough data).
- **Local-first by design.** SQLite means the app is fully functional offline; cloud sync is intentionally left as a stretch goal that can layer on top without changing the data model.

### Possible next steps (stretch goals)

Supabase auth + offline-first cloud sync, a plate calculator, a rest timer, CSV export, and body-weight tracking — the architecture (pure logic + repository layer) is set up to absorb these without churn.

---

## 📄 License

MIT — see [LICENSE](./LICENSE).
