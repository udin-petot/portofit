import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { BarContactHeaderStyles } from "../shared/one-column-page";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { StyleSheet } from "#react-pdf-renderer";
import { BarContactHeader, OneColumnPage } from "../shared/one-column-page";
import { useTemplateBase } from "../shared/template-base";

type FormalStyles = Omit<TemplateStyleSlots, "page"> & BarContactHeaderStyles & { page: Style; sections: Style };

const formalFeatures = {
	inlineItemHeader: true,
	inlineItemHeaderLocationAfterTitle: true,
	skillRow: "colon",
} satisfies TemplateFeatures;

/**
 * Formal is the plain Indonesian ATS resume: the name in capitals at the centre, contact details on one line split by
 * bars, a black rule under every section title, "Jabatan | Perusahaan" with the dates on the right, and skills as
 * "Kategori: isi" lines. No icons, no color.
 */
export const FormalPage = (props: TemplatePageProps) => {
	const { colors, styles } = useFormalTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={formalFeatures}
			header={<BarContactHeader styles={styles} />}
		/>
	);
};

const useFormalTemplate = (): { colors: TemplateColorRoles; styles: FormalStyles } => {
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
				fontSize: headingSize * 0.85,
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
				textAlign: r.rtl ? "left" : "right",
			},
			sections: {
				flexDirection: "column",
			},
		});

		return {
			colors: { foreground, background, primary },
			styles: { ...styles, icon: { display: "none" }, sectionHeadingIcon: { display: "none" } } satisfies FormalStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
