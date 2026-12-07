import type { Locator } from "@playwright/test";
import { createSampleResumeFromDashboard } from "../fixtures/resume";
import { expect, test } from "../fixtures/test";

// D-12: on a phone several links, a dismiss button and the career-profile fields took taps only on a 16 to 28 px
// strip, the tab bar labels were 11 px, and the sort select cut "Terakhir diedit" short. Each now takes a 44 px tap
// (through the touch-target overlay where the look should not change) and the labels are 12 px.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** The tappable height: the element's own box, or the touch-target overlay drawn over it. */
const tapHeight = (locator: Locator) =>
	locator.evaluate((element) => {
		const after = getComputedStyle(element, "::after");
		const overlay = after.content !== "none" && after.position === "absolute" ? Number.parseFloat(after.height) : 0;
		return Math.max(element.getBoundingClientRect().height, overlay || 0);
	});

const expectTappable = async (locator: Locator, what: string) => {
	await expect(locator, what).toBeVisible();
	expect(await tapHeight(locator), what).toBeGreaterThanOrEqual(44);
};

test("phone targets take a full tap and labels are readable", async ({ authPage: page }, testInfo) => {
	await createSampleResumeFromDashboard(page, testInfo);

	await page.goto("/dashboard?locale=id-ID");
	await expectTappable(page.getByRole("button", { name: "Abaikan" }), "start guide dismiss");
	const tabs = page.getByRole("navigation", { name: "Aplikasi" }).getByRole("link");
	for (const size of await tabs.evaluateAll((links) =>
		links.map((link) => Number.parseFloat(getComputedStyle(link.querySelector("span:last-child") ?? link).fontSize)),
	))
		expect(size, "tab bar label").toBeGreaterThanOrEqual(12);
	const sort = page.getByRole("combobox", { name: "Urutkan" });
	const clipped = await sort.evaluate((element) => {
		const select = element as HTMLSelectElement;
		const style = getComputedStyle(select);
		const context = document.createElement("canvas").getContext("2d");
		if (!context) return true;
		context.font = style.font;
		const text = context.measureText(select.selectedOptions[0]?.text ?? "").width;
		return text > select.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
	});
	expect(clipped, "sort select shows its whole label").toBe(false);

	await page.goto("/dashboard/akun?locale=id-ID");
	await expectTappable(page.getByRole("link", { name: "Lihat semua pesanan" }), "see all orders");
	await expectTappable(page.getByRole("link", { name: "Lihat semua", exact: true }), "see all");

	await page.goto("/dashboard/beli-kredit?locale=id-ID");
	await expectTappable(page.getByRole("link", { name: "Syarat Layanan" }), "terms");
	await expectTappable(page.getByRole("link", { name: "Kebijakan Pengembalian Dana" }), "refund policy");

	await page.goto("/dashboard/settings/account?locale=id-ID");
	await expectTappable(page.getByRole("link", { name: "Pengaturan" }), "settings back link");

	await page.goto("/dashboard/career/knowledge/preferences?locale=id-ID");
	await expectTappable(page.getByRole("link", { name: "Ubah zona waktu" }), "change timezone");
	// The salary and notice fields are a 44 px bordered box; each input and select inside now fills its height.
	for (const field of [
		page.getByLabel("Gaji pokok minimum"),
		page.getByLabel("Masa pemberitahuan"),
		page.getByRole("combobox", { name: "Mata uang" }),
		page.getByRole("combobox", { name: "Periode pembayaran" }),
	]) {
		await expect(field).toBeVisible();
		const [own, box] = await field.evaluate((element) => {
			const shell = element.parentElement?.getBoundingClientRect();
			return [element.getBoundingClientRect().height, shell?.height ?? 0];
		});
		expect(box).toBeGreaterThanOrEqual(44);
		expect(own).toBeGreaterThanOrEqual(box - 2);
	}
});
