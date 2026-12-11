# ALS Content Creator portal (frontend demo)

The Content Creator portal for Athena Learning Solutions (ALS). Content Creators use it to build courses, lessons, practice games and quizzes for the curriculum Super Admin allocates to them, and to send each version to Super Admin for review.

This is the frontend only. A mock API (Mock Service Worker) answers every `/api` request in the browser (in a service worker, or inside the page when the browser blocks service workers, for example after Ctrl+F5 or in an embedded preview pane) from a typed seed database saved in `localStorage`. Each service in `src/modules/*/service.ts` calls `/api/...` through `src/services/http.ts`, so the mock can be replaced by a real backend without changing any screen.

> **Everything is demo data.** The top bar shows a **Demo data** badge. Simulated actions are labelled "(simulated)". Nothing is uploaded, emailed or sent anywhere.

## Setup

Requirements: Node.js 18.18 or newer (tested on Node 24) and npm.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the mock API |
| `npm run build` | Type check (`tsc -b`) and production build to `dist/` |
| `npm run preview` | Serve the production build (the mock API still runs) |
| `npm run typecheck` | TypeScript strict check only |
| `npm run lint` | ESLint |
| `npm test` | Vitest + Testing Library (runs against the same mock API through MSW in Node) |
| `npm run format` | Prettier |

To start again from the sample data, use **Settings › Demo data › Reset demo data**, or clear the site's `localStorage`.

## Demo accounts

Role: **Content Creator**. Sign in with the User ID or the email.

| User ID | Password | Who | What to expect |
|---|---|---|---|
| ALS-CC-001 | Creator@123 | Priya Raman, CBSE Maths, Classes 1–5 | Full access. Most sample content belongs to her. |
| ALS-CC-003 | Creator@123 | Meena Lakshmi | Game configuration not granted: game templates are locked with the reason. |
| ALS-CC-005 | Temp@123 | Divya N | First sign-in: must set her own password before reaching the dashboard. |
| ALS-CC-004 | any | Karthik S | Suspended: sign-in is refused with a message. |

## Routes

| Route | Screen |
|---|---|
| `/login` | Sign in, forgot password, first-time password |
| `/dashboard` | KPIs, continue where you left off, needs attention, coverage |
| `/allocation` | Board, subject, classes and permissions; request a change |
| `/courses` (`?new=1` opens New course) | My Courses: tabs, filters, row actions |
| `/courses/:courseId/build/:lessonId?` | Course builder (theory, video, resource, game, quiz lessons) |
| `/courses/:courseId/preview` (`?lesson=&device=`) | Student preview |
| `/games`, `/games/new?template=`, `/games/:activityId` | Game templates and activity configuration |
| `/quizzes` (`?new=1`), `/quizzes/:quizId` | Quizzes & Tests list and quiz builder |
| `/question-bank` (`?q=`, filters in the URL) | Question bank, CSV import |
| `/media` (`?upload=1`, `?open=MED-…`) | Media Library |
| `/reviews`, `/reviews/:submissionId` | Reviews & Publishing, submission detail, version history |
| `/analytics` (`?range=7\|30\|90\|year&course=`) | Analytics, CSV export |
| `/notifications` | Notifications |
| `/settings/:section` | profile, security, notifications, editor, activity, demo |
| anything else | 404 page |

Testing helpers:

- Add `?mockError=1` to any page URL to make its data requests fail, to see the error state and **Retry**.
- **Reviews › Dev only · Simulate review decision** stands in for the Super Admin portal: approve and publish, or request changes with comments. It shows in `npm run dev`. In a production build, open any page once with `?dev=1`.

## Project structure

```
src/
  config.ts            Demo settings and open decisions (see below)
  components/          ui (Radix-based primitives), common, forms, tables, editor (TipTap), preview
  layouts/             Sidebar, Header (search, notifications, profile), CreatorLayout
  modules/<feature>/   Page components + service.ts per feature
  mocks/               seed.ts (sample data), db.ts (persisted store), handlers.ts (mock API)
  services/http.ts     fetch wrapper used by every service
  store/               session, query invalidation bus, page chrome
  utils/               course checks, CSV, formatting, file rules, password rules
  test/                Vitest setup, helpers, flow and UI tests
```

## Test results

Run on 11 December 2026 (Windows 10, Node 24.18, Microsoft Edge headless for the browser checks).

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, 0 warnings |
| `npm test` | Pass: 22 tests in 3 files |
| `npm run build` | Pass |

The unit and integration tests cover: sign-in (valid, wrong password, suspended, first-time password), course create → blocked empty submit → submit → In review → changes requested → resubmit → approve → published, withdraw, game validation and the games permission, quiz "Ready" refused with an invalid question, new question saved to the bank and attached to a quiz, media delete blocked when used in a published course, the `?mockError=1` mode, CSV import parsing (valid rows, row errors, missing columns), and UI tests for login, the New quiz form, CSV import (template download and import of valid rows only) and the Analytics CSV export.

### Acceptance checks (run in Edge with a scripted browser against the dev server)

1. **Login: pass.** Priya and Meena reach the dashboard. Divya has to set a password first. Karthik is blocked with the suspended message. A wrong password shows an error.
2. **New course: pass.** Classes outside the allocation are disabled with a reason. Chapters come from the class syllabus. The course appears in My Courses as Draft and opens in the builder.
3. **Builder: pass.** Tested: add a chapter; add theory, video, resource, game and quiz lessons; edit a title and the theory text; autosave ("Unsaved changes" → "Saved") and the edits survive a reload; the unsaved-changes dialog appears when leaving with unsaved edits; keyboard reorder (Space, arrow, Space) survives a reload. Also tested: a YouTube video with a captions file, a resource taken from the Media Library, and all five lesson types opening in Student preview.
4. **Games: pass.** A Match Pairs activity was configured, played in preview, saved and attached to a game lesson. Meena sees every template locked with "Configure games is not granted…".
5. **Quizzes: pass.** A quiz was built from one bank question and one new question. Saving a question with no correct answer is refused ("Mark the correct option."). A quiz cannot be set to Ready while one of its questions is invalid (automated test). CSV import adds valid rows and lists row errors with line numbers (automated tests).
6. **Review loop: pass.** Submit runs the pre-submit checks, locks the version and shows it In review. "Simulate request changes" adds the reviewer comments; the course becomes Changes requested with an editable draft v2. Resubmitting and "Simulate approve" publishes it. It then appears in Analytics and in My Courses as "v2 available for packages".
7. **Navigation: pass, with limits.** A crawler signed in as Priya visited 52 internal URLs, following every link two levels deep from all main pages and detail pages, and clicked 36 tabs. It found no 404s, no error states and no console errors. The error state and Retry work with `?mockError=1`. Phone (390 px) and tablet (1024 px) layouts showed no console errors. Every row action and filter was **not** clicked one by one. Those were covered by manual spot checks and the flows above.
8. **Build, type check, lint and tests: pass** (table above).

The only console message during the scripted run is the browser's own "401 Unauthorized" network log for the wrong-password attempt in check 1. That error is expected.

## Known limitations

- **Mock only.** There is no backend, real authentication, OTP, email or SMS. Uploads are simulated: only the file name, type and size are recorded, and the file stays on the user's computer. Videos are not transcoded, SCORM packages are not run, and games are simple in-browser previews, not a game engine.
- **Permissions are enforced in the UI and the mock API only.** Real enforcement is a backend task.
- **Demo data lives in this browser** (`localStorage`). It is not shared between browsers or users. A seed version change resets it.
- **PDF export is disabled** ("unavailable in demo"). CSV export really generates a file from the mock data.
- **Analytics figures are generated** from mock course statistics and scale with the chosen date range. They are not real learner data.
- Profile photos are stored as data URLs in `localStorage` and limited to 1 MB.
- Version compare is lesson-level (added, removed, renamed, changed). It does not compare text inside a lesson.
- Phase 2 features are not built: reward redemption, avatars and ERP.

## Open decisions (configurable)

| Decision | Where to change it |
|---|---|
| Direct publish vs mandatory approval | Per account: the `publishDirectly` permission in `src/mocks/seed.ts`. All seeded accounts use mandatory approval. The submit button and review copy adapt automatically. |
| Role label "Content Creator" vs "Course Creator" | `demoConfig.roleLabel` in `src/config.ts` |
| Allowed file types and size limit | `EXT_TO_TYPE` in `src/utils/files.ts`; `demoConfig.maxUploadMb` in `src/config.ts` |
| Storage quota shown in the Media Library | `demoConfig.storageQuotaMb` |
| Time before a simulated reviewer picks up a submission | `demoConfig.autoPickupSeconds` |
| Game templates and the classes they suit, XP rules | `templates` and `xpRules` in `src/mocks/seed.ts` (set by Super Admin in production) |
| Who authors formal assessments; competitions and treasure rules; SCORM version; school-level analytics; final brand assets | Not decided. Formal exams are left to Super Admin and schools; the UI says so. Brand assets in `public/brand/` are placeholders. |

## Next steps

1. Agree the API contract with the backend team: start from `src/types/api.ts` and the routes in `src/mocks/handlers.ts`. Then point `src/services/http.ts` at the real base URL and remove the MSW start in `src/main.tsx`.
2. Replace the demo login with real authentication and session handling; enforce permissions on the server.
3. Real media pipeline: upload to storage, video transcoding, caption handling, a SCORM runtime.
4. Integrate with the Super Admin Content Library and review queue through the shared API (this replaces the dev-only simulator).
5. Add end-to-end browser tests (for example Playwright) to CI for the acceptance flows above.
6. Swap in final brand assets and confirm the open decisions.
