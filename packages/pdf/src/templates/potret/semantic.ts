import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import {
	inlineItemHeaderLocationAfterTitleParts,
	itemHeaderRowPart,
	oneColumnManifest,
} from "../../semantic/shared-parts";

export const potretSemanticManifest = oneColumnManifest("potret", [
	itemHeaderRowPart,
	...inlineItemHeaderLocationAfterTitleParts,
]) satisfies TemplateSemanticManifest;
