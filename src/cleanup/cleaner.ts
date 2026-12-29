/**
 * Empty folder and empty note cleanup, ported from File Cleaner Redux (MIT, husjon and
 * Johnson0907) without its attachment, canvas and code block handling.
 *
 * Safety rules:
 * - A folder is removed only when the file system lists nothing else in it, hidden files
 *   included (Obsidian's own index does not show dotfiles).
 * - Folders are removed deepest first, so a parent is never removed with content in it.
 * - Notes are removed only when they are empty by the rules below; attachments never are.
 */
import { Modal, Notice, TFile, TFolder } from 'obsidian';
import type { App, FileView, TAbstractFile } from 'obsidian';
import type { CleanupSettings } from './cleanupSettings';

export interface CleanupPlan {
	/** Empty notes to delete. */
	files: TFile[];
	/** Empty folders to remove, deepest first. */
	folders: TFolder[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function normalizeFolderPath(path: string): string {
	return path.trim().replace(/^\/+|\/+$/g, '');
}

function matchesFolderList(path: string, list: readonly string[]): boolean {
	return list.some(entry => {
		const folder = normalizeFolderPath(entry);
		if (folder === '') return false;
		return path === folder || path.startsWith(`${folder}/`);
	});
}

/** True when the folder (by path) must be left alone under the folder filter. */
export function isFolderSkipped(path: string, settings: CleanupSettings): boolean {
	const listed = matchesFolderList(path, settings.folderFilter);
	return settings.folderFilterMode === 'include' ? !listed : listed;
}

/** Parent folder paths of a file path, deepest first: "a/b/c.md" -> ["a/b", "a"]. */
export function ancestorFolders(path: string): string[] {
	const parts = path.split('/').slice(0, -1);
	const result: string[] = [];
	for (let i = parts.length; i > 0; i--) result.push(parts.slice(0, i).join('/'));
	return result;
}

interface Backlinks { data?: { size?: number } | Map<string, unknown> }

/**
 * Whether a note counts as empty: no bytes, only whitespace, or only frontmatter whose keys
 * are all ignored. Notes with backlinks count as non-empty unless the setting allows them.
 */
export async function isEmptyNote(
	app: App, file: TFile, settings: CleanupSettings, options: { ignoreAge?: boolean } = {}
): Promise<boolean> {
	if (file.extension !== 'md') return false;

	if (!options.ignoreAge && settings.minimumAgeDays > 0) {
		const mtime = file.stat?.mtime ?? Date.now();
		if (mtime > Date.now() - settings.minimumAgeDays * DAY_MS) return false;
	}

	if (!settings.deleteEmptyNotesWithBacklinks) {
		const cache = app.metadataCache as unknown as { getBacklinksForFile?: (f: TFile) => Backlinks };
		const backlinks = cache.getBacklinksForFile?.(file)?.data;
		if (backlinks && (backlinks.size ?? 0) > 0) return false;
	}

	if (file.stat?.size === 0) return true;

	const content = decodeUtf8(await app.vault.readBinary(file));
	if (content === null) return false; // not text: never treat as empty
	if (content.trim().length === 0) return true;

	// Frontmatter only: the cache gives the keys, the text itself must end with the block,
	// so a stale cache never hides a body written since.
	const fileCache = app.metadataCache.getFileCache(file);
	const end = fileCache?.frontmatterPosition?.end.offset;
	if (fileCache?.frontmatter && end !== undefined && content.startsWith('---')
		&& content.slice(end).trim().length === 0) {
		if (settings.ignoreAllFrontmatter) return true;
		const keys = Object.keys(fileCache.frontmatter).filter(key => key !== 'position');
		return keys.every(key => settings.ignoredFrontmatter.includes(key));
	}
	return false;
}

function decodeUtf8(data: ArrayBuffer): string | null {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(data);
	} catch {
		return null;
	}
}

/** Collects what to clean under `folder`; returns true when `folder` itself ends up empty. */
async function visit(
	app: App, folder: TFolder, settings: CleanupSettings, includeNotes: boolean,
	plan: CleanupPlan, isRoot: boolean
): Promise<boolean> {
	const skipped = isFolderSkipped(isRoot ? '' : folder.path, settings);
	let empty = true;
	for (const child of [...folder.children]) {
		if (child instanceof TFolder) {
			if (!(await visit(app, child, settings, includeNotes, plan, false))) empty = false;
		} else if (child instanceof TFile) {
			const removable = includeNotes && !skipped && await isEmptyNote(app, child, settings);
			if (removable) plan.files.push(child);
			else empty = false;
		} else {
			empty = false;
		}
	}
	if (isRoot || skipped || !empty) return false;
	plan.folders.push(folder);
	return true;
}

/**
 * Drops every planned folder the file system shows anything else in, and with it every
 * planned ancestor. Folders come deepest first, so subfolders are decided before parents.
 */
async function confirmFoldersOnDisk(app: App, plan: CleanupPlan): Promise<TFolder[]> {
	const planned = new Set(plan.files.map(f => f.path));
	const kept = new Set<string>();
	const result: TFolder[] = [];
	for (const folder of plan.folders) {
		try {
			const listing = await app.vault.adapter.list(folder.path);
			const clean = listing.files.every(path => planned.has(path))
				&& listing.folders.every(path => kept.has(path));
			if (!clean) continue;
		} catch {
			continue;
		}
		kept.add(folder.path);
		result.push(folder);
	}
	return result;
}

/** Plans a whole-vault cleanup: empty folders, and empty notes when enabled. */
export async function planVaultCleanup(app: App, settings: CleanupSettings): Promise<CleanupPlan> {
	const plan: CleanupPlan = { files: [], folders: [] };
	await visit(app, app.vault.getRoot(), settings, settings.deleteEmptyNotes, plan, true);
	if (!settings.removeEmptyFolders) plan.folders = [];
	plan.folders = await confirmFoldersOnDisk(app, plan);
	return plan;
}

/**
 * Plans removal of folders a sync left empty: only the folders that held a removed file
 * (and their subfolders) are considered, and no notes are deleted.
 */
export async function planFoldersEmptiedBySync(
	app: App, settings: CleanupSettings, removedPaths: readonly string[]
): Promise<CleanupPlan> {
	const candidates = new Set<string>();
	for (const path of removedPaths) {
		for (const folder of ancestorFolders(path)) candidates.add(folder);
	}
	// Start at the topmost candidates; visiting them covers the deeper ones.
	const tops = [...candidates].filter(path => !ancestorFolders(path).some(a => candidates.has(a)));
	const plan: CleanupPlan = { files: [], folders: [] };
	for (const path of tops) {
		const folder = app.vault.getAbstractFileByPath(path);
		if (folder instanceof TFolder) await visit(app, folder, settings, false, plan, false);
	}
	plan.folders = await confirmFoldersOnDisk(app, plan);
	return plan;
}

/** Deletes one note to the configured destination. */
async function removeNote(app: App, file: TFile, settings: CleanupSettings): Promise<void> {
	switch (settings.trashDestination) {
		case 'obsidian-option': await app.fileManager.trashFile(file); break;
		case 'permanent': await app.vault.delete(file, true); break;
		case 'obsidian': await app.vault.trash(file, false); break;
		case 'system':
		default: await app.vault.trash(file, true); break;
	}
}

export interface CleanupOutcome { removedFiles: number; removedFolders: number; failed: string[] }

/** Carries out a plan: notes first, then folders deepest first. Keeps going past failures. */
export async function executePlan(app: App, plan: CleanupPlan, settings: CleanupSettings): Promise<CleanupOutcome> {
	const outcome: CleanupOutcome = { removedFiles: 0, removedFolders: 0, failed: [] };
	for (const file of plan.files) {
		try {
			await removeNote(app, file, settings);
			outcome.removedFiles++;
		} catch {
			outcome.failed.push(file.path);
		}
	}
	for (const folder of plan.folders) {
		try {
			// Checked empty on disk, so nothing is lost; force=false refuses hidden children.
			// Not trashed, since an empty folder holds nothing to restore.
			await app.vault.delete(folder, false);
			outcome.removedFolders++;
		} catch {
			outcome.failed.push(folder.path);
		}
	}
	return outcome;
}

function describeOutcome(outcome: CleanupOutcome): string {
	const parts: string[] = [];
	if (outcome.removedFolders > 0) parts.push(`${outcome.removedFolders} empty folder${outcome.removedFolders === 1 ? '' : 's'}`);
	if (outcome.removedFiles > 0) parts.push(`${outcome.removedFiles} empty note${outcome.removedFiles === 1 ? '' : 's'}`);
	return parts.length > 0 ? `removed ${parts.join(' and ')}` : 'nothing to remove';
}

/** Lists what a cleanup would delete and runs it only on confirmation. */
export class CleanupConfirmModal extends Modal {
	private readonly plan: CleanupPlan;
	private readonly onConfirm: () => void;

	constructor(app: App, plan: CleanupPlan, onConfirm: () => void) {
		super(app);
		this.plan = plan;
		this.onConfirm = onConfirm;
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText('Clean vault');
		const entries: TAbstractFile[] = [...this.plan.files, ...this.plan.folders];
		contentEl.createEl('p', {
			text: `Vault2Git will delete ${entries.length} item${entries.length === 1 ? '' : 's'}:`,
		});
		const list = contentEl.createEl('ul', { cls: 'vault-git-cleanup-list' });
		const shown = entries.slice(0, 200);
		for (const entry of shown) {
			list.createEl('li', { text: entry instanceof TFolder ? `${entry.path}/` : entry.path });
		}
		if (entries.length > shown.length) {
			contentEl.createEl('p', { text: `and ${entries.length - shown.length} more.` });
		}
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		const remove = buttons.createEl('button', { text: 'Delete', cls: 'mod-warning' });
		remove.addEventListener('click', () => { this.close(); this.onConfirm(); });
		const cancel = buttons.createEl('button', { text: 'Cancel' });
		cancel.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** The cleanup feature as the plugin uses it. */
export class VaultCleaner {
	private lastOpenFiles: TFile[] = [];
	private running = false;

	constructor(private readonly app: App, private readonly settings: () => CleanupSettings) {}

	private notify(message: string, isError = false): void {
		const mode = this.settings().notifications;
		if (mode === 'none' || (mode === 'errors' && !isError)) return;
		new Notice(`Vault2Git: ${message}`);
	}

	private report(outcome: CleanupOutcome): void {
		if (outcome.failed.length > 0) {
			this.notify(`${describeOutcome(outcome)}; could not remove ${outcome.failed.join(', ')}`, true);
		} else {
			this.notify(describeOutcome(outcome));
		}
	}

	/** Command and ribbon entry: whole-vault cleanup, with confirmation when enabled. */
	async cleanVault(): Promise<void> {
		if (this.running) return;
		this.running = true;
		try {
			const settings = this.settings();
			const plan = await planVaultCleanup(this.app, settings);
			const finish = async () => {
				this.report(await executePlan(this.app, plan, settings));
				if (settings.closeEmptyTabs) this.app.workspace.detachLeavesOfType('empty');
			};
			if (plan.files.length + plan.folders.length === 0) {
				this.notify('nothing to clean');
				if (settings.closeEmptyTabs) this.app.workspace.detachLeavesOfType('empty');
			} else if (settings.confirmBeforeDeleting) {
				new CleanupConfirmModal(this.app, plan, () => { void finish(); }).open();
			} else {
				await finish();
			}
		} catch (error) {
			this.notify(`cleanup failed: ${error instanceof Error ? error.message : String(error)}`, true);
		} finally {
			this.running = false;
		}
	}

	/**
	 * After a sync: removes the folders its deletions left empty. Never asks, never deletes notes.
	 */
	async pruneAfterSync(removedPaths: readonly string[]): Promise<CleanupOutcome | null> {
		const settings = this.settings();
		if (!settings.cleanAfterSync || removedPaths.length === 0) return null;
		const plan = await planFoldersEmptiedBySync(this.app, settings, removedPaths);
		if (plan.folders.length === 0) return null;
		const outcome = await executePlan(this.app, plan, settings);
		if (outcome.failed.length > 0) this.report(outcome);
		return outcome;
	}

	/** Workspace layout change: deletes notes that were closed while still empty. */
	onLayoutChange = async (): Promise<void> => {
		const settings = this.settings();
		const open = this.app.workspace.getLeavesOfType('markdown')
			.map(leaf => (leaf.view as FileView).file)
			.filter((file): file is TFile => file instanceof TFile);
		const closed = settings.deleteEmptyNoteOnClose
			? this.lastOpenFiles.filter(file => !open.includes(file))
			: [];
		this.lastOpenFiles = open;

		for (const file of closed) {
			// renamed or gone
			if (this.app.vault.getAbstractFileByPath(file.path) !== file) continue;
			const folder = file.parent?.path ?? '';
			if (folder !== '/' && folder !== '' && isFolderSkipped(folder, settings)) continue;
			try {
				if (await isEmptyNote(this.app, file, settings, { ignoreAge: true })) {
					await removeNote(this.app, file, settings);
				}
			} catch (error) {
				this.notify(`could not remove empty note ${file.path}: ${error instanceof Error ? error.message : String(error)}`, true);
			}
		}
	};
}
