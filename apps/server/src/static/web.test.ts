import fs from "node:fs/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	env: { APP_URL: "https://rxresu.me", ROOT_RESUME_ID: undefined as string | undefined },
	serveStatic: vi.fn(() => vi.fn()),
	getPublicResumeSocialMeta: vi.fn(),
}));

vi.mock("@reactive-resume/api/features/resume/social-meta", () => ({
	getPublicResumeSocialMeta: mocks.getPublicResumeSocialMeta,
}));

vi.mock("node:fs", () => ({
	existsSync: vi.fn(() => true),
}));

vi.mock("node:fs/promises", () => ({
	default: {
		readFile: vi.fn(),
	},
}));

vi.mock("@hono/node-server/serve-static", () => ({
	serveStatic: mocks.serveStatic,
}));

vi.mock("@reactive-resume/env/server", () => ({
	env: mocks.env,
}));

const { handleWebApp } = await import("./web");

describe("web app fallback classification", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.env.ROOT_RESUME_ID = undefined;
		vi.mocked(fs.readFile).mockResolvedValue("<html>app</html>");
		mocks.getPublicResumeSocialMeta.mockResolvedValue(null);
	});

	it("injects canonical metadata and structured data into tracking-parameter root requests only", async () => {
		vi.mocked(fs.readFile).mockResolvedValue(`
			<!doctype html>
			<html>
				<head>
					<title>Reactive Resume — A free and open-source resume builder</title>
					<meta
						name="description"
						content="Reactive Resume is a free and open-source resume builder that makes it easy to create, update, and share your resume."
					>
				</head>
				<body><div id="app"></div></body>
			</html>
		`);

		const response = await handleWebApp(new Request("http://server.internal/?utm_source=search"));
		const html = await response.text();

		expect(html).toContain('<link rel="canonical" href="https://rxresu.me/">');
		expect(html).toContain('<meta property="og:url" content="https://rxresu.me/">');
		expect(html).toContain('type="application/ld+json"');
		expect(html).toContain(
			'<meta property="og:description" content="Reactive Resume is a free and open-source resume builder that makes it easy to create, update, and share your resume.">',
		);
		expect(html).not.toContain("github.com/udin-petot/portofit");
		expect(html).not.toContain("amruth@rxresu.me");
		expect(html).not.toContain("utm_source");

		const dashboardResponse = await handleWebApp(new Request("https://example.com/dashboard"));
		expect(await dashboardResponse.text()).not.toContain('rel="canonical"');
	});

	it("serves the homepage prerendered in the requested or saved locale, with hreflang alternates", async () => {
		vi.mocked(fs.readFile).mockImplementation((path) => {
			const locale = String(path).match(/dist-prerender\/home\/(.+)\.html$/)?.[1];
			return Promise.resolve(`<html><head></head><body><div id="app">${locale ?? "shell"}</div></body></html>`);
		});

		const german = await handleWebApp(new Request("https://example.com/?locale=de-DE"));
		const html = await german.text();
		expect(html).toContain('<div id="app">de-DE</div>');
		// A translation search engines were not offered points them at Indonesian instead.
		expect(html).toContain('<link rel="canonical" href="https://rxresu.me/">');
		expect(html).toContain('<link rel="alternate" hreflang="x-default" href="https://rxresu.me/">');
		expect(html).toContain('<link rel="alternate" hreflang="en-US" href="https://rxresu.me/?locale=en-US">');
		expect(html).not.toContain('hreflang="de-DE"');
		expect(german.headers.get("X-Robots-Tag")).toBe("noindex, follow");
		expect(german.headers.get("Vary")).toBe("Cookie");

		const english = await handleWebApp(new Request("https://example.com/?locale=en-US"));
		const englishHtml = await english.text();
		expect(englishHtml).toContain('<div id="app">en-US</div>');
		expect(englishHtml).toContain('<link rel="canonical" href="https://rxresu.me/?locale=en-US">');
		expect(english.headers.get("X-Robots-Tag")).toBeNull();

		const saved = new Request("https://example.com/", { headers: { cookie: "theme=dark; locale=ar-SA" } });
		const savedResponse = await handleWebApp(saved);
		const savedHtml = await savedResponse.text();
		expect(savedHtml).toContain('<div id="app">ar-SA</div>');
		expect(savedHtml).toContain('<link rel="canonical" href="https://rxresu.me/">');
		// A saved cookie only changes what this visitor sees, never what a crawler is told.
		expect(savedResponse.headers.get("X-Robots-Tag")).toBeNull();

		// Only known locales name a file, so the parameter can't point anywhere else.
		const unknown = await handleWebApp(new Request("https://example.com/?locale=../../index"));
		expect(await unknown.text()).toContain('<div id="app">id-ID</div>');
	});

	// The public ATS checker page was removed on 2026-12-06; checking a resume lives in the editor. Its address is gone
	// rather than redirected, so search engines drop it instead of indexing another page under it.
	it("answers 404 for the removed ATS checker page", async () => {
		const response = await handleWebApp(new Request("https://example.com/ats-checker"));

		expect(response.status).toBe(404);
		expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
	});

	// An unknown page used to answer a bare "Not Found" with no logo and no way back. It now answers 404 with the app,
	// which shows the branded not-found screen in the visitor's language. A missing file stays a bare 404.
	it("answers an unknown page with the app's not-found screen", async () => {
		const response = await handleWebApp(new Request("https://example.com/halaman-tidak-ada"));

		expect(response.status).toBe(404);
		expect(response.headers.get("Content-Type")).toBe("text/html; charset=UTF-8");
		expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
		expect(response.headers.get("Content-Security-Policy")).toContain("script-src");
		expect(await response.text()).toContain("<html>app</html>");

		const head = await handleWebApp(new Request("https://example.com/halaman-tidak-ada", { method: "HEAD" }));
		expect(head.status).toBe(404);
		expect(await head.text()).toBe("");

		const asset = await handleWebApp(new Request("https://example.com/missing.js"));
		expect(asset.status).toBe(404);
		expect(await asset.text()).toBe("Not Found");
	});

	// A template preview address used to answer 200 for any name, so a mistyped or removed template read as a page.
	// It now answers 404, still with the app, which shows "Template not found" and its links.
	describe("template preview addresses", () => {
		it("serve a known template's preview", async () => {
			const response = await handleWebApp(new Request("https://example.com/templates/formal"));

			expect(response.status).toBe(200);
		});

		it.each(["/templates/does-not-exist", "/templates/formal/extra"])(
			"answer 404 with the app for %s",
			async (path) => {
				const response = await handleWebApp(new Request(`https://example.com${path}`));

				expect(response.status).toBe(404);
				expect(response.headers.get("Content-Type")).toBe("text/html; charset=UTF-8");
				expect(response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
				expect(await response.text()).toContain("<html>app</html>");
			},
		);

		it("answer 404 to HEAD as well", async () => {
			const response = await handleWebApp(new Request("https://example.com/templates/nope", { method: "HEAD" }));

			expect(response.status).toBe(404);
		});
	});

	describe("public resume social cards", () => {
		const shell = `<html><head><title>Reactive Resume — A free and open-source resume builder</title><meta name="description" content="Marketing copy."></head><body></body></html>`;

		it("escapes user-authored values so resume content cannot break out of the attribute", async () => {
			vi.mocked(fs.readFile).mockResolvedValue(shell);
			mocks.getPublicResumeSocialMeta.mockResolvedValue({
				name: 'Jane" onload="alert(1)',
				title: "<script>alert(1)</script>",
				description: 'Ends with " and & ampersand',
				template: "azurill",
			});

			const html = await (await handleWebApp(new Request("https://example.com/jane/resume"))).text();

			expect(html).not.toContain("<script>alert(1)</script>");
			expect(html).not.toContain('onload="alert(1)');
			expect(html).toContain('<meta property="og:title" content="&lt;script&gt;alert(1)&lt;/script&gt;">');
			expect(html).toContain('content="Ends with &quot; and &amp; ampersand"');
		});

		it("keeps replacement patterns in resume text literal", async () => {
			vi.mocked(fs.readFile).mockResolvedValue(shell);
			mocks.getPublicResumeSocialMeta.mockResolvedValue({
				name: "Jane $& $' Doe",
				title: "Jane Doe",
				description: "Costs $$ and $` nothing",
				template: "azurill",
			});

			const html = await (await handleWebApp(new Request("https://example.com/jane/resume"))).text();

			expect(html).toContain("<title>Jane $&amp; $&#39; Doe - PortoFit</title>");
			expect(html).toContain('<meta name="description" content="Costs $$ and $` nothing">');
		});
	});

	it.each(["/", "/alice/resume"])("enforces the CSP with a per-response script nonce on %s", async (pathname) => {
		vi.mocked(fs.readFile).mockResolvedValue(
			'<html><head><script>const dark = 1;</script><script type="application/ld+json">{"@type":"Thing"}</script></head><body></body></html>',
		);
		const response = await handleWebApp(new Request(`https://example.com${pathname}`));

		expect(response.status).toBe(200);
		expect(response.headers.get("X-Frame-Options")).toBe("DENY");
		expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(response.headers.get("Content-Security-Policy-Report-Only")).toBeNull();

		const policy = response.headers.get("Content-Security-Policy") ?? "";
		const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
		expect(nonce).toBeTruthy();
		expect(policy).toContain("frame-ancestors 'none'");
		const scriptDirective = policy.split("; ").find((directive) => directive.startsWith("script-src"));
		expect(scriptDirective).not.toContain("'unsafe-inline'");

		const html = await response.text();
		const inlineScriptTags = html.match(/<script(?![^>]*\bsrc=)[^>]*>/g) ?? [];
		expect(inlineScriptTags.length).toBeGreaterThan(1);
		for (const tag of inlineScriptTags) expect(tag).toContain(`nonce="${nonce}"`);
	});

	it("mints a fresh nonce for every response", async () => {
		const nonceOf = (response: Response) =>
			response.headers.get("Content-Security-Policy")?.match(/'nonce-([^']+)'/)?.[1];
		const first = await handleWebApp(new Request("https://example.com/"));
		const second = await handleWebApp(new Request("https://example.com/"));

		expect(nonceOf(first)).toBeTruthy();
		expect(nonceOf(first)).not.toBe(nonceOf(second));
	});

	it.each(["/auth/login", "/builder/resume-1", "/agent", "/templates/swiss", "/templates/azurill.pdf"])(
		"serves noindex shell for known app prefix %s",
		async (pathname) => {
			const response = await handleWebApp(new Request(`https://example.com${pathname}`));

			expect(response.status).toBe(200);
			expect(response.headers.get("Content-Type")).toBe("text/html; charset=UTF-8");
			expect(response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
			expect(await response.text()).toBe("<html>app</html>");
		},
	);

	it("serves the template gallery without a noindex header", async () => {
		const response = await handleWebApp(new Request("https://example.com/templates"));

		expect(response.status).toBe(200);
		expect(response.headers.get("X-Robots-Tag")).toBeNull();
	});

	it("describes the template gallery in Indonesian", async () => {
		vi.mocked(fs.readFile).mockResolvedValue("<html><head></head><body></body></html>");
		const response = await handleWebApp(new Request("https://example.com/templates"));
		const html = await response.text();

		expect(html).toContain('content="Template resume — PortoFit"');
		expect(html).toContain("Semua");
		expect(html).not.toContain("Resume templates — PortoFit");
	});

	it("paints the dashboard title before the client renders, in the visitor's language", async () => {
		vi.mocked(fs.readFile).mockResolvedValue('<html><body><div id="app"></div></body></html>');
		const response = await handleWebApp(new Request("https://example.com/dashboard"));

		expect(response.status).toBe(200);
		expect(response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
		const html = await response.text();
		expect(html).toContain('<div id="app"><style>');
		expect(html).toContain("<h1>Dokumen</h1>");
		expect(html).toContain("font-size: 46px");

		const english = await handleWebApp(
			new Request("https://example.com/dashboard", { headers: { cookie: "locale=en-US" } }),
		);
		expect(await english.text()).toContain("<h1>Documents</h1>");
	});

	describe("app shell before the client renders", () => {
		const shell =
			'<!doctype html><html lang="id"><head><meta name="description" content="Marketing copy."><title>Marketing title</title></head><body><div id="app"></div></body></html>';

		it.each(["/auth/login", "/auth/register", "/dashboard", "/dashboard/applications"])(
			"titles %s in Indonesian by default",
			async (path) => {
				vi.mocked(fs.readFile).mockResolvedValue(shell);
				const html = await (await handleWebApp(new Request(`https://example.com${path}`))).text();

				expect(html).toContain('<html lang="id-ID">');
				expect(html).toContain("<title>PortoFit — Persiapan kerja dari resume sampai wawancara</title>");
				expect(html).toContain('<meta name="description" content="PortoFit menyesuaikan resume');
				expect(html).not.toContain("Marketing");
			},
		);

		it("titles the shell in English for a visitor who chose English", async () => {
			vi.mocked(fs.readFile).mockResolvedValue(shell);
			const html = await (
				await handleWebApp(new Request("https://example.com/auth/login", { headers: { cookie: "locale=en-US" } }))
			).text();

			expect(html).toContain('<html lang="en-US">');
			expect(html).toContain("<title>PortoFit — Job preparation from resume to interview</title>");
			expect(html).not.toContain("Marketing");
		});
	});
});

describe("configured root shell", () => {
	it("uses configured canonical root without leaking ID or marketing metadata", async () => {
		mocks.env.ROOT_RESUME_ID = "private-or-missing-id";
		vi.mocked(fs.readFile).mockResolvedValue(
			'<html><head><title>Marketing title</title><meta name="description" content="Marketing copy."></head><body></body></html>',
		);
		const html = await (
			await handleWebApp(
				new Request("https://attacker.example/?id=other", {
					headers: { host: "attacker.example", "x-forwarded-host": "evil.example" },
				}),
			)
		).text();
		expect(html).toContain('<link rel="canonical" href="https://rxresu.me/" data-root-resume-shell>');
		expect(html).toContain('<meta name="robots" content="noindex, follow" data-root-resume-shell>');
		expect(html).not.toMatch(/private-or-missing-id|attacker|evil|Marketing|application\/ld\+json|timelapse/);
	});
});
