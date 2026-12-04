import { createFileRoute, redirect } from "@tanstack/react-router";
import "@/libs/zod-config";
import z from "zod";
import { offersRedirect } from "@/features/career/legacy-links";

// Offers moved under Applications; old links and bookmarks keep the pair they compared.
export const Route = createFileRoute("/dashboard/career/offers")({
	validateSearch: z.object({
		a: z.string().min(1).optional().catch(undefined),
		b: z.string().min(1).optional().catch(undefined),
	}),
	beforeLoad: ({ search }) => {
		throw redirect({ ...offersRedirect(search), replace: true });
	},
});
