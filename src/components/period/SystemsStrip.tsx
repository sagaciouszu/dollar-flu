import { useSystems } from "./useSystems";

const STATE_WORD = { order: "ORDER", watch: "WATCH", ok: "NOMINAL" } as const;

/**
 * The team strip: a desk speaks only when it deviates, and then only its name
 * and state. Every number it would repeat already lives on the instrument
 * wall; when the whole desk is inside its bands the strip says so once.
 */
export function SystemsStrip() {
  const { cells } = useSystems();
  const away = cells.filter((cell) => cell.state !== "ok");
  return (
    <div className="op-systems">
      {away.length === 0 ? (
        <span className="op-sys" data-state="ok">
          <b>ALL SYSTEMS NOMINAL</b>
        </span>
      ) : (
        away.map((cell) => (
          <span className="op-sys" key={cell.id} data-state={cell.state}>
            <span className="op-roundel" aria-hidden="true">
              {cell.roundel.slice(0, 2)}
            </span>
            <b>{cell.name}</b>
            <span>{STATE_WORD[cell.state]}</span>
          </span>
        ))
      )}
    </div>
  );
}
