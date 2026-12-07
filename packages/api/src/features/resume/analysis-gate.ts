import { ORPCError } from "@orpc/server";

/**
 * Bounds how many expensive operations run at once in this process.
 *
 * The public PDF check needs no account, so its per-address rate limit is the only budget it has, and
 * a rate limit counts requests per minute — not bytes in memory. A handful of clients a few seconds
 * apart can still leave several 25 MB parses resident. This gate caps that, and answers 503 rather
 * than queueing, so a caller knows to retry instead of waiting on an unbounded line.
 */
export function createConcurrencyGate(limit: number) {
	let active = 0;

	return {
		get active() {
			return active;
		},
		async run<T>(work: () => Promise<T>): Promise<T> {
			if (active >= limit) {
				throw new ORPCError("SERVICE_UNAVAILABLE", {
					message: "The checker is busy. Try again in a moment.",
					status: 503,
				});
			}

			active += 1;
			try {
				return await work();
			} finally {
				active -= 1;
			}
		},
	};
}
