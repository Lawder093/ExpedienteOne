import { AccessError } from "@/lib/micro-id-server";
import { reliabilityAccess, requirePrivateReliabilityBucket, listReliabilityFiles, downloadReliabilityFile, uploadReliabilityFile, reliabilityFile, RELIABILITY_MAX_BYTES } from "@/lib/reliability-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Authorization", "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff" };
function failure(error: unknown) {
  return Response.json({ error: error instanceof AccessError ? error.message : "No se pudo completar la operación privada." }, { status: error instanceof AccessError ? error.status : 503, headers });
}

export async function GET(request: Request) {
  try {
    await reliabilityAccess(request);
    const params = new URL(request.url).searchParams;
    const name = params.get("file");
    if (name) reliabilityFile(name);
    await requirePrivateReliabilityBucket();
    if (name) return new Response(await downloadReliabilityFile(name), { headers: {
      ...headers, "Content-Type": reliabilityFile(name).type,
      "Content-Disposition": `attachment; filename="${name}"`, "Content-Security-Policy": "sandbox; default-src 'none'",
    } });
    const page = Number(params.get("page") ?? 0);
    if (!Number.isInteger(page) || page < 0 || page > 10000) throw new AccessError("Página inválida.", 400);
    return Response.json(await listReliabilityFiles(page), { headers });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    await reliabilityAccess(request);
    if (Number(request.headers.get("content-length")) > RELIABILITY_MAX_BYTES + 100000) throw new AccessError("El archivo debe pesar hasta 3 MB.", 413);
    await requirePrivateReliabilityBucket();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AccessError("Selecciona un documento.", 400);
    return Response.json(await uploadReliabilityFile(String(form.get("kind") ?? ""), file), { status: 201, headers });
  } catch (error) { return failure(error); }
}
