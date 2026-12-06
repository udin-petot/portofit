import { createFileRoute, redirect } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";

// Coach became Asisten AI on 2026-12-06. Old links and bookmarks land on the same conversation at its new address.
export const Route = createFileRoute("/dashboard/career/coach/{-$conversationId}")({
	validateSearch: z.object({ offers: z.array(z.string()).max(2).optional().catch(undefined) }),
	beforeLoad: ({ params, search }) => {
		throw redirect({
			to: "/dashboard/career/asisten/{-$conversationId}",
			params: { conversationId: params.conversationId },
			search,
			replace: true,
		});
	},
});
