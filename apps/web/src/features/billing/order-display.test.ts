import { describe, expect, it } from "vitest";
import { displayStatus, showsUniqueCode } from "./order-display";

const now = new Date("2026-12-05T04:00:00Z").getTime();

describe("displayStatus", () => {
	it("menulis pesanan menunggu bayar yang lewat batas sebagai ditutup", () => {
		expect(displayStatus({ status: "menunggu_bayar", uniqueCode: 0, expiresAt: "2026-12-05T03:59:00Z" }, now)).toBe(
			"hangus",
		);
	});

	it("membiarkan pesanan yang masih dalam batas bayar", () => {
		expect(displayStatus({ status: "menunggu_bayar", uniqueCode: 0, expiresAt: "2026-12-05T04:30:00Z" }, now)).toBe(
			"menunggu_bayar",
		);
	});

	it("tidak mengubah status lain, juga pesanan lama tanpa batas bayar", () => {
		expect(displayStatus({ status: "lunas", uniqueCode: 0, expiresAt: "2026-12-05T03:00:00Z" }, now)).toBe("lunas");
		expect(displayStatus({ status: "menunggu_bayar", uniqueCode: 12, expiresAt: null }, now)).toBe("menunggu_bayar");
	});
});

describe("showsUniqueCode", () => {
	it("menyembunyikan kode 000 pesanan QRIS otomatis", () => {
		expect(showsUniqueCode({ status: "lunas", uniqueCode: 0 })).toBe(false);
		expect(showsUniqueCode({ status: "lunas", uniqueCode: 526 })).toBe(true);
	});
});
