/**
 * The SHD film over the interface: faint scanlines and a vignette. Static by
 * design (no animation), aria-hidden and pointer-events-none, so it never
 * touches interaction or the accessibility tree.
 */
export function HudOverlay() {
  return (
    <div aria-hidden="true" className="shd-hud pointer-events-none fixed inset-0 z-30">
      <div className="shd-scanlines absolute inset-0" />
      <div className="shd-vignette absolute inset-0" />
    </div>
  );
}
