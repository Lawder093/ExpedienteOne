/** Navegación pública; los permisos se comprueban por separado en servidor y BD. */
export const microtalentoSections = [
  { id: "configure", slug: "baterias", label: "Preparar batería" },
  { id: "batteries", slug: "ligas", label: "Ligas para candidatos" },
  { id: "sessions", slug: "aplicaciones", label: "Seguimiento" },
  { id: "results", slug: "resultados", label: "Resultados y PDF" },
  { id: "laboratory", slug: "laboratorio", label: "Laboratorio" },
  { id: "reliability", slug: "fiabilidad", label: "Fiabilidad · Interno" },
  { id: "team", slug: "administracion", label: "Administración" },
] as const;
export type MicrotalentoSection = typeof microtalentoSections[number]["id"];
export function microtalentoSection(value: string | null | undefined): MicrotalentoSection {
  return microtalentoSections.find(section => section.slug === value || section.id === value)?.id ?? "configure";
}
export function microtalentoPath(value?: string | null) {
  const section = microtalentoSections.find(section => section.id === microtalentoSection(value))!;
  return section.id === "configure" ? "/microtalento" : `/microtalento?seccion=${section.slug}`;
}
