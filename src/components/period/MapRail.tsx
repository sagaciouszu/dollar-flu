import { mapPins, pinsByPatch } from "@/lib/map-pins";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { BoroughPlate } from "./BoroughPlate";
import { pad3 } from "./periodChrome";

/**
 * The map rail: the city at a glance on the right edge, every filed event as a
 * pin, and the patch label. A pin is the retarget control - it selects the
 * patch and opens that event's file, so the map no longer needs a link.
 */
export function MapRail() {
  const events = useSandbox((s) => s.events);
  const selectedPatch = useSandbox((s) => s.selectedPatch);
  const openDossier = useSandbox((s) => s.openDossier);
  const selectPatch = useSandbox((s) => s.selectPatch);

  const pins = mapPins(events);
  const counts = pinsByPatch(pins);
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
                onClick={() => {
                  selectPatch(pin.patch);
                  openDossier(pin.key);
                }}
              >
                <span className="q-rail-pin-title">{pin.title}</span>
                <span className="hud-meta">
                  D{pad3(pin.day)} · {pin.severity}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
