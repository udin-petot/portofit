import type { E2EAccount } from "./data";
import { Pool } from "pg";

function getDatabaseUrl() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error("DATABASE_URL is required for E2E cleanup.");

	return databaseUrl;
}

/**
 * PortoFit lets an email account sign in only once its address is verified. The tests read no inbox, so the fixture
 * marks the fresh test account verified directly, as clicking the emailed link would.
 */
export async function verifyE2EUserEmail(account: E2EAccount) {
	const pool = new Pool({ connectionString: getDatabaseUrl() });

	try {
		await pool.query('update "user" set email_verified = true where email = $1', [account.email]);
	} finally {
		await pool.end();
	}
}

export async function deleteE2EUser(account: E2EAccount) {
	const pool = new Pool({ connectionString: getDatabaseUrl() });

	try {
		await pool.query('delete from "user" where email = $1 or username = $2', [account.email, account.username]);
	} finally {
		await pool.end();
	}
}

/** The admin console is for the admin role; a spec that reads it promotes its own throwaway account. */
export async function makeE2EUserAdmin(account: E2EAccount) {
	const pool = new Pool({ connectionString: getDatabaseUrl() });

	try {
		await pool.query(`update "user" set role = 'admin' where email = $1`, [account.email]);
	} finally {
		await pool.end();
	}
}
