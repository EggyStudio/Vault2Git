# Vault2Git

Syncs an Obsidian vault with a GitHub repository and removes what is left
empty in it, on desktop and on mobile.

## Language

**Vault**:
The Obsidian vault on the device the plugin runs on, with its files as the
app reads them.
_Avoid_: local repository, working copy

**Repository**:
The GitHub repository and the branch in it that the vault is synced with. The
code calls it the remote.
_Avoid_: origin, backup, server

**Sync**:
One run that compares the vault and the repository with the state of the last
sync and applies what changed on either side to the other, every upload of it
in one commit.
_Avoid_: push, pull, backup

**Local cache**:
The state of the last sync on this device, the SHA of every file in the vault
and in the repository, which tells a changed file from an unchanged one. Each
device keeps its own.
_Avoid_: index, state file, history

**Conflict**:
A file that changed in the vault and in the repository since the last sync.
The vault's version stays where it is, and the repository's is written as the
Conflict copy. The code calls it a clash.
_Avoid_: merge conflict, collision

**Conflict copy**:
The repository's version of a Conflict, saved under `_fit/` at the file's own
path, which is never synced and is deleted by hand once the two are merged.
_Avoid_: backup, duplicate, remote copy

**Device name**:
The name a device signs its commit messages with, set per device and left out
of the message when it is empty.
_Avoid_: hostname, client name

**Token**:
The personal access token GitHub issues for the repository, which the plugin
keeps in Obsidian's secret storage rather than in its settings.
_Avoid_: password, key, PAT

**Obsidian config sync**:
Syncing the files under `.obsidian/`, off unless it is turned on, and then
only for a file that is in the repository and whose merge the file type or
`.fitattributes.json` settles.
_Avoid_: settings sync, config backup

**Cleanup**:
One run that removes the empty folders of the vault and, where the settings
say so, its empty notes, from the command, the ribbon or the start of
Obsidian. The end of a sync removes the folders that sync emptied and no note.
_Avoid_: purge, garbage collection, clean up

**Empty folder**:
A folder that holds nothing, the hidden files on disk included.
_Avoid_: unused folder, blank folder

**Empty note**:
A note that holds only whitespace, or only the frontmatter the settings count
as empty.
_Avoid_: blank note, stub
