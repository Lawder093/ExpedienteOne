/** Solo identifica versiones; las claves y las razones de corrección nunca se incluyen aquí. */
export const REVISIONES_VIGENTES: Record<string, string> = {
  habilidades_conocimientos: "habilidades_conocimientos_v2",
  relacion_terapeutica: "relacion_terapeutica_v2",
  etica_profesionalismo: "etica_profesionalismo_v2",
  conocimientos_autismo: "conocimientos_autismo_v2",
  liderazgo_coordinacion_v1: "liderazgo_coordinacion_v2",
};

export function currentAssignmentId(id: string) {
  const clinical = id.replace(/^clinical-/, "");
  return `clinical-${REVISIONES_VIGENTES[clinical] ?? clinical}`;
}

export function isCurrentTest(id: string) { return !Object.hasOwn(REVISIONES_VIGENTES, id.replace(/^clinical-/, "")); }
