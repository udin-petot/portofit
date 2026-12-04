import { t } from "@lingui/core/macro";
import { useRef } from "react";
import { LandingBackground } from "./background";
import { Check } from "./check";
import { Design } from "./design";
import { Faq } from "./faq";
import { LandingFooter } from "./footer";
import { LandingHeader, ThemeCord } from "./header";
import { Hero } from "./hero";
import { Prepare } from "./prepare";
import { Remember } from "./remember";
import { useScrollScenes } from "./scroll";
import { Closing, Languages, Numbers, Support } from "./sections";
import { Share } from "./share";
import { Tailor } from "./tailor";
import { Write } from "./write";

/**
 * The public landing page: one scroll-driven story, "Your resume, fitted to the job you want." The paid work leads: a
 * resume is tailored to a posting, and the reply that comes back turns into interview day in the application's
 * folder. Then the free tools: the page is checked, written, restyled and shared, and the story behind the interview
 * is told once and reused. Then community proof, languages, support, common questions, a closing call to action and
 * the footer. The server prerenders it
 * (prerender.tsx), so every word is in the first response.
 */
export function Homepage() {
	const root = useRef<HTMLDivElement>(null);
	useScrollScenes(root);

	return (
		<div ref={root} className="landing relative isolate overflow-x-clip bg-bg font-ui text-ink">
			<LandingBackground />
			<a
				href="#main"
				className="fixed start-4 top-2.5 z-100 -translate-y-[160%] rounded-md bg-ink px-3.5 py-2.5 font-ui text-sm font-semibold text-bg transition-transform focus:translate-y-0"
			>
				{t`Skip to content`}
			</a>
			<LandingHeader />
			<ThemeCord />
			<main id="main">
				<Hero />
				<Tailor />
				<Prepare />
				<Check />
				<Write />
				<Design />
				<Share />
				<Remember />
				<Numbers />
				<Languages />
				<Support />
				<Faq />
				<Closing />
			</main>
			<LandingFooter />
		</div>
	);
}
