import { conditionSchema } from "./schema";
const entries = [
  [
    "prefrontal-lesion",
    "Lesión prefrontal",
    ["prefrontal", "cingulate"],
    "Coordinación de metas y ajuste de la conducta.",
    "Pueden observarse dificultades de planificación, flexibilidad o conducta social.",
    ["prefrontal"],
  ],
  [
    "hippocampal-lesion",
    "Lesión hipocampal",
    ["hippocampus", "fornix"],
    "Formación y recuperación de recuerdos en redes temporales y corticales.",
    "Lesiones bilaterales pueden afectar la formación de nuevos recuerdos episódicos sin eliminar todas las memorias.",
    ["memory", "hippocampus"],
  ],
  [
    "stroke",
    "Accidente cerebrovascular",
    ["motor", "somatosensory", "frontal", "temporal"],
    "Tejidos y conexiones dependen de aporte sanguíneo.",
    "Puede afectar movimiento, sensibilidad o lenguaje según territorio y extensión. Se resaltan ejemplos de estructuras, no un territorio vascular ni un infarto calculado.",
    ["stroke"],
  ],
  [
    "tbi",
    "Traumatismo craneoencefálico",
    ["frontal", "temporal", "white-matter"],
    "Redes conectadas permiten la integración de información.",
    "Los mecanismos focales y difusos pueden producir consecuencias heterogéneas. El resaltado no reproduce daño axonal ni una lesión de impacto.",
    ["tbi"],
  ],
  [
    "parkinson",
    "Enfermedad de Parkinson",
    ["substantia-nigra", "putamen", "caudate", "pallidum"],
    "Circuitos nigroestriatales contribuyen al control de acciones.",
    "La degeneración dopaminérgica puede contribuir a síntomas motores; existen componentes no motores y sistemas adicionales.",
    ["parkinson"],
  ],
  [
    "alzheimer",
    "Enfermedad de Alzheimer",
    ["hippocampus", "temporal", "parietal"],
    "Sistemas de memoria y asociación cooperan.",
    "El proceso neurodegenerativo afecta redes y presenta trayectorias diversas; resaltar el hipocampo no representa estadificación ni diagnóstico.",
    ["alzheimer"],
  ],
  [
    "aphasia",
    "Afasias",
    ["frontal", "temporal", "arcuate"],
    "El lenguaje utiliza redes y conexiones corticales.",
    "Pueden variar producción, comprensión y repetición según redes afectadas. No se limita a dos centros fijos.",
    ["language"],
  ],
  [
    "spinal-injury",
    "Lesión medular",
    ["spinal-cord", "corticospinal"],
    "Las vías medulares participan en función motora, sensorial y autonómica.",
    "Los cambios dependen de nivel, extensión y conexiones preservadas. Aquí solo se dispone de un esquema medular.",
    ["spinal"],
  ],
] as const;
export const CONDITIONS = entries.map(
  ([id, name, network, usual, altered, references]) =>
    conditionSchema.parse({
      id,
      name,
      network: [...network],
      usual,
      altered,
      references: [...references],
      limitations:
        "Comparación conceptual, no evolución simulada de enfermedad. No se generan lesiones, imágenes diagnósticas ni predicciones individuales. La evaluación clínica requiere información independiente.",
      reviewedAt: "2026-12-08",
    }),
);
