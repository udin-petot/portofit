import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { BarContactHeaderStyles } from "../shared/one-column-page";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { StyleSheet } from "#react-pdf-renderer";
import { BarContactHeader, OneColumnPage } from "../shared/one-column-page";
import { useTemplateBase } from "../shared/template-base";

type GarisStyles = Omit<TemplateStyleSlots, "page"> & BarContactHeaderStyles & { page: Style; sections: Style };

const garisFeatures = { splitItemHeaderPositionFirst: true, skillRow: "colon" } satisfies TemplateFeatures;

/**
 * Garis is the clean resume of teachers and IT graduates: the name in bold on the left over one line of contacts split
 * by bars, small capital section titles over a thin grey line, and the position in bold over the organisation in grey.
 */
export const GarisPage = (props: TemplatePageProps) => {
	const { colors, styles } = useGarisTemplate();

	return (
		<OneColumnPage
			{...props}
			styles={styles}
			colors={colors}
			features={garisFeatures}
			header={<BarContactHeader styles={styles} />}
		/>
	);
};

const useGarisTemplate = (): { colors: TemplateColorRoles; styles: GarisStyles } => {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const headingWeight = metadata.typography.heading.fontWeights.at(-1) ?? "700";
		const bodySize = metadata.typography.body.fontSize;
		const headingSize = metadata.typography.heading.fontSize;
		const rule = "rgba(0, 0, 0, 0.3)";
		const muted = "rgba(82, 82, 82, 1)";

		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				paddingHorizontal: Math.max(metrics.page.paddingHorizontal, 40),
				paddingVertical: Math.max(metrics.page.paddingVertical, 32),
				rowGap: metrics.sectionGap,
			},
			header: {
				alignItems: r.rtl ? "flex-end" : "flex-start",
				rowGap: metrics.gapY(0.2),
			},
			headerName: {
				color: foreground,
				fontSize: headingSize * 1.7,
				fontWeight: headingWeight,
				lineHeight: 1.1,
			},
			headerHeadline: {
				color: foreground,
				fontSize: bodySize * 1.05,
			},
			headerContactList: {
				flexDirection: r.row,
				flexWrap: "wrap",
				columnGap: bodySize * 0.6,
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
				rowGap: metrics.gapY(0.4),
			},
			sectionHeading: {
				color: foreground,
				fontSize: bodySize * 1.05,
				fontWeight: headingWeight,
				textTransform: "uppercase",
				borderBottomWidth: 0.75,
				borderBottomColor: rule,
				paddingBottom: metrics.gapY(0.35),
			},
			sectionItems: {
				rowGap: metrics.itemGapY * 0.6,
			},
			item: {
				rowGap: metrics.gapY(0.1),
			},
			itemSubtitle: {
				color: muted,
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

		return {
			colors: { foreground, background, primary },
			styles: { ...styles, icon: { display: "none" }, sectionHeadingIcon: { display: "none" } } satisfies GarisStyles,
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
};
