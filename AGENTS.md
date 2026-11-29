# AGENTS.md — Mongoose Traveller 2e (Foundry VTT system)

## What this is

- A Foundry VTT **game system**, not a Node/web app. `mgt2e/` is the system root shipped to Foundry (it is what `release.sh` zips); `mgt2e/system.json` is the manifest and loads `mgt2e/module/mgt2.mjs` via `esmodules`.
- JS is plain ES modules loaded directly by Foundry at runtime. There is **no bundler, transpile, or JS build step** — don't look for one.
- `mgt2e/system.json` is the version/compatibility authority (min 13, verified 14, max 14). `README.md` saying "supports Foundry v13" is stale.

## Verify

- From the repo root (Node 24): `node --test tests/*.test.mjs`. Single suite: `node --test tests/target-dodge-roll.test.mjs`. Tests use built-in `node:test`; no `npm install` needed.
- CI (`.github/workflows/validate.yml`, on PRs/pushes to `main`) also runs `node --check` on every tracked `*.js`/`*.mjs` and `JSON.parse` on every tracked `*.json`. Keep all JSON valid, including `mgt2e/packs/_source/**/*.json`.
- `CONTRIBUTING.md` claims there is no automated test framework — ignore it; the `node:test` suites are real.

## Testing contract

- `mgt2e/module/mgt2.mjs` touches `foundry.*`, `Hooks`, and `game` at import time and cannot be imported in plain Node. Keep reusable, testable logic in `mgt2e/module/helpers/utils/*.mjs`.
- Tests stub Foundry globals (`globalThis.foundry`, `game`, `CONST`, `Roll`, `ApplicationV2`, ...) on `globalThis`; several do so before a dynamic `import()` of the module under test. A few honour `DODGE_ROLL_MODULE` to point at an alternate module path.

## CSS

- `mgt2e/css/*.css` are committed and listed directly in `system.json` `styles`. Edit them directly.
- The gulp/Sass scripts in `mgt2e/package.json` read from `scss/`, which does not exist in this checkout, so `npm run build` / `compile` / `watch` are no-ops. There is no root `package.json`.

## Compendium packs

- Source of truth is `mgt2e/packs/_source/<pack>/*.json`. The binary LevelDB dirs `mgt2e/packs/<pack>/` are gitignored. Packs: `base-actors base-items base-macros base-scenes base-tables traveller-docs`.
- `./mkpacks pack` (JSON → DB) / `./mkpacks unpack` (DB → JSON) need the `fvtt` CLI configured: `fvtt configure set dataPath $PWD/mgt2e/` and `fvtt package workon mgt2e` (the script checks for it).
- Run `unpack` only with Foundry shut down and packs locked, otherwise changes are lost. `pack` overwrites the binary DB files.

## Releases

- `./release.sh` is **not** a build/verification step: it rewrites `version`/`download`/`manifest`/`url` in `mgt2e/system.json`, the version in `README.md`, and regenerates `release/` (committed artifacts served from `vX.Y.Z` branches; `-b` creates that branch). Needs `jq`, `zip`, `fvtt`, and `FOUNDRY_VERSION` set via `-v` or the gitignored `.env` (otherwise it writes an invalid `maximum` into `system.json`).
- It runs `mkpacks unpack`; the `mkpacks pack` step described in `README.md` is commented out in the script — README is stale.

## Conventions / traps

- Translations live in `mgt2e/lang/{en,fr,es,pt-BR,de}.json` (per `system.json`). The root `es.json` is an unreferenced duplicate — don't edit it.
- `en.json` is the i18n source of truth. When adding a label, append the key to all five language files using the English value as fallback for untranslated locales — this is the established convention, translators replace it later. `{{localize 'KEY' k=v}}` forwards hash args to `game.i18n.format` (`{k}` placeholders); use `{{{...}}}` only when the value contains HTML.
- `es.json` is CRLF with no final newline; `pt-BR.json` has no final newline. Preserve each file's line endings when editing.
- `.editorconfig`: 2-space indent by default, but **4 spaces** for `*.js`, `*.mjs`, `*.html`.
- No other instruction files are tracked (`CLAUDE.md`, `.cursorrules`, `opencode.json`); `.github/copilot-instructions.md` is explicitly gitignored, so it is never committed.
