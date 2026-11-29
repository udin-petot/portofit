import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

/**
 * Keeps a pinned scene's heavy markup out of the first paint and out of hydration until the scene is within one
 * viewport. The section itself (with its fixed height) always renders, so the scroll engine's measurements stay
 * valid and nothing shifts when the content mounts.
 */
export function NearGate({ children }: { children: ReactNode }) {
	const sentinel = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);

	useEffect(() => {
		const element = sentinel.current;
		if (!element) return;
		if (typeof IntersectionObserver === "undefined") {
			setNear(true);
			return;
		}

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

	if (near) return <>{children}</>;
	return <div ref={sentinel} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px" />;
}
