// @vitest-environment happy-dom
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaymentSteps } from "./payment-steps";

i18n.loadAndActivate({ locale: "en", messages: {} });

describe("PaymentSteps", () => {
	it("menyebut scan, simpan bukti, lalu unggah", () => {
		render(
			<I18nProvider i18n={i18n}>
				<PaymentSteps />
			</I18nProvider>,
		);
		expect(screen.getByText(/Scan the QR below/i)).toBeTruthy();
		expect(screen.getByText(/save the receipt/i)).toBeTruthy();
		expect(screen.getByText(/upload the proof/i)).toBeTruthy();
	});
});
