import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { BarContactHeaderStyles } from "../shared/one-column-page";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { StyleSheet } from "#react-pdf-renderer";
import { BarContactHeader, OneColumnPage } from "../shared/one-column-page";
import { useTemplateBase } from "../shared/template-base";

type KlasikStyles = Omit<TemplateStyleSlots, "page"> & BarContactHeaderStyles & { page: Style; sections: Style };

const klasikFeatures = { skillRow: "colon" } satisfies TemplateFeatures;

/**
 * Klasik is the long-standing Indonesian resume: a large name in capitals at the centre over small bold contact
 * details, underlined section titles, a grey rule closing every section, company and position on two lines with bold
 * dates on the right, and grey bullet points.
 */
export const KlasikPage = (props: TemplatePageProps) => {
	const { colors, styles } = useKlasikTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={klasikFeatures}
			header={<BarContactHeader styles={styles} />}
		/>
	);
};

const useKlasikTemplate = (): { colors: TemplateColorRoles; styles: KlasikStyles } => {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const headingWeight = metadata.typography.heading.fontWeights.at(-1) ?? "700";
		const bodySize = metadata.typography.body.fontSize;
		const headingSize = metadata.typography.heading.fontSize;
		const rule = "rgba(0, 0, 0, 0.35)";
		const muted = "rgba(68, 68, 68, 1)";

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
				rowGap: metrics.gapY(0.25),
				borderBottomWidth: 1,
				borderBottomColor: rule,
				paddingBottom: metrics.gapY(0.6),
			},
			headerName: {
				color: foreground,
				fontSize: headingSize * 1.75,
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
				fontSize: bodySize * 0.9,
				fontWeight: base.bold.fontWeight,
			},
			contactSeparator: {
				color: foreground,
				fontSize: bodySize * 0.9,
				fontWeight: base.bold.fontWeight,
			},
			picture: {
				...base.picture,
			},
			section: {
				rowGap: metrics.gapY(0.4),
				borderBottomWidth: 1,
				borderBottomColor: rule,
				paddingBottom: metrics.gapY(0.6),
			},
			sectionHeading: {
				color: foreground,
				fontSize: bodySize,
				fontWeight: headingWeight,
				textTransform: "uppercase",
				textDecoration: "underline",
			},
			sectionItems: {
				rowGap: metrics.itemGapY * 0.7,
			},
			item: {
				rowGap: metrics.gapY(0.15),
			},
			richListItemRow: {
				...base.richListItemRow,
				marginTop: metrics.gapY(0.05),
				marginBottom: metrics.gapY(0.05),
			},
			richListItemMarker: {
				...base.richListItemMarker,
				color: muted,
				width: bodySize * 1.4,
				textAlign: "center",
			},
			richListItemContent: {
				...base.richListItemContent,
				color: muted,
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
			alignEndText: {
				fontWeight: base.bold.fontWeight,
			},
			sections: {
				flexDirection: "column",
			},
		});

		return {
			colors: { foreground, background, primary },
			styles: { ...styles, icon: { display: "none" }, sectionHeadingIcon: { display: "none" } } satisfies KlasikStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
