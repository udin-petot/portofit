import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import { itemHeaderRowPart, oneColumnManifest } from "../../semantic/shared-parts";

export const lugasSemanticManifest = oneColumnManifest("lugas", [itemHeaderRowPart]) satisfies TemplateSemanticManifest;
