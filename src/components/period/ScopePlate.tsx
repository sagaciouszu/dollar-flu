import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import { usFeatures, worldFeatures } from "@/data/geo";
import type { PatchId } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { BoroughPlate } from "./BoroughPlate";

const WIDE: Record<
  0 | 1,
  { features: () => FeatureCollection; label: string; scope: string; focus: string; height: number }
> = {
  0: {
    features: worldFeatures,
    label: "World scope plate",
    scope: "WORLD · INTELLIGENCE ONLY",
    focus: "840",
    height: 520,
  },
  1: {
    features: usFeatures,
    label: "United States scope plate",
    scope: "UNITED STATES",
    focus: "36",
    height: 420,
  },
};

/**
 * The map honours its level: the world when the desk reads WORLD, the US when
 * it reads US, and the borough plate when it reads New York. The wider plates
 * are drawn from the atlas geometry the project already ships, in the same
 * hairline language, and are read-only figures (no fake buttons on regions
 * that cannot be selected).
 */
export function ScopePlate({
  pinCounts,
  pinKeys,
}: {
  pinCounts?: ReadonlyMap<PatchId, number>;
  pinKeys?: ReadonlyMap<PatchId, string>;
}) {
  const level = useSandbox((s) => s.level);
  if (level === 2) return <BoroughPlate pinCounts={pinCounts} pinKeys={pinKeys} />;
  return <WidePlate level={level} />;
}

function WidePlate({ level }: { level: 0 | 1 }) {
  const { features, label, scope, focus, height } = WIDE[level];
  const collection = useMemo(() => features(), [features]);
  const paths = useMemo(() => {
    const projection = geoMercator().fitSize([1000, height], collection);
    const path = geoPath(projection);
    return collection.features.map((feature, index) => ({
      key: `${String(feature.id ?? "x")}-${index}`,
      id: String(feature.id ?? ""),
      d: path(feature) ?? "",
    }));
  }, [collection, height]);
  return (
    <>
      <section className="q-map" data-readout="scope" aria-label={label}>
        <svg className="q-map-svg" viewBox={`0 0 1000 ${height}`} role="img" aria-label={label}>
          <title>{label}</title>
          {paths.map((path) => (
            <path
              key={path.key}
              d={path.d}
              strokeWidth={0.6}
              className={path.id === focus ? "q-boro on" : "q-boro"}
            />
          ))}
        </svg>
      </section>
      <p className="q-boros">{scope}</p>
    </>
  );
}
