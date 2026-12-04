import type { ReactNode } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Keeps a pinned scene's heavy markup out of the first paint and out of hydration until the scene is within one
 * viewport. The section itself (with its fixed height) always renders, so the scroll engine's measurements stay
 * valid and nothing shifts when the content mounts.
 */
export function NearGate({ children }: { children: ReactNode }) {
	const sentinel = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);
	// Without an observer the scene shows at once. Read as a store so the prerendered HTML (gated) still hydrates, then
	// the client re-renders; setting state inside the effect would cascade a second render for every scene.
	const unobservable = useSyncExternalStore(noSubscription, lacksIntersectionObserver, () => false);

	useEffect(() => {
		const element = sentinel.current;
		if (!element || typeof IntersectionObserver === "undefined") return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				setNear(true);
				observer.disconnect();
			},
			{ rootMargin: "100% 0px 100% 0px" },
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	if (near || unobservable) return <>{children}</>;
	return <div ref={sentinel} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px" />;
}

const noSubscription = () => () => {};
const lacksIntersectionObserver = () => typeof IntersectionObserver === "undefined";
