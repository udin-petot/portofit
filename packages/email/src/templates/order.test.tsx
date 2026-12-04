import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { render } from "react-email";
import { ORDER_SUBJECT, OrderEmail, type OrderEmailProps } from "./order";

const base: OrderEmailProps = {
	kind: "dibuat",
	name: "Rina",
	planName: "Mulai Cepat",
	total: "Rp12.500",
	uniqueCode: 0,
	automatic: true,
	deadline: "10.30",
	url: "https://www.portofit.tech/dashboard/transaksi?order=abc",
};

const text = (props: Partial<OrderEmailProps>) =>
	render(createElement(OrderEmail, { ...base, ...props }), { plainText: true });

describe("OrderEmail", () => {
	it("pesanan QRIS otomatis tidak menyuruh unggah bukti dan tidak menulis kode 000", async () => {
		for (const kind of ["dibuat", "pengingat"] as const) {
			const body = await text({ kind });
			expect(body).not.toMatch(/unggah bukti/i);
			expect(body).not.toMatch(/kode unik/i);
			expect(body).not.toContain("000");
			expect(body).toMatch(/Lanjutkan pembayaran/);
		}
	});

	it("jalur manual tetap menulis kode unik dan langkah unggah bukti", async () => {
		const created = await text({ kind: "dibuat", automatic: false, uniqueCode: 526, total: "Rp15.526" });
		expect(created).toMatch(/kode unik/i);
		expect(created).toContain("526");
		expect(created).toMatch(/unggah bukti/i);

		const reminder = await text({ kind: "pengingat", automatic: false, uniqueCode: 526 });
		expect(reminder).toMatch(/Unggah bukti/);
	});

	it("memakai kata ditutup, sama seperti aplikasi, bukan hangus", async () => {
		expect(Object.values(ORDER_SUBJECT).join(" ")).not.toMatch(/hangus/i);
		for (const automatic of [true, false]) {
			for (const kind of ["dibuat", "pengingat", "hangus"] as const) {
				const body = await text({ kind, automatic, uniqueCode: automatic ? 0 : 526 });
				expect(body).not.toMatch(/hangus/i);
			}
		}
		expect(await text({ kind: "hangus" })).toMatch(/Pesanan ditutup/i);
	});

	it("sapaan berdiri sendiri, kalimat berikutnya tidak menempel setelah koma", async () => {
		const body = await text({ kind: "dibuat" });
		expect(body).toMatch(/Halo Rina,\s*\n/);
		expect(body).not.toMatch(/Halo Rina, [A-Z]/);
	});
});
