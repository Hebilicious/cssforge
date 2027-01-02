import {
	getDirectReferenceTarget,
	getReferenceTargets,
	type ResolvedToken,
	type ResolveMap,
} from "../lib.ts";
import { getNativeColor, type TokenNativeColor } from "../modules/colors.ts";

/** Splits a token path segment into ASCII-safe identifier words. */
export const toIdentifierWords = (segment: string): string[] => {
	const ascii = segment.replace(/[^A-Za-z0-9]+/g, (seq) => {
		if (/^[-_\s@]+$/.test(seq)) return " ";
		return (
			" " +
			[...seq].map((ch) => `u${(ch.codePointAt(0) ?? 0).toString(16)}`).join(" ") +
			" "
		);
	});

	const words: string[] = [];
	for (const part of ascii.trim().split(/\s+/)) {
		if (!part) continue;
		const split = part
			.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
			.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
			.split(" ");
		for (const word of split) {
			if (word) words.push(word);
		}
	}
	return words;
};

const capitalize = (word: string) =>
	word.length === 0 ? "" : word[0].toUpperCase() + word.slice(1).toLowerCase();

/** Formats words as camelCase or PascalCase, prefixing a leading digit with `_`. */
export const formatIdentifier = (
	words: readonly string[],
	style: "camel" | "pascal",
	keywords: ReadonlySet<string>,
): string => {
	if (words.length === 0) return "_token";
	let raw: string;
	if (style === "pascal") {
		raw = words.map(capitalize).join("");
	} else {
		raw = words[0].toLowerCase() + words.slice(1).map(capitalize).join("");
	}
	if (/^[0-9]/.test(raw)) raw = `_${raw}`;
	if (keywords.has(raw)) return `\`${raw}\``;
	return raw;
};

/** Reads canonical native sRGB color metadata from a token or its direct single-var target. */
export const resolveReferencedNativeColor = (
	token: ResolvedToken,
	resolveMap: ResolveMap,
): TokenNativeColor | undefined => {
	const own = getNativeColor(token);
	if (own) return own;
	const directTarget = getDirectReferenceTarget(token.value, getReferenceTargets(token));
	if (directTarget) {
		const referenced = resolveMap.get(directTarget);
		if (referenced) return getNativeColor(referenced);
	}
	return undefined;
};

/** Maps a resolved token sourcePath to its native hierarchy segments. */
export const nativePathSegments = (sourcePath: string): string[] => {
	const raw = sourcePath.replaceAll("@", ".").split(".");
	// Collapse `spacing.custom.<scale>.<key>` -> `spacing.<scale>.<key>`.
	if (raw[0] === "spacing" && raw[1] === "custom") {
		return [raw[0], ...raw.slice(2)];
	}
	return raw;
};

/** Normalizes `-0` to `0` and stringifies a finite number cleanly. */
export const formatNumericLiteral = (value: number): string => {
	const normalized = value === 0 ? 0 : value;
	return `${normalized}`;
};
