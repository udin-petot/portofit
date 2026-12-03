const MISSING_TRUSTED_PROXIES_WARNING =
	"TRUSTED_PROXIES is empty. Behind a reverse proxy every visitor then shares the proxy's IP, so per-IP rate " +
	"limits act as one site-wide limit and sessions record the proxy's IP. Set TRUSTED_PROXIES to the proxy's " +
	"address or subnet; leave it empty only when clients connect to this server directly.";

// A production container that lost this variable keeps serving with every visitor in one rate-limit bucket,
// so say so at boot instead of leaving it to be found through "Too many requests".
export function warnIfNoTrustedProxies(nodeEnv: string | undefined, trustedProxies: readonly string[]): boolean {
	if (nodeEnv !== "production" || trustedProxies.length > 0) return false;
	console.warn(MISSING_TRUSTED_PROXIES_WARNING);
	return true;
}
