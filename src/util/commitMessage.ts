/**
 * Vault2Git: commit messages for sync commits.
 *
 * The subject line is three invisible U+200E marks separated by spaces, so the GitHub commit
 * list stays quiet. The body says when and from which device the sync ran (24-hour clock,
 * local time) and lists the changed files, capped so a first full upload stays readable.
 */

/** Subject line: U+200E, space, U+200E, space, U+200E. */
export const COMMIT_SUBJECT = "‎ ‎ ‎";

/** Files listed by name at most; the rest is summed up in one line. */
export const MAX_LISTED_FILES = 30;

export type CommitChangeType = "ADDED" | "MODIFIED" | "REMOVED";

export interface CommitChange {
	path: string;
	type: CommitChangeType;
	/** Blob SHA of the new content (ADDED/MODIFIED), used to pair moves. */
	sha?: string | null;
	/** Blob SHA the path had before (REMOVED), used to pair moves. */
	previousSha?: string | null;
}

export interface CommitMessageOptions {
	deviceName?: string;
	date?: Date;
	/** With encryption on, file names stay out of the message (only counts). */
	hidePaths?: boolean;
	maxListed?: number;
}

function pad2(value: number): string {
	return String(value).padStart(2, "0");
}

/** Local date and time as `2026-12-29 at 15:13` (24-hour clock, no locale dependency). */
export function formatCommitTimestamp(date: Date): string {
	const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
	return `${day} at ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Local time as `15:13` (24-hour clock). */
export function formatTime24(date: Date): string {
	return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function plural(count: number, word: string): string {
	return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function origin(options: CommitMessageOptions): string {
	const device = options.deviceName?.trim();
	const when = formatCommitTimestamp(options.date ?? new Date());
	return device ? `from ${device} on ${when}` : `on ${when}`;
}

interface Move { from: string; to: string }

/**
 * Pair removed paths with added paths that carry the same blob, so a renamed folder reads as
 * moves instead of as many deletions plus additions.
 */
function pairMoves(changes: CommitChange[]): { moves: Move[]; rest: CommitChange[] } {
	const removedBySha = new Map<string, string[]>();
	for (const change of changes) {
		if (change.type === "REMOVED" && change.previousSha) {
			const list = removedBySha.get(change.previousSha) ?? [];
			list.push(change.path);
			removedBySha.set(change.previousSha, list);
		}
	}
	const moves: Move[] = [];
	const movedFrom = new Set<string>();
	const movedTo = new Set<string>();
	for (const change of changes) {
		if (change.type !== "ADDED" || !change.sha) continue;
		const candidates = removedBySha.get(change.sha);
		const from = candidates?.shift();
		if (from === undefined) continue;
		moves.push({ from, to: change.path });
		movedFrom.add(from);
		movedTo.add(change.path);
	}
	const rest = changes.filter(change =>
		!(change.type === "REMOVED" && movedFrom.has(change.path)) &&
		!(change.type === "ADDED" && movedTo.has(change.path)));
	return { moves, rest };
}

const byPath = (a: string, b: string) => a.localeCompare(b);

/** Full commit message for a sync commit. */
export function buildCommitMessage(changes: CommitChange[], options: CommitMessageOptions = {}): string {
	if (changes.length === 0) return `${COMMIT_SUBJECT}\n\nSynced ${origin(options)}.`;

	const { moves, rest } = pairMoves(changes);
	const added = rest.filter(c => c.type === "ADDED").map(c => c.path).sort(byPath);
	const changed = rest.filter(c => c.type === "MODIFIED").map(c => c.path).sort(byPath);
	const deleted = rest.filter(c => c.type === "REMOVED").map(c => c.path).sort(byPath);
	moves.sort((a, b) => byPath(a.to, b.to));

	// A move counts as one file, not as a deletion plus an addition
	const files = added.length + changed.length + moves.length + deleted.length;
	const summary = `Synced ${plural(files, "file")} ${origin(options)}.`;

	if (options.hidePaths) {
		const counts = [
			added.length > 0 ? `${added.length} added` : "",
			changed.length > 0 ? `${changed.length} changed` : "",
			moves.length > 0 ? `${moves.length} moved` : "",
			deleted.length > 0 ? `${deleted.length} deleted` : "",
		].filter(Boolean).join(", ");
		return `${COMMIT_SUBJECT}\n\n${summary}\n\n${counts}. File names are not listed because encryption is on.`;
	}

	const lines = [
		...added.map(path => `Added: ${path}`),
		...changed.map(path => `Changed: ${path}`),
		...moves.map(({ from, to }) => `Moved: ${from} -> ${to}`),
		...deleted.map(path => `Deleted: ${path}`),
	];
	const max = Math.max(0, options.maxListed ?? MAX_LISTED_FILES);
	const shown = lines.slice(0, max);
	const hidden = lines.length - shown.length;
	if (hidden > 0) shown.push(`...and ${hidden} more ${hidden === 1 ? "file" : "files"}.`);
	return `${COMMIT_SUBJECT}\n\n${summary}\n\n${shown.join("\n")}`;
}

/** Commit message for clearing the whole repository. */
export function buildClearCommitMessage(options: CommitMessageOptions = {}): string {
	return `${COMMIT_SUBJECT}\n\nRemoved all files ${origin(options)}.`;
}
