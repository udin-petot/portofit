import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { BarContactHeaderStyles } from "../shared/one-column-page";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { StyleSheet } from "#react-pdf-renderer";
import { BarContactHeader, OneColumnPage } from "../shared/one-column-page";
import { useTemplateBase } from "../shared/template-base";

type TegasStyles = Omit<TemplateStyleSlots, "page"> & BarContactHeaderStyles & { page: Style; sections: Style };

const tegasFeatures = {
	inlineItemHeader: true,
	inlineItemHeaderTitleFirst: true,
} satisfies TemplateFeatures;

/**
 * Tegas sets a fresh graduate's resume in a round sans: the name in heavy capitals at the centre, capital section
 * titles over a full rule, "Institusi – peran" on one line with the bold year on the right, and tight bullets.
 */
export const TegasPage = (props: TemplatePageProps) => {
	const { colors, styles } = useTegasTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={tegasFeatures}
			header={<BarContactHeader styles={styles} />}
		/>
	);
};

const useTegasTemplate = (): { colors: TemplateColorRoles; styles: TegasStyles } => {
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
				alignItems: "center",
				rowGap: metrics.gapY(0.2),
			},
			headerName: {
				color: foreground,
				fontSize: headingSize * 1.45,
				fontWeight: headingWeight,
				lineHeight: 1.1,
				textAlign: "center",
				textTransform: "uppercase",
			},
			headerHeadline: {
				color: foreground,
				fontSize: bodySize * 1.05,
				textAlign: "center",
			},
			headerContactList: {
				flexDirection: r.row,
				flexWrap: "wrap",
				justifyContent: "center",
				columnGap: metrics.gapX(1),
				rowGap: metrics.gapY(0.1),
			},
			contactItem: {
				flexDirection: r.row,
				alignItems: "center",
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
				fontSize: headingSize * 0.8,
				fontWeight: headingWeight,
				textTransform: "uppercase",
				borderBottomWidth: 1,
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
				columnGap: bodySize * 0.3,
			},

			inlineItemHeaderLeading: {
				flex: 1,
			},
			inlineItemHeaderMiddle: {
				flexShrink: 1,
			},
			inlineItemHeaderTrailing: {
				flexShrink: 0,
				paddingLeft: metrics.gapX(0.5),
				textAlign: r.rtl ? "left" : "right",
			},
			richListItemRow: {
				...base.richListItemRow,
				marginTop: metrics.gapY(0.05),
				marginBottom: metrics.gapY(0.05),
			},
			richListItemMarker: {
				...base.richListItemMarker,
				width: bodySize * 1.8,
				textAlign: "center",
			},
			splitRow: {
				...base.splitRow,
				alignItems: "baseline",
			},
			alignEnd: {
				...r.alignEnd,
				fontWeight: base.bold.fontWeight,
				textAlign: r.rtl ? "left" : "right",
			},
			sections: {
				flexDirection: "column",
			},
		});

		return {
			colors: { foreground, background, primary },
			styles: { ...styles, icon: { display: "none" }, sectionHeadingIcon: { display: "none" } } satisfies TegasStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
