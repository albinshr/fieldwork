# Fieldwork

A self-contained AI learning lab for software engineers.

**Open the app:** https://albinshr.github.io/fieldwork/

## Use it

Follow the learning sessions, complete practice tasks, and record your notes and progress. Progress is saved only in your browser's local storage; there is no account, backend, analytics, or cloud sync. Do not enter secrets or private employer data.

Use **JSON backup** to keep a separate progress backup, and restore it when moving browsers or devices. Clearing browser data can erase progress. The standalone HTML download contains the app, not your personal progress.

The app is a single `index.html` with embedded styles, scripts, and lesson data. No install, API key, or build step is needed. Open it directly or serve this directory with `python3 -m http.server 8000`.

## Checks

With Node.js 22 or newer:

```sh
node --test tests/static.test.mjs
npm test
```

The dependency-free static checks cover script syntax, embedded JSON, standalone asset paths, and backup controls. `npm test` runs the original 33-check browser regression suite using an installed Chrome/Chromium (set `CHROME_BIN` if needed); it does not install dependencies. Browser checks cover the `/fieldwork/` project subpath, navigation, mobile layouts, persistence, backup/restore, offline downloads, and storage failure recovery. Temporary synthetic test progress and screenshots are written outside the repository.

## Publishing

Pushes to `main` run `.github/workflows/pages.yml`, which checks the app and deploys only `index.html` and `.nojekyll` to GitHub Pages. Official GitHub Actions are pinned to immutable commit SHAs. Build jobs have read-only repository access; only the deployment job receives Pages and OIDC write permissions.

The app was recovered unchanged from the previously prepared Fieldwork artifact. This repository contains no personal learning progress or imported backups.
