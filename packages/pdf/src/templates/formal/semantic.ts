import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import {
	inlineItemHeaderLocationAfterTitleParts,
	itemHeaderRowPart,
	oneColumnManifest,
} from "../../semantic/shared-parts";

export const formalSemanticManifest = oneColumnManifest("formal", [
	itemHeaderRowPart,
	...inlineItemHeaderLocationAfterTitleParts,
]) satisfies TemplateSemanticManifest;
