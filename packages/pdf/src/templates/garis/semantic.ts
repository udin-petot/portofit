import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import { itemHeaderRowPart, oneColumnManifest } from "../../semantic/shared-parts";

export const garisSemanticManifest = oneColumnManifest("garis", [itemHeaderRowPart]) satisfies TemplateSemanticManifest;
