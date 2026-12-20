import { UTILITY_SYSTEMS } from "@/sim/utilities";
import { useSystems } from "./useSystems";

/**
 * The systems line: the utility ladder, civil order, cash and (once the cordon
 * stands) the Dark Zone's books, one state each. The outbreak numbers are on
 * the instrument line and are not repeated here.
 */
export function SystemsStrip() {
  const { cells } = useSystems();
  const utility = new Set<string>(UTILITY_SYSTEMS);
  const shown = cells.filter(
    (cell) =>
      utility.has(cell.id) || cell.id === "civil" || cell.id === "cash" || cell.id === "dark-zone",
  );
  const rank = { order: 0, watch: 1, ok: 2 } as const;
  const groups = new Map<string, { state: "order" | "watch" | "ok"; names: string[] }>();
  for (const cell of shown) {
    const group = groups.get(cell.value) ?? { state: cell.state, names: [] };
    if (rank[cell.state] < rank[group.state]) group.state = cell.state;
    group.names.push(cell.name);
    groups.set(cell.value, group);
  }
  const rows = [...groups.entries()].sort((a, b) => rank[a[1].state] - rank[b[1].state]);
  return (
    <span className="q-systems">
      {rows.map(([value, group]) => (
        <span key={value} className="q-sys" data-state={group.state}>
          {group.names.join(" · ")} <b>{value}</b>
        </span>
      ))}
    </span>
  );
}
