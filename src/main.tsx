import "@fontsource/share-tech-mono/400.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
import { installChunkReload } from "@/lib/chunk-reload";
import { applyTextScale, loadTextScale } from "@/lib/settings";
import "@/index.css";

// A stale tab after a deploy fails to fetch removed chunks; recover by reload.
installChunkReload();

// Apply the saved text scale before the first paint so the board never flashes
// at the wrong size.
applyTextScale(loadTextScale());

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("missing #root element");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
