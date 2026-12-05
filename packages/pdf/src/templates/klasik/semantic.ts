import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import { itemHeaderRowPart, oneColumnManifest } from "../../semantic/shared-parts";

export const klasikSemanticManifest = oneColumnManifest("klasik", [
	itemHeaderRowPart,
]) satisfies TemplateSemanticManifest;
