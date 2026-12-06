import { and, eq, sql } from "drizzle-orm";
import { db } from "@reactive-resume/db/client";
import { billingCreditLedger } from "@reactive-resume/db/schema";

/**
 * One free application credit for a new account, so a newcomer can try a paid action before paying (UX-06, decided
 * 2026-12-04). It waits for a verified email, which keeps one person from collecting a credit per made-up address.
 *
 * The credit is a ledger row like any other: written in a transaction under the same advisory lock as the billing
 * service (packages/api/src/features/billing/service.ts), with `balance_after`. Auth hooks call it on every create and
 * update of a user, so it pays out at most once per account, checked under that lock.
 */
const WELCOME_CREDIT_KIND = "application";
const WELCOME_CREDIT_REASON = "welcome";
/** The decision was for new accounts: one made before the credit existed does not get it later. */
export const WELCOME_CREDIT_SINCE = new Date("2026-12-06T00:00:00+07:00");

type WelcomeCandidate = {
	id: string;
	emailVerified: boolean;
	isAnonymous?: boolean | null | undefined;
	createdAt: Date | string;
};

export function isWelcomeCreditEligible(user: WelcomeCandidate) {
	return user.emailVerified && !user.isAnonymous && new Date(user.createdAt) >= WELCOME_CREDIT_SINCE;
}

/** Adds the welcome credit if the account qualifies and has not had it. Returns whether it paid out. */
export function grantWelcomeCredit(user: WelcomeCandidate): Promise<boolean> {
	if (!isWelcomeCreditEligible(user)) return Promise.resolve(false);

	return db.transaction(async (tx) => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${user.id}:${WELCOME_CREDIT_KIND}`}))`);
		const mine = and(eq(billingCreditLedger.userId, user.id), eq(billingCreditLedger.kind, WELCOME_CREDIT_KIND));

		const [granted] = await tx
			.select({ id: billingCreditLedger.id })
			.from(billingCreditLedger)
			.where(and(mine, eq(billingCreditLedger.reason, WELCOME_CREDIT_REASON)))
			.limit(1);
		if (granted) return false;

		const [row] = await tx
			.select({ total: sql<number>`coalesce(sum(${billingCreditLedger.delta}), 0)::int` })
			.from(billingCreditLedger)
			.where(mine);
		await tx.insert(billingCreditLedger).values({
			userId: user.id,
			kind: WELCOME_CREDIT_KIND,
			delta: 1,
			reason: WELCOME_CREDIT_REASON,
			balanceAfter: (row?.total ?? 0) + 1,
			// Nobody did this by hand: no actor, so the account page and the admin console can tell it from a correction.
			actorId: null,
		});
		return true;
	});
}
