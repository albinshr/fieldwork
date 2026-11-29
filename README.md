# Fieldwork

A simple learning website for Python interview implementation and an ML/AI refresh, with a separate original AI project lab.

**Learn:** https://albinshr.github.io/fieldwork/

## Daily use

1. Choose a day. **Learn:** read two short explanations and a small worked example. Open the state trace if needed.
2. **Practice:** follow three instructions, predict the example output, and copy the starter into your Python editor. Fill the TODOs and run your tests.
3. **Check:** run an edge case and explain the result. Hints, full solutions where available, six Bloom questions, review, and notes stay collapsed until needed.
4. Open **End-of-day check-in** and copy its prompt into the Fieldwork Lor chat. The agent can append your actual, sanitized report to [`learning-log.md`](learning-log.md). The website itself cannot push to GitHub or automatically sync.

Every day has a targeted external practice or reference link. Related LeetCode exercises have their own input/output contracts; the page explains important differences. These links do not run the on-page starter or import external completion. External sites need internet and may require an account. Official reference pages were reachable during checking; LeetCode blocked automated inspection with HTTP 403, so current access and submission requirements were not verified. No free-access claims are made.

There is no embedded Python interpreter or added runtime dependency. Lessons, copying, notes, and backups work offline. External exercises do not. Use **Tools & backup** for JSON backup/restore, the offline download, and the original AI lab.

This is a public repository: never share credentials, confidential employer code/data, customer information, or private interview material. No reports have been fabricated. Completion is self-reported, not grading or a hiring guarantee.

## Local progress and backups

Answers, checkboxes, and drafts are saved only in the current browser's local storage. There is no account, backend, analytics, remote AI call, or cloud sync. Clearing browser data can erase progress. Back up JSON regularly and restore it in the same track on another browser/device.

The daily route uses `fieldwork-daily-python-ai-v1`. The original 21-session [AI project lab](https://albinshr.github.io/fieldwork/ai-lab.html) retains its original HTML and `fieldwork-sde-ai-v1` storage key. Its progress and backups are unchanged; daily-route backups are intentionally separate.

Download app saves a standalone HTML with curriculum but no personal progress. Move your JSON backup separately. It works offline; reference and archive links require the hosted site/internet. File-origin and website progress are separate.

## Run and test

No install or build step is needed. Open `index.html` directly or run `python3 -m http.server 8000` in this folder.

With Node.js 22+ and an installed Chrome/Chromium (optionally set `CHROME_BIN`):

```sh
node --test tests/static.test.mjs
npm test
```

Tests use temporary isolated browser profiles and synthetic progress outside the repository. No dependencies or browser downloads are required. They cover script syntax, curriculum structure, both tracks, project-subpath serving, desktop/mobile layout, input safety, persistence, backup/restore, prompt copying, offline downloads without private data, and storage failure protection.

## Publishing

Pushes to `main` run `.github/workflows/pages.yml`, check the static app, and deploy only `index.html`, `ai-lab.html`, and `.nojekyll` to GitHub Pages. Official GitHub Actions are pinned to immutable commit SHAs. Only the deployment job receives Pages/OIDC write permissions. This repository does not contain personal browser backups.
