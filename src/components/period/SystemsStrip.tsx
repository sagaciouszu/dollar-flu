import { useSystems } from "./useSystems";

/**
 * The systems strip: one cell per system the desk actually reads, each with a
 * roundel, a line track and one state. The single ISAC line lives on the
 * incident strip, where the desk speaks.
 */
export function SystemsStrip() {
  const { cells } = useSystems();
  return (
    <div className="op-systems">
      {cells.map((cell) => (
        <span
          className="op-sys"
          key={cell.id}
          data-state={cell.state}
          title={`${cell.name} · ${cell.value}`}
        >
          <span className="op-roundel" aria-hidden="true">
            {cell.roundel.slice(0, 2)}
          </span>
          <span className="op-ltrack" aria-hidden="true">
            {Array.from({ length: cell.dots }, (_, index) => ({
              id: `${cell.id}-dot-${index}`,
              className: `${index === cell.dots - 1 ? "term" : index === 1 ? "xfer" : ""} ${index < cell.filled ? "on" : "dark"}`,
            })).map((dot) => (
              <i key={dot.id} className={dot.className} />
            ))}
          </span>
          <b>{cell.name}</b>
          <span>{cell.value}</span>
        </span>
      ))}
    </div>
  );
}
