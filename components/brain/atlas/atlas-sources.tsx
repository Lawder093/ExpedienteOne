import { REFERENCE_BY_ID } from "@/lib/brain-atlas/references";
export function AtlasSources({ ids }: { ids: string[] }) {
  return (
    <details className="atlas-sources">
      <summary>Referencias científicas ({ids.length})</summary>
      <ol>
        {ids.map((id) => {
          const ref = REFERENCE_BY_ID[id];
          return ref ? (
            <li key={id}>
              <a href={ref.url} target="_blank" rel="noreferrer">
                {ref.title}
              </a>
              <p>{ref.citation}</p>
            </li>
          ) : null;
        })}
      </ol>
      <p>
        Revisión documental: 8 de diciembre de 2026. Pendiente de revisión
        especializada externa; las fuentes no validan por sí mismas las mallas o
        la animación.
      </p>
    </details>
  );
}
