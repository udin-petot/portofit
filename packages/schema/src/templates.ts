import type { Typography } from "./resume/data";
import z from "zod";

export const templateSchema = z.enum([
	"azurill",
	"bronzor",
	"chikorita",
	"ditgar",
	"ditto",
	"gengar",
	"glalie",
	"kakuna",
	"lapras",
	"leafish",
	"meowth",
	"onyx",
	"persian",
	"pikachu",
	"porygon",
	"rhyhorn",
	"scizor",
	"smeargle",
	"swiss",
	"compact",
	"studio",
	"bersih",
	"rapi",
	"timeline",
	"banner",
	"technical",
	"academic",
	"humanist",
	"formal",
	"klasik",
	"tegas",
	"lugas",
	"garis",
	"potret",
]);

export type Template = z.infer<typeof templateSchema>;

/**
 * Templates left out of the gallery, the pickers and the homepage because another listed template looks almost the
 * same: plain one-column pages with a left-aligned name, and two-column pages with a grey or black sidebar. They stay
 * valid, render as before, and stay offered to a resume that already uses one.
 */
export const hiddenTemplates: ReadonlySet<Template> = new Set<Template>([
	"compact",
	"swiss",
	"technical",
	"scizor",
	"rhyhorn",
	"meowth",
	"smeargle",
	"lapras",
	"ditto",
	"glalie",
	"bronzor",
	"rapi",
]);

/** The templates PortoFit offers, in registry order. Counts on the site and in metadata use this. */
export const listedTemplates: readonly Template[] = templateSchema.options.filter((id) => !hiddenTemplates.has(id));

/** The templates a picker offers: the listed ones, plus `current` when a resume already uses a hidden one. */
export const templateChoices = (current?: Template): Template[] =>
	templateSchema.options.filter((id) => !hiddenTemplates.has(id) || id === current);

/** How a template lays out the page. The single source for the gallery filters, the Check layout rule and DOCX. */
export type TemplateLayout = {
	/** Two-column templates print the sidebar as a column of its own; one-column templates read top to bottom. */
	columns: 1 | 2;
	/** Where the sidebar column sits by default. Null for one-column templates. */
	sidebarSide: "left" | "right" | null;
	/** Where the header sits: across the page, over the main column only, or in the sidebar. */
	headerPlacement: "full-width" | "main-only" | "sidebar-only";
	/** One reading order and plain text headings, which applicant tracking systems read cleanly. */
	atsSafe: boolean;
};

const oneColumn: TemplateLayout = { columns: 1, sidebarSide: null, headerPlacement: "full-width", atsSafe: true };

export const templateLayouts = {
	azurill: { columns: 2, sidebarSide: "left", headerPlacement: "full-width", atsSafe: false },
	// Bronzor prints sidebar sections as labelled rows inside one column.
	bronzor: oneColumn,
	chikorita: { columns: 2, sidebarSide: "right", headerPlacement: "main-only", atsSafe: false },
	ditgar: { columns: 2, sidebarSide: "left", headerPlacement: "sidebar-only", atsSafe: false },
	ditto: { columns: 2, sidebarSide: "left", headerPlacement: "full-width", atsSafe: false },
	gengar: { columns: 2, sidebarSide: "left", headerPlacement: "sidebar-only", atsSafe: false },
	glalie: { columns: 2, sidebarSide: "left", headerPlacement: "sidebar-only", atsSafe: false },
	kakuna: oneColumn,
	lapras: oneColumn,
	leafish: { columns: 2, sidebarSide: "right", headerPlacement: "full-width", atsSafe: false },
	meowth: oneColumn,
	onyx: oneColumn,
	persian: oneColumn,
	pikachu: { columns: 2, sidebarSide: "left", headerPlacement: "main-only", atsSafe: false },
	porygon: oneColumn,
	rhyhorn: oneColumn,
	scizor: oneColumn,
	smeargle: oneColumn,
	swiss: oneColumn,
	compact: oneColumn,
	studio: { columns: 2, sidebarSide: "left", headerPlacement: "main-only", atsSafe: false },
	// Bersih reads as one typed column with a rule over each section.
	bersih: oneColumn,
	// Rapi sets a narrow right column behind a hairline, with no rules between sections.
	rapi: { columns: 2, sidebarSide: "right", headerPlacement: "full-width", atsSafe: false },
	// Timeline prints experience on a dated rail with a dot per entry, in one reading order.
	timeline: oneColumn,
	// Banner opens with a full-width accent band and keeps the body in one plain column.
	banner: oneColumn,
	// Technical sets a dense single column with mono-feeling rules and colored section labels.
	technical: oneColumn,
	// Academic centres the header and every section heading, for research and scholarship CVs.
	academic: oneColumn,
	// Humanist opens with a warm tinted band and a round photo slot, body in one plain column.
	humanist: oneColumn,
	// Formal centres the name over a bar-split contact line, with a black rule under each section title.
	formal: oneColumn,
	// Klasik underlines its section titles and closes each section with a grey rule; dates are bold on the right.
	klasik: oneColumn,
	// Tegas prints "Institusi – peran" on one line in a heavy round sans, with the bold year on the right.
	tegas: oneColumn,
	// Lugas sets the headline and contacts beside the summary and lists skills as a label and value table.
	lugas: oneColumn,
	// Garis puts the position in bold over the organisation in grey, under small capital titles and thin lines.
	garis: oneColumn,
	// Potret adds a square photo beside the name, contacts with icons and widely spaced section titles.
	potret: oneColumn,
} as const satisfies Record<Template, TemplateLayout>;

type FontWeight = Typography["heading"]["fontWeights"][number];

/** The look a template starts with: its typefaces and its accent color. Everything else stays the candidate's. */
export type TemplateDesign = {
	heading: { fontFamily: string; fontWeight: FontWeight };
	body: { fontFamily: string };
	/** Accent color, dark enough to read on white: headings and rules use it. */
	primary: string;
};

const design = (heading: string, fontWeight: FontWeight, body: string, primary: string): TemplateDesign => ({
	heading: { fontFamily: heading, fontWeight },
	body: { fontFamily: body },
	primary,
});

const INK = "rgba(17, 17, 17, 1)";

export const templateDesigns = {
	azurill: design("Poppins", "600", "Poppins", "rgba(3, 105, 161, 1)"),
	bronzor: design("Source Serif 4", "600", "Source Sans 3", "rgba(30, 58, 95, 1)"),
	chikorita: design("Montserrat", "700", "Montserrat", "rgba(21, 128, 61, 1)"),
	ditgar: design("IBM Plex Sans", "600", "IBM Plex Sans", "rgba(30, 41, 59, 1)"),
	ditto: design("Tinos", "700", "Tinos", INK),
	gengar: design("Lato", "700", "Lato", "rgba(67, 56, 202, 1)"),
	glalie: design("EB Garamond", "600", "EB Garamond", "rgba(55, 65, 81, 1)"),
	kakuna: design("Open Sans", "700", "Open Sans", "rgba(190, 24, 93, 1)"),
	lapras: design("Source Serif 4", "600", "Source Sans 3", "rgba(30, 64, 175, 1)"),
	leafish: design("Nunito", "700", "Nunito", "rgba(77, 99, 52, 1)"),
	meowth: design("Inter", "600", "Inter", "rgba(185, 28, 28, 1)"),
	onyx: design("Roboto", "700", "Roboto", "rgba(15, 23, 42, 1)"),
	persian: design("Libre Baskerville", "700", "Libre Baskerville", "rgba(30, 58, 95, 1)"),
	pikachu: design("Raleway", "700", "Raleway", "rgba(180, 83, 9, 1)"),
	porygon: design("Carlito", "700", "Carlito", "rgba(14, 116, 144, 1)"),
	rhyhorn: design("Work Sans", "600", "Work Sans", "rgba(64, 64, 64, 1)"),
	scizor: design("Montserrat", "700", "Montserrat", "rgba(153, 27, 27, 1)"),
	smeargle: design("Fraunces", "500", "Inter", "rgba(88, 28, 135, 1)"),
	swiss: design("Inter", "600", "Inter", "rgba(17, 24, 39, 1)"),
	compact: design("Source Sans 3", "700", "Source Sans 3", "rgba(29, 78, 216, 1)"),
	studio: design("Instrument Serif", "400", "DM Sans", "rgba(30, 64, 120, 1)"),
	bersih: design("Arimo", "700", "Arimo", INK),
	rapi: design("DM Sans", "700", "DM Sans", "rgba(31, 41, 55, 1)"),
	timeline: design("Lato", "700", "Lato", "rgba(15, 118, 110, 1)"),
	banner: design("Inter", "700", "Inter", "rgba(30, 58, 110, 1)"),
	technical: design("IBM Plex Sans", "600", "IBM Plex Sans", "rgba(37, 99, 235, 1)"),
	academic: design("EB Garamond", "600", "EB Garamond", "rgba(127, 29, 29, 1)"),
	humanist: design("Newsreader", "500", "DM Sans", "rgba(154, 52, 18, 1)"),
	formal: design("Arimo", "700", "Arimo", INK),
	klasik: design("Arimo", "700", "Arimo", INK),
	tegas: design("Poppins", "700", "Poppins", INK),
	lugas: design("Arimo", "700", "Arimo", "rgba(37, 56, 120, 1)"),
	garis: design("Carlito", "700", "Carlito", INK),
	potret: design("Montserrat", "700", "Montserrat", INK),
} as const satisfies Record<Template, TemplateDesign>;

type TemplateDesignTarget = {
	typography: Pick<Typography, "heading" | "body">;
	design: { colors: { primary: string } };
};

/**
 * Switches a resume's typefaces and accent color to the template's own. Sizes, spacing, text and background colors,
 * the photo and every section setting stay as the candidate set them. Works on plain objects and Immer drafts.
 */
export function applyTemplateDesign(metadata: TemplateDesignTarget, template: Template) {
	const { heading, body, primary } = templateDesigns[template];
	metadata.typography.heading.fontFamily = heading.fontFamily;
	metadata.typography.heading.fontWeights = [heading.fontWeight];
	metadata.typography.body.fontFamily = body.fontFamily;
	metadata.typography.body.fontWeights = ["400", "700"];
	metadata.design.colors.primary = primary;
}

/** A copy of the resume laid out in the template with the template's own typefaces and accent, for previews. */
export function withTemplate<T extends { metadata: TemplateDesignTarget & { template: Template } }>(
	data: T,
	template: Template,
): T {
	const metadata = structuredClone(data.metadata);
	metadata.template = template;
	applyTemplateDesign(metadata, template);
	return { ...data, metadata };
}
