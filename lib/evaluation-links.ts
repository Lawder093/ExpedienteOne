/** Una sola construcción de ligas privadas, sin enlaces incompletos que parezcan válidos. */
export function candidateEvaluationPath(code: string, accessToken: string | null | undefined): string {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(normalized)) throw new Error("El código de aplicación no es válido.");
  if (!accessToken || !/^[A-Za-z0-9_-]{16,256}$/.test(accessToken)) throw new Error("Esta aplicación no tiene un acceso privado válido. Genera una liga nueva desde su batería.");
  // La credencial forma parte de la ruta: no depende de parámetros que un enlace intermediario pueda omitir.
  return `/evaluacion/${encodeURIComponent(normalized)}/acceso/${encodeURIComponent(accessToken)}`;
}

export function candidateEvaluationLink(origin: string, code: string, accessToken: string | null | undefined): string {
  const base = new URL(origin);
  if (base.protocol !== "https:" && base.protocol !== "http:") throw new Error("El sitio de aplicación no es válido.");
  return new URL(candidateEvaluationPath(code, accessToken), base.origin).href;
}
