import type { IconName } from "@reactive-resume/ui/components/icon";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@reactive-resume/ui/components/icon";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@reactive-resume/ui/components/sheet";
import { cn } from "@reactive-resume/utils/style";
import { goToScene, SCENE, useLanding } from "./scroll";
import { CtaLink } from "./ui";
import { LocaleToggle } from "@/features/locale/toggle";
import { useTheme } from "@/features/theme/provider";

const getStoryScenes = () =>
	[
		{ scene: SCENE.tailor, label: t`Tailor`, icon: "sliders-horizontal" },
		{ scene: SCENE.prepare, label: t`Prepare`, icon: "microphone" },
		{ scene: SCENE.check, label: t`Check`, icon: "check-circle" },
		{ scene: SCENE.write, label: t`Write`, icon: "pencil-simple" },
		{ scene: SCENE.design, label: t`Design`, icon: "palette" },
		{ scene: SCENE.share, label: t`Share`, icon: "share-network" },
		{ scene: SCENE.remember, label: t`Remember`, icon: "bookmark-simple" },
	] satisfies { scene: number; label: string; icon: IconName }[];

const getPageLinks = () =>
	[
		{ href: "/templates", label: t`Templates`, icon: "squares-four" },
		{ href: "/harga", label: t`Pricing`, icon: "tag" },
		{ href: "/ats-checker", label: t`ATS checker`, icon: "list-magnifying-glass" },
	] satisfies { href: string; label: string; icon: IconName }[];

export function LandingHeader() {
	const [menuOpen, setMenuOpen] = useState(false);
	// A scene picked in the menu waits until the drawer has slid away, so the page scrolls with the scroll lock gone.
	const pendingScene = useRef<number | null>(null);
	const scrolled = useLanding((state) => state.scrolled);
	const night = useLanding((state) => state.night);
	const activeScene = useLanding((state) => state.activeScene);

	return (
		<header
			className={cn(
				// The ink fades to light with Share's sky (--nt), so it never jumps against a half-dark background.
				"night-ink fixed inset-x-0 top-0 z-70 flex h-16 items-center gap-7 ps-(--gutter) pe-[calc(var(--gutter)+30px)] whitespace-nowrap",
			)}
		>
			<div
				aria-hidden="true"
				className={cn(
					"header-taper pointer-events-none absolute inset-x-0 top-0 -z-1 h-28 transition-opacity duration-[.4s]",
					scrolled ? "opacity-[calc(1-var(--nt,0))]" : "opacity-0",
				)}
			/>

			<a href="#top" className="-m-2 flex items-center gap-2.5 rounded-md p-2">
				<img
					src="/icon/light.svg"
					alt=""
					width={30}
					height={30}
					className={cn("size-[30px] dark:hidden", night && "hidden")}
				/>
				<img
					src="/icon/dark.svg"
					alt=""
					width={30}
					height={30}
					className={cn("hidden size-[30px] dark:block", night && "block")}
				/>
				{/* The wordmark stays in the DOM for screen readers and crawlers; the logomark is what shows. */}
				<span className="sr-only">PortoFit</span>
			</a>

			<nav aria-label={t`Story`} className="mx-auto hidden items-center gap-0.5 min-[1240px]:flex">
				{getStoryScenes().map(({ scene, label }) => {
					const active = activeScene === scene;
					return (
						<button
							key={scene}
							type="button"
							aria-current={active ? "step" : undefined}
							onClick={() => goToScene(scene, 0.04)}
							className={cn(
								"font-martian flex h-[34px] items-center gap-[7px] rounded-full px-[11px] text-[11px] leading-none font-medium tracking-[.08em] uppercase font-stretch-[87.5%] transition-opacity duration-300",
								!active && "opacity-65 hover:opacity-100",
							)}
						>
							<span
								aria-hidden="true"
								className={cn("size-1.5 rounded-full transition-colors duration-300", active && "bg-accent")}
							/>
							{label}
						</button>
					);
				})}
				<a
					href="/templates"
					className="font-martian flex h-[34px] items-center rounded-full px-[11px] text-[11px] leading-none font-medium tracking-[.08em] uppercase font-stretch-[87.5%] opacity-65 transition-opacity duration-300 hover:opacity-100"
				>
					{t`Templates`}
				</a>
				<a
					href="/harga"
					className="font-martian flex h-[34px] items-center rounded-full px-[11px] text-[11px] leading-none font-medium tracking-[.08em] uppercase font-stretch-[87.5%] opacity-65 transition-opacity duration-300 hover:opacity-100"
				>
					{t`Pricing`}
				</a>
			</nav>

			<div className="ms-auto flex items-center gap-2">
				<LocaleToggle className="hidden sm:flex" />
				{/* A real dialog trigger, so the button reports aria-expanded and aria-controls while the menu is open. */}
				<Sheet
					open={menuOpen}
					onOpenChange={setMenuOpen}
					onOpenChangeComplete={(open) => {
						const scene = pendingScene.current;
						if (open || scene === null) return;
						pendingScene.current = null;
						goToScene(scene, 0.04);
					}}
				>
					<SheetTrigger
						aria-label="Menu"
						className="font-martian flex h-10 items-center rounded-full border border-line px-3 text-[11px] leading-none font-medium tracking-[.08em] uppercase min-[1240px]:hidden"
					>
						Menu
					</SheetTrigger>
					<MenuContent
						activeScene={activeScene}
						onPickScene={(scene) => {
							pendingScene.current = scene;
							setMenuOpen(false);
						}}
					/>
				</Sheet>
				<CtaLink size="header" />
			</div>
		</header>
	);
}

type MenuContentProps = { activeScene: number; onPickScene: (scene: number) => void };

const menuItem =
	"flex h-12 w-full items-center gap-3.5 rounded-xl px-3 text-start text-[15px] text-ink transition-colors";

/** The phone and tablet menu: a drawer from the start edge with the story scenes, the other public pages, and sign-in. */
function MenuContent({ activeScene, onPickScene }: MenuContentProps) {
	return (
		<SheetContent
			side="left"
			closeLabel={t`Close`}
			className="gap-0 data-[side=left]:max-w-[min(300px,85vw)] data-[side=left]:sm:max-w-[300px]"
		>
			<div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-line ps-5 pe-16">
				<img src="/icon/light.svg" alt="" width={28} height={28} className="size-7 dark:hidden" />
				<img src="/icon/dark.svg" alt="" width={28} height={28} className="hidden size-7 dark:block" />
				<span className="font-display text-lg font-medium text-ink">PortoFit</span>
				<SheetTitle className="sr-only">Menu</SheetTitle>
			</div>

			<div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
				<nav aria-label={t`Story`} className="grid gap-0.5">
					{getStoryScenes().map(({ scene, label, icon }) => {
						const active = activeScene === scene;
						return (
							<button
								key={scene}
								type="button"
								aria-current={active ? "step" : undefined}
								onClick={() => onPickScene(scene)}
								className={cn(menuItem, active ? "bg-hover font-medium" : "hover:bg-hover")}
							>
								<Icon name={icon} className={cn(!active && "text-ink-2")} />
								{label}
							</button>
						);
					})}
				</nav>
				<div className="mx-3 my-2.5 border-t border-line" />
				<div className="grid gap-0.5">
					{getPageLinks().map(({ href, label, icon }) => (
						<a key={href} href={href} className={cn(menuItem, "hover:bg-hover")}>
							<Icon name={icon} className="text-ink-2" />
							{label}
						</a>
					))}
				</div>
			</div>

			<div className="shrink-0 border-t border-line px-3 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
				<a href="/auth/login" className={cn(menuItem, "hover:bg-hover")}>
					<Icon name="user-circle" className="text-ink-2" />
					{t`Sign in`}
				</a>
			</div>
		</SheetContent>
	);
}

/**
 * The only theme switch: a pull cord with a line-drawn bulb, hanging at the top corner. It sways every few seconds
 * until it's first pulled, and the bulb lights up in dark mode.
 */
export function ThemeCord() {
	const { resolvedTheme, toggleTheme } = useTheme();
	const [pulling, setPulling] = useState(false);
	const [pulledOnce, setPulledOnce] = useState(false);
	const timeout = useRef(0);

	useEffect(() => () => window.clearTimeout(timeout.current), []);

	const pull = () => {
		setPulling(true);
		setPulledOnce(true);
		window.clearTimeout(timeout.current);
		// The theme changes as the cord reaches the bottom of its pull.
		timeout.current = window.setTimeout(() => {
			setPulling(false);
			toggleTheme();
		}, 170);
	};

	const label = resolvedTheme === "dark" ? t`Switch to light mode` : t`Switch to dark mode`;

	return (
		<button
			type="button"
			onClick={pull}
			aria-label={label}
			title={label}
			className={cn(
				"night-ink fixed end-[clamp(8px,1.2vw,18px)] top-0 z-72 flex w-[30px] origin-top flex-col items-center [transition:height_.45s_cubic-bezier(.3,1.7,.5,1)]",
				pulling ? "h-[124px]" : "h-[92px] hover:h-[112px]",
				!pulledOnce && "motion-safe:animate-swing",
			)}
		>
			<span aria-hidden="true" className="w-[1.5px] flex-1 bg-current opacity-50" />
			<svg aria-hidden="true" width="30" height="40" viewBox="0 0 30 40" className="flex-none overflow-visible">
				<circle
					cx="15"
					cy="22"
					r="16"
					className="dark:motion-safe:animate-flicker fill-[oklch(0.9_0.14_90)] opacity-0 blur-[6px] transition-opacity duration-500 dark:opacity-35"
				/>
				<rect x="11.5" y="2" width="7" height="6" rx="1.2" fill="currentColor" opacity="0.75" />
				<path d="M11.8 5h6.4M11.8 7h6.4" strokeWidth="0.8" opacity="0.6" className="stroke-bg" />
				<path
					d="M11.5 8 C11.5 12 5 15 5 22 a10 10 0 0 0 20 0 C25 15 18.5 12 18.5 8 Z"
					stroke="currentColor"
					strokeWidth="1.3"
					className="fill-[color-mix(in_oklch,var(--bg)_60%,transparent)] transition-[fill] duration-[.4s] dark:fill-[oklch(0.95_0.11_92)]"
				/>
				<path
					d="M12.5 10 V16 M17.5 10 V16 M12.5 16 c0 3 1 4 1.25 5 c.25-1 .5-2 1.25-2 c.75 0 1 1 1.25 2 c.25-1 1.25-2 1.25-5"
					fill="none"
					strokeWidth="1"
					strokeLinecap="round"
					className="stroke-current opacity-55 dark:stroke-[oklch(0.7_0.16_60)] dark:opacity-100"
				/>
			</svg>
		</button>
	);
}
