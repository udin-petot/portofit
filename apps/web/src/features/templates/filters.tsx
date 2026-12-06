import type { Template } from "@reactive-resume/schema/templates";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { templateLayouts } from "@reactive-resume/schema/templates";

/**
 * Filtering templates by layout. The editor's Design panel and the public gallery offer the same chips, so a visitor
 * meets the choice they will have later in the editor.
 */
export type TemplateFilter = "all" | "one" | "two" | "ats";

export const matchesTemplateFilter = (id: Template, filter: TemplateFilter) => {
	const layout = templateLayouts[id];
	if (filter === "one") return layout.columns === 1;
	if (filter === "two") return layout.columns === 2;
	if (filter === "ats") return layout.atsSafe;
	return true;
};

/** "One column · ATS-safe": the layout line under a template's name. */
export const templateLayoutTags = (id: Template) => {
	const layout = templateLayouts[id];
	return [layout.columns === 1 ? t`One column` : t`Two columns`, layout.atsSafe ? t`ATS-safe` : null]
		.filter(Boolean)
		.join(" · ");
};

type TemplateFilterChipsProps = {
	value: TemplateFilter;
	onValueChange: (value: TemplateFilter) => void;
	shown: number;
	total: number;
};

export function TemplateFilterChips({ value, onValueChange, shown, total }: TemplateFilterChipsProps) {
	const filters: { id: TemplateFilter; label: string }[] = [
		{ id: "all", label: t`All` },
		{ id: "one", label: t`One column` },
		{ id: "two", label: t`Two columns` },
		{ id: "ats", label: t`ATS-safe` },
	];

	return (
		<RadioGroup
			aria-label={t`Show templates`}
			value={value}
			onValueChange={(next) => onValueChange(next as TemplateFilter)}
			className="flex flex-wrap items-center gap-1.5"
		>
			{filters.map((option) => (
				<Radio.Root
					key={option.id}
					value={option.id}
					className="flex h-7 cursor-pointer items-center rounded-full border border-line-2 px-3 text-[13px] text-ink-2 transition-colors duration-quick hover:bg-hover data-checked:border-accent data-checked:bg-accent-soft data-checked:font-medium data-checked:text-accent-text"
				>
					{option.label}
				</Radio.Root>
			))}
			<span className="ms-auto text-xs text-ink-3">
				<Trans>
					{shown} of {total} shown
				</Trans>
			</span>
		</RadioGroup>
	);
}
