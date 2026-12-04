/**
 * In-app paths stored on career notifications and put in their emails. Needs action, found openings and saved searches
 * live under Applications; old rows that still say /dashboard/career are redirected by the web app.
 */
export const APPLICATIONS_URL = "/dashboard/applications";
export const OPENINGS_URL = `${APPLICATIONS_URL}?view=roles`;
export const scheduleUrl = (scheduleId: string) => `${OPENINGS_URL}&schedule=${encodeURIComponent(scheduleId)}`;
