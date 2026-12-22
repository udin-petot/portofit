import { describe, expect, it } from "vitest";
import { faqByTopic, SUPPORT_FAQ } from "./support-faq";

describe("SUPPORT_FAQ", () => {
	it("punya minimal delapan pertanyaan refund", () => {
		expect(faqByTopic("refund").length).toBeGreaterThanOrEqual(8);
	});

	it("tidak menulis nominal rupiah di jawaban mana pun", () => {
		for (const item of SUPPORT_FAQ) expect(item.answer).not.toMatch(/Rp\s?\d/);
	});

	it("tidak memakai titik koma atau tanda hubung di teks yang tampil", () => {
		for (const item of SUPPORT_FAQ) {
			const text = `${item.question} ${item.answer}`;
			expect(text).not.toMatch(/[;—–]/);
			expect(text).not.toMatch(/[A-Za-z]+-[A-Za-z]+/);
		}
	});

	// 2026-12-22: gateway berhenti 18 Desember dan pembayaran kembali lewat unggah bukti, sementara FAQ masih menjanjikan
	// kredit otomatis. Jalur bayar bisa berganti lagi, jadi jawaban harus benar di kedua jalur.
	it("tidak menjanjikan satu jalur bayar saja", () => {
		const text = faqByTopic("pembayaran")
			.map((item) => item.answer)
			.join(" ");
		expect(text).not.toMatch(/tidak perlu mengunggah bukti|60 menit|di bawah satu menit/i);
		expect(text).toMatch(/unggah/i);
		expect(text).toContain("06.00 sampai 22.00 WIB");
	});

	it("setiap id unik", () => {
		expect(new Set(SUPPORT_FAQ.map((item) => item.id)).size).toBe(SUPPORT_FAQ.length);
	});
});
