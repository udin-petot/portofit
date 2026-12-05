import type { PhosphorIcon } from "../../forme/icons";
import type { StyleInput, TemplatePlacement } from "./styles";
import type { CustomSection as SchemaCustomSection } from "@reactive-resume/schema/resume/data";
import type { ComponentProps } from "react";

export type TemplateColorRoles = {
	foreground: string;
	background: string;
	primary: string;
	sidebarForeground?: string | undefined;
	sidebarBackground?: string | undefined;
};

export type TemplateStyleContext = {
	placement: TemplatePlacement;
	colors: TemplateColorRoles;
};

export type TemplateStyleSlot = StyleInput | ((context: TemplateStyleContext) => StyleInput);

export type TemplateIconProps = Omit<ComponentProps<typeof PhosphorIcon>, "name">;

export type TemplateIconSlot =
	| Partial<TemplateIconProps>
	| ((context: TemplateStyleContext) => Partial<TemplateIconProps>);

export type TemplateFeatures = {
	sectionTimeline?: boolean;
	inlineItemHeader?: boolean;
	/** On inline item headers, print the location after the company ("Company, Location") instead of after the position. */
	inlineItemHeaderLocationAfterTitle?: boolean;
	/** On inline item headers, print the title first and the position after a dash ("Company – Position"). Pair with a manifest that routes the middle part first. */
	inlineItemHeaderTitleFirst?: boolean;
	/**
	 * On split item headers, put the position (or study area) in bold on the first line with the dates, and the company
	 * (or school) with its location on a second, quieter line styled by `itemSubtitle`.
	 */
	splitItemHeaderPositionFirst?: boolean;
	stackSidebarItemHeader?: boolean;
	skillLevelAfterName?: boolean;
	/**
	 * One line per skill, the way Indonesian ATS resumes list them: "colon" prints "Name: keywords", "table" a fixed
	 * label column with the keywords beside it. Proficiency and level stay hidden in these rows.
	 */
	skillRow?: "colon" | "table";
};

export type SectionTimelineStyleSlots = {
	items?: TemplateStyleSlot;
	line?: TemplateStyleSlot;
	item?: TemplateStyleSlot;
	marker?: TemplateStyleSlot;
	dot?: TemplateStyleSlot;
	content?: TemplateStyleSlot;
};

export type TemplateFeatureStyleSlots = {
	sectionTimeline?: SectionTimelineStyleSlots;
};

export type TemplateStyleSlots = {
	page?: TemplateStyleSlot;
	text?: TemplateStyleSlot;
	heading?: TemplateStyleSlot;
	div?: TemplateStyleSlot;
	inline?: TemplateStyleSlot;
	link?: TemplateStyleSlot;
	small?: TemplateStyleSlot;
	bold?: TemplateStyleSlot;
	richParagraph?: TemplateStyleSlot;
	richListItemRow?: TemplateStyleSlot;
	richListItemMarker?: TemplateStyleSlot;
	richListItemContent?: TemplateStyleSlot;
	splitRow?: TemplateStyleSlot;
	alignEnd?: TemplateStyleSlot;
	/** Text style of the date and location runs set on the right of split rows, e.g. bold dates. */
	alignEndText?: TemplateStyleSlot;
	/** The company or school line under the position on templates with `splitItemHeaderPositionFirst`. */
	itemSubtitle?: TemplateStyleSlot;
	inlineItemHeader?: TemplateStyleSlot;
	inlineItemHeaderLeading?: TemplateStyleSlot;
	/** Text style of the leading run (position or area), e.g. bold on templates that set the whole line bold. */
	inlineItemHeaderLeadingText?: TemplateStyleSlot;
	inlineItemHeaderMiddle?: TemplateStyleSlot;
	inlineItemHeaderTrailing?: TemplateStyleSlot;
	sectionItemHeader?: TemplateStyleSlot;
	section?: TemplateStyleSlot;
	sectionHeading?: TemplateStyleSlot;
	sectionHeadingContainer?: TemplateStyleSlot;
	sectionHeadingIcon?: TemplateIconSlot;
	sectionItems?: TemplateStyleSlot;
	item?: TemplateStyleSlot;
	levelContainer?: TemplateStyleSlot;
	levelItem?: TemplateStyleSlot;
	levelItemActive?: TemplateStyleSlot;
	levelItemInactive?: TemplateStyleSlot;
	icon?: TemplateIconSlot;
};

export type ItemSection<T> = {
	title: string;
	columns: number;
	hidden: boolean;
	items: T[];
};

export type CustomItemSection<T> = Omit<SchemaCustomSection, "items"> & ItemSection<T>;
