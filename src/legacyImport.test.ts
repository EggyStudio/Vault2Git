import { describe, it, expect, vi } from 'vitest';
import {
	cleanupSettingsFromFileCleaner,
	importLegacyData,
	isEmptyPluginData,
	LEGACY_CLEANER_PLUGIN_ID,
	LEGACY_FIT_PLUGIN_ID,
	pluginsDirOf,
	readPluginData,
} from '@/legacyImport';
import { DEFAULT_CLEANUP_SETTINGS } from '@/cleanup/cleanupSettings';

function fakeAdapter(files: Record<string, string>) {
	return {
		exists: vi.fn(async (path: string) => path in files),
		read: vi.fn(async (path: string) => {
			if (!(path in files)) throw new Error(`ENOENT: ${path}`);
			return files[path];
		}),
	};
}

const PLUGIN_DIR = '.obsidian/plugins/vault-git';

// The File Cleaner Redux settings this plugin replaces in practice: only empty folders are
// cleaned, empty notes are kept.
const FOLDERS_ONLY_CLEANER = {
	deletionDestination: 'system',
	excludeInclude: 0,
	excludedFolders: [],
	attachmentsExcludeInclude: 0,
	attachmentExtensions: [],
	ignoredFrontmatter: [],
	ignoreAllFrontmatter: false,
	deletionConfirmation: true,
	runOnStartup: false,
	removeFolders: true,
	deleteEmptyMarkdownFiles: false,
	deleteEmptyMarkdownFilesWithBacklinks: false,
	closeNewTabs: true,
	deleteEmptyFileOnClose: true,
	fileAgeThreshold: 0,
	notifications: 'showAll',
};

describe('pluginsDirOf', () => {
	it('should return the folder that holds all plugins', () => {
		expect(pluginsDirOf(PLUGIN_DIR)).toBe('.obsidian/plugins');
	});

	it('given a bare id, should return an empty prefix', () => {
		expect(pluginsDirOf('vault-git')).toBe('');
	});
});

describe('isEmptyPluginData', () => {
	it.each([
		['null', null],
		['undefined', undefined],
		['an empty object', {}],
		['a string', 'text'],
	])('should treat %s as empty', (_label, value) => {
		expect(isEmptyPluginData(value)).toBe(true);
	});

	it('should treat an object with keys as data', () => {
		expect(isEmptyPluginData({ owner: 'alice' })).toBe(false);
	});
});

describe('readPluginData', () => {
	it('should read the plugin data.json next to ours', async () => {
		const adapter = fakeAdapter({ '.obsidian/plugins/fit/data.json': '{"owner":"alice"}' });
		await expect(readPluginData(adapter, '.obsidian/plugins', 'fit')).resolves.toEqual({ owner: 'alice' });
	});

	it.each([
		['is missing', {}],
		['is not JSON', { '.obsidian/plugins/fit/data.json': '{broken' }],
		['holds an array', { '.obsidian/plugins/fit/data.json': '[1, 2]' }],
		['holds null', { '.obsidian/plugins/fit/data.json': 'null' }],
	])('given the file %s, should return null', async (_label, files) => {
		await expect(readPluginData(fakeAdapter(files), '.obsidian/plugins', 'fit')).resolves.toBeNull();
	});

	it('given a failing adapter, should return null', async () => {
		const adapter = { exists: vi.fn().mockRejectedValue(new Error('denied')), read: vi.fn() };
		await expect(readPluginData(adapter, '.obsidian/plugins', 'fit')).resolves.toBeNull();
	});
});

describe('cleanupSettingsFromFileCleaner', () => {
	it('given folder-only cleaning, should keep folders cleaned and notes untouched', () => {
		expect(cleanupSettingsFromFileCleaner(FOLDERS_ONLY_CLEANER)).toEqual({
			...DEFAULT_CLEANUP_SETTINGS,
			removeEmptyFolders: true,
			confirmBeforeDeleting: true,
			runOnStartup: false,
			folderFilterMode: 'exclude',
			folderFilter: [],
			deleteEmptyNotes: false,
			deleteEmptyNotesWithBacklinks: false,
			closeEmptyTabs: true,
			trashDestination: 'system',
			notifications: 'all',
			// On in File Cleaner Redux, but it did nothing there while empty-note deletion was off.
			deleteEmptyNoteOnClose: false,
		});
	});

	it('given empty-note deletion on, should keep deleting notes closed while empty', () => {
		const result = cleanupSettingsFromFileCleaner({
			...FOLDERS_ONLY_CLEANER, deleteEmptyMarkdownFiles: true, deleteEmptyFileOnClose: true,
		});
		expect(result.deleteEmptyNotes).toBe(true);
		expect(result.deleteEmptyNoteOnClose).toBe(true);
	});

	it('should map the folder filter, frontmatter keys, age and destination', () => {
		const result = cleanupSettingsFromFileCleaner({
			excludeInclude: 1,
			excludedFolders: [' Daily ', '', 42, 'Archive'],
			ignoredFrontmatter: ['tags', ' '],
			fileAgeThreshold: 3,
			deletionDestination: 'obsidian-option',
			notifications: 'showOnlyErrors',
		});
		expect(result.folderFilterMode).toBe('include');
		expect(result.folderFilter).toEqual(['Daily', 'Archive']);
		expect(result.ignoredFrontmatter).toEqual(['tags']);
		expect(result.minimumAgeDays).toBe(3);
		expect(result.trashDestination).toBe('obsidian-option');
		expect(result.notifications).toBe('errors');
	});

	it('should ignore values of the wrong type or unknown options', () => {
		const result = cleanupSettingsFromFileCleaner({
			deletionDestination: 'shredder',
			removeFolders: 'yes',
			fileAgeThreshold: -2,
			notifications: 'loud',
		});
		expect(result).toEqual(DEFAULT_CLEANUP_SETTINGS);
	});

	it('should map hidden notifications', () => {
		expect(cleanupSettingsFromFileCleaner({ notifications: 'hideAll' }).notifications).toBe('none');
	});
});

describe('importLegacyData', () => {
	const fitData = { owner: 'alice', repo: 'notes', localSha: { 'a.md': 's1' }, lastFetchedCommitSha: 'c1' };

	it('given both old plugins, should merge FIT data with the cleanup settings', async () => {
		const adapter = fakeAdapter({
			'.obsidian/plugins/fit/data.json': JSON.stringify(fitData),
			'.obsidian/plugins/file-cleaner-redux/data.json': JSON.stringify(FOLDERS_ONLY_CLEANER),
		});
		const result = await importLegacyData(adapter, PLUGIN_DIR);
		expect(result.sources).toEqual([LEGACY_FIT_PLUGIN_ID, LEGACY_CLEANER_PLUGIN_ID]);
		expect(result.data).toEqual({ ...fitData, cleanup: cleanupSettingsFromFileCleaner(FOLDERS_ONLY_CLEANER) });
	});

	it('given only File Cleaner Redux, should import just the cleanup settings', async () => {
		const adapter = fakeAdapter({
			'.obsidian/plugins/file-cleaner-redux/data.json': JSON.stringify(FOLDERS_ONLY_CLEANER),
		});
		const result = await importLegacyData(adapter, PLUGIN_DIR);
		expect(result.sources).toEqual([LEGACY_CLEANER_PLUGIN_ID]);
		expect(Object.keys(result.data ?? {})).toEqual(['cleanup']);
	});

	it('given no old plugin data, should import nothing', async () => {
		const adapter = fakeAdapter({ '.obsidian/plugins/fit/data.json': '{}' });
		await expect(importLegacyData(adapter, PLUGIN_DIR)).resolves.toEqual({ data: null, sources: [] });
	});

	it('should only read, never write', async () => {
		const adapter = { ...fakeAdapter({ '.obsidian/plugins/fit/data.json': JSON.stringify(fitData) }), write: vi.fn() };
		await importLegacyData(adapter, PLUGIN_DIR);
		expect(adapter.write).not.toHaveBeenCalled();
	});
});
