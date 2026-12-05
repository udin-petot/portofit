import { createFileRoute, redirect } from "@tanstack/react-router";
import { AiDeveloperSettings } from "@/features/settings/ai/page";
import { canOpenAiSettings } from "@/features/settings/ai/visibility";
import { orpc } from "@/libs/orpc/client";

export const Route = createFileRoute("/dashboard/settings/ai")({
	// While PortoFit manages the AI, members have nothing to set here; an old link lands on Settings instead.
	beforeLoad: async ({ context }) => {
		const allowed = await canOpenAiSettings(context.session, () =>
			context.queryClient.ensureQueryData(orpc.aiProviders.list.queryOptions()),
		);
		if (!allowed) throw redirect({ to: "/dashboard/settings", replace: true });
	},
	component: AiDeveloperSettings,
});
