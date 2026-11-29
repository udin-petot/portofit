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
await page.waitForTimeout(2500);

const pageInfo = await page.evaluate(() => {
	window.__frames = [];
	window.__long = [];
	let last = performance.now();
	const tick = (t) => {
		window.__frames.push(t - last);
		last = t;
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
	try {
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) window.__long.push(entry.duration);
		}).observe({ type: "longtask", buffered: true });
	} catch {
		// longtask is not available in every engine; frames still measure the scroll.
	}
	return { height: document.documentElement.scrollHeight, viewport: window.innerHeight };
});

for (let i = 0; i < steps; i++) {
	await page.mouse.wheel(0, 280);
	await page.waitForTimeout(35);
}

const result = await page.evaluate(() => {
	const frames = window.__frames.slice(5);
	const sorted = [...frames].sort((a, b) => a - b);
	const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
	return {
		frames: frames.length,
		p50: +at(0.5).toFixed(1),
		p95: +at(0.95).toFixed(1),
		max: +Math.max(...frames).toFixed(1),
		over50: frames.filter((value) => value > 50).length,
		longTasks: window.__long.length,
		longestTask: +Math.max(0, ...window.__long).toFixed(1),
		scrolledTo: Math.round(window.scrollY),
	};
});

console.log(JSON.stringify({ ...pageInfo, ...result }));
await browser.close();
