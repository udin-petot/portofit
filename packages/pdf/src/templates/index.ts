import type { TemplatePage } from "../document";
import type { Template } from "@reactive-resume/schema/templates";
import { AcademicPage } from "./academic/AcademicPage";
import { AzurillPage } from "./azurill/AzurillPage";
import { BannerPage } from "./banner/BannerPage";
import { BersihPage } from "./bersih/BersihPage";
import { BronzorPage } from "./bronzor/BronzorPage";
import { ChikoritaPage } from "./chikorita/ChikoritaPage";
import { CompactPage } from "./compact/CompactPage";
import { DitgarPage } from "./ditgar/DitgarPage";
import { DittoPage } from "./ditto/DittoPage";
import { FormalPage } from "./formal/FormalPage";
import { GarisPage } from "./garis/GarisPage";
import { GengarPage } from "./gengar/GengarPage";
import { GlaliePage } from "./glalie/GlaliePage";
import { HumanistPage } from "./humanist/HumanistPage";
import { KakunaPage } from "./kakuna/KakunaPage";
import { KlasikPage } from "./klasik/KlasikPage";
import { LaprasPage } from "./lapras/LaprasPage";
import { LeafishPage } from "./leafish/LeafishPage";
import { LugasPage } from "./lugas/LugasPage";
import { MeowthPage } from "./meowth/MeowthPage";
import { OnyxPage } from "./onyx/OnyxPage";
import { PersianPage } from "./persian/PersianPage";
import { PikachuPage } from "./pikachu/PikachuPage";
import { PorygonPage } from "./porygon/PorygonPage";
import { PotretPage } from "./potret/PotretPage";
import { RapiPage } from "./rapi/RapiPage";
import { RhyhornPage } from "./rhyhorn/RhyhornPage";
import { ScizorPage } from "./scizor/ScizorPage";
import { SmearglePage } from "./smeargle/SmearglePage";
import { StudioPage } from "./studio/StudioPage";
import { SwissPage } from "./swiss/SwissPage";
import { TechnicalPage } from "./technical/TechnicalPage";
import { TegasPage } from "./tegas/TegasPage";
import { TimelinePage } from "./timeline/TimelinePage";

const templatePages: Partial<Record<Template, TemplatePage>> = {
	azurill: AzurillPage,
	bronzor: BronzorPage,
	chikorita: ChikoritaPage,
	compact: CompactPage,
	ditgar: DitgarPage,
	ditto: DittoPage,
	gengar: GengarPage,
	glalie: GlaliePage,
	kakuna: KakunaPage,
	lapras: LaprasPage,
	leafish: LeafishPage,
	meowth: MeowthPage,
	onyx: OnyxPage,
	persian: PersianPage,
	pikachu: PikachuPage,
	porygon: PorygonPage,
	rhyhorn: RhyhornPage,
	scizor: ScizorPage,
	smeargle: SmearglePage,
	studio: StudioPage,
	swiss: SwissPage,
	bersih: BersihPage,
	rapi: RapiPage,
	timeline: TimelinePage,
	banner: BannerPage,
	technical: TechnicalPage,
	academic: AcademicPage,
	humanist: HumanistPage,
	formal: FormalPage,
	klasik: KlasikPage,
	tegas: TegasPage,
	lugas: LugasPage,
	garis: GarisPage,
	potret: PotretPage,
};

const defaultTemplatePage = AzurillPage;

export const getTemplatePage = (template: Template): TemplatePage => templatePages[template] ?? defaultTemplatePage;
