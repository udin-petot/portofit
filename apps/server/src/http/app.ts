import type { ReadWebFile } from "../static/web";
import type { Http2Bindings, HttpBindings } from "@hono/node-server";
import type { Context } from "hono";
import { BlockList, isIP } from "node:net";
import { getConnInfo } from "@hono/node-server/conninfo";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { compress } from "hono/compress";
import { prepareStagedBody, withStagedBody } from "@reactive-resume/api/features/storage/transport";
import { env } from "@reactive-resume/env/server";
import { isCrawlerUserAgent, isIgnorableClientError } from "@reactive-resume/utils/client-errors";
import { handleOpenApi, handleOpenApiDocument } from "../openapi/handler";
import {
	handleApiCatalog,
	handleIntegrations,
	handleOAuthAuthorizationServer,
	handleOAuthProtectedResource,
	handleOpenIdConfiguration,
	handleOpenAiAppsChallenge,
	handleWellKnownFallback,
} from "../openapi/metadata";
import { handleRpc } from "../rpc/handler";
import { handleAgentSkillArchive, handleAgentSkillsIndex } from "../static/agent-skills";
import { handleSchemaJson } from "../static/schema";
import { handleLlms, handleRobots, handleSitemap } from "../static/seo";
import { handleUpload } from "../static/uploads";
import { handleWebApp, serveWebDistStatic } from "../static/web";
import { handleAdminAlerts } from "./admin-alert-jobs";
import { handleAuth, handleOAuth } from "./auth";
import { handleBillingQr } from "./billing-qr";
import { handleCareerJobs } from "./career-jobs";
import { handleHealth } from "./health";
import { handleInvoiceJobs } from "./invoice-jobs";
import { handleMidtransNotification } from "./midtrans";
import { handleMidtransReconcile } from "./midtrans-reconcile-jobs";
import { handleOrderExpiry } from "./order-expiry-jobs";
import { handlePaywuzNotification } from "./paywuz";
import { handlePaywuzReconcile } from "./paywuz-reconcile-jobs";
import { handlePublicResumePdf } from "./public-resume-pdf";
import { handleResumePdfDownload } from "./resume-pdf";

type ServerEnvironment = { Bindings: HttpBindings | Http2Bindings };

const getTrustedClient = (context: Context<ServerEnvironment>, proxies: BlockList): string => {
	try {
		const address = getConnInfo(context).remote.address?.trim();
		if (!address || !isIP(address)) return "unknown";
		const trusted = (ip: string) => proxies.check(ip, isIP(ip) === 4 ? "ipv4" : "ipv6");
		if (!trusted(address)) return address;
		const forwarded = context.req.header("x-forwarded-for");
		if (!forwarded) return address;
		const chain = forwarded.split(",").map((ip) => ip.trim());
		if (chain.some((ip) => !isIP(ip))) return address;
		let client = address;
		for (const hop of chain.reverse()) {
			if (!trusted(client)) break;
			client = hop;
		}
		return client;
	} catch {
		return "unknown";
	}
};

type AppOptions = {
	serveStatic?: boolean;
	trustedClient?: (request: Request) => string;
	readWebFile?: ReadWebFile;
};

// Client errors are logged for the alert cron; the bucket keeps a broken page from flooding the log.
const clientErrorBuckets = new Map<string, { count: number; resetAt: number }>();

function allowClientError(ip: string): boolean {
	const now = Date.now();
	const bucket = clientErrorBuckets.get(ip);
	if (!bucket || bucket.resetAt <= now) {
		if (clientErrorBuckets.size > 2000) clientErrorBuckets.clear();
		clientErrorBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
		return true;
	}
	if (bucket.count >= 30) return false;
	bucket.count += 1;
	return true;
}

export function createApp(options: AppOptions = {}) {
	const app = new Hono<ServerEnvironment>();
	const proxies = new BlockList();
	for (const range of env.TRUSTED_PROXIES) {
		const [address, prefix] = range.split("/");
		if (!address) continue;
		const family = isIP(address) === 4 ? "ipv4" : "ipv6";
		if (prefix === undefined) proxies.addAddress(address, family);
		else proxies.addSubnet(address, Number(prefix), family);
	}
	const client = (c: Context<ServerEnvironment>) => options.trustedClient?.(c.req.raw) ?? getTrustedClient(c, proxies);

	app.use("/auth/*", async (c, next) => {
		await next();
		// handleWebApp already sends the full policy bound to this response's script nonce. Only fill the header in
		// when nothing else set one, or this would strip the nonce from the page's own inline scripts.
		if (!c.res.headers.has("Content-Security-Policy")) c.header("Content-Security-Policy", "frame-ancestors 'none'");
		c.header("X-Frame-Options", "DENY");
		c.header("Referrer-Policy", "no-referrer");
		c.header("Cache-Control", "no-store");
	});

	app.use(
		"/api/openapi/*",
		bodyLimit({
			maxSize: 40 * 1024 * 1024,
			onError: (c) => {
				c.header("Cache-Control", "no-store");
				return c.json({ defined: false, code: "PAYLOAD_TOO_LARGE", status: 413, message: "Payload too large" }, 413);
			},
		}),
	);

	// The RPC route carries agent attachments as base64 (25 MiB decoded, about 34 MiB encoded). Without a transport
	// cap the whole body is read and parsed before zod can reject it on size, so one request can exhaust a shared
	// single-process deployment. 48 MiB fits one maximum attachment with framing and rejects anything larger first.
	const rpcBodyLimit = bodyLimit({
		maxSize: 48 * 1024 * 1024,
		onError: (c) => {
			c.header("Cache-Control", "no-store");
			return c.json({ defined: false, code: "PAYLOAD_TOO_LARGE", status: 413, message: "Payload too large" }, 413);
		},
	});
	app.use("/api/rpc", rpcBodyLimit);
	app.use("/api/rpc/*", rpcBodyLimit);

	app.post("/api/storage/stage", (c) => prepareStagedBody(c.req.raw));
	app.post("/api/client-error", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.body(null, 413) }), async (c) => {
		if (!allowClientError(client(c))) return c.body(null, 429);
		const payload = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
		if (!payload || typeof payload.message !== "string") return c.body(null, 204);
		const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
		const message = text(payload.message, 500);
		if (isIgnorableClientError(message)) return c.body(null, 204);
		const userAgent = c.req.header("user-agent");
		if (isCrawlerUserAgent(userAgent)) return c.body(null, 204);
		const entry = {
			message,
			stack: text(payload.stack, 3000),
			path: text(payload.path, 300),
			source: payload.source === "unhandledrejection" ? "unhandledrejection" : "error",
			ua: text(userAgent, 200),
			at: new Date().toISOString(),
		};
		console.error(`[client-error] ${JSON.stringify(entry)}`);
		return c.body(null, 204);
	});
	app.all("/api/rpc", (c) => withStagedBody(c.req.raw, (request) => handleRpc(request, client(c))));
	app.all("/api/rpc/*", (c) => withStagedBody(c.req.raw, (request) => handleRpc(request, client(c))));
	app.all("/api/openapi", (c) => handleOpenApi(c.req.raw, client(c)));
	app.all("/api/openapi/*", (c) => handleOpenApi(c.req.raw, client(c)));
	app.get("/api/auth/oauth", (c) => handleOAuth(c.req.raw));
	app.all("/api/auth/*", (c) => handleAuth(c.req.raw, client(c)));
	app.get("/api/health", () => handleHealth());
	app.on(["GET", "POST"], "/api/career/run", (c) => handleCareerJobs(c.req.raw));
	app.on(["GET", "POST"], "/api/cron/invoice-mailer", (c) => handleInvoiceJobs(c.req.raw));
	app.on(["GET", "POST"], "/api/cron/order-expiry", (c) => handleOrderExpiry(c.req.raw));
	app.on(["GET", "POST"], "/api/cron/admin-alerts", (c) => handleAdminAlerts(c.req.raw));
	// Midtrans tidak bisa mengirim header khusus, jadi rute ini tanpa auth dan hanya percaya signature_key.
	app.post(
		"/api/billing/midtrans/notification",
		bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.body(null, 413) }),
		(c) => handleMidtransNotification(c.req.raw),
	);
	app.get("/api/billing/qr/:orderId", (c) => handleBillingQr(c.req.raw, c.req.param("orderId")));
	// Paywuz juga tanpa auth: keasliannya dibuktikan tanda tangan HMAC di header.
	app.post(
		"/api/billing/paywuz/notification",
		bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.body(null, 413) }),
		(c) => handlePaywuzNotification(c.req.raw),
	);
	app.on(["GET", "POST"], "/api/cron/midtrans-reconcile", (c) => handleMidtransReconcile(c.req.raw));
	app.on(["GET", "POST"], "/api/cron/paywuz-reconcile", (c) => handlePaywuzReconcile(c.req.raw));
	app.get("/api/resumes/:username/:slug/pdf", (c) =>
		handlePublicResumePdf(c.req.raw, c.req.param("username"), c.req.param("slug"), client(c)),
	);
	app.get("/api/resumes/:id/pdf", (c) => handleResumePdfDownload(c.req.raw, c.req.param("id")));
	app.get("/api/uploads/*", (c) => handleUpload(c.req.raw));
	app.get("/uploads/*", (c) => handleUpload(c.req.raw));
	app.get("/schema.json", () => handleSchemaJson());
	app.get("/openapi.json", () => handleOpenApiDocument());

	app.get("/.well-known/integrations.json", () => handleIntegrations());
	app.on(["GET", "HEAD"], "/.well-known/api-catalog", (c) => handleApiCatalog({ head: c.req.method === "HEAD" }));
	app.on(["GET", "HEAD"], "/.well-known/agent-skills", (c) =>
		handleAgentSkillsIndex({ head: c.req.method === "HEAD" }),
	);
	app.on(["GET", "HEAD"], "/.well-known/agent-skills/", (c) =>
		handleAgentSkillsIndex({ head: c.req.method === "HEAD" }),
	);
	app.on(["GET", "HEAD"], "/.well-known/agent-skills/index.json", (c) =>
		handleAgentSkillsIndex({ head: c.req.method === "HEAD" }),
	);
	app.on(["GET", "HEAD"], "/.well-known/agent-skills/:filename", (c) =>
		handleAgentSkillArchive(c.req.param("filename"), { head: c.req.method === "HEAD" }),
	);
	app.get("/.well-known/oauth-authorization-server", (c) => handleOAuthAuthorizationServer(c.req.raw));
	app.get("/.well-known/oauth-authorization-server/*", (c) => handleOAuthAuthorizationServer(c.req.raw));
	app.get("/.well-known/openid-configuration", (c) => handleOpenIdConfiguration(c.req.raw));
	app.get("/.well-known/oauth-protected-resource", () => handleOAuthProtectedResource());
	app.get("/.well-known/oauth-protected-resource/*", () => handleOAuthProtectedResource());
	app.get("/.well-known/openai-apps-challenge", () => handleOpenAiAppsChallenge());
	app.all("/.well-known/*", () => handleWellKnownFallback());

	app.on(["GET", "HEAD"], "/robots.txt", (c) => handleRobots({ head: c.req.method === "HEAD" }));
	app.on(["GET", "HEAD"], "/sitemap.xml", (c) => handleSitemap({ head: c.req.method === "HEAD" }));
	app.on(["GET", "HEAD"], "/llms.txt", (c) => handleLlms({ head: c.req.method === "HEAD" }));

	// Compresses only the web app's files and HTML shells: every route registered above answers before reaching
	// it, so API, MCP, and upload streams are never buffered or re-encoded. Where a CDN serves the static files
	// (Vercel), it also compresses at its edge.
	if (options.serveStatic !== false) app.use("/*", compress());

	// Must precede the static middleware: serveStatic resolves "/" to dist/index.html and would
	// return it verbatim, skipping the OpenGraph/Twitter/canonical/JSON-LD injection in handleWebApp.
	app.on(["GET", "HEAD"], "/", (c) => handleWebApp(c.req.raw, options.readWebFile));
	if (options.serveStatic !== false && serveWebDistStatic) app.use("/*", serveWebDistStatic);
	app.on(["GET", "HEAD"], "/*", (c) => handleWebApp(c.req.raw, options.readWebFile));

	return app;
}
