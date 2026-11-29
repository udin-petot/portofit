// ponytail: z.enum([...]) over 56 z.literal calls; same parse behavior, same inferred union type
export const locales = [
	"af-ZA",
	"am-ET",
	"ar-SA",
	"az-AZ",
	"bg-BG",
	"bn-BD",
	"ca-ES",
	"cs-CZ",
	"da-DK",
	"de-DE",
	"el-GR",
	"en-US",
	"en-GB",
	"es-ES",
	"fa-IR",
	"fi-FI",
	"fr-FR",
	"he-IL",
	"hi-IN",
	"hu-HU",
	"id-ID",
	"it-IT",
	"ja-JP",
	"km-KH",
	"kn-IN",
	"ko-KR",
	"lt-LT",
	"lv-LV",
	"ml-IN",
	"mr-IN",
	"ms-MY",
	"ne-NP",
	"nl-NL",
	"no-NO",
	"or-IN",
	"pl-PL",
	"pt-BR",
	"pt-PT",
	"ro-RO",
	"ru-RU",
	"sk-SK",
	"sl-SI",
	"sq-AL",
	"sr-SP",
	"sv-SE",
	"ta-IN",
	"te-IN",
	"th-TH",
	"tr-TR",
	"uk-UA",
	"uz-UZ",
	"vi-VN",
	"zh-CN",
	"zh-TW",
	"zu-ZA",
] as const;

export type Locale = (typeof locales)[number];

/** PortoFit memakai bahasa Indonesia sebagai bawaan. Pengunjung lain tetap bisa memilih bahasa lewat tombol bahasa. */
export const defaultLocale: Locale = "id-ID";

export function isLocale(value: unknown): value is Locale {
	return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * The languages the marketing pages offer search engines. Every other translation stays reachable through the
 * language picker, but its page canonicalises to one of these, so 53 translations don't compete with Indonesian in
 * search results.
 */
export const indexedLocales: readonly Locale[] = ["id-ID", "en-US"];

/**
 * A page's address in a locale: the `locale` search parameter picks the language, and the default locale's address
 * is the plain one. Only `indexedLocales` are advertised to search engines.
 */
export function localizedUrl(pageUrl: string, locale?: Locale) {
	const url = new URL(pageUrl);
	if (locale && locale !== defaultLocale) url.searchParams.set("locale", locale);
	else url.searchParams.delete("locale");
	return url.href;
}

/** hreflang alternates for a page: the indexed languages plus x-default. */
export function getLocaleAlternates(pageUrl: string) {
	const alternates = indexedLocales.map((locale) => ({
		hreflang: locale === "sr-SP" ? "sr" : locale,
		href: localizedUrl(pageUrl, locale),
	}));
	return [...alternates, { hreflang: "x-default", href: localizedUrl(pageUrl) }];
}

// A writing system that needs a dedicated fallback font in the PDF renderer,
// because react-pdf (unlike a browser) has no automatic system-font fallback:
// a glyph only renders if a registered font contains it. We pick the matching
// Noto font per script so e.g. Hangul → Noto KR, Arabic → Noto Arabic, instead
// of falling back to a Latin/Han-only font and producing tofu. "emoji" is
// content-detected only (never locale-derived) and resolves to Noto Emoji so
// pictographs and regional indicators render instead of mojibake (#3321).
// "symbols" is content-detected too and resolves to Noto Sans Symbols 2 for
// text symbols such as ★ that neither Latin fonts nor Noto Emoji cover (#3581).
export type Script =
	| "hangul"
	| "kana"
	| "han-traditional"
	| "han-simplified"
	| "arabic"
	| "hebrew"
	| "thai"
	| "emoji"
	| "arrows"
	| "symbols";

// The CJK subset of `Script`. CJK needs extra per-character line breaking that
// must NOT be applied to Arabic (cursive, joined letters) or Thai (combining
// marks), so callers gate line-breaking on this rather than on `Script`.
const cjkScripts: readonly Script[] = ["hangul", "kana", "han-traditional", "han-simplified"];

export function isCjkScript(script: Script): boolean {
	return cjkScripts.includes(script);
}

// The script a locale primarily uses, used to order the fallback stack so the
// dominant language renders with its native font. Persian (fa-IR) uses the
// Arabic script.
export function getLocaleScript(locale?: Locale): Script | null {
	switch (locale) {
		case "ko-KR":
			return "hangul";
		case "ja-JP":
			return "kana";
		case "zh-TW":
			return "han-traditional";
		case "zh-CN":
			return "han-simplified";
		case "ar-SA":
		case "fa-IR":
			return "arabic";
		case "he-IL":
			return "hebrew";
		case "th-TH":
			return "thai";
		default:
			return null;
	}
}

const RTL_LANGUAGES = new Set([
	"ar", // Arabic
	"ckb", // Kurdish (Sorani)
	"dv", // Dhivehi
	"fa", // Persian
	"he", // Hebrew
	"ps", // Pashto
	"sd", // Sindhi
	"ug", // Uyghur
	"ur", // Urdu
	"yi", // Yiddish
]);

export function isRTL(locale: string): boolean {
	const language = locale.split("-")[0]?.toLowerCase() ?? "";
	return RTL_LANGUAGES.has(language);
}
