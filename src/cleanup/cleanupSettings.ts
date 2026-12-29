/**
 * Settings for the cleanup part of Vault2Git, ported from File Cleaner Redux.
 * Stored under the `cleanup` key of Vault2Git's data.json.
 */

/**
 * Where deleted notes go. Empty folders are always removed outright: Vault2Git checks that
 * they hold nothing, hidden files included, so there is nothing to recover.
 */
export type TrashDestination = 'system' | 'obsidian' | 'permanent' | 'obsidian-option';

export interface CleanupSettings {
	/** Include empty folders when cleaning the vault. */
	removeEmptyFolders: boolean;
	/** After a sync removed files, remove the folders it left empty. */
	cleanAfterSync: boolean;
	/** Ask before the "Clean vault" command deletes anything. */
	confirmBeforeDeleting: boolean;
	/** Clean the vault once shortly after Obsidian starts. */
	runOnStartup: boolean;
	/** 'exclude': skip the listed folders. 'include': only clean the listed folders. */
	folderFilterMode: 'exclude' | 'include';
	/** Folder paths, each covering its subfolders. */
	folderFilter: string[];
	/** Also delete notes with no content. */
	deleteEmptyNotes: boolean;
	/** Delete empty notes even when other notes link to them. */
	deleteEmptyNotesWithBacklinks: boolean;
	/** A note whose frontmatter has only these keys counts as empty. */
	ignoredFrontmatter: string[];
	/** A note with only frontmatter counts as empty. */
	ignoreAllFrontmatter: boolean;
	/** Leave notes changed in the last N days alone (0 = no limit). */
	minimumAgeDays: number;
	/** Delete a note that is still empty when its tab is closed. */
	deleteEmptyNoteOnClose: boolean;
	/** Close empty tabs after cleaning the vault. */
	closeEmptyTabs: boolean;
	trashDestination: TrashDestination;
	notifications: 'all' | 'errors' | 'none';
}

export const DEFAULT_CLEANUP_SETTINGS: CleanupSettings = {
	removeEmptyFolders: true,
	cleanAfterSync: true,
	confirmBeforeDeleting: true,
	runOnStartup: false,
	folderFilterMode: 'exclude',
	folderFilter: [],
	deleteEmptyNotes: false,
	deleteEmptyNotesWithBacklinks: false,
	ignoredFrontmatter: [],
	ignoreAllFrontmatter: false,
	minimumAgeDays: 0,
	deleteEmptyNoteOnClose: false,
	closeEmptyTabs: true,
	trashDestination: 'obsidian-option',
	notifications: 'all',
};

/** A fresh copy of the defaults whose lists can be changed without touching the defaults. */
export function defaultCleanupSettings(): CleanupSettings {
	return {
		...DEFAULT_CLEANUP_SETTINGS,
		folderFilter: [...DEFAULT_CLEANUP_SETTINGS.folderFilter],
		ignoredFrontmatter: [...DEFAULT_CLEANUP_SETTINGS.ignoredFrontmatter],
	};
}

/** Fills missing or mistyped fields from the defaults. */
export function normalizeCleanupSettings(value: unknown): CleanupSettings {
	const input = (value && typeof value === 'object' && !Array.isArray(value)) ? value as Record<string, unknown> : {};
	const result = defaultCleanupSettings();
	for (const key of Object.keys(DEFAULT_CLEANUP_SETTINGS) as Array<keyof CleanupSettings>) {
		const fallback = DEFAULT_CLEANUP_SETTINGS[key];
		const given = input[key];
		if (Array.isArray(fallback)) {
			if (Array.isArray(given)) {
				(result as unknown as Record<string, unknown>)[key] = given.filter((v): v is string => typeof v === 'string');
			}
		} else if (typeof given === typeof fallback) {
			(result as unknown as Record<string, unknown>)[key] = given;
		}
	}
	if (!['system', 'obsidian', 'permanent', 'obsidian-option'].includes(result.trashDestination)) {
		result.trashDestination = DEFAULT_CLEANUP_SETTINGS.trashDestination;
	}
	if (result.folderFilterMode !== 'include') result.folderFilterMode = 'exclude';
	if (!['all', 'errors', 'none'].includes(result.notifications)) result.notifications = 'all';
	if (!Number.isFinite(result.minimumAgeDays) || result.minimumAgeDays < 0) result.minimumAgeDays = 0;
	return result;
}
