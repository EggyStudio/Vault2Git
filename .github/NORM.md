# Norm

The rules this plugin keeps, each with a number, a reason and what checks it, written and kept by
the session that works in the repository. The numbers are the ones the project family's norm gives,
the norm the module repositories and the engines share, taken where a rule fits a plugin that builds
against Obsidian's API; a rule the family has and this file does not is not asked of the plugin.

## Scope

The norm covers how the plugin is laid out and built, its sources, its tests, its documents, its
scripts and its workflows, and how work on it is done. What the plugin does is its own design.

## Terms

| Term | Meaning |
|---|---|
| the plugin | This repository's Obsidian plugin, whose sources are in `src/` |
| the bundle | `main.js`, which esbuild writes from `main.ts`, Obsidian loads and git ignores |
| the package | The three files a release ships, `main.js`, `manifest.json` and `styles.css` |
| the vault | The Obsidian vault `npm run deploy` copies the package into, named in `deploy.local.json` |
| the upstream | joshuakto/fit, which this repository forked, and husjon/obsidian-file-cleaner-redux, whose cleanup it ports, both under MIT |
| the build workflow | What GitHub runs on a push, `.github/workflows/build.yml` |
| a batch | One finished piece of work, which is one commit |
| the session | The session that writes the plugin, commits it and pushes it |

## How a rule is kept

A rule is kept by a test, by a step the build workflow runs, or by review. A rule kept by review is
read by the session at each commit, and what it finds goes into the commit's words and the devlog
note.

## 1 Layout

**N 1.5 Every top folder of the repository, the hidden ones apart, has a row in AGENTS.md's table of
areas.** A reader finds a folder's purpose in one place. By review.

## 2 The public surface

**N 2.1 A module of the plugin reaches the vault, the network and the files only through
Obsidian's API and what a browser offers, and writes the vault only through `LocalVault`.**
Obsidian on Android and iOS has no Node.js, so a module that imports `fs`, `path`, `crypto` or
another of Node's modules, or reads `process` or `Buffer`, loads on the desktop and fails on a
phone. One writer keeps the sync state `LocalVault` holds true to the files it describes, so a
write that goes around it is synced as a change nobody made. A module that imports `obsidian` runs
only inside Obsidian, and its tests stand on the stub in `src/__mocks__/obsidian.ts`. By ESLint,
whose configuration in `eslint.config.js` bars Node's modules and globals in `src/` and the vault's
write calls outside the files it names, and by the test in `src/apiCompatibility.test.ts`, which
bundles the plugin with Node's built-ins left unresolved, so an import of one fails it.

## 3 Tests

**N 3.1 A fault that is mended has a test that fails without the mend.** A fault with no test comes
back. By review.

**N 3.2 A test that cannot run on a machine is reported as skipped, with its reason.** A test that
passes because it did nothing hides what it was for. By review.

**N 3.5 A tolerance or a wait is changed only with the measurement that calls for it, in the
commit's message.** A number loosened without a measurement loosens forever. By review.

**N 3.6 A number in a document names the command that measured it.** A number nobody can measure
again is a claim. By review.

## 4 Documents

**N 4.1 Prose follows STYLE.md, in comments, messages, documentation and Markdown.** One voice. By
review.

**N 4.3 Every link in the README and the documents leads somewhere, and a link into this repository
is checked with no request made.** By review.

**N 4.7 A document or a comment a contributor reads names no one who decided, no owner and no
session.** Documents speak for the plugin. The upstream project, its author and the license's text
are not such names, since the fork's terms rest on them. By review.

**N 4.8 A picture a session makes while it works, a reading, a pair before and after a mend or a
capture sent to the owner, is saved in the repository in the commit of the work it belongs to.** The
pictures are the devlog's substance, and one left in a session's scratch space is gone with the
session. Each is a WebP under `.github/assets/readings/`, named by the date and the item, as
`2026-12-29-item-3-cleanup-list.webp`, and its caption in DEVLOG.md is the line the folder's
`captions.md` gives it, the file's name then a bar then one sentence, which the commit that adds
the picture carries; a picture of no item takes the day and a name. An item that changes what the
settings tab, a notice, a modal or a commit on GitHub shows ends with at least one such picture, a
pair before and after where it mends, and an item built in phases one a phase. A reading worth the
devlog's reader with no picture to carry it, a table of numbers or a few sentences, is saved beside
the pictures as a Markdown file named the same way, and DEVLOG.md carries it on its day under the
pictures. By review.

**N 4.9 A picture shows what the words claim, and carries nothing for form's sake.** A plain capture
of the settings tab, a notice, a modal, the vault's file list or a commit page, or a pair before and
after, is the form by default, and the caption says which is which. Where a picture reads something,
the session adds what that reading needs and no more. A title and a label a panel go where several
captures could be confused, a box is drawn at a place only where a number read there is given in
the caption or the note, and every panel keeps the same window size and zoom. The ground stays as
the theme draws it, with labels in a text color that reads on it. By review.

**N 4.10 Every picture a session makes is kept in the repository's dump folder, apart from the
devlog's chosen few.** Each goes as it is made, as captured, into `.github/dump/<date>/` under the
repository, named by the time, the item and a word, as `09-41-item-3-cleanup-before.png`, with a
line in that day's `captions.md`, the file's name then a bar then one sentence, written as the shot
is taken. The folder is in `.gitignore` and never committed; the owner reads it and prunes it by
day. Any set of pictures past a few hundred megabytes goes there as well, under a folder of its
own, and never into a session's scratch space, which is RAM-backed. A session takes its shots there
directly rather than copying them after. Every picture a session reads or compares is also shown to
the owner in the session as it is made, with its sentence. By review.

**N 4.11 A comment line holds to 100 columns.** A comment is read in a diff and beside its code, and
one running past the width is cut there or scrolled. A summary, a parameter or a remark too long for
one line opens onto lines of its own. A line holding an address alone is free of it. By a test that
reads the sources under `src/` and `scripts/`, the configuration scripts at the root and
`styles.css`, and fails on a longer comment line.

**N 4.12 The README shows what the plugin does before it tells it.** Under the title and before the
first paragraph stand one to three captures of the plugin at work, the plainest that show the
thing, such as the settings tab, the list the cleanup asks about or a commit a sync made, and not a
table of readings, each with one line under it that says what it shows. A capture there is taken
from the plugin itself in a vault made for it, shows no note, path or account of the owner's, is at
most 1280 wide and is kept beside the other readings. It is retaken when what it shows changes, in
the commit that changes it.

## 6 Build and package

**N 6.1 A build reports no type error and no bundler warning, and either one fails the workflow.**
`npm run build` runs `tsc --noEmit` over the sources `tsconfig.json` includes before esbuild writes
the bundle, so a type error stops the build where no bundle has been written yet, and esbuild logs
at `info`, so a warning of its own is in the run's output. A warning left standing hides the next
one. The build workflow, which runs `npm run build` on every push and every pull request and fails
on a nonzero exit.

**N 6.2 The tests run on every desktop system Obsidian ships for, on every push, and the checks of N
2.1 hold the plugin to what the mobile systems offer.** Path separators, line ends and file locking
differ between the three, and the plugin reads and writes every file of a vault. The build workflow,
which runs `npm test` and `npm run lint` on Linux, Windows and macOS in a matrix
and keeps each system's test report as an artifact of a run that failed or was cut short, so a
failure on one system is read from the run rather than reproduced by hand.

**N 6.6 A script that more than one system runs uses only what each system's tools read.** The
scripts under `scripts/` are Node modules run as `node scripts/<name>.mjs`, with their paths joined
by `path.join` and their files read as UTF-8, rather than shell that a Windows runner has no
interpreter for. By review until a script of this repository has a test of its own.

**N 6.8 Every job of a workflow has a time limit, with its reason in a comment.** A job without one
runs six hours on a hang. `timeout-minutes` on every job under `.github/workflows/`, read at review.

## 7 Working

**N 7.1 Commits are made on `main`, and the session pushes them once the previous build run of the
repository has ended.** The session that writes the work is the session that pushes it, so no run is
canceled midway by a push and the run that reports a batch is the run of that batch. A change the
package needs is committed before the version bump in `manifest.json` that releases it, so the tag
the release workflow takes holds the build it ships. By review.

**N 7.2 A commit is one finished batch, and its message has the form COMMITS.md gives.** By review.

**N 7.3 This file and the documents under `.github/` have one writer.** The repository has one
session, which writes the work and these rules together, so the family's division of writers between
a working session and a reviewing one does not apply here, and no rule of this file waits on another
session's verdict.

**N 7.4 AGENTS.md changes on the owner's word, apart from a row of its table of areas that N 1.5
asks for.** By review.

**N 7.5 A branch is named for its work, never `claude/` nor a random string, and exists only while a
second session writes to the repository.** A session with `main` to itself commits on `main`. A
second writer works on a branch named for its work, such as `cleanup`; the session holding `main`
cherry-picks its commits onto `main` with the repository's author and without a trailer, and deletes
the branch once its commits are on `main`. By review.

**N 7.6 Every commit's author and committer are `EggyStudio
<57494543+EggyStudio@users.noreply.github.com>`, on every branch.** A session sets `user.name` and
`user.email` to that identity before its first commit, and a commit with any other identity is
pushed nowhere. The history of this repository starts with its own first commit, so every commit in
it carries the one identity, and the upstream's authors are named in its notices. By review, the
session reading the author of every commit it pushes.

**N 7.7 A session spends tokens on what changes the work.** A report to the owner is a few lines,
the hash, what changed, a departure if any, the numbers that matter and the checks, the detail in
the commit's words and the devlog note; no log, table or file is pasted into a message, a path is
given. Before a batch and before a commit a session reads the issue it works on and the rules of
this file that bear on it, not every document in the repository. A proposal is made once an item in
a few lines and answered once; a reading is taken once and recorded once. The whole suite runs once
a commit, filtered runs while working. By review.

**N 7.8 A session runs the build and the tests without a window, and opens Obsidian only to read
what a window alone shows.** `npm test` and `npm run build` need no vault and no window, and a
sync's result is read from the repository on GitHub. A window is opened for what the settings tab,
the notices and the modals show, and for nothing a file or a commit answers on its own. By review.

**N 7.9 The vault is one, and a session takes it for one deploy at a time.** `npm run deploy`
overwrites `main.js`, `manifest.json` and `styles.css` in the vault's plugin folder, and Obsidian
reads them when it loads the plugin, so a deploy during the owner's reading swaps the code under it
and a deploy of a stale tree hides the work that follows. A session deploys the build it has made in
the same run, which `npm run deploy` guarantees by building first, tells the owner in a line that
the plugin is to be reloaded, and deploys again only after that reload has been reported or asked
for. The target is the one `deploy.local.json` or `VAULT2GIT_PLUGIN_DIR` names, and a session writes
nowhere else in the vault, neither into a note nor into `data.json`, which holds the owner's
settings. A session starts no sync and no cleanup in the owner's vault, since both write its files
and a sync writes its repository as well; a trial runs in a vault and against a repository made
for it. Two sessions never deploy into one folder, and a second session that needs a vault asks the
owner for one of its own. By review.

**N 7.10 A session's programs keep their caches in a folder of the session's own.** The caches of
npm, esbuild and Vitest stand under the account's cache folder, which every run on the account reads
and writes, so a timing of a cold install or a warm rebuild stands on what other runs have left. A
program a session starts runs with XDG_CACHE_HOME naming a folder under the session's work folder in
the home's cache, and npm with that folder's `_cacache`; a warm cache is made there by a first run;
and a session leaves the account's own cache alone, neither reading its files into a trial nor
copying, writing or clearing them, unless the owner says so for that file. A session's work folder
under the shared work directory carries this repository's name before the item's number, as
vault2git-i12, so two sessions on one item do not share one, and a session neither writes into nor
clears a folder it did not make. By review.

## Conformance

| Rule | the plugin |
|---|---|
| N 1.5 | kept |
| N 2.1 | kept, eslint.config.js and src/apiCompatibility.test.ts |
| N 3.1 | by review |
| N 3.2 | by review |
| N 3.5 | by review |
| N 3.6 | by review |
| N 4.1 | by review |
| N 4.3 | by review |
| N 4.7 | by review |
| N 4.8 | by review |
| N 4.9 | by review |
| N 4.10 | by review |
| N 4.11 | kept, src/style.test.ts |
| N 4.12 | not kept, the README has no capture yet |
| N 6.1 | kept |
| N 6.2 | kept |
| N 6.6 | by review |
| N 6.8 | kept |
| N 7.1 | kept |
| N 7.2 | by review |
| N 7.3 | kept |
| N 7.4 | kept |
| N 7.5 | kept |
| N 7.6 | kept |
| N 7.7 | by review |
| N 7.8 | by review |
| N 7.9 | by review |
| N 7.10 | by review |

## How the norm changes

The session adds a rule alone when the rule comes with its check and no existing code breaks it. A
rule that existing code breaks, or that touches what is the owner's (dependencies, the repository's
terms, AGENTS.md, what the package ships), waits for the owner's word.
