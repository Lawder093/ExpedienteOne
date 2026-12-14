/** La URL abierta es la referencia de acceso; evita mezclar el estado de dos ligas. */
import { candidateEvaluationPath } from "@/lib/evaluation-links";

export function candidateAccessFromLocation(href: string, code: string, fallbackToken = "") {
  const url = new URL(href);
  const normalizedCode = code.trim().toUpperCase();
  const path = /^\/evaluacion\/([^/]+)(?:\/acceso\/([^/]+))?\/?$/.exec(url.pathname);
  const pathCode = path?.[1];
  const linkedCode = pathCode ? decodeURIComponent(pathCode).toUpperCase() : url.searchParams.get("codigo")?.trim().toUpperCase();
  if (linkedCode && linkedCode !== normalizedCode) throw new Error("El código no corresponde a la liga abierta. Vuelve a abrir la liga completa de esta aplicación.");
  // Consultar location en cada petición evita depender de parámetros retenidos por navegación cliente.
  // El valor recibido por la página del servidor respalda la hidratación inicial de la ruta privada.
  return { code: normalizedCode, accessToken: path?.[2] ? decodeURIComponent(path[2]) : url.searchParams.get("t") ?? fallbackToken };
}

/** Acceso de primera parte, independiente de Micro ID y de la cookie de reanudación. */
export function candidateAccessCookieName(code: string) {
  return `mt_access_${code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "_")}`;
}

export function candidatePrivatePathFromInput(value: string, origin: string, code: string) {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error("Pega la liga privada completa, comenzando con https://."); }
  if (url.origin !== new URL(origin).origin || !/^https?:$/.test(url.protocol)) throw new Error("La liga debe pertenecer a este sitio de Microrealidades.");
  if (!/^\/evaluacion\/[^/]+(?:\/acceso\/[^/]+)?\/?$/.test(url.pathname)) throw new Error("La liga no corresponde a una aplicación privada.");
  const access = candidateAccessFromLocation(url.href, code);
  return candidateEvaluationPath(access.code, access.accessToken);
}
