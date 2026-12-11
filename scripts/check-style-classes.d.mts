/** Types for `check-style-classes.mjs`, imported by the Vitest gate. */
export const IGNORED_CLASSES: Set<string>;
export function collectCssClasses(css: string): Set<string>;
export function collectUsedClasses(sources: string[]): Set<string>;
export function readUiSources(repoRoot: string): Array<{ file: string; text: string }>;
export function findClassDrift(repoRoot: string): {
  cssClasses: Set<string>;
  usedClasses: Set<string>;
  missingInCss: string[];
  unusedInCss: string[];
  cssCount: number;
  usedCount: number;
};
