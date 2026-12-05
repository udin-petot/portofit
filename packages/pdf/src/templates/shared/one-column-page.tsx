import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "./types";
import type { ReactNode } from "react";
import { Page } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import {
	CustomFieldContactItem,
	EmailContactItem,
	LocationContactItem,
	PhoneContactItem,
	WebsiteContactItem,
} from "./contact-item";
import { TemplateProvider } from "./context";
import { filterSections } from "./filtering";
import { getTemplateMetrics } from "./metrics";
import { hasTemplatePicture } from "./picture";
import {
	Heading,
	SemanticContactListView,
	SemanticHeaderPicture,
	SemanticHeaderView,
	SemanticRegionView,
	Text,
} from "./primitives";
import { Section } from "./sections";
import { composeStyles } from "./styles";

type OneColumnPageProps = TemplatePageProps & {
	styles: Omit<TemplateStyleSlots, "page"> & { page: Style; sections: Style };
	colors: TemplateColorRoles;
	features?: TemplateFeatures;
	/** The page header; as a function it receives the `headerSections` rendered, to place them inside the header. */
	header: ReactNode | ((headerSections: ReactNode) => ReactNode);
	/** Sections the header shows beside the contacts (such as the summary) instead of in the body, on pages with a header. */
	headerSections?: readonly string[];
};

/**
 * The page every one-column ATS template shares: its own header, then main and sidebar sections in one reading
 * order. Templates differ only in the header they pass and the styles they set.
 */
export const OneColumnPage = ({
	page,
	pageSize,
	pageMinHeightStyle,
	showHeader,
	pageNumber,
	styles,
	colors,
	features,
	header,
	headerSections = [],
}: OneColumnPageProps) => {
	const data = useRender();
	const pageNodeKey = semanticNodeKeys.page(pageNumber);
	const { style: semanticPageStyle, size: semanticPageSize, ...semanticPageProps } = useResolvedNode(pageNodeKey);
	const metrics = getTemplateMetrics(data.metadata.page);
	const mainSections = useRenderedSectionIds(pageNodeKey, filterSections(page.main, data));
	const sidebarSections = useRenderedSectionIds(pageNodeKey, page.fullWidth ? [] : filterSections(page.sidebar, data));
	const sections = [...mainSections, ...sidebarSections];
	const asideSections =
		showHeader && typeof header === "function" ? sections.filter((id) => headerSections.includes(id)) : [];
	const bodySections = sections.filter((id) => !asideSections.includes(id));
	const aside = asideSections.map((section) => <Section key={section} section={section} placement="sidebar" />);

	return (
		<Page
			{...semanticPageProps}
			size={semanticPageSize ?? pageSize}
			style={composeStyles(styles.page, pageMinHeightStyle, semanticPageStyle)}
		>
			<TemplateProvider pageNodeKey={pageNodeKey} styles={styles} colors={colors} {...(features ? { features } : {})}>
				{showHeader && (typeof header === "function" ? header(aside) : header)}

				<SemanticRegionView region="main" style={composeStyles(styles.sections, { rowGap: metrics.sectionGap })}>
					{bodySections.map((section) => (
						<Section key={section} section={section} placement="main" />
					))}
				</SemanticRegionView>
			</TemplateProvider>
		</Page>
	);
};

/** The " | " printed between contact items on templates that set them on one line. */
export const pipeSeparator = (style: Style) => (key: string) => (
	<Text key={key} bindSemanticNode={false} style={style}>
		|
	</Text>
);

export type BarContactHeaderStyles = {
	header: Style;
	headerName: Style;
	headerHeadline: Style;
	headerContactList: Style;
	contactItem: Style;
	contactText: Style;
	contactSeparator: Style;
	picture: Style;
};

/** The header of the plain Indonesian ATS resume: photo if any, name, headline, contacts split by bars; styles set the alignment. */
export const BarContactHeader = ({ styles }: { styles: BarContactHeaderStyles }) => {
	const { basics, picture } = useRender();

	return (
		<SemanticHeaderView style={styles.header}>
			{hasTemplatePicture(picture) && <SemanticHeaderPicture src={picture.url} style={styles.picture} />}
			<Heading style={styles.headerName}>{basics.name}</Heading>
			{basics.headline && <Text style={styles.headerHeadline}>{basics.headline}</Text>}
			<SemanticContactListView style={styles.headerContactList} separator={pipeSeparator(styles.contactSeparator)}>
				<LocationContactItem location={basics.location} style={styles.contactItem} textStyle={styles.contactText} />
				<PhoneContactItem phone={basics.phone} style={styles.contactItem} textStyle={styles.contactText} />
				<EmailContactItem email={basics.email} style={styles.contactItem} textStyle={styles.contactText} />
				<WebsiteContactItem website={basics.website} style={styles.contactItem} textStyle={styles.contactText} />
				{basics.customFields.map((field) => (
					<CustomFieldContactItem
						key={field.id}
						field={field}
						style={styles.contactItem}
						textStyle={styles.contactText}
					/>
				))}
			</SemanticContactListView>
		</SemanticHeaderView>
	);
};
