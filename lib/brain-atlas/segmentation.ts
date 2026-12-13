/** Correspondencia nominal del GLB, no inferencia de coordenadas ni de actividad. */
export function classifyAtlasNode(raw: string): string | null {
  const name = raw.toLowerCase().trim();
  if (
    /artery|vein|sinus|tentorium|falx|plexus|nerve|ventricle|aqueduct|septum|pineal/.test(
      name,
    )
  )
    return null;
  if (/hippocampus\./.test(name)) return "hippocampus";
  if (/basolateral complex|^central nucleus|corticomedial group/.test(name))
    return "amygdala";
  if (/hypothalamus|mamillary body/.test(name)) return "hypothalamus";
  if (/hypophysis/.test(name)) return "pituitary";
  if (/accumbens/.test(name)) return "accumbens";
  if (/substantia nigra/.test(name)) return "substantia-nigra";
  if (/subthalamic nucleus/.test(name)) return "subthalamic";
  if (/caudate/.test(name)) return "caudate";
  if (/putamen/.test(name)) return "putamen";
  if (/globus pallidus/.test(name)) return "pallidum";
  if (
    /thalamus|pulvinar|mediodorsal nucleus|ventral laterodorsal|ventral anterior nucleus|ventral lateroventral|intralaminar|^lateral nucleus|geniculate body/.test(
      name,
    )
  )
    return "thalamus";
  if (/corpus callosum/.test(name)) return "callosum";
  if (/fornix/.test(name)) return "fornix";
  if (/arcuate fasciculus/.test(name)) return "arcuate";
  if (/uncinate fasciculus/.test(name)) return "uncinate";
  if (/corticospinal/.test(name)) return "corticospinal";
  if (/optic radiation/.test(name)) return "optic-radiation";
  if (/tract|fasciculus|radiation|commissure|lemniscus|stria/.test(name))
    return "other-tracts";
  if (/white matter/.test(name)) return "white-matter";
  if (
    /midbrain|peduncle|interpeduncular|red nucleus|colliculus|pons|medulla|pyramid|olive/.test(
      name,
    )
  ) {
    if (/cerebellar/.test(name)) return "cerebellum";
    return "brainstem";
  }
  if (/cerebell|lobule|vermis|flocculus|lingula|declive|culmen/.test(name))
    return "cerebellum";
  if (/insula/.test(name)) return "insula";
  if (/^precentral gyrus/.test(name)) return "motor";
  if (/^postcentral gyrus/.test(name)) return "somatosensory";
  // Las regiones prefrontales de superficie son referencias macroscópicas aproximadas.
  if (/^middle frontal gyrus/.test(name)) return "pfc-dorsolateral";
  if (/orbital|^straight gyrus/.test(name)) return "pfc-orbitofrontal";
  if (/^superior frontal gyrus/.test(name)) return "pfc-medial";
  if (/cingulate/.test(name)) return "cingulate";
  if (/frontal|frontopolar|precentral|paracentral|lat_fis-ant/.test(name))
    return "frontal";
  if (/parietal|angular|supramarginal|postcentral|precuneus|jensen/.test(name))
    return "parietal";
  if (
    /occipital|calcarine|cuneus|lingual|lunate/.test(name) &&
    !/occipitotemporal/.test(name)
  )
    return "occipital";
  if (/temporal|collateral|lat_fis-post/.test(name)) return "temporal";
  return null;
}
export function sourceHemisphere(name: string): "left" | "right" | "midline" {
  return /\.l$/i.test(name.trim())
    ? "left"
    : /\.r$/i.test(name.trim())
      ? "right"
      : "midline";
}
