import { STRUCTURE_BY_ID } from "@/lib/brain-atlas/structures";
import type { AtlasMode } from "@/lib/brain-atlas/state";
import type {
  AtlasScenario,
  AtlasTransmitter,
  AtlasCondition,
} from "@/lib/brain-atlas/schema";
import { AtlasSources } from "./atlas-sources";
import { BODY_TEXT, type BodySystem } from "./atlas-body";
const representation = {
  surface: "Superficie anatómica",
  approximate: "Referencia espacial aproximada",
  schematic: "Esquema educativo",
  group: "Agrupación anatómica",
};
export function AtlasInfo({
  mode,
  selected,
  scenario,
  transmitter,
  condition,
  comparison,
  bodySystem,
  depth,
  onSelect,
}: {
  mode: AtlasMode;
  selected: string;
  scenario: AtlasScenario;
  transmitter: AtlasTransmitter;
  condition: AtlasCondition;
  comparison: boolean;
  bodySystem: BodySystem;
  depth: "essential" | "detail";
  onSelect: (id: string) => void;
}) {
  const s = STRUCTURE_BY_ID[selected];
  if (mode === "anatomy")
    return (
      <>
        <p className="atlas-kicker">{representation[s.geometry]}</p>
        <h2>{s.name}</h2>
        <p>{s.anatomy}</p>
        <h3>En qué participa</h3>
        <p>{s.functions}</p>
        {depth === "detail" && (
          <>
            <h3>Relevancia psicológica</h3>
            <p>{s.psychology}</p>
            <h3>Ante una lesión</h3>
            <p>{s.lesions}</p>
            <h3>Conectividad de referencia</h3>
            <ul className="atlas-related">
              {s.connections.map((id) => (
                <li key={id}>
                  <button type="button" onClick={() => onSelect(id)}>
                    {STRUCTURE_BY_ID[id].name}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <details className="atlas-limits">
          <summary>Límites de esta representación</summary>
          <p>{s.limitations}</p>
          {s.geometry === "approximate" && (
            <p>
              El recurso de origen declara aproximadamente 7 mm de error para
              estructuras registradas. Los límites no identifican regiones de
              una persona.
            </p>
          )}
          <p>
            La identificación se basa en los nombres del asset. Se requiere
            validación neuroanatómica externa de cada correspondencia.
          </p>
        </details>
        <AtlasSources ids={s.references} />
      </>
    );
  if (mode === "networks")
    return (
      <>
        <p className="atlas-kicker">Modelo explicativo · red distribuida</p>
        <h2>{scenario.name}</h2>
        <p>{scenario.description}</p>
        <h3>Una selección de la red</h3>
        <ul className="atlas-related">
          {scenario.network.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onSelect(id)}>
                {STRUCTURE_BY_ID[id].name}
              </button>
            </li>
          ))}
        </ul>
        <p className="atlas-callout">{scenario.limitations}</p>
        <AtlasSources ids={scenario.references} />
      </>
    );
  if (mode === "transmission")
    return (
      <>
        <p className="atlas-kicker">Mecanismo y proyecciones</p>
        <h2>{transmitter.name}</h2>
        <p>{transmitter.mechanism}</p>
        <h3>Receptores</h3>
        <p>{transmitter.receptors}</p>
        <h3>Retirada de la señal</h3>
        <p>{transmitter.clearance}</p>
        {depth === "detail" && (
          <>
            <h3>Proyecciones</h3>
            <p>{transmitter.projections}</p>
            <h3>Funciones conocidas</h3>
            <p>{transmitter.functions}</p>
          </>
        )}
        <p className="atlas-callout">{transmitter.limits}</p>
        <AtlasSources ids={transmitter.references} />
      </>
    );
  if (mode === "body") {
    const info = BODY_TEXT[bodySystem];
    return (
      <>
        <p className="atlas-kicker">Integración funcional · esquema</p>
        <h2>{info.title}</h2>
        <p>{info.text}</p>
        <ol>
          {info.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="atlas-callout">{info.limit}</p>
        <AtlasSources ids={["autonomic", "stress"]} />
      </>
    );
  }
  return (
    <>
      <p className="atlas-kicker">Comparación educativa · no diagnóstico</p>
      <h2>{condition.name}</h2>
      <h3>
        {comparison ? "Alteración documentada" : "Funcionamiento de referencia"}
      </h3>
      <p>{comparison ? condition.altered : condition.usual}</p>
      <p className="atlas-callout">{condition.limitations}</p>
      <AtlasSources ids={condition.references} />
    </>
  );
}
