/** Fired after the owner downloads their resume; the rating dialog in the builder listens for it. */
export const RESUME_DOWNLOADED_EVENT = "portofit:resume-downloaded";

const SNOOZE_KEY = "portofit:feedback-download-snoozed-at";
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/** Call after a resume file reached the owner's device. Never from a public page: a visitor isn't the author. */
export function notifyResumeDownloaded() {
	if (typeof window === "undefined") return;
	window.dispatchEvent(new Event(RESUME_DOWNLOADED_EVENT));
}

function storage(): Storage | null {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		// Private modes can throw on access; then nothing is remembered and nothing breaks.
		return null;
	}
}

/** "Not now" holds the question for 30 days in this browser. */
export function isSnoozed(now: number) {
	const at = Number(storage()?.getItem(SNOOZE_KEY));
	return Number.isFinite(at) && at > 0 && now - at < SNOOZE_MS;
}

export function snooze(now: number) {
	try {
		storage()?.setItem(SNOOZE_KEY, String(now));
	} catch {
		// A full or blocked storage only means the question may come back sooner.
	}
}
