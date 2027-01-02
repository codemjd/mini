import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { captureEvent } from "./lib/analytics";
import "./styles.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root application element");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

captureEvent("app_opened", { app_mode: import.meta.env.MODE });

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js", {
      scope: import.meta.env.BASE_URL,
    }).catch((error: unknown) => {
      console.warn("Service worker registration failed:", error);
    });
  });
}
