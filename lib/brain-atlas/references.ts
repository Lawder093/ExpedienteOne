import { referenceSchema } from "./schema";
const reviewedAt = "2026-12-08";
const book = (id: string, title: string, nbk: string) => ({
  id,
  title,
  citation: `${title}. NCBI Bookshelf; consultar autoría y actualización en la fuente.`,
  url: `https://www.ncbi.nlm.nih.gov/books/${nbk}/`,
  kind: "textbook" as const,
  reviewedAt,
});
const paper = (
  id: string,
  title: string,
  citation: string,
  identifier: string,
) => ({
  id,
  title,
  citation,
  url: identifier.startsWith("10.")
    ? `https://doi.org/${identifier}`
    : `https://pubmed.ncbi.nlm.nih.gov/${identifier}/`,
  kind: "review" as const,
  reviewedAt,
});
export const REFERENCES = [
  book(
    "surface",
    "The Lateral Surface of the Brain — Purves et al., Neuroscience (2001)",
    "NBK10811",
  ),
  book("cortex", "Neuroanatomy, Cerebral Cortex", "NBK537247"),
  book("frontal", "Neuroanatomy, Frontal Cortex", "NBK554483"),
  book("insula", "Insular Cortex", "NBK570606"),
  book("hippocampus", "Neuroanatomy, Hippocampus", "NBK482171"),
  book("amygdala", "Neuroanatomy, Amygdala", "NBK537102"),
  book("thalamus", "Neuroanatomy, Thalamus", "NBK542184"),
  book("hypothalamus", "Neuroanatomy, Hypothalamus", "NBK525993"),
  book("callosum", "Neuroanatomy, Corpus Callosum", "NBK448209"),
  book("temporal", "Neuroanatomy, Temporal Lobe", "NBK519512"),
  book("occipital", "Neuroanatomy, Occipital Lobe", "NBK544320"),
  book("cns", "Anatomy, Central Nervous System", "NBK542179"),
  book("cerebellum", "Neuroanatomy, Cerebellar Dysfunction", "NBK545251"),
  book("basal", "Neuroanatomy, Basal Ganglia", "NBK537141"),
  book("brainstem", "Neuroanatomy, Brainstem", "NBK544297"),
  book("spinal", "Neuroanatomy, Spinal Cord", "NBK559056"),
  book("autonomic", "Anatomy, Autonomic Nervous System", "NBK539845"),
  book("synapse", "Synaptic Transmission — Purves et al. (2001)", "NBK11001"),
  book("transmitters", "Neurotransmitters — Purves et al. (2001)", "NBK10795"),
  book("gaba", "GABA and Glycine — Purves et al. (2001)", "NBK11084"),
  book("amines", "The Biogenic Amines — Purves et al. (2001)", "NBK11035"),
  book("acetylcholine", "Acetylcholine — Purves et al. (2001)", "NBK11143"),
  book(
    "peptides",
    "Peptide Neurotransmitters — Purves et al. (2001)",
    "NBK10873",
  ),
  book("chemistry", "Physiology, Neurotransmitters", "NBK539894"),
  paper(
    "prefrontal",
    "An integrative theory of prefrontal cortex function",
    "Miller EK, Cohen JD. Annu Rev Neurosci. 2001;24:167–202. PMID: 11283309.",
    "11283309",
  ),
  paper(
    "emotion",
    "A Network Model of the Emotional Brain",
    "Pessoa L. Trends Cogn Sci. 2017;21:357–371. DOI: 10.1016/j.tics.2017.03.002.",
    "28363681",
  ),
  paper(
    "dynamic",
    "Dynamic Networks in the Emotional Brain",
    "Pessoa L. Neuroscientist. 2017. PMID: 27784761.",
    "27784761",
  ),
  paper(
    "regulation",
    "Cognitive reappraisal of emotion: a meta-analysis of human neuroimaging studies",
    "Buhle JT et al. Cereb Cortex. 2014. PMID: 23765157.",
    "23765157",
  ),
  paper(
    "stress",
    "Physiology and neurobiology of stress and adaptation: central role of the brain",
    "McEwen BS. Physiol Rev. 2007;87:873–904. DOI: 10.1152/physrev.00041.2006.",
    "17615391",
  ),
  paper(
    "reward",
    "Dopamine reward prediction-error signalling: a two-component response",
    "Schultz W. Nat Rev Neurosci. 2016;17:183–195. DOI: 10.1038/nrn.2015.26.",
    "26865020",
  ),
  paper(
    "pleasure",
    "Pleasure systems in the brain",
    "Berridge KC, Kringelbach ML. Neuron. 2015. PMID: 25950633.",
    "25950633",
  ),
  paper(
    "attachment",
    "The Neurobiology of Human Attachments",
    "Feldman R. Trends Cogn Sci. 2017. PMID: 28041836.",
    "28041836",
  ),
  {
    ...paper(
      "memory",
      "Loss of recent memory after bilateral hippocampal lesions",
      "Scoville WB, Milner B. J Neurol Neurosurg Psychiatry. 1957. PMID: 13406589.",
      "13406589",
    ),
    kind: "study" as const,
  },
  paper(
    "fear",
    "Using Neuroscience to Help Understand Fear and Anxiety: A Two-System Framework",
    "LeDoux JE, Pine DS. Am J Psychiatry. 2016;173:1083–1093. DOI: 10.1176/appi.ajp.2016.16030353.",
    "10.1176/appi.ajp.2016.16030353",
  ),
  paper(
    "stroke",
    "Stroke",
    "Campbell BCV, Khatri P. Lancet. 2020. PMID: 32653056.",
    "32653056",
  ),
  paper(
    "tbi",
    "Traumatic brain injury: progress and challenges in prevention, clinical care, and research",
    "Maas AIR et al. Lancet Neurol. 2022. PMID: 36183712.",
    "36183712",
  ),
  paper(
    "parkinson",
    "Parkinson’s disease",
    "Bloem BR, Okun MS, Klein C. Lancet. 2021. PMID: 33848468.",
    "33848468",
  ),
  paper(
    "alzheimer",
    "Alzheimer’s disease",
    "Scheltens P et al. Lancet. 2021. PMID: 33667416.",
    "33667416",
  ),
  paper(
    "language",
    "The cortical organization of speech processing",
    "Hickok G, Poeppel D. Nat Rev Neurosci. 2007;8:393–402. DOI: 10.1038/nrn2113.",
    "10.1038/nrn2113",
  ),
  {
    id: "model",
    title:
      "Brain Project / Z-Anatomy / BodyParts3D — procedencia de las mallas",
    citation:
      "© Z-Anatomy contributors and BodyParts3D / DBCLS. Asset y metadatos anatómicos: CC BY-SA 4.0. Adaptación Microrealidades: segmentación nominal y LOD; no validación clínica.",
    url: "https://github.com/itayinbarr/brainproject#attribution--licence",
    kind: "atlas" as const,
    reviewedAt,
  },
].map((item) => referenceSchema.parse(item));
export const REFERENCE_BY_ID = Object.fromEntries(
  REFERENCES.map((r) => [r.id, r]),
);
