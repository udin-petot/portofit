/**
 * Builds the pattern for a "contains" search.
 *
 * ILIKE treats `%`, `_` and `\` as syntax, so a term copied from user input has to have them escaped,
 * or a search for `100%` matches everything and `a_b` matches `axb`. The backslash is escaped first so
 * the escapes added for the other two are not themselves escaped again.
 */
export function likeContains(term: string): string {
	return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}
