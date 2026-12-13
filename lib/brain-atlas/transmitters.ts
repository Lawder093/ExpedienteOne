import { transmitterSchema, type AtlasTransmitter } from "./schema";
const reviewedAt = "2026-12-08";
export const TRANSMITTERS: AtlasTransmitter[] = [
  {
    id: "dopamine",
    name: "Dopamina",
    color: "#e3b45e",
    mechanism:
      "Monoamina que modula circuitos mediante receptores acoplados a proteínas G.",
    receptors: "Familias D1-like (D1, D5) y D2-like (D2, D3, D4).",
    clearance:
      "Recaptación, entre otros mecanismos, por DAT; metabolismo por MAO y COMT.",
    projections:
      "Las cuatro vías son esquemas de proyección; el área tegmental ventral y la eminencia media no están segmentadas aquí.",
    functions:
      "Movimiento, motivación, regulación endocrina y aprendizaje; algunas señales codifican error de predicción.",
    limits:
      "No representa concentración, liberación real ni placer. La acción depende del receptor y circuito.",
    references: ["amines", "reward"],
    network: [
      "brainstem",
      "substantia-nigra",
      "accumbens",
      "pfc-dorsolateral",
      "caudate",
      "hypothalamus",
      "pituitary",
    ],
    reviewedAt,
    routes: [
      {
        id: "mesolimbic",
        name: "Mesolímbica",
        from: "brainstem",
        to: "accumbens",
        detail:
          "ATV hacia estriado ventral y otros destinos. El punto de origen se sitúa en la región del tronco como aproximación, no identifica la ATV.",
      },
      {
        id: "mesocortical",
        name: "Mesocortical",
        from: "brainstem",
        to: "pfc-dorsolateral",
        detail:
          "ATV hacia territorios corticales; trazado didáctico, sin tractografía.",
      },
      {
        id: "nigrostriatal",
        name: "Nigroestriatal",
        from: "substantia-nigra",
        to: "caudate",
        detail:
          "Sustancia negra pars compacta hacia estriado dorsal, incluido caudado y putamen.",
      },
      {
        id: "tuberoinfundibular",
        name: "Tuberoinfundibular",
        from: "hypothalamus",
        to: "pituitary",
        detail:
          "Neuronas hipotalámicas liberan dopamina en eminencia media; llega por circulación portal e inhibe prolactina. La línea no es un axón directo a toda la hipófisis.",
      },
    ],
  },
  {
    id: "serotonin",
    name: "Serotonina",
    color: "#ba9fdf",
    mechanism: "Monoamina con acciones dependientes del receptor.",
    receptors:
      "Familias 5-HT; 5-HT3 es ionotrópico, las restantes son metabotrópicas.",
    clearance: "Recaptación por SERT y metabolismo, principalmente por MAO.",
    projections:
      "Núcleos del rafe con proyecciones extensas; rafe no segmentado.",
    functions: "Modula sueño, apetito y procesamiento afectivo.",
    limits:
      "No es la molécula de la felicidad ni una explicación única de la depresión.",
    references: ["amines", "chemistry"],
    network: ["brainstem", "prefrontal", "hippocampus"],
    routes: [],
    reviewedAt,
  },
  {
    id: "norepinephrine",
    name: "Noradrenalina",
    color: "#8cb8df",
    mechanism: "Catecolamina neuromoduladora.",
    receptors: "Receptores adrenérgicos α y β, metabotrópicos.",
    clearance: "Recaptación por NET y metabolismo por MAO y COMT.",
    projections: "Locus coeruleus y otras poblaciones; locus no segmentado.",
    functions: "Atención, alerta y adaptación a demandas.",
    limits:
      "La animación no permite deducir niveles ni identificar una respuesta de estrés individual.",
    references: ["amines", "stress"],
    network: ["brainstem", "prefrontal", "thalamus"],
    routes: [],
    reviewedAt,
  },
  {
    id: "glutamate",
    name: "Glutamato",
    color: "#7bc5ba",
    mechanism: "Principal transmisor excitador del SNC maduro.",
    receptors: "AMPA, NMDA y kainato; también receptores metabotrópicos mGluR.",
    clearance:
      "Transportadores EAAT en neuronas y glía; ciclo glutamato-glutamina.",
    projections: "Distribución extensa, no una sola vía cerebral.",
    functions: "Transmisión excitadora y mecanismos de plasticidad sináptica.",
    limits:
      "Su efecto depende de receptores, tiempo y contexto celular; no significa aprendizaje por sí solo.",
    references: ["chemistry", "synapse"],
    network: ["frontal", "hippocampus"],
    routes: [],
    reviewedAt,
  },
  {
    id: "gaba",
    name: "GABA",
    color: "#c2b490",
    mechanism:
      "Principal transmisor inhibidor del encéfalo adulto; se sintetiza a partir de glutamato.",
    receptors: "GABA-A: canal; GABA-B: receptor metabotrópico.",
    clearance: "Recaptación por transportadores GAT y metabolismo.",
    projections:
      "Interneuronas locales y proyecciones, por ejemplo estriatales.",
    functions: "Modula excitabilidad en circuitos.",
    limits:
      "En desarrollo y según gradientes iónicos puede tener efectos distintos; no equivale a calma.",
    references: ["gaba"],
    network: ["frontal", "putamen", "cerebellum"],
    routes: [],
    reviewedAt,
  },
  {
    id: "acetylcholine",
    name: "Acetilcolina",
    color: "#e4a7bb",
    mechanism: "Actúa en SNC, ganglios autónomos y unión neuromuscular.",
    receptors: "Nicotínicos ionotrópicos y muscarínicos metabotrópicos.",
    clearance:
      "Hidrólisis por acetilcolinesterasa; se recupera colina, no acetilcolina intacta.",
    projections:
      "Poblaciones de prosencéfalo basal y tronco, además del sistema periférico; núcleos basales colinérgicos no segmentados.",
    functions: "Atención, memoria y regulación periférica, según circuito.",
    limits:
      "No toda sinapsis colinérgica es excitadora. Se ilustra hidrólisis, no recaptación de ACh.",
    references: ["acetylcholine", "autonomic"],
    network: ["brainstem", "hippocampus", "prefrontal"],
    routes: [],
    reviewedAt,
  },
  {
    id: "endorphins",
    name: "Endorfinas",
    color: "#c6a3d2",
    mechanism: "Péptidos opioides endógenos; β-endorfina procede de POMC.",
    receptors:
      "Receptores opioides, con afinidad relevante por μ; familia metabotrópica.",
    clearance:
      "Difusión y degradación por peptidasas; no un transportador de recaptación equivalente a DAT.",
    projections: "Sistemas hipotalámicos y otros circuitos de modulación.",
    functions:
      "Modulación del dolor y respuestas al estrés, entre otras funciones.",
    limits:
      "No son una medida de bienestar. La visualización de partículas no representa moléculas a escala.",
    references: ["peptides"],
    network: ["hypothalamus", "brainstem", "accumbens"],
    routes: [],
    reviewedAt,
  },
].map((t) => transmitterSchema.parse(t));
export const TRANSMITTER_BY_ID = Object.fromEntries(
  TRANSMITTERS.map((t) => [t.id, t]),
);
export const SYNAPTIC_STEPS = [
  "Síntesis y almacenamiento",
  "Señal y liberación",
  "Unión a receptores",
  "Retirada o degradación",
];
