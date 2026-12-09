import type { Level, PatchId, PatchNode, PatchTree, PopulationRow } from "@/sim/types";

export const WORLD_ID = "WORLD";

type NodeMeta = Record<PatchId, { name?: string; geoKey?: string }>;

function parentOf(id: PatchId): PatchId | null {
  if (id === WORLD_ID) return null;
  const cut = id.lastIndexOf("-");
  return cut === -1 ? WORLD_ID : id.slice(0, cut);
}

/**
 * Builds the patch tree from leaf rows only: every ancestor is derived from the
 * id prefix (parent = id minus its last segment) and its population is the sum
 * of its children.
 */
export function buildPatchTree(rows: readonly PopulationRow[], meta: NodeMeta = {}): PatchTree {
  const nodes = new Map<PatchId, PatchNode>();

  const ensure = (id: PatchId): PatchNode => {
    const existing = nodes.get(id);
    if (existing) return existing;
    const node: PatchNode = {
      id,
      name: meta[id]?.name ?? id,
      parent: parentOf(id),
      children: [],
      population: 0,
      geoKey: meta[id]?.geoKey,
    };
    nodes.set(id, node);
    if (node.parent) ensure(node.parent).children.push(id);
    return node;
  };

  ensure(WORLD_ID);

  for (const row of rows) {
    const node = ensure(row.id);
    if (node.children.length > 0) {
      throw new Error(`population row ${row.id} is not a leaf: it already has children`);
    }
    node.name = row.name;
    node.population = row.population;
    if (row.geoKey) node.geoKey = row.geoKey;
  }

  const sum = (id: PatchId): number => {
    const node = nodes.get(id);
    if (!node) throw new Error(`unknown patch ${id}`);
    if (node.children.length > 0) {
      node.population = node.children.reduce((acc, child) => acc + sum(child), 0);
    }
    return node.population;
  };
  sum(WORLD_ID);

  const leaves = [...nodes.values()]
    .filter((node) => node.children.length === 0)
    .map((node) => node.id);

  return { nodes, leaves, worldId: WORLD_ID };
}

/** Sums leaf values up the tree. Missing leaves count as 0; absent ids are absent from the result. */
export function aggregate(
  tree: PatchTree,
  leafValues: ReadonlyMap<PatchId, number>,
): Map<PatchId, number> {
  const out = new Map<PatchId, number>();
  for (const leaf of tree.leaves) {
    const value = leafValues.get(leaf) ?? 0;
    if (value === 0) continue;
    let id: PatchId | null = leaf;
    while (id) {
      out.set(id, (out.get(id) ?? 0) + value);
      id = tree.nodes.get(id)?.parent ?? null;
    }
  }
  return out;
}

export function leavesUnder(tree: PatchTree, id: PatchId): PatchId[] {
  const node = tree.nodes.get(id);
  if (!node) return [];
  if (node.children.length === 0) return [id];
  return node.children.flatMap((child) => leavesUnder(tree, child));
}

/** The nodes drawn on the map at a given examination level. */
export function viewNodes(tree: PatchTree, level: Level): PatchId[] {
  if (level === 0) return tree.nodes.get(WORLD_ID)?.children ?? [];
  if (level === 1) return tree.nodes.get("US")?.children ?? [];
  return tree.nodes.get("US-NY-NYC")?.children ?? [];
}
