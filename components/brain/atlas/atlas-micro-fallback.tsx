export function AtlasMicroFallback({
  scale,
  step,
  color,
  transmitterId,
}: {
  scale: "neuron" | "synapse";
  step: number;
  color: string;
  transmitterId: string;
}) {
  const degrades =
    transmitterId === "acetylcholine" || transmitterId === "endorphins";
  const clearance =
    transmitterId === "acetylcholine"
      ? "Hidrólisis · se recupera colina"
      : transmitterId === "endorphins"
        ? "Difusión y degradación por peptidasas"
        : transmitterId === "glutamate"
          ? "Captación neuronal y glial"
          : "Recaptación y metabolismo";
  return (
    <svg
      viewBox="0 0 500 380"
      style={{ width: "100%", height: "100%", maxHeight: 500 }}
      role="img"
      aria-label={
        scale === "neuron"
          ? "Esquema 2D de neurona con soma, dendritas y axón"
          : "Esquema 2D de terminal presináptica, hendidura y receptores"
      }
    >
      {scale === "neuron" ? (
        <>
          <g stroke="#83bdbf" strokeWidth="3" fill="none">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const a = (i * Math.PI) / 4,
                x = 250 + Math.cos(a) * 95,
                y = 190 + Math.sin(a) * 95;
              return (
                <path
                  key={i}
                  d={`M250 190L${x} ${y}l${Math.cos(a + 0.5) * 40} ${Math.sin(a + 0.5) * 40}M${x} ${y}l${Math.cos(a - 0.5) * 40} ${Math.sin(a - 0.5) * 40}`}
                />
              );
            })}
            <path d="M250 190H70" />
          </g>
          <circle
            cx="250"
            cy="190"
            r="28"
            fill="#558994"
            stroke={color}
            strokeWidth="2"
          />
          <text x="285" y="175" fill="#dbe9ef" fontSize="14">
            Soma
          </text>
          <text x="55" y="220" fill="#dbe9ef" fontSize="14">
            Axón
          </text>
          <text x="307" y="85" fill="#dbe9ef" fontSize="14">
            Dendritas
          </text>
        </>
      ) : (
        <>
          <path
            d="M70 70Q250 200 430 70V20H70Z"
            fill="#376573"
            stroke="#7ebac5"
          />
          <path
            d="M70 270Q250 215 430 270V340H70Z"
            fill="#675b80"
            stroke="#b5a1ca"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i}>
              <circle
                cx={
                  step === 3 && transmitterId === "glutamate"
                    ? 445 + (i % 2) * 14
                    : step === 3 && degrades
                      ? 80 + i * 48
                      : 125 + i * 35
                }
                cy={
                  step === 0
                    ? 85
                    : step === 1
                      ? 145 + (i % 3) * 23
                      : step === 2
                        ? 245
                        : degrades || transmitterId === "glutamate"
                          ? 156 + (i % 3) * 17
                          : 90 + (i % 3) * 18
                }
                r={step === 3 && degrades ? 3 : 6}
                fill={color}
              />
              <rect
                x={120 + i * 35}
                y="242"
                width="13"
                height="20"
                rx="5"
                fill={step === 2 ? color : "#e1dce8"}
              />
            </g>
          ))}
          <text x="125" y="40" fill="#eef3f7" fontSize="14">
            Terminal presináptica
          </text>
          <text
            x="250"
            y="208"
            textAnchor="middle"
            fill="#dbe9ef"
            fontSize="14"
          >
            {step === 3 ? clearance : "Hendidura · no a escala"}
          </text>
          <text x="130" y="307" fill="#eef3f7" fontSize="14">
            Receptores postsinápticos
          </text>
        </>
      )}
      <text x="250" y="365" fill="#a6b5c5" fontSize="12" textAnchor="middle">
        Ilustración educativa · no microscopía
      </text>
    </svg>
  );
}
