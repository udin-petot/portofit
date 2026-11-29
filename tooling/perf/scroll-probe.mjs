import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:4173/";
const steps = Number(process.argv[3] ?? 80);
const chromePath = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const page = await browser.newPage({
	viewport: { width: 390, height: 844 },
	deviceScaleFactor: 3,
	isMobile: true,
	hasTouch: true,
});

const cdp = await page.context().newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });

await page.goto(url, { waitUntil: "load", timeout: 90_000 });
await page.waitForTimeout(8000);

const pageInfo = await page.evaluate(() => {
	window.__frames = [];
	window.__long = [];
	window.__loaf = [];
	window.__scrollStart = 0;
	let last = performance.now();
	const tick = (t) => {
		window.__frames.push(t - last);
		last = t;
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
	try {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries())
				window.__long.push({ duration: entry.duration, startTime: entry.startTime });
		}).observe({ type: "longtask", buffered: true });
	} catch {
		// longtask is not available in every engine; frames still measure the scroll.
	}
	try {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) {
				window.__loaf.push({
					startTime: entry.startTime,
					duration: entry.duration,
					blocking: entry.blockingDuration,
					style: entry.styleAndLayoutStart ? entry.styleAndLayoutStart - entry.startTime : 0,
					render: entry.renderStart ? entry.renderStart - entry.startTime : 0,
					scripts: (entry.scripts ?? []).map((script) => ({
						name: script.sourceFunctionName,
						url: script.sourceURL?.split("/").pop(),
						duration: script.duration,
					})),
				});
			}
		}).observe({ type: "long-animation-frame", buffered: true });
	} catch {
		// long-animation-frame is Chromium-only.
	}
	return { height: document.documentElement.scrollHeight, viewport: window.innerHeight };
});

await page.evaluate(() => {
	window.__scrollStart = performance.now();
});

for (let i = 0; i < steps; i++) {
	await page.mouse.wheel(0, 180);
	await page.waitForTimeout(45);
}

const result = await page.evaluate(() => {
	const frames = window.__frames.slice(5);
	const sorted = [...frames].sort((a, b) => a - b);
	const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
	const scrollStart = window.__scrollStart;
	const scrollLong = window.__long.filter((entry) => entry.startTime >= scrollStart);
	const scrollLoaf = window.__loaf
		.filter((entry) => entry.startTime >= scrollStart)
		.sort((a, b) => b.duration - a.duration);
	return {
		frames: frames.length,
		p50: +at(0.5).toFixed(1),
		p95: +at(0.95).toFixed(1),
		max: +Math.max(...frames).toFixed(1),
		over50: frames.filter((value) => value > 50).length,
		longTasks: window.__long.length,
		scrollLongTasks: scrollLong.length,
		longestTask: +Math.max(0, ...window.__long.map((entry) => entry.duration)).toFixed(1),
		longestScrollTask: +Math.max(0, ...scrollLong.map((entry) => entry.duration)).toFixed(1),
		scrolledTo: Math.round(window.scrollY),
		loaf: scrollLoaf.slice(0, 5),
	};
});

console.log(JSON.stringify({ ...pageInfo, ...result }));
await browser.close();
