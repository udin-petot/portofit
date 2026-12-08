export type PlanKind = "application" | "interview" | "coach" | "bundle";

type PlanContents = {
	kind: PlanKind;
	/** The plan's own column. Meaningless for a bundle and never read from here for one. */
	credits: number;
	items: readonly { kind: string; credits: number }[];
};

const NOUN: Record<string, string> = {
	application: "lamaran",
	interview: "wawancara",
	coach: "pesan",
};

const PLAIN: Record<Exclude<PlanKind, "bundle">, (credits: number) => string> = {
	application: (credits) => `${credits} kredit`,
	interview: (credits) => `${credits} kredit`,
	coach: (credits) => `${credits} kredit`,
};

/**
 * What a plan actually gives the buyer.
 *
 * A bundle keeps `credits` at 1 as a column default, so showing that number told an admin a
 * Rp 50.000 bundle hands over "1 kredit". Name the real rows instead, and fall back to the plain
 * count for a single-kind plan or one that has no rows yet.
 */
export function planContentsLabel(plan: PlanContents): string {
	const named = plan.items
		.filter((item) => item.credits > 0)
		.map((item) => `${item.credits} ${NOUN[item.kind] ?? item.kind}`);

	if (plan.kind === "bundle" || named.length > 1) {
		return named.length > 0 ? named.join(" · ") : `${plan.credits} kredit`;
	}

	return (PLAIN[plan.kind as Exclude<PlanKind, "bundle">] ?? ((credits: number) => `${credits} kredit`))(
		plan.items[0]?.credits ?? plan.credits,
	);
}
