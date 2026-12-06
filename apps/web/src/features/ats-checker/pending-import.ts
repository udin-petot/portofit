/**
 * The removed public ATS checker page parked a checked file in this browser's IndexedDB while its visitor signed up.
 * The page is gone, but a file parked before then can still be there, so signing out and deleting the account's local
 * data keep removing it.
 */
const DB = "reactive-resume";
const STORE = "pending-import";
const KEY = "ats-checker";

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB, 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const request = work(db.transaction(STORE, mode).objectStore(STORE));
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
	} finally {
		db.close();
	}
}

/** Drop anything parked. Called when the session that could import it goes away. */
export async function clearPendingImport(): Promise<void> {
	await run("readwrite", (store) => store.delete(KEY)).catch(() => undefined);
}
