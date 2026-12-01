# C1 English Academy

A personal, single-user web app for preparing for the Cambridge **C1 Advanced** exam (CAE), for Polish speakers. There is no account, server or database: all learning content ships with the app, and progress (flashcards, SRS schedule, mistakes, tests, writing) is stored **in the browser** on the device you use.

> The materials are original. They do not reproduce Cambridge tasks. The exam simulator follows the format of the exam, but the results are estimates, not official scores.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vite + React 18 + TypeScript + Tailwind CSS, HashRouter (works on GitHub Pages) |
| Data | Content bundled as `src/data/content.json`; progress in `localStorage` (`c1:` keys) through a small local query layer (`src/lib/localdb.ts`, `localrpc.ts`) |
| Hosting | GitHub Pages, built and deployed by GitHub Actions |
| Tests | Vitest (unit), Playwright (e2e: correction loop, daily lesson, SRS, tests, backup, mobile layout), content validation |

## Running locally

```bash
npm install
npm run dev                   # http://localhost:5173
npm test                      # unit tests
npm run validate:content      # validate content/seed/*.json
npm run build && npm run preview
npx playwright test           # e2e (no accounts or secrets needed)
```

No environment variables or secrets are needed (`.env.example` only lists an optional e2e setting).

## Your data: backup

- Progress lives only in the browser where you learn. Each browser and device has its own separate data; the public link shows the app to anyone, but nobody sees your progress.
- **Ustawienia → Kopia zapasowa → Pobierz kopię** saves everything to a `.json` file. **Wczytaj kopię…** restores it (also on another device). Make a backup now and then: clearing browser data deletes progress.
- The app asks the browser for persistent storage, so it is not cleared automatically when space runs low.
- You are the administrator: the **Panel administratora** is always available. Content edits made there are stored in the browser as well and are part of the backup.

## Content: adding and editing

- **From the app:** Panel administratora → pick a table → *Dodaj* / *Edytuj*. Records are validated before saving (required fields, answer key among the options, gaps marked `___`, the keyword present in transformations, and so on).
- **In bulk:** edit the source files in `content/` (vocabulary: `content/vocab_*.txt`; lessons: `content/grammar/l*.py`; exercises: `content/uoe/*.py`; texts: `content/reading/`). Then:
  ```bash
  ./scripts/build-content.sh          # generates content/seed/*.json
  npm run validate:content            # same rules as the admin panel
  ```
  The script also regenerates `src/data/content.json`, which is bundled into the app on the next build.

Current content counts are always visible in the admin panel (Statystyki), and the dashboard shows them to users. The app does not show invented numbers.

## Listening

The Listening module **shows only recordings that have an audio file**. To add audio, put the file in `public/audio/` and add a `listening_materials` record (with `audio_path` = the file name and a transcript) plus questions in `exercises` (`module = listening`, `listening_id`).

## Deployment (GitHub Pages)

The `.github/workflows/deploy.yml` workflow runs on every push to `main`:
typecheck → unit tests → content validation → build → e2e → deploy to Pages → check that the public address responds.

One-time setup in the repository: **Settings → Pages → Source: GitHub Actions**. Nothing else is required.

## Project structure

```
src/
  lib/          answer checking (answer.ts), SRS (srs.ts), local data (localdb.ts, localrpc.ts), API, content validation
  data/         content.json (generated from content/seed)
  components/   correction loop (Correction.tsx), practice sessions, test runner, UI
  pages/        modules: Dashboard, Vocabulary, Flashcards, Grammar, Use of English, Reading,
                Listening, Writing, Speaking, Tests, Exam, Mistakes, Progress, Settings, Admin
content/        content sources + seed/*.json (generated)
e2e/            Playwright tests
scripts/        content validation and build
```
