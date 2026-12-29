import { CleanupSettings, DEFAULT_CLEANUP_SETTINGS } from '@/cleanup/cleanupSettings';

export interface FitSettings {
	// TODO: When adding support for multiple remote providers (GitLab, Gitea),
	// consider using a discriminated union structure:
	// remote: { provider: "github", pat: string, owner: string, ... }
	//       | { provider: "gitlab", token: string, project: string, ... }
	//       | { provider: "gitea", token: string, owner: string, ... }
	// This would allow type-safe, provider-specific settings.
	// See RemoteVaultProvider type in src/vault.ts for provider enum.
	encryptionPassword: string;
	/** Name of the secret in Obsidian's secret storage that holds the token. */
	patSecretName: string;
	/** The token itself, resolved from `patSecretName` at runtime. Never written to data.json. */
	pat: string;
	githubHost: string;
	// Owner of the repo (may differ from authenticated user for contributor repos)
	owner: string;
	avatarUrl: string;
	repo: string;
	branch: string;
	deviceName: string;
	checkEveryXMinutes: number
	autoSync: "on" | "off" | "muted" | "remind"
	notifyChanges: boolean
	fileChangesNoticeDurationSec: number   // 0 = stays until clicked
	notifyConflicts: boolean
	enableDebugLogging: boolean
	syncHiddenFiles: boolean
	// opt-in auto-sync triggers (#65); both off by default
	syncOnSave: boolean
	syncOnOpen: boolean
	/**
	 * Vault2Git: sync `.obsidian/` files that exist in the repository (git-driven tracking).
	 * Off by default, so `.obsidian/` stays local as in FIT 1.5.
	 */
	syncObsidianConfig: boolean
	// Vault2Git: empty folder and note cleanup (ported from File Cleaner Redux)
	cleanup: CleanupSettings
}

export const DEFAULT_SETTINGS: FitSettings = {
	encryptionPassword: "",
	patSecretName: "",
	pat: "",
	githubHost: "github.com",
	owner: "",
	avatarUrl: "",
	repo: "",
	branch: "",
	deviceName: "",
	checkEveryXMinutes: 5,
	autoSync: "off",
	notifyChanges: true,
	fileChangesNoticeDurationSec: 0,   // preserves current "click to dismiss" behavior by default
	notifyConflicts: true,
	enableDebugLogging: true,
	syncHiddenFiles: true,
	syncOnSave: false,
	syncOnOpen: false,
	syncObsidianConfig: false,
	cleanup: DEFAULT_CLEANUP_SETTINGS,
};
