import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { BarContactHeaderStyles } from "../shared/one-column-page";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleContext, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { StyleSheet } from "#react-pdf-renderer";
import { View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import {
	CustomFieldContactItem,
	EmailContactItem,
	LocationContactItem,
	PhoneContactItem,
	WebsiteContactItem,
} from "../shared/contact-item";
import { TemplatePlacementProvider } from "../shared/context";
import { OneColumnPage } from "../shared/one-column-page";
import { hasTemplatePicture } from "../shared/picture";
import {
	Heading,
	SemanticContactListView,
	SemanticHeaderPicture,
	SemanticHeaderView,
	Text,
} from "../shared/primitives";
import { useTemplateBase } from "../shared/template-base";

type PotretStyles = Omit<TemplateStyleSlots, "page"> &
	BarContactHeaderStyles & { page: Style; sections: Style; headerMain: Style };

const potretFeatures = {
	inlineItemHeader: true,
	inlineItemHeaderLocationAfterTitle: true,
} satisfies TemplateFeatures;

/**
 * Potret is the marketing resume with a photo: the name in capitals on the left over contacts with icons, a square
 * photo on the right, widely spaced capital section titles over a rule, justified paragraphs and the position line in
 * bold.
 */
export const PotretPage = (props: TemplatePageProps) => {
	const { colors, styles } = usePotretTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={potretFeatures}
			header={<Header styles={styles} />}
		/>
	);
};

const Header = ({ styles }: { styles: PotretStyles }) => {
	const { basics, picture } = useRender();

	return (
		<SemanticHeaderView style={styles.header}>
			<View style={styles.headerMain}>
				<Heading style={styles.headerName}>{basics.name}</Heading>
				{basics.headline && <Text style={styles.headerHeadline}>{basics.headline}</Text>}
				{/* Contacts resolve as "sidebar" so only they keep their icons; skill and section icons stay off. */}
				<TemplatePlacementProvider placement="sidebar">
					<SemanticContactListView style={styles.headerContactList}>
						<PhoneContactItem phone={basics.phone} style={styles.contactItem} textStyle={styles.contactText} />
						<EmailContactItem email={basics.email} style={styles.contactItem} textStyle={styles.contactText} />
						<LocationContactItem location={basics.location} style={styles.contactItem} textStyle={styles.contactText} />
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
				</TemplatePlacementProvider>
			</View>
			{hasTemplatePicture(picture) && <SemanticHeaderPicture src={picture.url} style={styles.picture} />}
		</SemanticHeaderView>
	);
};

const usePotretTemplate = (): { colors: TemplateColorRoles; styles: PotretStyles } => {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const headingWeight = metadata.typography.heading.fontWeights.at(-1) ?? "700";
		const bodySize = metadata.typography.body.fontSize;
		const headingSize = metadata.typography.heading.fontSize;

		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				paddingHorizontal: Math.max(metrics.page.paddingHorizontal, 40),
				paddingVertical: Math.max(metrics.page.paddingVertical, 32),
				rowGap: metrics.sectionGap,
			},
			header: {
				flexDirection: r.row,
				alignItems: "flex-start",
				columnGap: metrics.gapX(1),
			},
			headerMain: {
				flex: 1,
				rowGap: metrics.gapY(0.25),
			},
			headerName: {
				color: foreground,
				fontSize: headingSize * 1.6,
				fontWeight: headingWeight,
				lineHeight: 1.1,
				textTransform: "uppercase",
			},
			headerHeadline: {
				color: foreground,
				fontSize: bodySize * 1.05,
			},
			headerContactList: {
				flexDirection: "column",
				rowGap: metrics.gapY(0.15),
			},
			contactItem: {
				flexDirection: r.row,
				alignItems: "center",
				columnGap: bodySize * 0.6,
			},
			contactText: {
				color: foreground,
				fontSize: bodySize,
			},
			contactSeparator: {
				color: foreground,
				fontSize: bodySize,
			},
			picture: {
				...base.picture,
			},
			section: {
				rowGap: metrics.gapY(0.3),
			},
			sectionHeading: {
				color: foreground,
				fontSize: bodySize * 1.05,
				fontWeight: headingWeight,
				textTransform: "uppercase",
				letterSpacing: bodySize * 0.35,
				borderBottomWidth: 0.75,
				borderBottomColor: foreground,
				paddingBottom: 1.5,
			},
			sectionItems: {
				rowGap: metrics.itemGapY * 0.6,
			},
			item: {
				rowGap: metrics.gapY(0.1),
			},
			inlineItemHeader: {
				flexDirection: r.row,
				alignItems: "flex-start",
				columnGap: bodySize * 0.45,
			},
			inlineItemHeaderLeadingText: {
				fontWeight: base.bold.fontWeight,
			},
			inlineItemHeaderLeading: {
				flexShrink: 1,
			},
			inlineItemHeaderMiddle: {
				flex: 1,
				flexDirection: r.row,
				flexWrap: "wrap",
				borderLeftWidth: 1,
				borderLeftColor: foreground,
				paddingLeft: bodySize * 0.45,
			},
			inlineItemHeaderTrailing: {
				flexShrink: 0,
				paddingLeft: metrics.gapX(0.5),
				textAlign: r.rtl ? "left" : "right",
			},
			richParagraph: {
				...base.richParagraph,
				textAlign: "justify",
			},
			richListItemRow: {
				...base.richListItemRow,
				marginTop: metrics.gapY(0.05),
				marginBottom: metrics.gapY(0.05),
			},
			richListItemMarker: {
				...base.richListItemMarker,
				width: bodySize * 1.4,
				textAlign: "center",
			},
			splitRow: {
				...base.splitRow,
				alignItems: "baseline",
			},
			alignEnd: {
				...r.alignEnd,
				textAlign: r.rtl ? "left" : "right",
			},
			sections: {
				flexDirection: "column",
			},
		});

		return {
			colors: { foreground, background, primary },
			styles: {
				...styles,
				icon: (context: TemplateStyleContext) => (context.placement === "sidebar" ? {} : { display: "none" }),
				sectionHeadingIcon: { display: "none" },
			} satisfies PotretStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
