import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../components/dialog";
import { Sheet, SheetContent, SheetTitle } from "../components/sheet";
import { UiLabelsProvider } from "./use-ui-labels";

afterEach(cleanup);

// Thirty-eight dialogs never passed closeLabel, so on an Indonesian screen their close button was read out as
// "Close". The app now gives the shared components their words once, translated.
describe("UiLabelsProvider", () => {
	it("names a dialog's close button in the app's language", () => {
		render(
			<UiLabelsProvider value={{ close: "Tutup" }}>
				<Dialog defaultOpen>
					<DialogContent>
						<DialogTitle>Tambah lamaran</DialogTitle>
					</DialogContent>
				</Dialog>
			</UiLabelsProvider>,
		);

		expect(screen.getByRole("button", { name: "Tutup" })).toBeVisible();
		expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
	});

	it("names a sheet's close button in the app's language", () => {
		render(
			<UiLabelsProvider value={{ close: "Tutup" }}>
				<Sheet defaultOpen>
					<SheetContent>
						<SheetTitle>Bagikan</SheetTitle>
					</SheetContent>
				</Sheet>
			</UiLabelsProvider>,
		);

		expect(screen.getByRole("button", { name: "Tutup" })).toBeVisible();
		expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
	});

	it("keeps a label a dialog passes itself", () => {
		render(
			<UiLabelsProvider value={{ close: "Tutup" }}>
				<Dialog defaultOpen>
					<DialogContent closeLabel="Selesai">
						<DialogTitle>Tambah lamaran</DialogTitle>
					</DialogContent>
				</Dialog>
			</UiLabelsProvider>,
		);

		expect(screen.getByRole("button", { name: "Selesai" })).toBeVisible();
	});
});
