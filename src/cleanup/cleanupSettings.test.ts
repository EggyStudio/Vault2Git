import { describe, it, expect } from 'vitest';
import { DEFAULT_CLEANUP_SETTINGS, normalizeCleanupSettings } from '@/cleanup/cleanupSettings';

describe('normalizeCleanupSettings', () => {
	it.each([
		['undefined', undefined],
		['null', null],
		['an array', []],
		['a string', 'on'],
	])('given %s, should return the defaults', (_label, value) => {
		expect(normalizeCleanupSettings(value)).toEqual(DEFAULT_CLEANUP_SETTINGS);
	});

	it('should keep valid values and fill the rest from the defaults', () => {
		const result = normalizeCleanupSettings({ removeEmptyFolders: false, folderFilter: ['Daily'] });
		expect(result).toEqual({ ...DEFAULT_CLEANUP_SETTINGS, removeEmptyFolders: false, folderFilter: ['Daily'] });
	});

	it('should replace values of the wrong type', () => {
		const result = normalizeCleanupSettings({ removeEmptyFolders: 'yes', minimumAgeDays: '3', folderFilter: 'Daily' });
		expect(result.removeEmptyFolders).toBe(DEFAULT_CLEANUP_SETTINGS.removeEmptyFolders);
		expect(result.minimumAgeDays).toBe(0);
		expect(result.folderFilter).toEqual([]);
	});

	it('should drop non-string list entries', () => {
		expect(normalizeCleanupSettings({ ignoredFrontmatter: ['tags', 3, null] }).ignoredFrontmatter).toEqual(['tags']);
	});

	it('should replace unknown choices', () => {
		const result = normalizeCleanupSettings({ trashDestination: 'shredder', folderFilterMode: 'some', notifications: 'loud' });
		expect(result.trashDestination).toBe('obsidian-option');
		expect(result.folderFilterMode).toBe('exclude');
		expect(result.notifications).toBe('all');
	});

	it.each([[-1], [Number.NaN], [Number.POSITIVE_INFINITY]])('given minimum age %s, should use 0', (age) => {
		expect(normalizeCleanupSettings({ minimumAgeDays: age }).minimumAgeDays).toBe(0);
	});

	it('should not share list instances with the defaults', () => {
		const result = normalizeCleanupSettings(undefined);
		result.folderFilter.push('x');
		expect(DEFAULT_CLEANUP_SETTINGS.folderFilter).toEqual([]);
	});

	it('should leave on-close deletion off by default', () => {
		expect(DEFAULT_CLEANUP_SETTINGS.deleteEmptyNoteOnClose).toBe(false);
	});
});
