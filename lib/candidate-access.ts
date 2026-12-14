/** La URL abierta es la referencia de acceso; evita mezclar el estado de dos ligas. */
export function candidateAccessFromLocation(href: string, code: string, fallbackToken = "") {
  const url = new URL(href);
  const normalizedCode = code.trim().toUpperCase();
  const pathCode = /^\/evaluacion\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  const linkedCode = pathCode ? decodeURIComponent(pathCode).toUpperCase() : url.searchParams.get("codigo")?.trim().toUpperCase();
  if (linkedCode && linkedCode !== normalizedCode) throw new Error("El código no corresponde a la liga abierta. Vuelve a abrir la liga completa de esta aplicación.");
  // Consultar location en cada petición evita depender de parámetros retenidos por navegación cliente.
  // El valor recibido por la página del servidor respalda la hidratación inicial de la ruta privada.
  return { code: normalizedCode, accessToken: url.searchParams.get("t") ?? fallbackToken };
}
