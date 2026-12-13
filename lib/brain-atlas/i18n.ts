/** Preparado por idioma, sin cambiar los identificadores ni duplicar el motor. */
export const ATLAS_MESSAGES = {
  es: {
    title: "Cerebro",
    subtitle: "Un atlas para mirar más profundo.",
    educational: "Atlas educativo · No diagnóstico",
    anatomy: "Anatomía",
    networks: "Procesos y redes",
    transmission: "Neurotransmisión",
    body: "Cerebro y organismo",
    conditions: "Lesiones y alteraciones",
    search: "Buscar una estructura",
    select: "Selecciona una estructura",
    review: "Revisión documental",
    sources: "Fuentes y límites",
    reset: "Restablecer vista",
  },
};
export type AtlasLocale = keyof typeof ATLAS_MESSAGES;
export function atlasMessages(locale: AtlasLocale = "es") {
  return ATLAS_MESSAGES[locale];
}
