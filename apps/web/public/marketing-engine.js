/*
 * Drives the landing page's --p / --nt variables without React, so the marketing HTML is readable and the story
 * scrolls before the app bundle has loaded. The React engine (features/homepage/scroll.ts) takes over on hydration
 * and writes the same variables; this file has no imports and is served from /public as-is.
 */
(() => {
	const root = document.querySelector(".landing");
	if (!root) return;

	const sections = Array.from(root.querySelectorAll("[data-scene]"));
	if (sections.length === 0) return;

	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const clamp01 = (value) => Math.min(1, Math.max(0, value));
	const smoothstep = (value) => value * value * (3 - 2 * value);
	const shareNight = (progress) =>
		smoothstep(clamp01((progress - 0.02) / 0.22)) * (1 - smoothstep(clamp01((progress - 0.72) / 0.28)));
	const prepareMinutes = (progress) =>
		9 * 60 + 510 * clamp01((progress - 0.16) / 0.54) + 90 * clamp01((progress - 0.84) / 0.1);
	const sectionProgress = (top, height, viewportHeight, pinned) =>
		pinned
			? clamp01(-top / Math.max(1, height - viewportHeight))
			: clamp01((viewportHeight - top) / Math.max(1, Math.min(height, viewportHeight)));

	let metrics = [];
	const written = new WeakMap();
	let writtenNight = "";
	let writtenClock = "";

	const layout = () => {
		const scrollY = window.scrollY;
		metrics = sections.map((section) => {
			const rect = section.getBoundingClientRect();
			return {
				element: section,
				scene: Number(section.dataset.scene),
				top: rect.top + scrollY,
				height: rect.height,
				pinned: section.hasAttribute("data-pin"),
			};
		});
	};

	const measure = () => {
		const viewportHeight = window.innerHeight;
		let activeScene = 0;

		for (const metric of metrics) {
			const top = metric.top - window.scrollY;
			const value = reduced ? 1 : sectionProgress(top, metric.height, viewportHeight, metric.pinned);
			const text = value.toFixed(4);
			if (written.get(metric.element) !== text) {
				metric.element.style.setProperty("--p", text);
				written.set(metric.element, text);
			}
			if (top <= viewportHeight / 2 && top + metric.height > viewportHeight / 2) activeScene = metric.scene;
		}

		const share = metrics.find((metric) => metric.scene === 5);
		if (share) {
			const top = share.top - window.scrollY;
			const progress = reduced ? 1 : sectionProgress(top, share.height, viewportHeight, share.pinned);
			const night = shareNight(progress);
			const nightText = night.toFixed(3);
			const pageNight = activeScene === 5 ? nightText : "0.000";
			if (`${nightText}|${pageNight}` !== writtenNight) {
				share.element.style.setProperty("--nt", nightText);
				root.style.setProperty("--nt", pageNight);
				const flag = night >= 0.5 ? "true" : "false";
				if (share.element.dataset.night !== flag) share.element.dataset.night = flag;
				writtenNight = `${nightText}|${pageNight}`;
			}
		}

		const prepare = metrics.find((metric) => metric.scene === 6);
		if (prepare) {
			const top = prepare.top - window.scrollY;
			const progress = reduced ? 1 : sectionProgress(top, prepare.height, viewportHeight, prepare.pinned);
			const clock = prepareMinutes(progress).toFixed(1);
			if (clock !== writtenClock) {
				prepare.element.style.setProperty("--t", clock);
				writtenClock = clock;
			}
		}
	};

	let frame = 0;
	const schedule = () => {
		if (frame) return;
		frame = window.requestAnimationFrame(() => {
			frame = 0;
			measure();
		});
	};

	const onResize = () => {
		layout();
		schedule();
	};

	// Nothing is measured until the visitor actually scrolls: laying out the whole 20k-pixel page at load was the
	// long task that delayed first paint. The hero is already visible at --p:0, so the page paints immediately.
	let started = false;
	const start = () => {
		if (started) return;
		started = true;
		layout();
		measure();
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", onResize);
		void document.fonts?.ready.then(onResize);
	};

	window.addEventListener("pointerdown", start, { once: true, passive: true });
	window.addEventListener("touchstart", start, { once: true, passive: true });
	window.addEventListener("wheel", start, { once: true, passive: true });
	window.addEventListener("keydown", start, { once: true });
})();
