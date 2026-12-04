/**
 * Career links that moved. Old emails, notifications already stored in the database and bookmarks still point at the
 * old addresses, so the old routes redirect here instead of showing an empty page.
 */

/** `/dashboard/career?schedule=<id>` → the saved search's sheet in Applications → Openings. */
export const scheduleRedirect = (schedule: string) =>
	({ to: "/dashboard/applications", search: { view: "roles", schedule } }) as const;
