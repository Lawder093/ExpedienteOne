import { CATEGORY_NAMES } from "@/lib/brain-atlas/structures";
import { searchStructures, type AtlasMode } from "@/lib/brain-atlas/state";
import { SCENARIOS } from "@/lib/brain-atlas/scenarios";
import { TRANSMITTERS, SYNAPTIC_STEPS } from "@/lib/brain-atlas/transmitters";
import { CONDITIONS } from "@/lib/brain-atlas/conditions";
import { BODY_SYSTEMS, BODY_TEXT, type BodySystem } from "./atlas-body";
export function AtlasSidebar({
  mode,
  selected,
  query,
  category,
  setQuery,
  setCategory,
  onSelect,
  scenarioId,
  setScenario,
  transmitterId,
  setTransmitter,
  routeId,
  setRoute,
  conditionId,
  setCondition,
  comparison,
  setComparison,
  step,
  setStep,
  synapseStep,
  setSynapseStep,
  bodySystem,
  setBodySystem,
}: {
  mode: AtlasMode;
  selected: string;
  query: string;
  category: string;
  setQuery: (v: string) => void;
  setCategory: (v: string) => void;
  onSelect: (id: string) => void;
  scenarioId: string;
  setScenario: (id: string) => void;
  transmitterId: string;
  setTransmitter: (id: string) => void;
  routeId: string;
  setRoute: (id: string) => void;
  conditionId: string;
  setCondition: (id: string) => void;
  comparison: boolean;
  setComparison: (v: boolean) => void;
  step: number;
  setStep: (v: number) => void;
  synapseStep: number;
  setSynapseStep: (v: number) => void;
  bodySystem: BodySystem;
  setBodySystem: (v: BodySystem) => void;
}) {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!,
    t = TRANSMITTERS.find((t) => t.id === transmitterId)!;
  return (
    <>
      {mode === "anatomy" && (
        <>
          <label htmlFor="atlas-search">Buscar anatomía</label>
          <input
            id="atlas-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hipocampo, ínsula…"
            autoComplete="off"
          />
          <label htmlFor="atlas-category">Explorar por categoría</label>
          <select
            id="atlas-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">Todas las estructuras</option>
            {Object.entries(CATEGORY_NAMES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <div
            className="atlas-structure-list"
            role="group"
            aria-label="Estructuras anatómicas"
          >
            {searchStructures(query, category).map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === selected}
                onClick={() => onSelect(s.id)}
              >
                <span
                  className="atlas-swatch"
                  aria-hidden="true"
                  style={{ background: s.color }}
                />
                {s.name}
              </button>
            ))}
            {!searchStructures(query, category).length && (
              <p role="status">No hay coincidencias. Prueba otra palabra.</p>
            )}
          </div>
        </>
      )}
      {mode === "networks" && (
        <>
          <label htmlFor="atlas-scenario">Explorar un proceso</label>
          <select
            id="atlas-scenario"
            value={scenarioId}
            onChange={(e) => setScenario(e.target.value)}
          >
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <p className="atlas-small">
            Los pasos ayudan a seguir el ejemplo. No representan una secuencia
            neural universal.
          </p>
          <ol className="atlas-step-list">
            {scenario.steps.map((s, i) => (
              <li key={s.title}>
                <button
                  type="button"
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => setStep(i)}
                >
                  {s.title}
                </button>
                {step === i && <p>{s.text}</p>}
              </li>
            ))}
          </ol>
        </>
      )}
      {mode === "transmission" && (
        <>
          <label htmlFor="atlas-transmitter">Sistema químico</label>
          <select
            id="atlas-transmitter"
            value={transmitterId}
            onChange={(e) => setTransmitter(e.target.value)}
          >
            {TRANSMITTERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {t.routes.length > 0 && (
            <>
              <label htmlFor="atlas-route">Vías dopaminérgicas</label>
              <select
                id="atlas-route"
                value={routeId}
                onChange={(e) => setRoute(e.target.value)}
              >
                {t.routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <p className="atlas-small">
                {t.routes.find((r) => r.id === routeId)?.detail}
              </p>
            </>
          )}
          <h3>Explorar la sinapsis</h3>
          <ol className="atlas-step-list">
            {SYNAPTIC_STEPS.map((name, i) => (
              <li key={name}>
                <button
                  type="button"
                  aria-current={synapseStep === i ? "step" : undefined}
                  onClick={() => setSynapseStep(i)}
                >
                  {name}
                </button>
              </li>
            ))}
          </ol>
          <p className="atlas-small">
            La escala neuronal y sináptica es didáctica. No tiene proporciones
            ni tiempos de microscopía.
          </p>
        </>
      )}
      {mode === "body" && (
        <>
          <label htmlFor="atlas-system">Sistema o proceso</label>
          <select
            id="atlas-system"
            value={bodySystem}
            onChange={(e) => setBodySystem(e.target.value as BodySystem)}
          >
            {BODY_SYSTEMS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <ol className="atlas-step-list">
            {BODY_TEXT[bodySystem].steps.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => setStep(i)}
                >
                  {s}
                </button>
              </li>
            ))}
          </ol>
          <p className="atlas-small">
            Órganos y vías dibujados como esquema. No simula constantes vitales
            ni hormonas.
          </p>
        </>
      )}
      {mode === "conditions" && (
        <>
          <label htmlFor="atlas-condition">Alteración o lesión</label>
          <select
            id="atlas-condition"
            value={conditionId}
            onChange={(e) => setCondition(e.target.value)}
          >
            {CONDITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div
            className="atlas-toggle"
            role="group"
            aria-label="Comparación funcional"
          >
            <button
              type="button"
              aria-pressed={!comparison}
              onClick={() => setComparison(false)}
            >
              Referencia
            </button>
            <button
              type="button"
              aria-pressed={comparison}
              onClick={() => setComparison(true)}
            >
              Alteración
            </button>
          </div>
          <p className="atlas-small">
            Solo cambia el resaltado y la explicación. No se generan lesiones
            artificiales en el modelo.
          </p>
        </>
      )}
    </>
  );
}
