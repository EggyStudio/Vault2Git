# Vault2Git

Vault2Git is an Obsidian plugin that syncs a vault with a GitHub repository through GitHub's API and
removes the folders and notes left empty in it, on desktop and on mobile. It needs no git binary,
so it runs in the mobile app, which has no Node.js. The sync is a fork of FIT by joshuakto and the
cleanup a port of File Cleaner Redux by husjon, both under the MIT license, and the plugin as a
whole is released under GPL-3.0-or-later.

## Documents

| File | Holds |
|---|---|
| [README.md](README.md) | What the plugin is, how a vault is set up for it, and how it is built and installed |
| [CHEATSHEET.md](CHEATSHEET.md) | Every command, file and setting a line, for finding one by name |
| [DEVLOG.md](DEVLOG.md) | What landed by day, newest first, with the pictures `.github/assets/readings` keeps |
| [.github/STYLE.md](.github/STYLE.md) | Rules for every comment, message and Markdown file |
| [.github/COMMITS.md](.github/COMMITS.md) | How and when work is committed |
| [.github/NORM.md](.github/NORM.md) | The numbered rules this repository keeps, each with what checks it |
| [CONTEXT.md](CONTEXT.md) | The words the sync and the cleanup are called by, so the interface and the prose agree |

## Building and testing

```bash
npm install
npm test          # Vitest over every src/**/*.test.ts, the bundle check among them
npm run lint      # ESLint, which bars what the mobile app lacks
npm run build     # tsc --noEmit, then the esbuild bundle into main.js
npm run deploy    # build, then copy main.js, manifest.json and styles.css into a vault
```

`npm test`, `npm run lint` and `npm run build` all have to pass before a change counts as done, and
the build workflow runs them on Linux, Windows and macOS on every push (NORM.md, N 6.1 and N 6.2).
The tests need no Obsidian and no window. `npm run deploy` reads its target from
`VAULT2GIT_PLUGIN_DIR` or from `deploy.local.json`, which git ignores, and leaves the vault's
`data.json` alone.

## Where things are

| Path | Holds |
|---|---|
| `src` | The sources, each `*.test.ts` beside the file it covers, the cleanup under `src/cleanup` and the helpers under `src/util` |
| `main.ts` | The entry point esbuild bundles, which re-exports the plugin from `src/fitPlugin.ts` |
| `main.js` | The bundle esbuild writes, which git ignores and the release workflow builds for each release |
| `styles.css` | The styles of the notices, the settings tab and the status modal |
| `build` | The version, `version.txt`'s major and minor set by hand and `version.sh`, which prints it with the patch counted from the history |
| `scripts` | What runs outside the bundle, `deploy.mjs` |
| `.github` | The rule documents above, the build and release workflows and the pictures the README and the devlog show |
| `docs` | Longer notes that no rule document covers, the sync's design and its mobile limits among them, with the upstream README and licenses this fork started from |

The sync is split by what each part may touch. `localVault.ts` reads and writes the vault through
Obsidian's API, `remoteGitHubVault.ts` reads and writes the repository through GitHub's, `fit.ts`
holds the two and the state of the last sync, and `fitSync.ts` compares them, applies the changes
both ways and saves a file changed on both sides under `_fit/`. `fitPlugin.ts` binds them to
Obsidian with the commands, the ribbon and the timers, `fitSettingTab.ts` holds the settings,
`patSecret.ts` keeps the token in Obsidian's secret storage, `util/commitMessage.ts` writes the
commit's message, and `fitStatusExplainer.ts` builds what **Explain sync status** shows. The
cleanup is `cleanup/cleaner.ts` with its settings beside it, and `legacyImport.ts` copies the
settings of FIT and File Cleaner Redux on the first start.
[docs/architecture.md](docs/architecture.md) and [docs/sync-logic.md](docs/sync-logic.md) carry
the design.

## Conventions

- Comments explain **why**, in prose. Match the surrounding density rather than trimming them.
- Every exported function carries a doc comment that says what it is for, and a longer one where
  there is reasoning or a trap to record.
- Prose in this repository follows [.github/STYLE.md](.github/STYLE.md), which governs comments,
  messages and Markdown. Read it before writing any of them.
- The plugin runs in the mobile app, which has no Node.js. ESLint bars Node's modules and globals
  in `src`, and a test bundles the plugin and fails on any of them, so a change that passes both
  runs on mobile. What is allowed, and how a desktop-only exception is made, is in
  [docs/api-compatibility.md](docs/api-compatibility.md).
- The vault is written through `LocalVault` alone, which ESLint holds for every file outside the
  few `eslint.config.js` lists, so every write passes the checks that keep a sync from losing data.
- The tests run against stubs of what they cannot load, which `vitest.config.ts` aliases.
  `obsidian` resolves to `src/__mocks__/obsidian.ts`, which carries only what the code calls, and
  Octokit to the stubs under `src/__mocks__/@octokit`.
- `main.js` is generated. A change goes into `src` and reaches the bundle through `npm run build`.
- Each finished batch of work is committed on `main` with the message form
  [.github/COMMITS.md](.github/COMMITS.md) gives, after the previous build run has ended.
- Every picture made for the README or the devlog goes into `.github/assets/readings/` as WebP named
  by its day, with a line in that folder's `captions.md` (N 4.8 and N 4.10).
