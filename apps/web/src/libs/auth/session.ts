// SPA session lookup. This stays in apps/web because @reactive-resume/auth is server-only.
// A plain fetch keeps the Better Auth client (and its OAuth, passkey and JWT plugins) out of every page's initial
// bundle: only the auth screens import the client itself.

import type { AuthSession } from "@reactive-resume/auth/types";

type SessionError = { message?: string };

export const getSession = async (): Promise<AuthSession | null> => {
	const response = await fetch("/api/auth/get-session", {
		credentials: "include",
		headers: { accept: "application/json" },
	});

	if (response.status === 401) return null;

	if (!response.ok) {
		const body = (await response.json().catch(() => null)) as SessionError | null;
		throw new Error(body?.message || `Session check failed with status ${response.status}`);
	}

	const data = (await response.json()) as AuthSession | null;
	return data ?? null;
};
