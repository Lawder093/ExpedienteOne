/** Las rúbricas v2 se conservan fuera del repositorio público. Solo servidor. */
import { createHash } from "node:crypto";
import revisionV2 from "@/lib/evaluacion/items/revision-v2.json";
import { supabaseStorageDownload } from "@/lib/supabase-rest";
import type { ValorOpcion } from "@/types/evaluacion";

type Keys = Record<string, Record<string, ValorOpcion>>;
export const PRIVATE_SCORING_PATH = "microtalento-fiabilidad/scoring-v2.json";
// Huella del archivo inmutable; publicar esta huella no revela sus respuestas.
const EXPECTED_SHA256 = "51e89e0aee8066d539a86c49c66e5ede7a987dc19af76b9ad3adb39171f7853d";
const banks = Object.entries(revisionV2);

function parseKeys(raw: string): Keys {
  const value = JSON.parse(raw) as Keys;
  if (!value || Array.isArray(value) || typeof value !== "object" || Object.keys(value).length !== banks.length)
    throw new Error("La rúbrica privada no coincide con esta versión.");
  for (const [id, bank] of banks) {
    const key = value[id];
    if (!key || Array.isArray(key) || Object.keys(key).length !== bank.items.length || bank.items.some(item => !Object.hasOwn(key,item.id) || !["A","B","C","D"].includes(key[item.id])))
      throw new Error("La rúbrica privada no coincide con esta versión.");
  }
  return value;
}

function verifiedKeys(raw: string): Keys {
  if (createHash("sha256").update(raw).digest("hex") !== EXPECTED_SHA256)
    throw new Error("La rúbrica privada cambió. No se calificó la evaluación.");
  return parseKeys(raw);
}

function initialKeys(): Keys {
  const raw = process.env.MICROTALENTO_SCORING_KEYS_JSON;
  if (raw) return verifiedKeys(raw);
  // La suite pública comprueba el software con rúbricas ficticias. No se aceptan en producción.
  const synthetic = process.env.MICROTALENTO_TEST_KEYS_JSON;
  if (process.env.NODE_ENV !== "production" && synthetic) return parseKeys(synthetic);
  return {};
}

export const CLAVES_REVISION_V2: Keys = initialKeys();
let pending: Promise<Keys> | null = null;

export async function cargarClavesRevisadas(): Promise<Keys> {
  if (Object.keys(CLAVES_REVISION_V2).length === banks.length) return CLAVES_REVISION_V2;
  if (pending) return pending;
  pending = (async () => {
    const bytes = await supabaseStorageDownload(PRIVATE_SCORING_PATH);
    const keys = verifiedKeys(new TextDecoder().decode(bytes));
    Object.assign(CLAVES_REVISION_V2, keys);
    return CLAVES_REVISION_V2;
  })();
  try { return await pending; }
  finally { pending = null; }
}
