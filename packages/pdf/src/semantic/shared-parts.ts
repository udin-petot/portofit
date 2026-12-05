import type {
	TemplateSemanticManifest,
	TemplateSemanticPart,
	TemplateSemanticPrimitivePart,
} from "./template-manifest";
import type { Template } from "@reactive-resume/schema/templates";

const standardRegions = [
	{ name: "header", placement: "main", origins: [] },
	{ name: "main", placement: "main", origins: ["main"] },
	{ name: "sidebar", placement: "sidebar", origins: ["sidebar"] },
] as const;

export const baseManifest = <const T extends Template, const P extends readonly TemplateSemanticPart[]>(
	template: T,
	parts: P,
	canonicalBindings?: TemplateSemanticManifest["canonicalBindings"],
) =>
	({
		template,
		regions: standardRegions,
		header: { region: "header", placement: "main" },
		specialSummary: null,
		parts,
		...(canonicalBindings ? { canonicalBindings } : {}),
	}) as const satisfies TemplateSemanticManifest;

/** One reading order: the sidebar sections print after the main sections, as on every one-column template. */
export const oneColumnManifest = <const T extends Template, const P extends readonly TemplateSemanticPart[]>(
	template: T,
	parts: P,
) =>
	({
		template,
		regions: [
			{ name: "header", placement: "main", origins: [] },
			{ name: "main", placement: "main", origins: ["main", "sidebar"] },
		],
		header: { region: "header", placement: "main" },
		specialSummary: null,
		parts,
	}) as const satisfies TemplateSemanticManifest;

/** Sections whose item header is a single title/date row rendered by the shared split-row layout.
 *
 * Experience, education and volunteer are deliberately excluded: they render two stacked rows, and
 * on templates with the `inlineItemHeader` feature their header is owned by the
 * `inline-item-header-*` parts instead, which would compete for the same fields.
 */
const ITEM_HEADER_ROW_SECTION_TYPES = ["awards", "certifications", "projects", "publications"] as const;

/**
 * Exposes the split row inside a section item header so a stylesheet can address it.
 *
 * The row carries `flex-wrap: wrap`, so a long title pushes the trailing date onto its own line.
 * Without this part the row is anonymous — `item-header` selects the box around it, not the row —
 * leaving no way to write `flex-wrap: nowrap`. Shared by every template because the row comes from
 * the shared section components rather than from any one template.
 */
/** Part key chain passed to `SemanticTemplatePartView`; must match `itemHeaderRowPart.key`. */
export const ITEM_HEADER_ROW_PART_KEYS = ["item-header-row"] as const;

export const itemHeaderRowPart = {
	name: "item-header-row",
	key: "item-header-row",
	owner: { kind: "item-header", key: "item-header", sectionTypes: ITEM_HEADER_ROW_SECTION_TYPES },
	binding: { type: "primitive", primitive: "View", source: "existing" },
	route: {
		parent: "owner",
		at: "start",
		take: [
			{ kind: "field", name: "title", sectionTypes: ["awards", "certifications", "publications"] },
			{ kind: "field", name: "date", sectionTypes: ["awards", "certifications", "publications"] },
			{ kind: "field", name: "name", sectionTypes: ["projects"] },
			{ kind: "field", name: "period", sectionTypes: ["projects"] },
			{ kind: "link", sectionTypes: ITEM_HEADER_ROW_SECTION_TYPES },
		],
	},
} as const satisfies TemplateSemanticPrimitivePart;

const INLINE_ITEM_HEADER_SECTION_TYPES = ["experience", "education", "volunteer"] as const;

/**
 * The three slots of the single-line item header ("Jabatan (Lokasi) | Perusahaan ... Periode") used by templates with
 * the `inlineItemHeader` feature, so a stylesheet can address each part.
 */
export const inlineItemHeaderParts = [
	{
		name: "inline-item-header-leading",
		key: "inline-item-header-leading",
		owner: { kind: "item-header", key: "item-header", sectionTypes: INLINE_ITEM_HEADER_SECTION_TYPES },
		binding: { type: "primitive", primitive: "View", source: "existing" },
		route: {
			parent: "owner",
			at: "start",
			take: [
				{ kind: "field", name: "position", sectionTypes: ["experience", "volunteer"] },
				{ kind: "field", name: "location", sectionTypes: ["experience", "volunteer"] },
				{ kind: "field", name: "area", sectionTypes: ["education"] },
				{ kind: "field", name: "degree", sectionTypes: ["education"] },
			],
		},
	},
	{
		name: "inline-item-header-middle",
		key: "inline-item-header-middle",
		owner: { kind: "item-header", key: "item-header", sectionTypes: INLINE_ITEM_HEADER_SECTION_TYPES },
		binding: { type: "primitive", primitive: "View", source: "existing" },
		route: {
			parent: "owner",
			at: "start",
			take: [
				{ kind: "field", name: "company" },
				{ kind: "field", name: "school" },
				{ kind: "field", name: "organization" },
				{ kind: "link" },
			],
		},
	},
	{
		name: "inline-item-header-trailing",
		key: "inline-item-header-trailing",
		owner: { kind: "item-header", key: "item-header", sectionTypes: INLINE_ITEM_HEADER_SECTION_TYPES },
		binding: { type: "primitive", primitive: "View", source: "existing" },
		route: { parent: "owner", at: "start", take: [{ kind: "field", name: "period" }] },
	},
] as const satisfies readonly TemplateSemanticPrimitivePart[];

/**
 * Inline item headers that print "Position | Company, Location": the same three parts with the location moved from
 * the leading part into the middle one, after the title.
 */
export const inlineItemHeaderLocationAfterTitleParts = [
	{
		...inlineItemHeaderParts[0],
		route: {
			...inlineItemHeaderParts[0].route,
			take: [
				{ kind: "field", name: "position", sectionTypes: ["experience", "volunteer"] },
				{ kind: "field", name: "area", sectionTypes: ["education"] },
				{ kind: "field", name: "degree", sectionTypes: ["education"] },
			],
		},
	},
	{
		...inlineItemHeaderParts[1],
		route: {
			...inlineItemHeaderParts[1].route,
			take: [
				{ kind: "field", name: "company" },
				{ kind: "field", name: "school" },
				{ kind: "field", name: "organization" },
				{ kind: "link" },
				{ kind: "field", name: "location", sectionTypes: ["experience", "volunteer"] },
			],
		},
	},
	inlineItemHeaderParts[2],
] as const satisfies readonly TemplateSemanticPrimitivePart[];

/** Inline item headers that print "Company – Position": the middle part routed before the leading one. */
export const inlineItemHeaderTitleFirstParts = [
	inlineItemHeaderParts[1],
	inlineItemHeaderParts[0],
	inlineItemHeaderParts[2],
] as const satisfies readonly TemplateSemanticPrimitivePart[];
