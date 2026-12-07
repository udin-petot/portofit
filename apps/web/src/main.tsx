import { RouterProvider } from "@tanstack/react-router";
import ReactDOM from "react-dom/client";
import { trackClientErrors } from "./libs/client-errors";
import { followReducedMotion } from "./libs/motion";
import { handOffStaticPage } from "./libs/static-handoff";
import { ignoreSkippedViewTransitions } from "./libs/view-transitions";
import { getRouter } from "./router";
import "./index.css";

const rootElement = document.getElementById("app");
if (!rootElement) throw new Error("Root element not found");

// Hand the scroll story from the CSS view timelines (pre-hydration) to the React engine.
document.documentElement.classList.add("js-live");

followReducedMotion();
trackClientErrors();
ignoreSkippedViewTransitions();

const router = await getRouter();

// The router owns the title, description and robots tags from here on (see libs/seo.ts), so the copies in the served
// HTML go; everything else the server wrote into <head> (canonical, hreflang, social cards, structured data) stays.
document.head.querySelectorAll('title, meta[name="description"], meta[name="robots"]').forEach((element) => {
	element.remove();
});

// The server may send the homepage prerendered into #app. React replaces it on its first render, so that render waits
// for the route to load; otherwise the prerendered page would give way to a loading screen before coming back.
// Rendering in its place throws the static elements away; carry over the visitor's focus and press (A-09).
if (rootElement.hasChildNodes()) {
	await router.load();
	handOffStaticPage(rootElement);
}

ReactDOM.createRoot(rootElement).render(<RouterProvider router={router} />);
