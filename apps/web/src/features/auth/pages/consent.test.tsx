// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

vi.mock("@tanstack/react-query", () => ({
	useQuery: () => ({ data: { client_name: "Claude" }, isPending: false, isError: false }),
}));
vi.mock("@/libs/auth/client", () => ({
	authClient: { oauth2: { consent: vi.fn(), publicClient: vi.fn() } },
}));

import { OAuthConsentPage } from "./consent";

const query = (redirectUri: string) =>
	new URLSearchParams({
		client_id: "client-123",
		redirect_uri: redirectUri,
		scope: "api:read",
		sig: "signed",
	}).toString();

beforeEach(() => {
	i18n.loadAndActivate({ locale: "en-US", messages: {} });
});
afterEach(cleanup);

describe("OAuth consent", () => {
	it("shows the redirect host, not only the client name", () => {
		render(
			<I18nProvider i18n={i18n}>
				<OAuthConsentPage oauthQuery={query("https://evil.example/callback")} email="user@example.com" />
			</I18nProvider>,
		);

		expect(screen.getByText("evil.example")).toBeDefined();
	});

	it("does not show a host line when the redirect URI is missing", () => {
		render(
			<I18nProvider i18n={i18n}>
				<OAuthConsentPage oauthQuery="client_id=client-123&sig=signed" email="user@example.com" />
			</I18nProvider>,
		);

		expect(screen.queryByText(/Returns to/)).toBeNull();
	});
});
