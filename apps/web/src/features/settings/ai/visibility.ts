import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { orpc } from "@/libs/orpc/client";

type ProviderLike = { managed: boolean };
type SessionLike = { user?: unknown } | null | undefined;

/** Whether PortoFit runs the AI. The server then refuses personal providers, so there is nothing to set up. */
export const isAiManaged = (providers: readonly ProviderLike[]) => providers.some((provider) => provider.managed);

export const isAdminSession = (session: SessionLike) =>
	(session?.user as { role?: string | null } | undefined)?.role === "admin";

/**
 * The route guard's answer: admins always get in; members only when the AI isn't PortoFit's own, and not when the
 * provider list can't be read (the page would show nothing they can act on).
 */
export async function canOpenAiSettings(session: SessionLike, loadProviders: () => Promise<readonly ProviderLike[]>) {
	if (isAdminSession(session)) return true;
	const providers = await loadProviders().catch(() => null);
	return providers !== null && !isAiManaged(providers);
}

/**
 * Whether the AI settings page is shown. While PortoFit manages the AI, the page only names it and lists web-access
 * details a job seeker can't change, so it is for admins. Without managed AI everyone needs it to connect a provider.
 * The answer is `false` until the provider list has loaded, so the entry never flashes in and out.
 */
export function useAiSettingsVisible() {
	const { session } = useRouteContext({ strict: false });
	const isAdmin = isAdminSession(session);
	const { data: providers } = useQuery({ ...orpc.aiProviders.list.queryOptions(), enabled: !isAdmin });

	if (isAdmin) return true;
	return providers ? !isAiManaged(providers) : false;
}
