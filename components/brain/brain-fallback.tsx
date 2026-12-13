"use client";
import map from "@/lib/brain-atlas/map.json";
import { STRUCTURE_BY_ID, structureIds } from "@/lib/brain-atlas/structures";
import type { AtlasView } from "@/lib/brain-atlas/state";
export function BrainFallback({
  selected = "frontal",
  onSelect,
  view,
  network = [],
}: {
  selected?: string;
  onSelect?: (id: string) => void;
  view?: AtlasView;
  network?: string[];
}) {
  const highlighted = new Set(
    (network.length ? network : [selected]).flatMap(structureIds),
  );
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
      }}
    >
      <svg
        viewBox="0 0 340 320"
        style={{ width: "100%", height: "100%", maxHeight: 520 }}
        role="group"
        aria-label="Mapa 2D: proyección frontal simplificada de las mallas, sin cortes clínicos"
      >
        <title>
          Atlas 2D navegable. Contornos envolventes de las superficies
          originales.
        </title>
        <text x="18" y="30" fill="#afbbc8" fontSize="12">
          D
        </text>
        <text x="310" y="30" fill="#afbbc8" fontSize="12">
          I
        </text>
        {map.map((part, index) => {
          const s = STRUCTURE_BY_ID[part.id],
            active = highlighted.has(part.id);
          if (
            !s ||
            (view?.hemisphere &&
              view.hemisphere !== "both" &&
              part.hemisphere !== "midline" &&
              part.hemisphere !== view.hemisphere) ||
            (view?.isolate && !active) ||
            (view?.layer !== "all" && view?.layer && s.category !== view.layer)
          )
            return null;
          const offset =
            (part.hemisphere === "left"
              ? 1
              : part.hemisphere === "right"
                ? -1
                : 0) *
            (view?.separation || 0) *
            100;
          return (
            <path
              key={index}
              d={part.path}
              transform={`translate(${offset} 0)`}
              fill={s.color}
              fillOpacity={active ? view?.opacity || 0.65 : 0.08}
              stroke={active ? "#f4b827" : s.color}
              strokeWidth={active ? 1.8 : 0.6}
              strokeOpacity={active ? 1 : 0.45}
              role="button"
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`Seleccionar ${s.name}, ${part.hemisphere === "left" ? "izquierda" : part.hemisphere === "right" ? "derecha" : "línea media"}`}
              aria-pressed={active}
              onClick={() => onSelect?.(part.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect?.(part.id);
                }
              }}
              style={{ cursor: onSelect ? "pointer" : undefined }}
            />
          );
        })}
        <text x="170" y="304" textAnchor="middle" fill="#afbbc8" fontSize="12">
          Contornos simplificados · no imagen diagnóstica
        </text>
      </svg>
    </div>
  );
}
