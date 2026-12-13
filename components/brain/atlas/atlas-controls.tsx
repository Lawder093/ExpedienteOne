import type { AtlasView, AtlasScale, AtlasMode } from "@/lib/brain-atlas/state";
import type { CameraCommand } from "../brain-canvas";
export function AtlasControls({
  view,
  updateView,
  scale,
  setScale,
  mode,
  is3d,
  playing,
  setPlaying,
  autoRotate,
  setAutoRotate,
  connections,
  setConnections,
  onCommand,
}: {
  view: AtlasView;
  updateView: (patch: Partial<AtlasView>) => void;
  scale: AtlasScale;
  setScale: (s: AtlasScale) => void;
  mode: AtlasMode;
  is3d: boolean;
  playing: boolean;
  setPlaying: (v: boolean) => void;
  autoRotate: boolean;
  setAutoRotate: (v: boolean) => void;
  connections: boolean;
  setConnections: (v: boolean) => void;
  onCommand: (cmd: CameraCommand["type"]) => void;
}) {
  return (
    <details className="atlas-settings">
      <summary>Controles de visualización</summary>
      <div className="atlas-settings-grid">
        <fieldset disabled={scale !== "brain" || mode === "body"}>
          <legend>Superficies</legend>
          <label htmlFor="atlas-opacity">
            Opacidad · {Math.round(view.opacity * 100)} %
          </label>
          <input
            id="atlas-opacity"
            type="range"
            min=".08"
            max="1"
            step=".01"
            value={view.opacity}
            onChange={(e) => updateView({ opacity: +e.target.value })}
          />
          <label htmlFor="atlas-separation">Separación de hemisferios</label>
          <input
            id="atlas-separation"
            type="range"
            min="0"
            max=".6"
            step=".02"
            value={view.separation}
            onChange={(e) => updateView({ separation: +e.target.value })}
          />
          <label htmlFor="atlas-hemisphere">Hemisferio</label>
          <select
            id="atlas-hemisphere"
            value={view.hemisphere}
            onChange={(e) =>
              updateView({
                hemisphere: e.target.value as AtlasView["hemisphere"],
              })
            }
          >
            <option value="both">Ambos hemisferios</option>
            <option value="left">Izquierdo</option>
            <option value="right">Derecho</option>
          </select>
          <label htmlFor="atlas-layer">Capa visible</label>
          <select
            id="atlas-layer"
            value={view.layer}
            onChange={(e) =>
              updateView({ layer: e.target.value as AtlasView["layer"] })
            }
          >
            <option value="all">Todas</option>
            <option value="cortex">Corteza</option>
            <option value="deep">Estructuras profundas</option>
            <option value="tracts">Sustancia blanca</option>
          </select>
          <label className="atlas-check">
            <input
              type="checkbox"
              checked={view.isolate}
              onChange={(e) => updateView({ isolate: e.target.checked })}
            />
            Aislar selección o red
          </label>
        </fieldset>
        <fieldset>
          <legend>Recorte de superficies</legend>
          <label htmlFor="atlas-slice">Plano</label>
          <select
            id="atlas-slice"
            disabled={!is3d || scale !== "brain" || mode === "body"}
            value={view.slice}
            onChange={(e) =>
              updateView({ slice: e.target.value as AtlasView["slice"] })
            }
          >
            <option value="none">Sin corte</option>
            <option value="sagittal">Sagital</option>
            <option value="coronal">Coronal</option>
            <option value="axial">Axial</option>
          </select>
          <label htmlFor="atlas-offset">Desplazar plano</label>
          <input
            id="atlas-offset"
            type="range"
            min="-1.4"
            max="1.4"
            step=".02"
            disabled={
              !is3d ||
              view.slice === "none" ||
              scale !== "brain" ||
              mode === "body"
            }
            value={view.sliceOffset}
            onChange={(e) => updateView({ sliceOffset: +e.target.value })}
          />
          <p className="atlas-small">
            Ejes del recurso: X positivo = izquierda; Y = superior; Z =
            anterior. Los cortes recortan superficies: no son secciones de RM ni
            muestran tejido reconstruido.
          </p>
        </fieldset>
        <fieldset>
          <legend>Movimiento y escala</legend>
          <label htmlFor="atlas-scale">Escala educativa</label>
          <select
            id="atlas-scale"
            disabled={mode === "body"}
            value={scale}
            onChange={(e) => setScale(e.target.value as AtlasScale)}
          >
            <option value="brain">Encéfalo · superficies anatómicas</option>
            <option value="neuron">Neurona · esquema</option>
            <option value="synapse">Sinapsis · esquema</option>
          </select>
          <label className="atlas-check">
            <input
              type="checkbox"
              checked={playing}
              onChange={(e) => setPlaying(e.target.checked)}
            />
            Animar esquemas
          </label>
          <label className="atlas-check">
            <input
              type="checkbox"
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
              disabled={!is3d || mode === "body"}
            />
            Giro automático
          </label>
          <label className="atlas-check">
            <input
              type="checkbox"
              checked={connections}
              onChange={(e) => setConnections(e.target.checked)}
            />
            Conexiones didácticas
          </label>
        </fieldset>
      </div>
      {is3d && mode !== "body" && (
        <div
          className="atlas-camera-buttons"
          role="group"
          aria-label="Cámara accesible"
        >
          {(
            [
              ["left", "Girar izquierda"],
              ["right", "Girar derecha"],
              ["up", "Girar arriba"],
              ["down", "Girar abajo"],
              ["in", "Acercar"],
              ["out", "Alejar"],
              ["lateral", "Vista lateral"],
              ["superior", "Vista superior"],
              ["posterior", "Vista posterior"],
              ["reset", "Restablecer vista"],
            ] as const
          ).map(([cmd, text]) => (
            <button key={cmd} type="button" onClick={() => onCommand(cmd)}>
              {text}
            </button>
          ))}
        </div>
      )}
    </details>
  );
}
