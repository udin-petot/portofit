type PlanPrice = { code: string; priceIdr: number; items: Array<{ kind: string; credits: number }> };

/** Plans whose price sets the price of one credit. They never get a struck-out price themselves. */
const UNIT_SOURCES: Record<string, string> = { application: "lamaran", interview: "wawancara", coach: "coach-20" };

/**
 * What the plan's credits would cost bought one by one, worked out from the unit plans on the page: one
 * application, one interview session, and Coach messages at the Coach pack's price per message. Null when
 * a unit price is missing, when the plan is itself a unit source, or when it saves nothing, so a struck-out
 * price only ever shows a saving the buyer can check against the page.
 */
export function referencePriceIdr(plan: PlanPrice, plans: PlanPrice[]): number | null {
	if (Object.values(UNIT_SOURCES).includes(plan.code)) return null;
	let total = 0;
	for (const item of plan.items) {
		const source = plans.find((candidate) => candidate.code === UNIT_SOURCES[item.kind]);
		const credits = source?.items.find((entry) => entry.kind === item.kind)?.credits ?? 0;
		if (!source || credits <= 0) return null;
		total += (source.priceIdr / credits) * item.credits;
	}
	const rounded = Math.round(total);
	return rounded > plan.priceIdr ? rounded : null;
}
