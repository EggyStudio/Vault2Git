// Vitest setup file - runs before all tests

import { expect } from 'vitest';

interface JsonMatchers<R = unknown> {
	/**
	 * Asserts a string parses as JSON structurally equal to `expected` - avoids
	 * asserting on exact serialisation (indentation, key order, whitespace).
	 * Usable inline in a larger toEqual(), e.g.
	 * expect(vault.getAllFilesAsRaw()).toEqual({ 'x.json': expect.stringOfJson({a:1}) }).
	 */
	stringOfJson(expected: unknown): R;
}
declare module 'vitest' {
	// Declaration merging, not empty types: the type parameters must match vitest's own.
	/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type */
	interface Assertion<R extends void | Promise<void> = void, T = unknown> extends JsonMatchers<R> {}
	interface AsymmetricMatchersContaining extends JsonMatchers {}
	/* eslint-enable @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type */
}

expect.extend({
	stringOfJson(received: unknown, expected: unknown) {
		if (typeof received !== 'string') {
			return { pass: false, message: () => `expected a JSON string, got ${typeof received}` };
		}
		let parsed: unknown;
		try {
			parsed = JSON.parse(received);
		} catch {
			return { pass: false, message: () => `expected valid JSON, got: ${received}` };
		}
		const pass = this.equals(parsed, expected);
		return {
			pass,
			message: () =>
				`expected string parsing to JSON ${pass ? 'not ' : ''}to equal\n${JSON.stringify(expected, null, 2)}\nreceived:\n${JSON.stringify(parsed, null, 2)}`,
		};
	},
});

// Polyfill for HTMLOptionElement constructor (not available in happy-dom)
// This matches the native Option() constructor interface:
// new Option(text, value, defaultSelected, selected)

declare global {
	interface Window {
		Option: typeof HTMLOptionElement;
	}
}

if (typeof globalThis.Option === 'undefined') {
	globalThis.Option = class Option {
		constructor(text?: string, value?: string, defaultSelected?: boolean, selected?: boolean) {
			const option = document.createElement('option');
			if (text !== undefined) option.text = text;
			if (value !== undefined) option.value = value;
			if (defaultSelected) option.defaultSelected = true;
			if (selected) option.selected = true;
			return option;
		}
	} as unknown as typeof HTMLOptionElement;
}

// Obsidian puts its element helpers on the global scope. These cover the options the
// plugin passes to them.
type ElementInfo = { cls?: string | string[]; text?: string; href?: string; attr?: Record<string, string> };

function obsidianCreateEl(tag: string, info?: ElementInfo | string): HTMLElement {
	const el = document.createElement(tag);
	const o: ElementInfo = typeof info === 'string' ? { cls: info } : (info ?? {});
	const classes = Array.isArray(o.cls) ? o.cls : (o.cls ?? '').split(' ');
	el.classList.add(...classes.filter(c => c !== ''));
	if (o.text !== undefined) el.textContent = o.text;
	if (o.href !== undefined) el.setAttribute('href', o.href);
	for (const [key, value] of Object.entries(o.attr ?? {})) el.setAttribute(key, value);
	return el;
}

Object.assign(globalThis, {
	createEl: obsidianCreateEl,
	createDiv: (info?: ElementInfo | string) => obsidianCreateEl('div', info),
	createSpan: (info?: ElementInfo | string) => obsidianCreateEl('span', info),
	createFragment: (callback?: (fragment: DocumentFragment) => void) => {
		const fragment = document.createDocumentFragment();
		callback?.(fragment);
		return fragment;
	},
	activeDocument: document,
});

// Export empty object to make this a module (required for declare global)
export {};
