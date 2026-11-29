/*
 * Drives the landing page's --p / --nt variables without React, so the marketing HTML is readable and the story
 * scrolls before the app bundle has loaded. The React engine (features/homepage/scroll.ts) takes over on hydration
 * and writes the same variables; this file has no imports and is served from /public as-is.
 *
 * Only scenes near the viewport are measured. Reading the rect of every scene at once forced layout of the whole
 * 20k-pixel page (~1.8 s on a throttled phone) before the first paint; the cache below fills as scenes approach.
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

	const cache = new Map();
	const near = new Set([0, 1]);
	const written = new WeakMap();
	let writtenNight = "";
	let writtenClock = "";
	let started = false;
	let warmed = false;
	let frame = 0;

	const measureSection = (section) => {
		const rect = section.getBoundingClientRect();
		const scene = Number(section.dataset.scene);
		cache.set(scene, {
			element: section,
			scene,
			top: rect.top + window.scrollY,
			height: rect.height,
			pinned: section.hasAttribute("data-pin"),
		});
	};

	const measure = () => {
		const viewportHeight = window.innerHeight;
		let activeScene = 0;

		for (const section of sections) {
			const scene = Number(section.dataset.scene);
			if (!warmed && scene !== 0) continue;
			let metric = cache.get(scene);
			if (!metric && near.has(scene)) {
				measureSection(section);
				metric = cache.get(scene);
			}
			if (!metric) continue;

			const top = metric.top - window.scrollY;
			const value = reduced ? 1 : sectionProgress(top, metric.height, viewportHeight, metric.pinned);
			const text = value.toFixed(4);
			if (written.get(metric.element) !== text) {
				metric.element.style.setProperty("--p", text);
				written.set(metric.element, text);
			}
			if (top <= viewportHeight / 2 && top + metric.height > viewportHeight / 2) activeScene = scene;
		}

		const share = cache.get(5);
		if (share) {
			const top = share.top - window.scrollY;
			const progress = reduced ? 1 : sectionProgress(top, share.height, viewportHeight, share.pinned);
			const night = shareNight(progress);
			const nightText = night.toFixed(3);
			const pageNight = activeScene === 5 ? nightText : "0.000";
			if (`${nightText}|${pageNight}` !== writtenNight) {
				share.element.style.setProperty("--nt", nightText);
				root.style.setProperty("--nt", pageNight);
				share.element.dataset.night = night >= 0.5 ? "true" : "false";
				writtenNight = `${nightText}|${pageNight}`;
			}
		}

		const prepare = cache.get(6);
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

	const schedule = () => {
		if (!started || frame) return;
		frame = window.requestAnimationFrame(() => {
			frame = 0;
			measure();
		});
	};

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				const scene = Number(entry.target.dataset.scene);
				if (entry.isIntersecting) near.add(scene);
				else near.delete(scene);
			}
			schedule();
		},
		{ rootMargin: "120% 0px 120% 0px" },
	);
	for (const section of sections) observer.observe(section);

	const onResize = () => {
		cache.clear();
		writtenNight = "";
		writtenClock = "";
		schedule();
	};

	const start = () => {
		if (started) return;
		started = true;
		measure();
		window.addEventListener(
			"scroll",
			() => {
				warmed = true;
				schedule();
			},
			{ passive: true },
		);
		window.addEventListener("resize", onResize);
		void document.fonts?.ready.then(onResize);
	};

	window.addEventListener("pointerdown", start, { once: true, passive: true });
	window.addEventListener("touchstart", start, { once: true, passive: true });
	window.addEventListener("wheel", start, { once: true, passive: true });
	window.addEventListener("keydown", start, { once: true });
})();
