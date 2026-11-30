import type { EditorMode } from "@/features/resume/editor/store";
import { lazy, Suspense } from "react";
import { OfflineBanner } from "@/features/resume/editor/save-status";
import { useEditorStore } from "@/features/resume/editor/store";
import { selectionFromPanelElement } from "@/features/resume/editor/write/reveal";
import { WritePanel } from "@/features/resume/editor/write/write-panel";

// Write is the mode the editor opens in; Design (colour pickers, typography, layout) and Check (ATS report)
// are heavy and only needed once the person switches, so they stream in on that switch instead of riding
// along in the editor's first chunk.
const DesignPanel = lazy(() => import("./design-panel").then((module) => ({ default: module.DesignPanel })));
const CheckPanel = lazy(() =>
	import("@/features/resume/editor/check/check-panel").then((module) => ({ default: module.CheckPanel })),
);

function WriteMode() {
	const select = useEditorStore((state) => state.select);

	return (
		// Focus events bubble here from every field; the handler only reads where focus landed.
		// oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not an interactive element, see above.
		<div
			onFocus={(event) => {
				// Fields only: buttons (an entry's title, the chevrons) change the selection themselves.
				if (!event.target.matches("input, textarea, select, [contenteditable='true']")) return;
				const selection = selectionFromPanelElement(event.target);
				if (selection) select(selection);
			}}
		>
			<WritePanel />
		</div>
	);
}

export function ModePanel({ mode }: { mode: EditorMode }) {
	return (
		<>
			<OfflineBanner className="mx-4 mt-4 w-auto" />
			{mode === "design" || mode === "check" ? (
				<Suspense fallback={<div className="p-4 text-sm text-ink-3">…</div>}>
					{mode === "design" ? <DesignPanel /> : <CheckPanel />}
				</Suspense>
			) : (
				<WriteMode />
			)}
		</>
	);
}
