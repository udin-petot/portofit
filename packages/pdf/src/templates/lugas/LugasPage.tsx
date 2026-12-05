import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleContext, TemplateStyleSlots } from "../shared/types";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { StyleSheet, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import {
	CustomFieldContactItem,
	EmailContactItem,
	LocationContactItem,
	PhoneContactItem,
	WebsiteContactItem,
} from "../shared/contact-item";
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

type LugasStyles = Omit<TemplateStyleSlots, "page"> & {
	page: Style;
	sections: Style;
	header: Style;
	headerTop: Style;
	headerName: Style;
	headerBody: Style;
	headerMeta: Style;
	headerHeadline: Style;
	headerContactList: Style;
	headerAside: Style;
	contactItem: Style;
	contactText: Style;
	picture: Style;
};

const lugasFeatures = { splitItemHeaderPositionFirst: true, skillRow: "table" } satisfies TemplateFeatures;

/**
 * Lugas is the developer resume: a large name on the left, the headline and contacts in a narrow column beside the
 * summary, accent section titles over an accent rule, the position in bold over the company in grey, and skills as a
 * label and value table.
 */
export const LugasPage = (props: TemplatePageProps) => {
	const { colors, styles } = useLugasTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={lugasFeatures}
			headerSections={["summary"]}
			header={(summary) => <Header styles={styles} aside={summary} />}
		/>
	);
};

const Header = ({ styles, aside }: { styles: LugasStyles; aside: ReactNode }) => {
	const { basics, picture } = useRender();

	return (
		<SemanticHeaderView style={styles.header}>
			<View style={styles.headerTop}>
				<Heading style={styles.headerName}>{basics.name}</Heading>
				{hasTemplatePicture(picture) && <SemanticHeaderPicture src={picture.url} style={styles.picture} />}
			</View>
			<View style={styles.headerBody}>
				<View style={styles.headerMeta}>
					{basics.headline && <Text style={styles.headerHeadline}>{basics.headline}</Text>}
					<SemanticContactListView style={styles.headerContactList}>
						<LocationContactItem location={basics.location} style={styles.contactItem} textStyle={styles.contactText} />
						<WebsiteContactItem website={basics.website} style={styles.contactItem} textStyle={styles.contactText} />
						<EmailContactItem email={basics.email} style={styles.contactItem} textStyle={styles.contactText} />
						<PhoneContactItem phone={basics.phone} style={styles.contactItem} textStyle={styles.contactText} />
						{basics.customFields.map((field) => (
							<CustomFieldContactItem
								key={field.id}
								field={field}
								style={styles.contactItem}
								textStyle={styles.contactText}
							/>
						))}
					</SemanticContactListView>
				</View>
				<View style={styles.headerAside}>{aside}</View>
			</View>
		</SemanticHeaderView>
	);
};

const useLugasTemplate = (): { colors: TemplateColorRoles; styles: LugasStyles } => {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const headingWeight = metadata.typography.heading.fontWeights.at(-1) ?? "700";
		const bodySize = metadata.typography.body.fontSize;
		const headingSize = metadata.typography.heading.fontSize;
		const muted = "rgba(82, 82, 82, 1)";

		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				paddingHorizontal: Math.max(metrics.page.paddingHorizontal, 44),
				paddingVertical: Math.max(metrics.page.paddingVertical, 36),
				rowGap: metrics.sectionGap,
			},
			header: {
				rowGap: metrics.gapY(0.6),
			},
			headerTop: {
				flexDirection: r.row,
				justifyContent: "space-between",
				alignItems: "center",
				columnGap: metrics.gapX(1),
			},
			headerName: {
				color: foreground,
				fontSize: headingSize * 1.9,
				fontWeight: headingWeight,
				lineHeight: 1.1,
				flexShrink: 1,
			},
			headerBody: {
				flexDirection: r.row,
				columnGap: bodySize * 2,
			},
			headerMeta: {
				width: "30%",
				flexShrink: 0,
				rowGap: metrics.gapY(0.3),
			},
			headerHeadline: {
				color: foreground,
				fontSize: bodySize,
				fontWeight: base.bold.fontWeight,
			},
			headerContactList: {
				flexDirection: "column",
				rowGap: metrics.gapY(0.1),
			},
			headerAside: {
				flex: 1,
			},
			contactItem: {
				flexDirection: r.row,
				alignItems: "center",
			},
			contactText: {
				color: foreground,
				fontSize: bodySize * 0.95,
			},
			picture: {
				...base.picture,
			},
			section: {
				rowGap: metrics.gapY(0.4),
			},
			sectionItems: {
				rowGap: metrics.itemGapY * 0.7,
			},
			item: {
				rowGap: metrics.gapY(0.15),
			},
			itemSubtitle: {
				color: muted,
				fontWeight: base.bold.fontWeight,
			},
			richListItemRow: {
				...base.richListItemRow,
				marginTop: metrics.gapY(0.05),
				marginBottom: metrics.gapY(0.05),
			},
			richListItemMarker: {
				...base.richListItemMarker,
				width: bodySize * 2.6,
				textAlign: "center",
			},
			splitRow: {
				...base.splitRow,
				alignItems: "baseline",
			},
			alignEnd: {
				...r.alignEnd,
				color: muted,
				textAlign: r.rtl ? "left" : "right",
			},
			sections: {
				flexDirection: "column",
			},
		});

		const sectionHeading = {
			color: primary,
			fontSize: headingSize,
			fontWeight: headingWeight,
			borderBottomWidth: 1.25,
			borderBottomColor: primary,
			paddingBottom: metrics.gapY(0.35),
		} satisfies Style;

		return {
			colors: { foreground, background, primary },
			styles: {
				...styles,
				// The summary sits beside the contacts in the header, where its title is left out.
				sectionHeading: (context: TemplateStyleContext) =>
					context.placement === "sidebar" ? { display: "none" } : sectionHeading,
				icon: { display: "none" },
				sectionHeadingIcon: { display: "none" },
			} satisfies LugasStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
