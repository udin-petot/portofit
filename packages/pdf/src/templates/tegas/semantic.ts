import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import { inlineItemHeaderTitleFirstParts, itemHeaderRowPart, oneColumnManifest } from "../../semantic/shared-parts";

export const tegasSemanticManifest = oneColumnManifest("tegas", [
	itemHeaderRowPart,
	...inlineItemHeaderTitleFirstParts,
]) satisfies TemplateSemanticManifest;
