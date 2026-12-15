import { AccessError, identityRpc, identityUser } from "@/lib/micro-id-server";

export const RELIABILITY_BUCKET = "microtalento-fiabilidad";
export const RELIABILITY_MAX_BYTES = 3 * 1024 * 1024;
const FORMATS = { pdf: "application/pdf", csv: "text/csv", md: "text/markdown", json: "application/json" } as const;
const NAME = /^(informe|registro|reactivos|evidencia)-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(pdf|csv|md|json)$/;

/** Permiso comprobado en la BD con el JWT actual; no basta ser administrador institucional/editor. */
export async function reliabilityAccess(request: Request) {
  const identity = await identityUser(request);
  if (await identityRpc(identity.token, "micro_is_root") !== true)
    throw new AccessError("Esta sección está reservada a superadministración.");
  return identity;
}

async function storage(path: string, init: RequestInit = {}) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new AccessError("El almacenamiento privado aún no está configurado.", 503);
  const response = await fetch(`${url}/storage/v1/${path}`, {
    ...init, cache: "no-store", signal: AbortSignal.timeout(15000),
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
  });
  if (!response.ok) throw new AccessError("No se pudo acceder al archivo privado. Verifica el SQL de fiabilidad.", 503);
  return response;
}

/** Rechaza un bucket público incluso si alguien cambia su configuración por fuera de la aplicación. */
export async function requirePrivateReliabilityBucket() {
  const bucket = await (await storage(`bucket/${RELIABILITY_BUCKET}`)).json();
  if (bucket.id !== RELIABILITY_BUCKET || bucket.public !== false)
    throw new AccessError("El espacio de fiabilidad debe ser privado antes de utilizarse.", 503);
}

export function reliabilityFile(name: string) {
  if (!NAME.test(name)) throw new AccessError("Archivo no encontrado.", 404);
  return { name, kind: name.split("-")[0], type: FORMATS[name.split(".").at(-1) as keyof typeof FORMATS] };
}

export async function listReliabilityFiles(page: number) {
  const rows = await (await storage(`object/list/${RELIABILITY_BUCKET}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "", limit: 26, offset: page * 25, sortBy: { column: "created_at", order: "desc" } }),
  })).json() as Array<{ name: string; created_at: string; metadata?: { size?: number } }>;
  return {
    files: rows.slice(0, 25).filter(row => NAME.test(row.name)).map(row => ({ ...reliabilityFile(row.name), createdAt: row.created_at, size: row.metadata?.size ?? 0 })),
    hasMore: rows.length > 25,
  };
}

export async function downloadReliabilityFile(name: string) {
  reliabilityFile(name);
  return (await storage(`object/${RELIABILITY_BUCKET}/${name}`)).arrayBuffer();
}

export async function uploadReliabilityFile(kind: string, file: File) {
  if (!["informe", "registro", "reactivos", "evidencia"].includes(kind))
    throw new AccessError("Selecciona el tipo de documento.", 400);
  if (!file.size || file.size > RELIABILITY_MAX_BYTES) throw new AccessError("El archivo debe pesar hasta 3 MB.", 400);
  const ext = file.name.split(".").at(-1)?.toLowerCase() as keyof typeof FORMATS;
  if (!Object.hasOwn(FORMATS, ext)) throw new AccessError("Utiliza PDF, CSV, Markdown o JSON.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (ext === "pdf") {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new AccessError("El archivo no contiene un PDF válido.", 400);
  } else {
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { throw new AccessError("Utiliza texto UTF-8.", 400); }
    if (text.includes("\u0000")) throw new AccessError("El archivo contiene datos binarios.", 400);
    if (ext === "json") {
      try { JSON.parse(text); } catch { throw new AccessError("El JSON no es válido.", 400); }
    }
  }
  // Una carga crea otra versión; nunca sobrescribe informes anteriores.
  const name = `${kind}-${crypto.randomUUID()}.${ext}`;
  await storage(`object/${RELIABILITY_BUCKET}/${name}`, {
    method: "POST", headers: { "Content-Type": FORMATS[ext], "x-upsert": "false" }, body: bytes,
  });
  return reliabilityFile(name);
}
