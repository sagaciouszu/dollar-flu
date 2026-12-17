import { useEffect, useRef, useState } from "react";
import { mapPins, pinsByPatch } from "@/lib/map-pins";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { BoroughPlate } from "./BoroughPlate";
import { pad3, SEV_WORD } from "./periodChrome";

/**
 * The map rail: the city at a glance on the right edge, every filed event as a
 * pin, and the patch label. A pin is the retarget control - it selects the
 * patch and opens that event's file, so the map no longer needs a link.
 */
export function MapRail() {
  const events = useSandbox((s) => s.events);
  const selectedPatch = useSandbox((s) => s.selectedPatch);
  const openDossier = useSandbox((s) => s.openDossier);

  const pins = mapPins(events);
  const counts = pinsByPatch(pins);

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
  // A reaction nobody can see is no reaction: bring the fresh pin into the rail's view.
  useEffect(() => {
    if (!freshKey) return;
    const el = freshPin.current;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [freshKey]);
  const place = (selectedPatch && PATCH_TREE.nodes.get(selectedPatch)?.name) || "New York City";

  return (
    <aside aria-label="Map rail" className="q-rail">
      <p className="q-rail-place">{place}</p>
      <BoroughPlate pinCounts={counts} label="Map rail scope" />
      <p className="q-rail-count">
        {pins.length} filed · {counts.size} {counts.size === 1 ? "borough" : "boroughs"}
      </p>
      {pins.length === 0 ? (
        <p className="q-rail-empty">No filed events carry a location yet.</p>
      ) : (
        <ol className="q-rail-pins">
          {pins.map((pin) => (
            <li key={pin.key}>
              <button
                type="button"
                className="q-rail-pin"
                data-fresh={pin.key === freshKey ? "true" : undefined}
                ref={pin.key === freshKey ? freshPin : undefined}
                onClick={() => openDossier(pin.key)}
              >
                <span className="q-rail-pin-title">{pin.title}</span>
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
