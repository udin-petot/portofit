/**
 * Career links that moved. Old emails, notifications already stored in the database and bookmarks still point at the
 * old addresses, so the old routes redirect here instead of showing an empty page.
 */

/** `/dashboard/career?schedule=<id>` → the saved search's sheet in Applications → Openings. */
export const scheduleRedirect = (schedule: string) =>
	({ to: "/dashboard/applications", search: { view: "roles", schedule } }) as const;

type OfferPair = { a?: string | undefined; b?: string | undefined };

/** `/dashboard/career/offers?a=&b=` → the same comparison under Applications. */
export const offersRedirect = ({ a, b }: OfferPair) =>
	({ to: "/dashboard/applications/offers", search: { a, b } }) as const;
