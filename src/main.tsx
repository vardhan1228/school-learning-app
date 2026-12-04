import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";

// The app started, so a later missing file may reload the page again (see index.html).
try {
  sessionStorage.removeItem("vinspark-reloaded");
} catch {
  // Private mode: the reload guard just stays off.
}

// Inside the phone app (mobile/, a Flutter web view: its user agent ends "VinsSparkApp/1.0"), for
// what a web view can't do, like printing.
if (/\bVinsSparkApp\//.test(navigator.userAgent)) document.documentElement.classList.add("in-app");

// Tilt: with a mouse, clickable cards lean toward the pointer.
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.addEventListener(
    "pointermove",
    (e) => {
      const card = e.target instanceof Element ? e.target.closest<HTMLElement>(".card") : null;
      if (!card) return;
      const box = card.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      // Tilt toward the pointer, at most 2.5° each way (used by clickable cards).
      card.style.setProperty("--rx", `${((0.5 - y / box.height) * 5).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((x / box.width - 0.5) * 5).toFixed(2)}deg`);
    },
    { passive: true },
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary fullPage>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
