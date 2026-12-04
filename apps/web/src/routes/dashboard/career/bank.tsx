import { createFileRoute } from "@tanstack/react-router";
import { BankPage } from "@/features/career/bank";

export const Route = createFileRoute("/dashboard/career/bank")({
	component: BankPage,
});
