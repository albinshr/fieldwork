# Fieldwork

A simple learning website for Python interview implementation and an ML/AI refresh, with a separate original AI project lab.

**Learn:** https://albinshr.github.io/fieldwork/

## Daily use

1. Choose a day. **Learn:** read two short explanations and a small worked example. Open the state trace if needed.
2. **Practice:** edit the starter directly on the page. Changes save independently for each day. **Copy code** copies the current draft. **Reset starter** asks before replacing edited code and does not touch notes or answers.
3. Click **Run code** to execute the current Python draft locally. Use `print(...)` to see values. The first five drills also offer **Run lesson tests**, with the actual test code visible. A finished run is not a test pass.
4. **Check:** run an edge case and explain the result. Hints, full solutions where available, six Bloom questions, review, and notes stay collapsed until needed.
5. Open **End-of-day check-in** and copy its prompt into the Fieldwork Lor chat. The agent can append your actual, sanitized report to [`learning-log.md`](learning-log.md). The website itself cannot push to GitHub or automatically sync.

Every day has a targeted external practice or reference link. Related LeetCode exercises have their own input/output contracts; the page explains important differences. These links do not run the on-page starter or import external completion. External sites need internet and may require an account. Official reference pages were reachable during checking; LeetCode blocked automated inspection with HTTP 403, so current access and submission requirements were not verified. No free-access claims are made.

## Browser Python

**Run code** uses pinned [Pyodide 0.29.3](https://pyodide.org/en/0.29.3/usage/webworker.html), downloaded from jsDelivr only after Run. The first load needs internet and several megabytes. Each run starts a fresh interpreter in a dedicated Web Worker. Code goes to that local worker, not to a remote execution service; notes and other progress are not passed to the worker.

- **Stop** terminates the worker. Execution has a 10-second limit; loading has a 60-second limit. Changing days or hiding the tab stops a run.
- Captured output is bounded and rendered as text. Partial stdout/stderr writes are preserved. `input()` is not supported.
- Common standard-library modules work. Scientific packages, including scikit-learn, are not automatically installed. Use a local environment or linked reference for those labs.
- The first five Python drills have visible assertion tests. Other days support Python experiments, not automatic grading of design answers. This is not a server judge with hidden tests or performance rankings.
- A run record keeps the exact code snapshot, timestamp, mode, test-set version where applicable, result, and bounded output. Editing makes that record stale. A finished code run is not a test pass; passing these checks does not establish mastery.

Run only trusted code. A worker is **not a secure sandbox for hostile code**. Common network APIs are blocked after runtime loading as a best effort, not a security guarantee. Python can access browser APIs. Do not paste secrets or run code from unknown sources.

Lessons, editing, notes, and exports work offline. Python execution depends on runtime availability and is not guaranteed offline. External exercises need internet. **Tools & export** contains JSON backup/restore, the offline app download, and the original AI lab.

## Export what you did

Click **Export progress** near the progress count or at the end of Check. Choose the current day or all days with recorded work. Optionally include thinking-question answers, then copy the report or download Markdown. It includes the current draft, self-reported completion, notes/help/stuck points, and the last real run snapshot, with stale results clearly marked. Empty visited days are not counted as work. Review all code, output, and notes before sharing; reports are not automatically sanitized or uploaded.

Use **Full JSON backup** for restoration, not Markdown. It includes drafts and run records along with existing progress. Older backups without drafts still import; restoring them replaces current drafts with the original starters. Resetting a starter changes only that day’s code. Drafts are limited to 100,000 characters per day; other text fields retain their existing limits. JSON imports are bounded to 100 MB and validate field types, lesson/task indices, and run records.

This is a public repository: never share credentials, confidential employer code/data, customer information, or private interview material. No reports have been fabricated. Completion is self-reported, not grading or a hiring guarantee.

## Local progress and backups

Answers, checkboxes, and drafts are saved only in the current browser's local storage. There is no account, backend, analytics, remote AI call, or cloud sync. Clearing browser data can erase progress. Back up JSON regularly and restore it in the same track on another browser/device.

The daily route uses `fieldwork-daily-python-ai-v1`. The original 21-session [AI project lab](https://albinshr.github.io/fieldwork/ai-lab.html) retains its original HTML and `fieldwork-sde-ai-v1` storage key. Its progress and backups are unchanged; daily-route backups are intentionally separate.

Download app saves a standalone HTML with curriculum but no personal progress. Move your JSON backup separately. Lessons, draft editing, and exports work offline; the runner checks the browser’s offline indicator and asks you to reconnect. References and archive links need the hosted site/internet. File-origin and website progress are separate.

## Run and test

No install or build step is needed. Open `index.html` directly or run `python3 -m http.server 8000` in this folder.

With Node.js 22+ and an installed Chrome/Chromium (optionally set `CHROME_BIN`):

```sh
node --test tests/static.test.mjs
npm test
```

Tests use temporary isolated browser profiles and synthetic progress outside the repository. No npm install or browser download is required. The runner suite needs internet to download pinned Pyodide files. Checks cover both tracks, project-subpath serving, desktop/mobile layout, draft isolation and persistence, reset confirmation, current-code copying, actual Python output/errors/assertions, Stop/timeouts, fresh interpreters, loading failure/retry, offline handling, stale run records, Markdown/JSON exports and restores, literal HTML/backtick safety, and storage-failure protection.

## Publishing

Pushes to `main` run `.github/workflows/pages.yml`, check the static app, and deploy only `index.html`, `ai-lab.html`, and `.nojekyll` to GitHub Pages. Official GitHub Actions are pinned to immutable commit SHAs. Only the deployment job receives Pages/OIDC write permissions. This repository does not contain personal browser backups.
