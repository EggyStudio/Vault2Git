import { describe, it, expect } from 'vitest';
import {
	buildClearCommitMessage,
	buildCommitMessage,
	COMMIT_SUBJECT,
	formatCommitTimestamp,
	formatTime24,
} from './commitMessage';

// Local time, so the expected strings hold in every time zone
const date = new Date(2026, 11, 29, 15, 3, 7);

describe('commitMessage', () => {
	it('uses three U+200E marks separated by spaces as the subject', () => {
		expect(COMMIT_SUBJECT).toBe('‎ ‎ ‎');
		const message = buildCommitMessage([{ path: 'a.md', type: 'MODIFIED' }], { date });
		expect(message.split('\n')[0]).toBe(COMMIT_SUBJECT);
		expect(message.split('\n')[1]).toBe('');
	});

	it('formats date and time with the 24-hour clock and zero padding', () => {
		expect(formatCommitTimestamp(date)).toBe('2026-12-29 at 15:03');
		expect(formatTime24(new Date(2026, 0, 2, 9, 5))).toBe('09:05');
		expect(formatTime24(new Date(2026, 0, 2, 0, 0))).toBe('00:00');
	});

	it('names the device when one is set and leaves it out otherwise', () => {
		expect(buildCommitMessage([{ path: 'a.md', type: 'MODIFIED' }], { date, deviceName: 'Phone' }))
			.toContain('Synced 1 file from Phone on 2026-12-29 at 15:03.');
		expect(buildCommitMessage([{ path: 'a.md', type: 'MODIFIED' }], { date, deviceName: '  ' }))
			.toContain('Synced 1 file on 2026-12-29 at 15:03.');
	});

	it('lists added, changed and deleted files grouped and sorted', () => {
		const message = buildCommitMessage([
			{ path: 'b.md', type: 'REMOVED', previousSha: 'x' },
			{ path: 'Daily/2.md', type: 'MODIFIED', sha: 'm2' },
			{ path: 'Me/new.md', type: 'ADDED', sha: 'n' },
			{ path: 'Daily/1.md', type: 'MODIFIED', sha: 'm1' },
		], { date });
		expect(message).toBe([
			COMMIT_SUBJECT,
			'',
			'Synced 4 files on 2026-12-29 at 15:03.',
			'',
			'Added: Me/new.md',
			'Changed: Daily/1.md',
			'Changed: Daily/2.md',
			'Deleted: b.md',
		].join('\n'));
	});

	it('shows a renamed folder as moves, counting each move as one file', () => {
		const message = buildCommitMessage([
			{ path: 'Me/a.md', type: 'ADDED', sha: 'sa' },
			{ path: 'Me/b.md', type: 'ADDED', sha: 'sb' },
			{ path: 'Personal/a.md', type: 'REMOVED', previousSha: 'sa' },
			{ path: 'Personal/b.md', type: 'REMOVED', previousSha: 'sb' },
			{ path: 'Personal/c.md', type: 'REMOVED', previousSha: 'sc' },
		], { date });
		expect(message).toContain('Synced 3 files on 2026-12-29 at 15:03.');
		expect(message).toContain('Moved: Personal/a.md -> Me/a.md\nMoved: Personal/b.md -> Me/b.md\nDeleted: Personal/c.md');
		expect(message).not.toContain('Added:');
	});

	it('pairs each removed copy only once when several files share a blob', () => {
		const message = buildCommitMessage([
			{ path: 'x/empty.md', type: 'ADDED', sha: 'e' },
			{ path: 'y/empty.md', type: 'ADDED', sha: 'e' },
			{ path: 'old/empty.md', type: 'REMOVED', previousSha: 'e' },
		], { date });
		expect(message).toContain('Moved: old/empty.md -> x/empty.md');
		expect(message).toContain('Added: y/empty.md');
		expect(message).toContain('Synced 2 files');
	});

	it('caps the list and sums up the rest', () => {
		const changes = Array.from({ length: 35 }, (_, i) => ({ path: `n${String(i).padStart(2, '0')}.md`, type: 'ADDED' as const }));
		const lines = buildCommitMessage(changes, { date }).split('\n');
		expect(lines[2]).toBe('Synced 35 files on 2026-12-29 at 15:03.');
		expect(lines.filter(l => l.startsWith('Added: '))).toHaveLength(30);
		expect(lines[lines.length - 1]).toBe('...and 5 more files.');
		expect(buildCommitMessage(changes.slice(0, 31), { date, maxListed: 30 })).toContain('...and 1 more file.');
	});

	it('keeps file names out of the message when paths are hidden (encryption)', () => {
		const message = buildCommitMessage([
			{ path: 'secret/plan.md', type: 'ADDED', sha: 's' },
			{ path: 'old/plan.md', type: 'REMOVED', previousSha: 's' },
			{ path: 'diary.md', type: 'MODIFIED', sha: 'd' },
		], { date, hidePaths: true });
		expect(message).not.toContain('plan');
		expect(message).not.toContain('diary');
		expect(message).toContain('Synced 2 files on 2026-12-29 at 15:03.');
		expect(message).toContain('1 changed, 1 moved.');
	});

	it('words the clear commit and the empty case', () => {
		expect(buildClearCommitMessage({ date, deviceName: 'Desktop' }))
			.toBe(`${COMMIT_SUBJECT}\n\nRemoved all files from Desktop on 2026-12-29 at 15:03.`);
		expect(buildCommitMessage([], { date })).toBe(`${COMMIT_SUBJECT}\n\nSynced on 2026-12-29 at 15:03.`);
	});
});
