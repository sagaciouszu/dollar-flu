import { useEffect, useRef, useState } from "react";
import { mapPins } from "@/lib/map-pins";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { pad3, SEV_WORD } from "./periodChrome";

/**
 * The pin strip: the place label, the filed and borough counts, and every
 * filed event as a pin under the map. A pin is the retarget control - it
 * selects the patch and opens that event's file.
 */
export function PinStrip() {
  const events = useSandbox((s) => s.events);
  const selectedPatch = useSandbox((s) => s.selectedPatch);
  const openDossier = useSandbox((s) => s.openDossier);

  const pins = mapPins(events);
  const boroughs = new Set(pins.map((pin) => pin.patch)).size;

  // One reaction per beat: the newest pin flickers once when it arrives.
  const reducedMotion = useReducedMotion();
  const newestKey = pins.length ? pins[pins.length - 1].key : null;
  const lastSeen = useRef(newestKey);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const freshPin = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!newestKey || newestKey === lastSeen.current) return;
    lastSeen.current = newestKey;
    if (reducedMotion) return;
    setFreshKey(newestKey);
    const timer = setTimeout(() => setFreshKey(null), 400);
    return () => clearTimeout(timer);
  }, [newestKey, reducedMotion]);
  // A reaction nobody can see is no reaction: bring the fresh pin into the strip's view.
  useEffect(() => {
    if (!freshKey) return;
    const el = freshPin.current;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [freshKey]);
  const place = (selectedPatch && PATCH_TREE.nodes.get(selectedPatch)?.name) || "New York City";

  return (
    <aside aria-label="Filed pins" className="q-pins">
      <p className="q-pins-place">{place}</p>
      <p className="q-pins-count">
        {pins.length} filed · {boroughs} {boroughs === 1 ? "borough" : "boroughs"}
      </p>
      {pins.length === 0 ? (
        <p className="q-pins-empty">No filed events carry a location yet.</p>
      ) : (
        <ol className="q-pins-list">
          {pins.map((pin) => (
            <li key={pin.key}>
              <button
                type="button"
                className="q-pin"
                data-fresh={pin.key === freshKey ? "true" : undefined}
                ref={pin.key === freshKey ? freshPin : undefined}
                onClick={() => openDossier(pin.key)}
              >
                <span className="q-pin-title">{pin.title}</span>
                <span className="hud-meta">
                  D{pad3(pin.day)} · {SEV_WORD[pin.severity]}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
