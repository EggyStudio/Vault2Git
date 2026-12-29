# Vault2Git cheatsheet

Every command, file and setting a line, in the order a vault meets them, for finding one by name.
What each of them does is in the [README](README.md).

## Commands

| Command | Does |
|---|---|
| Vault2Git: Sync | Syncs the vault with the repository once, both ways |
| Vault2Git: Explain sync status | Lists the open conflicts, the files too large to push and when auto sync runs next |
| Vault2Git: Clean vault (empty folders and notes) | Removes the empty folders, and the empty notes where the settings say so |

## In the ribbon

| Icon | Does |
|---|---|
| Sync to GitHub | The same as **Vault2Git: Sync** |
| Clean vault | The same as **Vault2Git: Clean vault (empty folders and notes)** |

## In the vault

| File or folder | Does |
|---|---|
| `_fit/<path>` | The repository's copy of a file that changed on both sides, beside the local one at `<path>` |
| `.gitignore` | Paths the sync adds to neither side, as git reads them, while a path already synced stays |
| `.fitattributes.json` at the root | How a file under `.obsidian/` is merged, read when **Sync Obsidian config** is on |
| `.obsidian/` | Left out of the sync unless **Sync Obsidian config** is on |
| `.obsidian/plugins/vault-git/data.json` | The plugin's settings, never synced and holding no token |
| `.obsidian/plugins/vault-git/debug.log` | The sync's log, written while **Enable debug logging** is on |

## Settings

| Group | Holds |
|---|---|
| GitHub user info | The personal access token, kept in Obsidian's secret storage, and the GitHub host, `github.com` by default |
| Repository info | Owner, repository and branch, a link to the repository, the encryption password, syncing the local cache again and clearing the repository |
| Local configurations | The device name in the commit messages, auto sync and its interval, syncing on save and on open, and syncing hidden files |
| Cleanup | Cleaning now, removing empty folders and those a sync emptied, deleting empty notes with the rules for frontmatter, backlinks, age and closed tabs, the folder filter, where deleted notes go, asking first, cleaning on startup, closing empty tabs and the cleanup's notices |
| Obsidian config sync (advanced) | Syncing `.obsidian/`, its status and the `.fitattributes.json` it reads |
| Notice display | Which notices a sync shows, and how long the list of changed files stays |
| Enable debug logging | Writing the sync's log into the plugin's folder |

## Repository

| Command | Does |
|---|---|
| `npm test` | Vitest over every `src/**/*.test.ts` |
| `npm run lint` | ESLint over the sources, with the rules that keep the plugin running on mobile |
| `npm run build` | `tsc --noEmit`, then the esbuild bundle into `main.js` |
| `npm run dev` | esbuild in watch mode |
| `npm run deploy` | Build, then copy `main.js`, `manifest.json` and `styles.css` into a vault |
| `build/version.sh` | The version, `build/version.txt` plus the commits since it last changed |
| `git tag 1.0.0 && git push --tags` | Builds and publishes a release with the three files a vault needs |
