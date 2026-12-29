[Devlog](https://github.com/EggyStudio/Vault2Git/blob/main/DEVLOG.md) [Cheatsheet](https://github.com/EggyStudio/Vault2Git/blob/main/CHEATSHEET.md)

# Vault2Git

Vault2Git is an Obsidian plugin that syncs a vault with a GitHub repository and removes the folders
and notes that are left empty. It reaches GitHub through its REST API rather than a git binary, so
it runs on Android and iOS as it does on the desktop, and the repository holds a copy of the vault
with every sync as a commit.

It is a fork of [FIT](https://github.com/joshuakto/fit) by joshuakto, which does the sync, and its
cleanup is a port of [File Cleaner Redux](https://github.com/husjon/obsidian-file-cleaner-redux)
by husjon, so a vault that used both takes one plugin instead.

The first sync compares the whole vault with the repository, and a copy of the vault made before it
is the way back from a setting that was wrong.

## Installing it

Vault2Git is not in Obsidian's community directory yet. Each release of this repository carries
`main.js`, `manifest.json` and `styles.css`, which go into `<vault>/.obsidian/plugins/vault-git/`
on every device. On Android that folder lies inside the vault folder picked in Obsidian. After a
restart the plugin is turned on under Settings, then Community plugins. Its id is `vault-git`.
[BRAT](https://github.com/TfTHacker/obsidian42-brat) installs it from the releases of this
repository as well and keeps it updated.

To run a build of your own instead, from this repository into a vault:

```bash
npm install
npm run build
VAULT2GIT_PLUGIN_DIR=<vault>/.obsidian/plugins/vault-git npm run deploy
```

`npm run deploy` copies `main.js`, `manifest.json` and `styles.css` and leaves a vault's own
`data.json` alone, so settings survive an update. The folder can stand in a git-ignored
`deploy.local.json` as `pluginDir` instead.

## Moving over from FIT and File Cleaner Redux

On its first start Vault2Git copies the settings of FIT, the repository, the branch, the token and
the sync options, and those of File Cleaner Redux, the folder filter, the frontmatter rules, the
deletion target and the notices, into its own, with the token in Obsidian's secret storage. It
reads the files of the two plugins and changes none of them.

While FIT is enabled Vault2Git does not sync, so the two never write the same vault at once. FIT and
File Cleaner Redux are turned off under Settings, then Community plugins, and **Vault2Git: Sync**
runs the first sync. Each device takes these steps once, since each keeps its own sync state and
starts with one full comparison against the repository.

## Setting it up without FIT

The plugin needs a fine-grained personal access token limited to the vault's repository, with the
permission **Contents** set to **Read and write**, made as GitHub describes under
[creating a fine-grained personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-fine-grained-personal-access-token).
Pasted into Settings, then Vault2Git, it fills in the GitHub user, the repositories and their
branches, and a sync runs once a repository and a branch are picked. Secret storage needs Obsidian
1.11.4 or newer.

## Using it

| Command or button | What it does |
|---|---|
| **Vault2Git: Sync**, or the GitHub icon in the ribbon | Syncs the vault with the repository |
| **Vault2Git: Explain sync status** | Lists the open conflicts, the files too large to push and the timing of auto sync |
| **Vault2Git: Clean vault (empty folders and notes)**, or the trash icon in the ribbon | Removes the empty folders and, where the settings say so, the empty notes |

**Auto sync** checks GitHub for changes at the interval under **Auto check interval**. Set to On it
syncs them, set to Muted it syncs them without notices other than those of file changes and
conflicts, and set to Remind only it shows a notice. **Sync on save** runs a sync 30 seconds after a note is
saved, one for a run of saves, and **Sync on open** runs one when Obsidian starts. On a phone the
command palette opens with a swipe down, and the sync command can be pinned to the toolbar.

## Syncing

Every file in the vault is synced, notes and attachments alike, and those whose names start with a
dot as well when **Sync hidden files** is on. A `.gitignore` in the vault is read as git reads it,
and the paths it names are added on neither side, while a path synced before stays. `_fit/`, which
holds the conflict copies, is never synced.

`.obsidian/` is synced only with **Sync Obsidian config** on, which is off by default. With it off,
Vault2Git reads, uploads and downloads nothing in `.obsidian/`, whatever the repository holds
there. With it on, a file there starts to sync once the repository holds it and a sync format is
known for it, from its file type or from `.fitattributes.json` at the vault root. Plugin lists and
plugin settings then travel between the devices, those of desktop-only plugins included. The files
a plugin is installed from and the `data.json` of Vault2Git itself are never synced.

### Commit messages

Each sync that uploads something makes one commit. Its subject is three invisible marks, U+200E,
which keep the commit list on GitHub quiet. The description says how many files which device
synced and when, in local time on the 24-hour clock, and lists the files.

```
Synced 3 files from Phone on 2026-12-29 at 15:13.

Added: Me/Ideas.md
Changed: Daily/2026-12-29.md
Moved: Personal/Plan.md -> Me/Plan.md
```

A file moved or renamed within one sync shows as moved. After 30 entries the rest is summed up in
one line. The device's name comes from **Device name** in the settings and is left out when the
field is empty. With encryption on, the description gives the counts and no file name.

### Conflicts

When a file changed both in the vault and on GitHub since the last sync, the vault keeps its own
version, and the one from GitHub is saved as `_fit/<path>`. The two are compared by hand, the
result stays in place, and the copy under `_fit/` is deleted before the next sync.

### Limits

Git tracks no empty folders, so an empty folder never reaches GitHub, and the cleanup removes it
in the vault. The GitHub API refuses large files, with problems from about 10 MB on and a hard
limit at about 100 MB, so such files belong in `.gitignore`.

## Cleanup

**Vault2Git: Clean vault (empty folders and notes)** and the trash icon run the cleanup. With
**Ask before deleting** on, it lists the notes and folders it would delete first. Its options are
under Settings, then Vault2Git, then Cleanup.

| Option | What it does |
|---|---|
| Remove empty folders | Deletes folders that hold nothing at all, hidden files on disk included, the deepest first |
| Remove folders emptied by sync | After a sync, deletes the folders that files removed or moved on another device left empty. Only those folders are checked, and no note is deleted here |
| Delete empty notes | Deletes notes that hold only whitespace or frontmatter as well |
| Delete empty notes with backlinks | Deletes empty notes that other notes link to as well |
| Delete notes closed while empty | Deletes a note when its tab is closed and the note is still empty, off by default |
| Treat all frontmatter as empty, Ignored frontmatter properties | Counts a note with only frontmatter, or only the listed properties, as empty |
| Minimum note age (days) | Deletes only empty notes unchanged for this many days |
| Folder filter, Folders | Leaves the listed folders and their subfolders out of the cleanup, or cleans only inside them |
| Deleted notes go to | The setting under Files and links by default, or the system trash, Obsidian's `.trash` folder, or nowhere. Empty folders are removed directly |
| Clean on startup | Runs the cleanup each time Obsidian starts |
| Close empty tabs | Closes empty tabs after a cleanup started by hand |
| Cleanup notices | Shows every notice, the errors alone, or none |

The cleanup of attachments, the handling of canvases and code blocks and the purge of old files
from `.trash` in File Cleaner Redux are not carried over. A folder filter matches folder paths and
their subfolders rather than regular expressions.

## Security

A token gives whoever holds it read and write access to the vault's repository, a private one
included, and a token limited to that repository reaches no other. Vault2Git keeps it in Obsidian's
secret storage rather than in `data.json`. Another tool that syncs `.obsidian/` can upload the
settings files of other plugins, with the tokens they hold.

## Building and testing

```bash
npm test          # Vitest over every test under src
npm run lint      # ESLint, which bars in src what a phone lacks
npm run build     # tsc --noEmit, then the esbuild bundle into main.js
```

All three run on Linux, Windows and macOS on every push. The tests need no Obsidian and no window.
A phone has no Node.js, so ESLint bars Node's modules and globals in `src`, and a test bundles the
plugin without them, as [docs/api-compatibility.md](docs/api-compatibility.md) describes. The parts
of the plugin and the way a sync decides what to do with each file are in
[docs/architecture.md](docs/architecture.md) and [docs/sync-logic.md](docs/sync-logic.md).

## Releasing

A release is a tag that names the version, `1.0.0` rather than `v1.0.0`, which Obsidian's directory
reads as the version it installs. The tag has to agree with `manifest.json`, which the release
workflow checks before it builds, and the release carries `main.js`, `manifest.json` and
`styles.css` as its assets.

## License

GPL-3.0-or-later, with the full text in [LICENSE](LICENSE). Vault2Git is a fork of
[FIT](https://github.com/joshuakto/fit) by joshuakto and carries a port of
[File Cleaner Redux](https://github.com/husjon/obsidian-file-cleaner-redux) by husjon, which builds
on obsidian-file-cleaner by Johnson0907, all three under the MIT License, whose notices are kept in
[docs/UPSTREAM-LICENSE.md](docs/UPSTREAM-LICENSE.md). The README of FIT, as it stood when this fork
started, is kept under [docs/UPSTREAM-README.md](docs/UPSTREAM-README.md). The calls to the GitHub
API go through [Octokit](https://github.com/octokit/core.js/).
