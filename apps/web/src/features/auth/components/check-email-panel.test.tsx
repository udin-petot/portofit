import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
// @vitest-environment happy-dom
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { CheckEmailPanel } from "./check-email-panel";

i18n.loadAndActivate({ locale: "en", messages: {} });

describe("CheckEmailPanel", () => {
	it("menampilkan alamat dan memanggil kirim ulang", () => {
		const onResend = vi.fn().mockResolvedValue(undefined);
		render(
			<I18nProvider i18n={i18n}>
				<CheckEmailPanel email="a@b.c" onResend={onResend} />
			</I18nProvider>,
		);
		expect(screen.getByText(/Check your email/i)).toBeTruthy();
		expect(screen.getByText(/a@b\.c/)).toBeTruthy();
		fireEvent.click(screen.getByText(/Resend the link/i));
		expect(onResend).toHaveBeenCalledTimes(1);
	});
});
