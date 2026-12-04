import { createFileRoute, redirect } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";
import { scheduleRedirect } from "@/features/career/legacy-links";
import { TodayPage } from "@/features/career/today";

export const Route = createFileRoute("/dashboard/career/")({
	// `schedule`: saved searches moved to Applications; old notification and email links still carry this.
	validateSearch: z.object({ schedule: z.string().min(1).optional().catch(undefined) }),
	beforeLoad: ({ search }) => {
		if (search.schedule) throw redirect({ ...scheduleRedirect(search.schedule), replace: true });
	},
	component: TodayPage,
});
