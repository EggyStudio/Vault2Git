import { describe, it, expect, vi } from 'vitest';
import { TFile, TFolder } from 'obsidian';
import type { App } from 'obsidian';
import {
	ancestorFolders,
	CleanupConfirmModal,
	executePlan,
	isEmptyNote,
	isFolderSkipped,
	planFoldersEmptiedBySync,
	planVaultCleanup,
	VaultCleaner,
} from '@/cleanup/cleaner';
import { CleanupSettings, defaultCleanupSettings } from '@/cleanup/cleanupSettings';

interface FakeNote {
	content?: string | Uint8Array;
	mtime?: number;
	frontmatter?: Record<string, unknown>;
	backlinks?: number;
}

interface FakeVaultSpec {
	/**
	 * Path -> note. Names starting with "." exist on disk only, as Obsidian does not index them.
	 */
	files?: Record<string, FakeNote | string>;
	/** Folders without files of their own. */
	folders?: string[];
}

const encoder = new TextEncoder();

function parentOf(path: string): string {
	const slash = path.lastIndexOf('/');
	return slash >= 0 ? path.slice(0, slash) : '';
}

function isHidden(path: string): boolean {
	return path.split('/').some(part => part.startsWith('.'));
}

/** A small in-memory vault: Obsidian's index (TFile/TFolder) plus what the disk lists. */
function fakeApp(spec: FakeVaultSpec) {
	const root = new TFolder();
	root.path = '/';
	const folders = new Map<string, TFolder>([['', root]]);
	const index = new Map<string, TFile | TFolder>();
	const diskFiles = new Set<string>();
	const diskFolders = new Set<string>();
	const notes = new Map<TFile, FakeNote>();

	const ensureFolder = (path: string): TFolder => {
		const existing = folders.get(path);
		if (existing) return existing;
		const parent = ensureFolder(parentOf(path));
		const folder = new TFolder();
		folder.path = path;
		(folder as unknown as { parent: TFolder }).parent = parent;
		folders.set(path, folder);
		diskFolders.add(path);
		if (!isHidden(path)) {
			parent.children.push(folder);
			index.set(path, folder);
		}
		return folder;
	};

	for (const path of spec.folders ?? []) ensureFolder(path);
	for (const [path, value] of Object.entries(spec.files ?? {})) {
		const note: FakeNote = typeof value === 'string' ? { content: value } : value;
		const parent = ensureFolder(parentOf(path));
		diskFiles.add(path);
		if (isHidden(path)) continue;
		const file = new TFile();
		const name = path.slice(path.lastIndexOf('/') + 1);
		file.path = path;
		file.name = name;
		file.extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '';
		file.basename = name.replace(/\.[^.]*$/, '');
		const bytes = typeof note.content === 'string' ? encoder.encode(note.content) : note.content ?? new Uint8Array();
		Object.assign(file, { parent, stat: { size: bytes.length, mtime: note.mtime ?? 0, ctime: 0 } });
		parent.children.push(file);
		index.set(path, file);
		notes.set(file, { ...note, content: bytes });
	}

	const childrenOnDisk = (set: Set<string>, folder: string) => [...set].filter(p => parentOf(p) === folder);

	const vault = {
		getRoot: () => root,
		getAbstractFileByPath: vi.fn((path: string) => index.get(path) ?? null),
		readBinary: vi.fn(async (file: TFile) => {
			const bytes = notes.get(file)?.content as Uint8Array;
			return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
		}),
		delete: vi.fn(async (_file: TFile | TFolder, _force?: boolean) => {}),
		trash: vi.fn(async (_file: TFile | TFolder, _system?: boolean) => {}),
		adapter: {
			list: vi.fn(async (path: string) => {
				if (!diskFolders.has(path)) throw new Error(`ENOENT: ${path}`);
				return { files: childrenOnDisk(diskFiles, path), folders: childrenOnDisk(diskFolders, path) };
			}),
		},
	};
	const leaves: Array<{ view: { file: TFile | null } }> = [];
	const app = {
		vault,
		fileManager: { trashFile: vi.fn(async (_file: TFile) => {}) },
		metadataCache: {
			getFileCache: (file: TFile) => {
				const note = notes.get(file);
				if (!note?.frontmatter) return {};
				const text = new TextDecoder().decode(note.content as Uint8Array);
				const end = text.indexOf('\n---', 3) + '\n---'.length;
				return { frontmatter: note.frontmatter, frontmatterPosition: { end: { offset: end } } };
			},
			getBacklinksForFile: (file: TFile) => ({
				data: new Map(Array.from({ length: notes.get(file)?.backlinks ?? 0 }, (_, i) => [`src${i}.md`, []])),
			}),
		},
		workspace: {
			getLeavesOfType: vi.fn(() => leaves),
			detachLeavesOfType: vi.fn(),
		},
	};
	const file = (path: string) => index.get(path) as TFile;
	const folder = (path: string) => index.get(path) as TFolder;
	return { app: app as unknown as App, mocks: app, file, folder, leaves };
}

function settings(overrides: Partial<CleanupSettings> = {}): CleanupSettings {
	return { ...defaultCleanupSettings(), ...overrides };
}

const paths = (items: Array<{ path: string }>) => items.map(item => item.path);

describe('folder helpers', () => {
	it('should list parent folders deepest first', () => {
		expect(ancestorFolders('a/b/c.md')).toEqual(['a/b', 'a']);
		expect(ancestorFolders('top.md')).toEqual([]);
	});

	it('should skip listed folders and their subfolders in exclude mode', () => {
		const s = settings({ folderFilter: ['/Archive/'] });
		expect(isFolderSkipped('Archive', s)).toBe(true);
		expect(isFolderSkipped('Archive/2024', s)).toBe(true);
		expect(isFolderSkipped('Archived', s)).toBe(false);
	});

	it('should skip everything else in include mode', () => {
		const s = settings({ folderFilterMode: 'include', folderFilter: ['Inbox'] });
		expect(isFolderSkipped('Inbox/a', s)).toBe(false);
		expect(isFolderSkipped('Notes', s)).toBe(true);
	});
});

describe('planVaultCleanup', () => {
	it('should plan nested empty folders deepest first and keep folders with notes', async () => {
		const { app } = fakeApp({ folders: ['A/B/C'], files: { 'Notes/x.md': 'text' } });
		const plan = await planVaultCleanup(app, settings());
		expect(paths(plan.folders)).toEqual(['A/B/C', 'A/B', 'A']);
		expect(plan.files).toEqual([]);
	});

	it('given a hidden file Obsidian does not index, should keep the folder and its parents', async () => {
		const { app } = fakeApp({ files: { 'P/H/.gitkeep': '' }, folders: ['P/Empty'] });
		const plan = await planVaultCleanup(app, settings());
		expect(paths(plan.folders)).toEqual(['P/Empty']);
	});

	it('given empty folder removal off, should plan no folders', async () => {
		const { app } = fakeApp({ folders: ['A'] });
		expect((await planVaultCleanup(app, settings({ removeEmptyFolders: false }))).folders).toEqual([]);
	});

	it('given empty-note deletion off, should keep empty notes and their folders', async () => {
		const { app } = fakeApp({ files: { 'E/empty.md': '' } });
		const plan = await planVaultCleanup(app, settings({ deleteEmptyNotes: false }));
		expect(plan).toEqual({ files: [], folders: [] });
	});

	it('given empty-note deletion on, should plan empty notes and the folders they leave empty', async () => {
		const { app } = fakeApp({ files: { 'E/empty.md': '', 'E/blank.md': ' \n\t\n', 'F/full.md': 'x', 'F/empty.md': '' } });
		const plan = await planVaultCleanup(app, settings({ deleteEmptyNotes: true }));
		expect(paths(plan.files).sort()).toEqual(['E/blank.md', 'E/empty.md', 'F/empty.md']);
		expect(paths(plan.folders)).toEqual(['E']);
	});

	it('should never plan attachments, even empty ones', async () => {
		const { app } = fakeApp({ files: { 'img/empty.png': '' } });
		const plan = await planVaultCleanup(app, settings({ deleteEmptyNotes: true }));
		expect(plan).toEqual({ files: [], folders: [] });
	});

	it('should leave excluded folders alone', async () => {
		const { app } = fakeApp({ folders: ['Keep/Empty', 'Other'], files: { 'Keep/empty.md': '' } });
		const plan = await planVaultCleanup(app, settings({ folderFilter: ['Keep'], deleteEmptyNotes: true }));
		expect(paths(plan.folders)).toEqual(['Other']);
		expect(plan.files).toEqual([]);
	});

	it('in include mode, should only clean the listed folders', async () => {
		const { app } = fakeApp({ folders: ['Only/Empty', 'Other'], files: { 'root.md': '' } });
		const plan = await planVaultCleanup(app, settings({ folderFilterMode: 'include', folderFilter: ['Only'], deleteEmptyNotes: true }));
		expect(paths(plan.folders)).toEqual(['Only/Empty', 'Only']);
		expect(plan.files).toEqual([]);
	});

	it('given a folder the disk cannot list, should keep it and its parents', async () => {
		const { app, mocks } = fakeApp({ folders: ['A/B'] });
		mocks.vault.adapter.list.mockImplementation(async (path: string) => {
			if (path === 'A/B') throw new Error('EACCES');
			return { files: [], folders: ['A/B'] };
		});
		expect((await planVaultCleanup(app, settings())).folders).toEqual([]);
	});
});

describe('isEmptyNote', () => {
	it('should treat frontmatter with only ignored keys as empty', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: '---\ntags: x\n---\n', frontmatter: { tags: 'x' } } } });
		await expect(isEmptyNote(app, file('n.md'), settings({ ignoredFrontmatter: ['tags'] }))).resolves.toBe(true);
	});

	it('should treat frontmatter with other keys as content', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: '---\ntags: x\ntitle: y\n---\n', frontmatter: { tags: 'x', title: 'y' } } } });
		await expect(isEmptyNote(app, file('n.md'), settings({ ignoredFrontmatter: ['tags'] }))).resolves.toBe(false);
		await expect(isEmptyNote(app, file('n.md'), settings({ ignoreAllFrontmatter: true }))).resolves.toBe(true);
	});

	it('given text after the frontmatter, should treat the note as content', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: '---\ntags: x\n---\nBody', frontmatter: { tags: 'x' } } } });
		await expect(isEmptyNote(app, file('n.md'), settings({ ignoreAllFrontmatter: true }))).resolves.toBe(false);
	});

	it('given bytes that are not UTF-8, should never treat the file as empty', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: new Uint8Array([0xff, 0xfe, 0x20]) } } });
		await expect(isEmptyNote(app, file('n.md'), settings())).resolves.toBe(false);
	});

	it('given backlinks, should keep the note unless that is allowed', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: '', backlinks: 1 } } });
		await expect(isEmptyNote(app, file('n.md'), settings())).resolves.toBe(false);
		await expect(isEmptyNote(app, file('n.md'), settings({ deleteEmptyNotesWithBacklinks: true }))).resolves.toBe(true);
	});

	it('should keep notes newer than the minimum age unless told to ignore age', async () => {
		const { app, file } = fakeApp({ files: { 'n.md': { content: '', mtime: Date.now() } } });
		await expect(isEmptyNote(app, file('n.md'), settings({ minimumAgeDays: 1 }))).resolves.toBe(false);
		await expect(isEmptyNote(app, file('n.md'), settings({ minimumAgeDays: 1 }), { ignoreAge: true })).resolves.toBe(true);
	});
});

describe('planFoldersEmptiedBySync', () => {
	it('given a renamed top folder, should plan the old folders and nothing unrelated', async () => {
		// After the sync moved Personal/* to Me/*, Obsidian still shows the old folders.
		const { app } = fakeApp({
			folders: ['Personal/Theologie', 'Unrelated'],
			files: { 'Me/Theologie/a.md': 'text', 'Me/b.md': 'text' },
		});
		const plan = await planFoldersEmptiedBySync(app, settings(), ['Personal/Theologie/a.md', 'Personal/b.md']);
		expect(paths(plan.folders)).toEqual(['Personal/Theologie', 'Personal']);
		expect(plan.files).toEqual([]);
	});

	it('should never delete notes, even empty ones', async () => {
		const { app } = fakeApp({ files: { 'Personal/empty.md': '' } });
		const plan = await planFoldersEmptiedBySync(app, settings({ deleteEmptyNotes: true }), ['Personal/old.md']);
		expect(plan).toEqual({ files: [], folders: [] });
	});

	it('given a removed file at the top level, should plan nothing', async () => {
		const { app } = fakeApp({ folders: ['Empty'] });
		expect((await planFoldersEmptiedBySync(app, settings(), ['old.md'])).folders).toEqual([]);
	});
});

describe('executePlan', () => {
	it.each([
		['system', 'trash', [true]],
		['obsidian', 'trash', [false]],
		['permanent', 'delete', [true]],
	] as const)('given destination %s, should send notes to vault.%s', async (destination, method, args) => {
		const { app, mocks, file } = fakeApp({ files: { 'n.md': '' } });
		await executePlan(app, { files: [file('n.md')], folders: [] }, settings({ trashDestination: destination }));
		expect(mocks.vault[method]).toHaveBeenCalledWith(file('n.md'), ...args);
	});

	it('given the Obsidian setting as destination, should use the file manager', async () => {
		const { app, mocks, file } = fakeApp({ files: { 'n.md': '' } });
		await executePlan(app, { files: [file('n.md')], folders: [] }, settings({ trashDestination: 'obsidian-option' }));
		expect(mocks.fileManager.trashFile).toHaveBeenCalledWith(file('n.md'));
	});

	it('should remove notes before folders and keep going past failures', async () => {
		const { app, mocks, file, folder } = fakeApp({ files: { 'A/n.md': '' }, folders: ['B'] });
		const order: string[] = [];
		mocks.fileManager.trashFile.mockImplementation(async (f: TFile) => { order.push(f.path); });
		mocks.vault.delete.mockImplementation(async (f: TFile | TFolder) => {
			order.push(f.path);
			if (f.path === 'B') throw new Error('busy');
		});
		const outcome = await executePlan(app, { files: [file('A/n.md')], folders: [folder('B'), folder('A')] }, settings());
		expect(order).toEqual(['A/n.md', 'B', 'A']);
		expect(outcome).toEqual({ removedFiles: 1, removedFolders: 1, failed: ['B'] });
		expect(mocks.vault.delete).toHaveBeenCalledWith(folder('A'), false);
	});
});

describe('CleanupConfirmModal', () => {
	it('should list what will be deleted and run only on confirmation', () => {
		const { app, file, folder } = fakeApp({ files: { 'A/n.md': '' } });
		const onConfirm = vi.fn();
		const modal = new CleanupConfirmModal(app, { files: [file('A/n.md')], folders: [folder('A')] }, onConfirm);
		modal.onOpen();
		const items = Array.from(modal.contentEl.querySelectorAll('li')).map(li => li.textContent);
		expect(items).toEqual(['A/n.md', 'A/']);
		const [remove, cancel] = Array.from(modal.contentEl.querySelectorAll('button'));
		cancel.click();
		expect(onConfirm).not.toHaveBeenCalled();
		remove.click();
		expect(onConfirm).toHaveBeenCalledOnce();
	});
});

describe('VaultCleaner', () => {
	it('given no confirmation, should clean right away and close empty tabs', async () => {
		const { app, mocks, folder } = fakeApp({ folders: ['Empty'] });
		const cleaner = new VaultCleaner(app, () => settings({ confirmBeforeDeleting: false }));
		await cleaner.cleanVault();
		expect(mocks.vault.delete).toHaveBeenCalledWith(folder('Empty'), false);
		expect(mocks.workspace.detachLeavesOfType).toHaveBeenCalledWith('empty');
	});

	it('given confirmation, should not delete before the user confirms', async () => {
		const { app, mocks } = fakeApp({ folders: ['Empty'] });
		await new VaultCleaner(app, () => settings({ confirmBeforeDeleting: true })).cleanVault();
		expect(mocks.vault.delete).not.toHaveBeenCalled();
	});

	it('after a sync, should remove only the folders it left empty', async () => {
		const { app, mocks, folder } = fakeApp({ folders: ['Personal', 'Unrelated'] });
		const outcome = await new VaultCleaner(app, () => settings()).pruneAfterSync(['Personal/a.md']);
		expect(outcome).toEqual({ removedFiles: 0, removedFolders: 1, failed: [] });
		expect(mocks.vault.delete).toHaveBeenCalledTimes(1);
		expect(mocks.vault.delete).toHaveBeenCalledWith(folder('Personal'), false);
	});

	it('given after-sync cleanup off, should not touch folders', async () => {
		const { app, mocks } = fakeApp({ folders: ['Personal'] });
		await expect(new VaultCleaner(app, () => settings({ cleanAfterSync: false })).pruneAfterSync(['Personal/a.md'])).resolves.toBeNull();
		expect(mocks.vault.delete).not.toHaveBeenCalled();
	});

	it('given on-close deletion, should delete a note closed while empty', async () => {
		const { app, mocks, file, leaves } = fakeApp({ files: { 'n.md': '', 'full.md': 'x' } });
		const cleaner = new VaultCleaner(app, () => settings({ deleteEmptyNoteOnClose: true }));
		leaves.push({ view: { file: file('n.md') } }, { view: { file: file('full.md') } });
		await cleaner.onLayoutChange();
		leaves.length = 0;
		await cleaner.onLayoutChange();
		expect(mocks.fileManager.trashFile).toHaveBeenCalledTimes(1);
		expect(mocks.fileManager.trashFile).toHaveBeenCalledWith(file('n.md'));
	});

	it('given on-close deletion off, should keep closed empty notes', async () => {
		const { app, mocks, file, leaves } = fakeApp({ files: { 'n.md': '' } });
		const cleaner = new VaultCleaner(app, () => settings({ deleteEmptyNoteOnClose: false }));
		leaves.push({ view: { file: file('n.md') } });
		await cleaner.onLayoutChange();
		leaves.length = 0;
		await cleaner.onLayoutChange();
		expect(mocks.fileManager.trashFile).not.toHaveBeenCalled();
	});

	it('given a note renamed before its tab closed, should leave it alone', async () => {
		const { app, mocks, file, leaves } = fakeApp({ files: { 'n.md': '' } });
		const cleaner = new VaultCleaner(app, () => settings({ deleteEmptyNoteOnClose: true }));
		leaves.push({ view: { file: file('n.md') } });
		await cleaner.onLayoutChange();
		mocks.vault.getAbstractFileByPath.mockReturnValue(null);
		leaves.length = 0;
		await cleaner.onLayoutChange();
		expect(mocks.fileManager.trashFile).not.toHaveBeenCalled();
	});
});
