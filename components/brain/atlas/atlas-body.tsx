"use client";
import { useId } from "react";
export type BodySystem =
  | "sympathetic"
  | "parasympathetic"
  | "vagus"
  | "hpa"
  | "recovery";
export const BODY_SYSTEMS = [
  { id: "sympathetic", name: "Simpático" },
  { id: "parasympathetic", name: "Parasimpático" },
  { id: "vagus", name: "Nervio vago" },
  { id: "hpa", name: "Eje HHA" },
  { id: "recovery", name: "Recuperación" },
] as const;
export const BODY_TEXT: Record<
  BodySystem,
  { title: string; text: string; steps: string[]; limit: string }
> = {
  sympathetic: {
    title: "Movilizar recursos",
    text: "Salida toracolumbar con relevos ganglionares. Puede aumentar actividad cardiovascular y redistribuir recursos según la demanda.",
    steps: [
      "Hipotálamo y tronco integran señales",
      "Neuronas preganglionares toracolumbares",
      "Ganglios y órganos diana",
    ],
    limit:
      "El simpático no es siempre perjudicial; su acción depende del órgano y del contexto.",
  },
  parasympathetic: {
    title: "Regulación craneosacra",
    text: "Incluye salidas craneales y sacras. Participa en regulación de órganos, digestión y control cardiovascular.",
    steps: [
      "Tronco y salida sacra",
      "Ganglios próximos al órgano",
      "Acciones específicas en órganos",
    ],
    limit:
      "No equivale a apagar el simpático. Los sistemas pueden coordinarse y no todos los órganos reciben el mismo patrón.",
  },
  vagus: {
    title: "Un intercambio entre encéfalo y organismo",
    text: "El nervio vago lleva señales aferentes y eferentes entre tronco y territorios torácicos y abdominales. Participa en regulación cardíaca y visceral.",
    steps: [
      "Aferencias viscerales al tronco",
      "Integración en circuitos centrales",
      "Eferencias hacia órganos",
    ],
    limit:
      "No es toda la vía parasimpática. El dibujo no delimita ramas, calibres o trayectos quirúrgicos.",
  },
  hpa: {
    title: "Una vía hormonal, no un cable neuronal",
    text: "Hipotálamo: CRH. Adenohipófisis: ACTH. Corteza suprarrenal: glucocorticoides. Hay retroalimentación sobre distintos niveles.",
    steps: [
      "Hipotálamo · CRH",
      "Adenohipófisis · ACTH",
      "Corteza suprarrenal · cortisol",
    ],
    limit:
      "Los pasos no tienen la velocidad de la animación. No se representa concentración hormonal ni respuesta individual.",
  },
  recovery: {
    title: "Recuperación contextual",
    text: "Al cambiar las demandas, mecanismos centrales, autonómicos y endocrinos participan en el ajuste fisiológico.",
    steps: [
      "Cambian las demandas del entorno",
      "Se reajusta la regulación autonómica",
      "La retroalimentación endocrina contribuye al ajuste",
    ],
    limit:
      "No es una técnica de tratamiento, un estado garantizado ni una medida de recuperación psicológica.",
  },
};
export function AtlasBody({
  system,
  step,
  onSelect,
}: {
  system: BodySystem;
  step: number;
  onSelect: (id: string) => void;
}) {
  const id = useId(),
    color =
      system === "sympathetic"
        ? "#e49ab3"
        : system === "hpa"
          ? "#f4b827"
          : "#7accc4";
  const hpa = system === "hpa",
    sym = system === "sympathetic";
  return (
    <svg
      viewBox="0 0 460 600"
      style={{ width: "100%", height: "100%", maxHeight: 650 }}
      role="group"
      aria-label="Esquema funcional del sistema nervioso y organismo, proporciones no anatómicas"
    >
      <defs>
        <marker
          id={id}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
        </marker>
      </defs>
      <path
        d="M230 27c-32 0-53 24-53 55 0 29 15 49 30 59l-9 29-57 23c-21 12-29 42-32 81l-16 108 20 4 31-108 18-18-9 125 16 156h35l26-145 26 145h35l16-156-9-125 18 18 31 108 20-4-16-108c-3-39-11-69-32-81l-57-23-9-29c15-10 30-30 30-59 0-31-21-55-53-55Z"
        fill="#17222c"
        stroke="#556575"
        strokeWidth="1.3"
      />
      <g
        role="button"
        tabIndex={0}
        aria-label="Seleccionar tronco encefálico"
        onClick={() => onSelect("brainstem")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect("brainstem");
          }
        }}
      >
        <path
          d="M203 62q-19 13-12 35t37 12q23 12 38-8t-4-37q-17-20-34-2-13-10-25 0"
          fill="#48858d"
          stroke="#8fd3d1"
        />
        <path d="M230 108V158" stroke="#8fd3d1" strokeWidth="8" />
      </g>
      <path d="M230 157V390" stroke="#76959d" strokeWidth="8" />
      <path
        d="M230 157V390"
        stroke={color}
        strokeWidth="3"
        opacity={step === 1 ? 1 : 0.35}
      />
      {[-1, 1].map((side) => (
        <g key={side} opacity={hpa ? 0.15 : 1}>
          <path
            d={`M${230 + side * 14} 168V365`}
            stroke={sym ? color : "#5d7180"}
            strokeWidth="2"
          />
          {[190, 225, 260, 295, 330].map((y) => (
            <path
              key={y}
              d={`M230 ${y}Q${230 + side * 28} ${y - 10} ${230 + side * 45} ${y + 8}`}
              stroke={sym ? color : "#546979"}
              fill="none"
              strokeWidth="1.5"
            />
          ))}
          {!sym && (
            <path
              d={`M230 134Q${230 + side * 45} 170 ${230 + side * 28} 270T${230 + side * 24} 355`}
              stroke={color}
              strokeWidth="2.5"
              fill="none"
              markerEnd={`url(#${id})`}
            />
          )}
        </g>
      ))}
      <path
        d="M222 233c-27-25-47 5-30 26l31 29 31-29c17-21-3-51-32-26"
        fill="#8c4c66"
        stroke="#d79caf"
        strokeWidth="1.2"
      />
      <path
        d="M190 191q-24 9-24 49t27 24V191m77 0q24 9 24 49t-27 24V191"
        fill="#345766"
        stroke="#83afbd"
      />
      <ellipse
        cx="250"
        cy="324"
        rx="27"
        ry="18"
        fill="#5e5579"
        stroke="#b4a4cd"
      />
      <path
        d="M197 307q-24 2-15 30t17-5m64-25q24 2 15 30t-17-5"
        fill="#776952"
        stroke="#d7bf87"
      />
      <path
        d="M181 302L191 288L201 303Z M261 302L272 290L283 302Z"
        fill={hpa ? "#f4b827" : "#aa956c"}
        stroke="#d6bd84"
        strokeWidth="1"
      />
      {hpa && (
        <g
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeDasharray="5 5"
          markerEnd={`url(#${id})`}
        >
          <path d="M230 89L237 124" />
          <path d="M237 124Q337 198 277 300" />
          <path d="M277 300Q358 103 249 89" opacity=".5" />
        </g>
      )}
      <circle
        cx={hpa ? (step === 0 ? 230 : step === 1 ? 237 : 277) : 230}
        cy={
          hpa
            ? step === 0
              ? 89
              : step === 1
                ? 124
                : 300
            : step === 0
              ? 132
              : step === 1
                ? 225
                : 345
        }
        r="7"
        fill={color}
      />
      <g fill="#c4cfda" fontSize="13">
        <text x="30" y="76">
          Encéfalo
        </text>
        <text x="310" y="161">
          Tronco
        </text>
        <text x="316" y="211">
          Pulmones
        </text>
        <text x="315" y="253">
          Corazón
        </text>
        <text x="30" y="365">
          Médula
        </text>
        {hpa && (
          <>
            <text x="292" y="105">
              CRH / ACTH
            </text>
            <text x="305" y="310">
              Suprarrenal
            </text>
          </>
        )}
      </g>
      <text x="230" y="580" fill="#a6b5c5" fontSize="12" textAnchor="middle">
        Esquema propio · no anatomía periférica a escala
      </text>
    </svg>
  );
}
