/**
 * One-time import from the two plugins Vault2Git replaces: FIT (GitHub sync) and
 * File Cleaner Redux (cleanup). Runs only while Vault2Git has no data.json of its own,
 * so it never overwrites settings the user already made in Vault2Git.
 *
 * Only reads the old plugins' data.json; it never changes or deletes them, so turning the
 * old plugins back on still works.
 */
import type { DataAdapter } from 'obsidian';
import { CleanupSettings, defaultCleanupSettings, TrashDestination } from '@/cleanup/cleanupSettings';

export const LEGACY_FIT_PLUGIN_ID = 'fit';
export const LEGACY_CLEANER_PLUGIN_ID = 'file-cleaner-redux';

type PluginDataReader = Pick<DataAdapter, 'exists' | 'read'>;

/** ".obsidian/plugins/vault-git" -> ".obsidian/plugins". */
export function pluginsDirOf(pluginDir: string): string {
	const slash = pluginDir.lastIndexOf('/');
	return slash >= 0 ? pluginDir.slice(0, slash) : '';
}

/** True when data.json is missing or holds nothing worth keeping. */
export function isEmptyPluginData(data: unknown): boolean {
	return data === null || data === undefined || typeof data !== 'object' || Object.keys(data as object).length === 0;
}

/** Reads another plugin's data.json; null when it is absent or not a JSON object. */
export async function readPluginData(
	adapter: PluginDataReader, pluginsDir: string, pluginId: string
): Promise<Record<string, unknown> | null> {
	const path = `${pluginsDir ? `${pluginsDir}/` : ''}${pluginId}/data.json`;
	try {
		if (!(await adapter.exists(path))) return null;
		const parsed: unknown = JSON.parse(await adapter.read(path));
		if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		return parsed as Record<string, unknown>;
	} catch {
		return null;
	}
}

const DESTINATIONS: readonly TrashDestination[] = ['system', 'obsidian', 'permanent', 'obsidian-option'];

function stringList(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map(v => v.trim());
}

function bool(value: unknown): boolean | undefined {
	return typeof value === 'boolean' ? value : undefined;
}

/**
 * Maps File Cleaner Redux settings onto Vault2Git's cleanup settings. Options Vault2Git does
 * not offer (attachment cleanup, canvas, code blocks, .trash purging) are dropped.
 */
export function cleanupSettingsFromFileCleaner(data: Record<string, unknown>): CleanupSettings {
	const result = defaultCleanupSettings();

	const destination = data.deletionDestination;
	if (typeof destination === 'string' && (DESTINATIONS as readonly string[]).includes(destination)) {
		result.trashDestination = destination as TrashDestination;
	}
	if (data.excludeInclude === 1 || data.excludeInclude === true) result.folderFilterMode = 'include';
	if (data.excludeInclude === 0 || data.excludeInclude === false) result.folderFilterMode = 'exclude';

	const folders = stringList(data.excludedFolders);
	if (folders) result.folderFilter = folders;
	const frontmatter = stringList(data.ignoredFrontmatter);
	if (frontmatter) result.ignoredFrontmatter = frontmatter;

	const map: Array<[keyof CleanupSettings, unknown]> = [
		['removeEmptyFolders', data.removeFolders],
		['confirmBeforeDeleting', data.deletionConfirmation],
		['runOnStartup', data.runOnStartup],
		['deleteEmptyNotes', data.deleteEmptyMarkdownFiles],
		['deleteEmptyNotesWithBacklinks', data.deleteEmptyMarkdownFilesWithBacklinks],
		['ignoreAllFrontmatter', data.ignoreAllFrontmatter],
		['closeEmptyTabs', data.closeNewTabs],
		['deleteEmptyNoteOnClose', data.deleteEmptyFileOnClose],
	];
	for (const [key, value] of map) {
		const b = bool(value);
		if (b !== undefined) (result as unknown as Record<string, unknown>)[key] = b;
	}
	// File Cleaner Redux only deleted a closed note when empty-note deletion was on as well,
	// so with that off its on-close option did nothing. Keep that effective behaviour.
	if (data.deleteEmptyMarkdownFiles === false) result.deleteEmptyNoteOnClose = false;

	if (typeof data.fileAgeThreshold === 'number' && data.fileAgeThreshold >= 0) {
		result.minimumAgeDays = data.fileAgeThreshold;
	}
	if (data.notifications === 'showOnlyErrors') result.notifications = 'errors';
	else if (data.notifications === 'hideAll') result.notifications = 'none';
	else if (data.notifications === 'showAll') result.notifications = 'all';

	return result;
}

export interface LegacyImport {
	/** What to treat as Vault2Git's own data.json; null when there was nothing to import. */
	data: Record<string, unknown> | null;
	/** Plugin ids the data came from, for the one-time notice. */
	sources: string[];
}

/**
 * Builds Vault2Git's first data.json from FIT's (settings and per-device sync state, so the
 * first sync continues from the last FIT sync instead of comparing every file) and from File
 * Cleaner Redux's settings. A plaintext token from FIT stays in the result: the caller moves
 * it into secret storage right away.
 */
export async function importLegacyData(adapter: PluginDataReader, pluginDir: string): Promise<LegacyImport> {
	const pluginsDir = pluginsDirOf(pluginDir);
	const fit = await readPluginData(adapter, pluginsDir, LEGACY_FIT_PLUGIN_ID);
	const cleaner = await readPluginData(adapter, pluginsDir, LEGACY_CLEANER_PLUGIN_ID);

	const sources: string[] = [];
	let data: Record<string, unknown> | null = null;
	if (fit && !isEmptyPluginData(fit)) {
		data = { ...fit };
		sources.push(LEGACY_FIT_PLUGIN_ID);
	}
	if (cleaner && !isEmptyPluginData(cleaner)) {
		data = { ...(data ?? {}), cleanup: cleanupSettingsFromFileCleaner(cleaner) };
		sources.push(LEGACY_CLEANER_PLUGIN_ID);
	}
	return { data, sources };
}
