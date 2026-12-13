import { scenarioSchema, type AtlasScenario } from "./schema";
function scenario(
  id: string,
  name: string,
  description: string,
  network: string[],
  references: string[],
  steps: [string, string, string][],
): AtlasScenario {
  return scenarioSchema.parse({
    id,
    name,
    description,
    network,
    references,
    evidence: "model",
    reviewedAt: "2026-12-08",
    limitations:
      "Recorrido explicativo seleccionado, no mapa exhaustivo, secuencia obligatoria ni actividad medida. El mismo proceso utiliza redes distintas según persona, tarea y contexto.",
    steps: steps.map(([title, text, nodes]) => ({
      title,
      text,
      nodes: nodes.split(","),
    })),
  });
}
export const SCENARIOS = [
  scenario(
    "fear",
    "Miedo",
    "Explorar una señal potencialmente amenazante sin equiparar defensa y experiencia consciente.",
    [
      "thalamus",
      "amygdala",
      "insula",
      "hippocampus",
      "pfc-medial",
      "hypothalamus",
    ],
    ["fear", "amygdala"],
    [
      [
        "Percibir",
        "La información sensorial y el contexto influyen en la interpretación de la situación.",
        "thalamus,hippocampus",
      ],
      [
        "Responder",
        "Sistemas de relevancia y regulación corporal pueden contribuir a respuestas defensivas.",
        "amygdala,insula,hypothalamus",
      ],
      [
        "Reevaluar",
        "La experiencia consciente y la evaluación contextual no se reducen a una sola estructura.",
        "pfc-medial,hippocampus,amygdala",
      ],
    ],
  ),
  scenario(
    "anger",
    "Ira",
    "Considerar valoración, señales corporales y posibilidades de acción.",
    ["insula", "cingulate", "pfc-orbitofrontal", "amygdala", "motor"],
    ["dynamic"],
    [
      [
        "Valorar",
        "El significado del acontecimiento depende del contexto.",
        "pfc-orbitofrontal,amygdala",
      ],
      [
        "Sentir y actuar",
        "Interocepción y organización de acciones interactúan.",
        "insula,cingulate,motor",
      ],
      [
        "Elegir",
        "Los recursos de control pueden modificar la conducta sin borrar la emoción.",
        "cingulate,pfc-orbitofrontal",
      ],
    ],
  ),
  scenario(
    "sadness",
    "Tristeza",
    "Relacionar experiencia afectiva, recuerdos y valoración.",
    ["cingulate", "pfc-medial", "hippocampus", "insula"],
    ["emotion"],
    [
      [
        "Dar significado",
        "Las experiencias se interpretan con información personal y contextual.",
        "pfc-medial,hippocampus",
      ],
      [
        "Experiencia corporal",
        "Las señales internas forman parte de la experiencia.",
        "insula,cingulate",
      ],
      [
        "Contextualizar",
        "No hay una firma anatómica que identifique la tristeza de cualquier persona.",
        "hippocampus,cingulate,pfc-medial",
      ],
    ],
  ),
  scenario(
    "joy",
    "Alegría",
    "Distinguir disfrute, motivación y aprendizaje.",
    ["accumbens", "pfc-orbitofrontal", "cingulate", "insula"],
    ["pleasure"],
    [
      [
        "Encontrar valor",
        "El valor depende del estado y del contexto.",
        "pfc-orbitofrontal,insula",
      ],
      [
        "Disfrutar",
        "El disfrute utiliza redes y mecanismos diferentes de la mera búsqueda de recompensa.",
        "accumbens,pfc-orbitofrontal",
      ],
      [
        "Compartir",
        "El significado de una experiencia agradable también es social y contextual.",
        "cingulate,insula",
      ],
    ],
  ),
  scenario(
    "anxiety",
    "Ansiedad",
    "Explorar anticipación e incertidumbre como procesos distribuidos.",
    ["hippocampus", "amygdala", "insula", "pfc-dorsolateral", "hypothalamus"],
    ["fear", "stress"],
    [
      [
        "Anticipar",
        "La memoria y las expectativas pueden influir en la valoración de incertidumbre.",
        "hippocampus,pfc-dorsolateral",
      ],
      [
        "Prepararse",
        "Pueden intervenir señales corporales y sistemas defensivos.",
        "amygdala,insula,hypothalamus",
      ],
      [
        "Revisar",
        "La ansiedad no se mide ni se diagnostica con esta animación.",
        "pfc-dorsolateral,hippocampus",
      ],
    ],
  ),
  scenario(
    "stress",
    "Estrés",
    "Conectar evaluación contextual y regulación del organismo.",
    [
      "pfc-medial",
      "hippocampus",
      "amygdala",
      "hypothalamus",
      "pituitary",
      "brainstem",
    ],
    ["stress"],
    [
      [
        "Evaluar",
        "La valoración integra contexto y experiencias previas.",
        "pfc-medial,hippocampus,amygdala",
      ],
      [
        "Movilizar",
        "Se relacionan respuestas autonómicas y endocrinas, con tiempos diferentes.",
        "hypothalamus,brainstem,pituitary",
      ],
      [
        "Recuperar",
        "La retroalimentación y el cambio de contexto modulan la respuesta.",
        "hippocampus,hypothalamus,pfc-medial",
      ],
    ],
  ),
  scenario(
    "motivation",
    "Motivación",
    "Vincular expectativas, esfuerzo y selección de acciones.",
    ["accumbens", "pfc-orbitofrontal", "caudate", "motor"],
    ["reward", "pleasure"],
    [
      [
        "Anticipar",
        "Se representa una expectativa sobre resultados.",
        "pfc-orbitofrontal,accumbens",
      ],
      [
        "Actuar",
        "La selección de una conducta utiliza circuitos de acción.",
        "caudate,motor,accumbens",
      ],
      [
        "Actualizar",
        "Los resultados pueden modificar expectativas futuras.",
        "accumbens,pfc-orbitofrontal",
      ],
    ],
  ),
  scenario(
    "attachment",
    "Apego",
    "Explorar integración de señales sociales, memoria y regulación corporal.",
    ["accumbens", "amygdala", "hypothalamus", "pfc-medial", "insula"],
    ["attachment"],
    [
      [
        "Reconocer",
        "La familiaridad y el contexto contribuyen a la relevancia social.",
        "amygdala,pfc-medial",
      ],
      [
        "Relacionarse",
        "Procesos motivacionales y corporales interactúan.",
        "accumbens,insula,hypothalamus",
      ],
      [
        "Contextualizar",
        "Los vínculos no se explican por una sustancia o región única.",
        "pfc-medial,accumbens,insula",
      ],
    ],
  ),
  scenario(
    "reward",
    "Recompensa",
    "Una consecuencia puede actualizar expectativas; dopamina no equivale a placer.",
    ["brainstem", "accumbens", "pfc-orbitofrontal", "caudate"],
    ["reward"],
    [
      [
        "Esperar",
        "Las expectativas influyen en la evaluación del resultado.",
        "pfc-orbitofrontal,accumbens",
      ],
      [
        "Comparar",
        "Algunas neuronas dopaminérgicas señalan diferencias entre resultados y expectativas.",
        "brainstem,accumbens",
      ],
      [
        "Aprender",
        "La señal puede contribuir a modificar elecciones posteriores.",
        "caudate,pfc-orbitofrontal",
      ],
    ],
  ),
  scenario(
    "learning",
    "Aprendizaje",
    "Comparar aprendizaje de experiencias y de acciones.",
    ["hippocampus", "caudate", "cerebellum", "prefrontal"],
    ["hippocampus", "basal", "cerebellum"],
    [
      [
        "Relacionar",
        "La información nueva se relaciona con el contexto.",
        "hippocampus,prefrontal",
      ],
      [
        "Practicar",
        "Circuitos estriatales y cerebelosos participan en distintas formas de aprendizaje.",
        "caudate,cerebellum",
      ],
      [
        "Ajustar",
        "No existe un único mecanismo para todo aprendizaje.",
        "hippocampus,caudate,prefrontal",
      ],
    ],
  ),
  scenario(
    "memory",
    "Memoria",
    "Explorar memoria episódica sin confundirla con todas las memorias.",
    ["hippocampus", "fornix", "thalamus", "temporal", "prefrontal"],
    ["hippocampus", "memory"],
    [
      [
        "Codificar",
        "Sistemas temporales mediales contribuyen a formar recuerdos episódicos.",
        "hippocampus,temporal",
      ],
      [
        "Integrar",
        "Las conexiones relacionan información cortical y diencefálica.",
        "fornix,thalamus,hippocampus",
      ],
      [
        "Recordar",
        "Recuperar implica reconstrucción e interacción con otras redes.",
        "prefrontal,temporal,hippocampus",
      ],
    ],
  ),
  scenario(
    "regulation",
    "Regulación emocional",
    "Observar un ejemplo de reevaluación, no una lucha entre razón y emoción.",
    ["pfc-dorsolateral", "pfc-medial", "cingulate", "amygdala", "insula"],
    ["regulation"],
    [
      [
        "Atender",
        "La tarea puede orientar atención y mantener una meta.",
        "pfc-dorsolateral,cingulate",
      ],
      [
        "Reinterpretar",
        "Cambiar el significado puede modificar la respuesta afectiva.",
        "pfc-medial,amygdala",
      ],
      [
        "Integrar",
        "La regulación varía con estrategia y contexto; no implica apagar la amígdala.",
        "insula,cingulate,pfc-dorsolateral",
      ],
    ],
  ),
  scenario(
    "decisions",
    "Toma de decisiones",
    "Relacionar metas, valor y selección de acciones.",
    ["pfc-dorsolateral", "pfc-orbitofrontal", "accumbens", "caudate"],
    ["prefrontal", "reward"],
    [
      [
        "Representar",
        "Mantener metas ayuda a organizar opciones.",
        "pfc-dorsolateral,pfc-orbitofrontal",
      ],
      [
        "Valorar",
        "Los resultados posibles interactúan con motivación y experiencia.",
        "accumbens,pfc-orbitofrontal",
      ],
      [
        "Elegir",
        "La acción surge de múltiples circuitos, no de un botón cerebral.",
        "caudate,pfc-dorsolateral",
      ],
    ],
  ),
];
export const SCENARIO_BY_ID = Object.fromEntries(
  SCENARIOS.map((s) => [s.id, s]),
);
