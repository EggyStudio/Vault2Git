# Vault2Git devlog

What landed in Vault2Git, by day and newest first, with the pictures taken on the way, which the
repository keeps under `.github/assets/readings` as WebP files named by their day, each with a line
in that folder's `captions.md`. The days before this repository existed are the history of
[FIT](https://github.com/joshuakto/fit), kept in its own repository.

## 2026-12-30

Vault2Git is in Obsidian's community directory, and the README now says to install it from Settings,
Community plugins, Browse. In version 1.0.2 the cat beside the text of a notice is no longer cut off
at its lower edge. Since Obsidian 1.8.7 the classes of a notice sit on its inner message, which is
only as tall as its text, so a one-line notice was lower than the 24 pixel icon and clipped it. The
message clips nothing now, and the icon is centred on it with a margin, which leaves the transform
to the animations that spin, shake or bounce it.

## 2026-12-29

Version 1.0.0, the first release, joins the sync of FIT 1.5.0 and the empty folder cleanup of File
Cleaner Redux in one plugin with the id `vault-git`, which runs on desktop and on mobile.

On its first start the plugin copies the settings of both, the repository, branch and token of FIT
and the filters, frontmatter rules and deletion target of File Cleaner Redux, and reads their
files without changing them. The token goes into Obsidian's secret storage, which keeps it out of
`data.json`, so a settings file that is synced or shared carries none. While FIT is enabled the
plugin does not sync, so the two never write the same vault at once.

A commit's subject is three invisible marks, U+200E, and its description says how many files which
device synced and when, in local time on the 24-hour clock, with a line for each file added,
changed, deleted or moved, up to 30 of them. With encryption on it gives the counts alone.

A folder renamed or moved on one device reaches GitHub as a change of the tree, since a file whose
content the repository holds reuses that blob instead of being uploaded again. The folders a sync
empties, after a rename or a deletion on another device, are removed at the end of that sync, and
no note is removed there. The cleanup runs from its command, its ribbon button or the start of
Obsidian, removes the empty folders and, where the settings say so, the empty notes, and lists what
it would delete first while **Ask before deleting** is on.

Vault2Git is licensed GPL-3.0-or-later. The MIT notices of FIT and File Cleaner Redux, whose code it
carries, are kept in `docs/UPSTREAM-LICENSE.md` and at the head of the bundle. The comments of the
sources are wrapped at 100 columns, and a test holds them there along with the marks the style
rules bar. FIT's end-to-end suite, which ran a desktop Obsidian through WebdriverIO, is not carried
over, and the unit tests run on Linux, Windows and macOS on every push.

Version 1.0.1 answers the automated review of the community directory. The config folder is read
from `Vault#configDir` instead of being taken as `.obsidian`, so the denylist, the sync rules and
the scan also hold in a vault whose config folder has another name. The cleanup sends deleted notes
where the setting under Files and links says by default, and a target imported from File Cleaner
Redux is kept. Timers run on `window`, promises are awaited or marked as left to run, the debug log
mirrors to `console.debug`, and the notices build their text with Obsidian's DOM helpers. A file
deleted on another device is still removed outright, since a copy in `.trash` would sync back as a
new file and the history in Git keeps its content.
