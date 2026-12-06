import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { Header } from "./-sections/header";
import { SkipLink } from "./-sections/skip-link";

export const Route = createFileRoute("/_home")({
	component: RouteComponent,
});

function RouteComponent() {
	const rootMatch = useMatch({ from: "/_home/", shouldThrow: false });
	const rootMode = rootMatch?.loaderData?.root.status;
	// The homepage ships its own header and skip link; the shared ones are for the other marketing pages.
	const isHomepage = rootMatch !== undefined && (!rootMode || rootMode === "disabled");
	return (
		<>
			{!isHomepage && <SkipLink />}
			{!rootMatch && <Header />}
			<Outlet />
		</>
	);
}
