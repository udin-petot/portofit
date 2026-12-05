import type { MessageDescriptor } from "@lingui/core";
import type { Template } from "@reactive-resume/schema/templates";
import { msg } from "@lingui/core/macro";

export type TemplateStyle =
	| "editorial"
	| "swiss"
	| "studio"
	| "compact"
	| "technical"
	| "academic"
	| "humanist"
	| "timeline"
	| "banner";

export type TemplateMetadata = {
	name: string;
	description: MessageDescriptor;
	imageUrl: string;
	tags: string[];
	style?: TemplateStyle;
};

export const templates = {
	formal: {
		name: "Formal",
		description: msg`The plain Indonesian ATS resume: name in capitals at the centre, contacts split by bars, a black rule under each section, "Position | Company" with dates on the right and skills as "Category: items".`,
		imageUrl: "/templates/webp/formal.webp",
		tags: ["One column", "ATS friendly", "Indonesian format", "No icons", "Job portal", "Fresh graduate"],
		style: "editorial",
	},
	klasik: {
		name: "Klasik",
		description: msg`A large centred name over small bold contacts, underlined section titles and a grey rule closing every section. Company and position sit on two lines with bold dates on the right.`,
		imageUrl: "/templates/webp/klasik.webp",
		tags: ["One column", "ATS friendly", "Indonesian format", "Classic", "Experienced", "Large company"],
		style: "editorial",
	},
	tegas: {
		name: "Tegas",
		description: msg`A heavy round sans with the name in capitals, capital section titles over a full rule and "Institution – role" on one line with the bold year on the right. Suits fresh graduates and IT roles.`,
		imageUrl: "/templates/webp/tegas.webp",
		tags: ["One column", "ATS friendly", "Indonesian format", "Bold", "Fresh graduate", "IT"],
		style: "compact",
	},
	lugas: {
		name: "Lugas",
		description: msg`A large name on the left with the headline and contacts beside the summary, accent section titles over an accent rule, the position over the company in grey and skills as a label and value table.`,
		imageUrl: "/templates/webp/lugas.webp",
		tags: ["One column", "ATS friendly", "Indonesian format", "Accent color", "Developer", "IT"],
		style: "technical",
	},
	garis: {
		name: "Garis",
		description: msg`The name in bold over one line of contacts split by bars, small capital section titles over a thin grey line, and the position in bold over the organisation in grey. Suits teachers and graduates.`,
		imageUrl: "/templates/webp/garis.webp",
		tags: ["One column", "ATS friendly", "Indonesian format", "Minimal", "Teacher", "Fresh graduate"],
		style: "editorial",
	},
	potret: {
		name: "Potret",
		description: msg`A square photo beside the name, contacts with icons, widely spaced section titles over a rule and justified paragraphs. For marketing, sales and service roles where a photo is expected.`,
		imageUrl: "/templates/webp/potret.webp",
		tags: ["One column", "ATS friendly", "Photo", "Indonesian format", "Marketing", "Sales"],
		style: "editorial",
	},
	swiss: {
		name: "Swiss",
		description: msg`One column with a strict grid, right-aligned dates and no icons. A calm, modern choice for most industries, from operations to consulting.`,
		imageUrl: "/templates/webp/swiss.webp",
		tags: ["One column", "ATS friendly", "Modern", "Grid", "Business", "Consulting"],
		style: "swiss",
	},
	compact: {
		name: "Compact",
		description: msg`One column with compact spacing and standard headings. Built for early-career applicants applying through job portals and applicant tracking systems.`,
		imageUrl: "/templates/webp/compact.webp",
		tags: ["One column", "ATS friendly", "Compact", "Early career", "Job portal"],
		style: "compact",
	},
	timeline: {
		name: "Timeline",
		description: msg`One column with every section on an accent rail: a thin line and a dot per entry. Dates stay right-aligned and the text order stays ATS-safe.`,
		imageUrl: "/templates/webp/timeline.webp",
		tags: ["One column", "ATS friendly", "Timeline", "Modern", "Early career", "Job portal"],
		style: "timeline",
	},
	banner: {
		name: "Banner",
		description: msg`A full-width band in your accent color carries the name and contact, and the body below stays one plain column. Bold first impression without giving up ATS parsing.`,
		imageUrl: "/templates/webp/banner.webp",
		tags: ["One column", "ATS friendly", "Color band", "Bold", "Marketing", "Early career"],
		style: "banner",
	},
	technical: {
		name: "Technical",
		description: msg`A dense single column with colored section labels and a double rule under the header. Built for software, data and engineering resumes that scan fast.`,
		imageUrl: "/templates/webp/technical.webp",
		tags: ["One column", "ATS friendly", "Dense", "Engineering", "Software", "Data"],
		style: "technical",
	},
	academic: {
		name: "Academic",
		description: msg`Centred header and centred section headings over one generous column, ready for publications and research sections. For scholarships, research assistantships and campus applications.`,
		imageUrl: "/templates/webp/academic.webp",
		tags: ["One column", "ATS friendly", "Centred", "Scholarship", "Research", "Campus"],
		style: "academic",
	},
	humanist: {
		name: "Humanist",
		description: msg`A warm tinted band with the photo on the right, then one calm column with hairline rules. For HR, education, healthcare and social-impact roles.`,
		imageUrl: "/templates/webp/humanist.webp",
		tags: ["One column", "ATS friendly", "Warm", "Photo", "HR", "Education", "Social impact"],
		style: "humanist",
	},
	rapi: {
		name: "Rapi",
		description: msg`Two columns with a narrow right rail behind a hairline and no rules between sections. Contact, skills and languages stay out of the way of the experience.`,
		imageUrl: "/templates/webp/rapi.webp",
		tags: ["Two columns", "Right sidebar", "Minimal", "Skills", "Consulting", "Tech"],
		style: "swiss",
	},
	bersih: {
		name: "Bersih",
		description: msg`One column with a plain rule over every section and right-aligned dates. The calmest, most ATS-safe layout here, built for job portals and large companies.`,
		imageUrl: "/templates/webp/bersih.webp",
		tags: ["One column", "ATS friendly", "Minimal", "Rule", "Job portal", "Large company"],
		style: "editorial",
	},
	studio: {
		name: "Studio",
		description: msg`Two columns with a soft neutral sidebar and a serif name. Visual without the heavy colour blocks, for design, creative and portfolio roles.`,
		imageUrl: "/templates/webp/studio.webp",
		tags: ["Two columns", "Creative", "Designer", "Portfolio", "Serif", "Soft sidebar"],
		style: "studio",
	},
	azurill: {
		name: "Azurill",
		description: msg`Two-column with a bold colored sidebar and skill bars; great for creative or tech roles where visual flair is welcome.`,
		imageUrl: "/templates/webp/azurill.webp",
		tags: ["Two-column", "Creative", "Tech", "Visual flair"],
	},
	bronzor: {
		name: "Bronzor",
		description: msg`Two-column, clean and professional with subtle section dividers; suits corporate, finance, or consulting positions.`,
		imageUrl: "/templates/webp/bronzor.webp",
		tags: ["Two-column", "Clean", "Professional", "Corporate", "Finance", "Consulting"],
	},
	chikorita: {
		name: "Chikorita",
		description: msg`Two-column with a soft header accent and circular profile photo; ideal for marketing, HR, or client-facing roles.`,
		imageUrl: "/templates/webp/chikorita.webp",
		tags: ["Two-column", "Soft accent", "Marketing", "HR", "Client-facing"],
	},
	ditgar: {
		name: "Ditgar",
		description: msg`Two-column with a dark teal sidebar and skills grid; modern feel for technical, data, or product roles.`,
		imageUrl: "/templates/webp/ditgar.webp",
		tags: ["Two-column", "Modern", "Technical", "Data", "Product", "Dark sidebar"],
	},
	ditto: {
		name: "Ditto",
		description: msg`Two-column, minimal and text-dense with no decorative elements; perfect for traditional industries or ATS-heavy applications.`,
		imageUrl: "/templates/webp/ditto.webp",
		tags: ["Two-column", "ATS friendly", "Minimal", "Text-dense", "Traditional", "No decoration"],
	},
	gengar: {
		name: "Gengar",
		description: msg`Two-column with accent colors and clean typography; balanced choice for business analysts or operations roles.`,
		imageUrl: "/templates/webp/gengar.webp",
		tags: ["Two-column", "Accent colors", "Clean typography", "Business analyst", "Operations"],
	},
	glalie: {
		name: "Glalie",
		description: msg`Two-column, minimal with light gray sidebar and subtle icons; professional and understated for legal, finance, or executive roles.`,
		imageUrl: "/templates/webp/glalie.webp",
		tags: ["Two-column", "Minimal", "Professional", "Legal", "Finance", "Executive", "Understated"],
	},
	kakuna: {
		name: "Kakuna",
		description: msg`Single-column with a magenta left border accent; compact and efficient for entry-level or internship applications.`,
		imageUrl: "/templates/webp/kakuna.webp",
		tags: ["Single-column", "ATS friendly", "Compact", "Efficient", "Entry level", "Internship", "Magenta accent"],
	},
	lapras: {
		name: "Lapras",
		description: msg`Single-column; polished and serious for senior or enterprise-level positions.`,
		imageUrl: "/templates/webp/lapras.webp",
		tags: ["Single-column", "ATS friendly", "Polished", "Senior", "Enterprise"],
	},
	leafish: {
		name: "Leafish",
		description: msg`Two-column with a muted color sidebar; earthy and calm, suits sustainability, healthcare, or nonprofit sectors.`,
		imageUrl: "/templates/webp/leafish.webp",
		tags: ["Two-column", "Muted sidebar", "Earthy", "Calm", "Sustainability", "Healthcare", "Nonprofit"],
	},
	meowth: {
		name: "Meowth",
		description: msg`Single-column with an inline three-column entry header (position · organization · period); compact and ATS-friendly, well-suited for Asian resume conventions (CN/JP/KR).`,
		imageUrl: "/templates/webp/meowth.webp",
		tags: ["Single-column", "ATS friendly", "Inline header", "Compact", "Asian style", "CN/JP/KR"],
	},
	onyx: {
		name: "Onyx",
		description: msg`Single-column with a sidebar and clean grid layout; versatile for any professional role.`,
		imageUrl: "/templates/webp/onyx.webp",
		tags: ["Single-column", "ATS friendly", "Sidebar", "Grid layout", "Versatile", "Professional"],
	},
	persian: {
		name: "Persian",
		description: msg`Single-column Wall Street style with a centered header and ruled section headings.`,
		imageUrl: "/templates/webp/persian.webp",
		tags: ["Single-column", "ATS friendly", "Finance", "Consulting", "Traditional"],
	},
	pikachu: {
		name: "Pikachu",
		description: msg`Two-column with a left margin color; simple and approachable for creative, editorial, or junior roles.`,
		imageUrl: "/templates/webp/pikachu.webp",
		tags: ["Two-column", "Simple", "Creative", "Editorial", "Junior", "Accent colors"],
	},
	porygon: {
		name: "Porygon",
		description: msg`Single-column ruled form inspired by the Japanese rirekisho: a bordered header of field cells and every section as a table with a solid title bar; dense and fast to scan for engineering, operations, or administrative roles.`,
		imageUrl: "/templates/webp/porygon.webp",
		tags: [
			"Single-column",
			"ATS friendly",
			"Ruled grid",
			"Dense",
			"Structured",
			"Engineering",
			"Operations",
			"Administration",
			"Asian style",
		],
	},
	rhyhorn: {
		name: "Rhyhorn",
		description: msg`Single-column with a minimal top header and lots of whitespace; clean and modern for designers or content creators.`,
		imageUrl: "/templates/webp/rhyhorn.webp",
		tags: ["Single-column", "ATS friendly", "Minimal", "Clean", "Modern", "Designer", "Content creator", "Whitespace"],
	},
	scizor: {
		name: "Scizor",
		description: msg`Single-column with uppercase section headings and a primary-color top rule on every page; polished for executive, consulting, or startup resumes.`,
		imageUrl: "/templates/webp/scizor.webp",
		tags: ["Single-column", "ATS friendly", "Uppercase headings", "Executive", "Consulting", "Startup"],
	},
	smeargle: {
		name: "Smeargle",
		description: msg`Single-column set like a magazine feature: a large display name under an uppercase kicker and the summary as a larger standfirst; refined for writers, designers, and communications roles.`,
		imageUrl: "/templates/webp/smeargle.webp",
		tags: ["Single-column", "ATS friendly", "Editorial", "Magazine", "Serif", "Writer", "Designer", "Communications"],
	},
} as const satisfies Record<Template, TemplateMetadata>;
