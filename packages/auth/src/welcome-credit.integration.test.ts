import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as tables from "@reactive-resume/db/schema";

const fixture = vi.hoisted(() => ({ db: undefined as ReturnType<typeof drizzle> | undefined }));

function getDb() {
	if (!fixture.db) throw new Error("Test database is not initialized.");
	return fixture.db;
}

vi.mock("@reactive-resume/db/client", () => ({
	get db() {
		return fixture.db;
	},
}));

const explicitUrl = process.env.INTEGRATIONS_TEST_DATABASE_URL ?? process.env.COVER_LETTER_TEST_DATABASE_URL;
const databaseUrl =
	explicitUrl ?? (process.env.DATABASE_URL?.includes(":55432") ? process.env.DATABASE_URL : undefined);

// Real Postgres, opt-in. Tables come from the shipped migrations, in a schema of their own.
describe.skipIf(!databaseUrl)("welcome credit in the ledger", () => {
	let grantWelcomeCredit: typeof import("./welcome-credit").grantWelcomeCredit;
	let admin: Pool;
	let pool: Pool;
	const schemaName = `welcome_test_${randomUUID().replaceAll("-", "")}`;
	const user = { id: "user-1", emailVerified: true, isAnonymous: false, createdAt: new Date() };

	const ledger = () =>
		getDb()
			.select()
			.from(tables.billingCreditLedger)
			.where(eq(tables.billingCreditLedger.userId, user.id))
			.orderBy(asc(tables.billingCreditLedger.createdAt));

	beforeAll(async () => {
		admin = new Pool({ connectionString: databaseUrl });
		await admin.query(`CREATE SCHEMA ${schemaName}`);
		pool = new Pool({ connectionString: databaseUrl, max: 4, options: `-c search_path=${schemaName}` });
		fixture.db = drizzle({ client: pool });
		const migrations = new URL("../../../migrations/", import.meta.url);
		const directories = (await readdir(migrations, { withFileTypes: true }))
			.filter((entry) => entry.isDirectory() && /^\d+_/.test(entry.name))
			.map((entry) => entry.name)
			.sort();
		for (const directory of directories) {
			const file = new URL(`${directory}/migration.sql`, migrations);
			if (!existsSync(file)) continue;
			await pool.query((await readFile(file, "utf8")).replaceAll('"public".', ""));
		}
		({ grantWelcomeCredit } = await import("./welcome-credit"));
	}, 60_000);

	afterAll(async () => {
		await pool?.end();
		await admin?.query(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE`);
		await admin?.end();
	});

	beforeEach(async () => {
		await pool.query('TRUNCATE "user" CASCADE');
		await getDb().insert(tables.user).values({
			id: user.id,
			name: "New",
			email: "new@example.test",
			emailVerified: true,
			username: "new",
			displayUsername: "new",
		});
	});

	it("adds one application credit, recorded with its balance", async () => {
		expect(await grantWelcomeCredit(user)).toBe(true);

		const rows = await ledger();
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ kind: "application", delta: 1, reason: "welcome", balanceAfter: 1, actorId: null });
	});

	// The hook runs on every update to the user, so a second verified update must not pay out again.
	it("pays out once per account", async () => {
		await grantWelcomeCredit(user);
		expect(await grantWelcomeCredit(user)).toBe(false);

		expect(await ledger()).toHaveLength(1);
	});

	// Two updates landing together still take the advisory lock one after the other.
	it("pays out once when calls race", async () => {
		const results = await Promise.all(Array.from({ length: 4 }, () => grantWelcomeCredit(user)));

		expect(results.filter(Boolean)).toHaveLength(1);
		expect(await ledger()).toHaveLength(1);
	});

	it("adds to credits the account already holds", async () => {
		await getDb().insert(tables.billingCreditLedger).values({
			userId: user.id,
			kind: "application",
			delta: 3,
			reason: "purchase:starter",
			balanceAfter: 3,
		});

		await grantWelcomeCredit(user);

		const rows = await ledger();
		expect(rows.at(-1)).toMatchObject({ reason: "welcome", balanceAfter: 4 });
	});

	it("writes nothing for an unverified account", async () => {
		expect(await grantWelcomeCredit({ ...user, emailVerified: false })).toBe(false);
		expect(await ledger()).toHaveLength(0);
	});
});
