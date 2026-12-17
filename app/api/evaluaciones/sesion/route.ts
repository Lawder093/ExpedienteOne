import type { EvaluationItem } from "@/lib/evaluation-items";
import { assignmentTestId, calculateConfiguredBatteryResult, getClinicalTestIds, type BatteryAssignment } from "@/lib/psychometric-battery";
import type { Respuesta } from "@/lib/evaluacion/motor";
import { SupabaseRestError, supabaseConfigurationError, supabaseIsConfigured, supabaseRest, supabaseStorageUpload } from "@/lib/supabase-rest";
import { createEvaluationPdf } from "@/lib/evaluation-pdf";
import { buildEvaluationPdfTests, createEvaluationFolioHash } from "@/lib/evaluation-pdf-data";
import { candidateAccessCookieName } from "@/lib/candidate-access";
import { evaluationPresentation } from "@/lib/evaluation-presentation";
import { prepararClavesRevisadas } from "@/lib/evaluacion/claves-respuesta";

type SecurityEventType = "refresh" | "tab_change" | "copy" | "paste" | "blur" | "right_click";
type SessionRow = {
  id: string;
  organization_id: string;
  workspace_id: string;
  access_token: string | null;
  codigo: string;
  bateria_id: string;
  estado: string;
  candidato_nombre: string | null;
  candidato_edad: number | null;
  candidato_empresa: string | null;
  iniciado_en: string | null;
  reanudacion_token?: string | null;
  baterias: { nombre: string; clasificacion_puesto: string; pruebas: BatteryAssignment[]; tiempo_total_min: number } | null;
};

const securityEventTypes: SecurityEventType[] = ["refresh", "tab_change", "copy", "paste", "blur", "right_click"];

function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function requestIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null;
}

function resumeCookieName(code: string) {
  return `sb01_resume_${code.replace(/[^A-Z0-9_-]/g, "_")}`;
}

function readCookie(request: Request, name: string) {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  const cookie = cookies.find((entry) => entry.trim().startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.trim().slice(name.length + 1)) : null;
}

function resumeCookie(name: string, token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(token)}; Path=/; Max-Age=86400; SameSite=Lax; HttpOnly${secure}`;
}

async function getSessionByCode(code: string) {
  const select = "id,codigo,organization_id,workspace_id,access_token,bateria_id,estado,candidato_nombre,candidato_edad,candidato_empresa,iniciado_en,reanudacion_token,baterias!sesiones_evaluacion_bateria_id_fkey(nombre,clasificacion_puesto,pruebas,tiempo_total_min)";
  try {
    const sessions = await supabaseRest<SessionRow[]>(`sesiones_evaluacion?codigo=eq.${encodeURIComponent(code)}&select=${select}&limit=1`);
    return { session: sessions[0], hasResumeColumn: true };
  } catch (error) {
    // Compatibilidad con proyectos que todavía no ejecutaron la migración de reanudación.
    if (!(error instanceof Error && error.message.includes("400"))) throw error;
    const fallbackSelect = "id,codigo,organization_id,workspace_id,access_token,bateria_id,estado,candidato_nombre,candidato_edad,candidato_empresa,iniciado_en,baterias!sesiones_evaluacion_bateria_id_fkey(nombre,clasificacion_puesto,pruebas,tiempo_total_min)";
    const sessions = await supabaseRest<SessionRow[]>(`sesiones_evaluacion?codigo=eq.${encodeURIComponent(code)}&select=${fallbackSelect}&limit=1`);
    return { session: sessions[0], hasResumeColumn: false };
  }
}

function responseIsValid(item: EvaluationItem, value: Respuesta) {
  if (item.type === "likert") return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
  const allowed = item.options?.map((option) => option.value) ?? [];
  return allowed.some((candidate) => candidate === value);
}

function validateResponses(items: EvaluationItem[], responses: Record<string, Respuesta>, allowIncomplete: boolean) {
  const assignedIds = new Set(items.map((item) => item.id));
  const responseIds = Object.keys(responses);
  if (responseIds.some((id) => !assignedIds.has(id))) return "La respuesta no coincide con los ítems asignados a esta batería.";
  if (!allowIncomplete && items.some((item) => responses[item.id] === undefined)) return "Responde todos los ítems antes de enviar la aplicación.";
  if (responseIds.some((id) => {
    const item = items.find((candidate) => candidate.id === id);
    return !item || !responseIsValid(item, responses[id]);
  })) return "Una o más respuestas no tienen un valor válido.";
  return null;
}

async function savedDraft(id:string) {
  const rows=await supabaseRest<Array<{revision:number;responses:Record<string,Respuesta>}>>(`micro_candidate_drafts?session_id=eq.${id}&select=revision,responses&limit=1`);
  return {draftRevision:rows[0]?.revision??0,draftResponses:rows[0]?.responses??{}};
}
async function checkpoint(id:string,resume:string|null,responses:Record<string,Respuesta>,expected:number|null){
  return supabaseRest<number>("rpc/micro_candidate_checkpoint",{method:"POST",body:JSON.stringify({p_session:id,p_resume:resume,p_responses:responses,p_expected:expected})});
}
function interpretationEntries(results: ReturnType<typeof calculateConfiguredBatteryResult>) {
  return results.clinicalResult?.resultadosPorPrueba
    .map((result) => ({ title: result.pruebaId, text: result.interpretacionTecnica || result.interpretacion }))
    .filter((entry) => Boolean(entry.text)) ?? [];
}

export async function POST(request: Request) {
  if (!supabaseIsConfigured()) return jsonError(supabaseConfigurationError() ?? "La conexión segura de Supabase aún no está configurada.", 503);
  let body: {
    accessToken?: string;
    action?: "check" | "start" | "complete" | "security-event" | "progress";
    code?: string;
    sessionId?: string;
    name?: string;
    age?: number;
    company?: string;
    responses?: Record<string, Respuesta>;
    testDurationsSeconds?: Record<string, number>;
    timedOut?: boolean;
    draftRevision?: number;
    type?: SecurityEventType;
    detail?: unknown;
  };
  try {
    body = await request.json() as typeof body;
  } catch {
    return jsonError("La solicitud no contiene JSON válido.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("Solicitud inválida.");
  if(!["start","check","complete","security-event","progress"].includes(String(body.action)))return jsonError("Acción inválida.");
  if (body.accessToken !== undefined && typeof body.accessToken !== "string") return jsonError("Formato de acceso inválido.");
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code) return jsonError("Código requerido.");

  try {
    const { session, hasResumeColumn } = await getSessionByCode(code);
    if (!session) return jsonError("Código no encontrado.", 404);
    const accessCookieName = candidateAccessCookieName(code);
    const accessToken = body.accessToken || readCookie(request, accessCookieName);
    if (session.access_token && session.access_token !== accessToken) return Response.json({
      error: accessToken ? "La clave de esta liga no corresponde a la aplicación. Abre la liga privada que te compartió tu reclutador." : "Esta página no recibió el acceso privado. Abre la liga completa o pégala aquí para continuar.",
      errorCode: accessToken ? "PRIVATE_LINK_INVALID" : "PRIVATE_LINK_MISSING",
    }, { status: 403, headers: { "Cache-Control": "no-store" } });
    const activeService = await supabaseRest<boolean>("rpc/micro_service_active",{method:"POST",body:JSON.stringify({p_org:session.organization_id,p_module:"microtalento",p_workspace:session.workspace_id})});
    if (!activeService) return jsonError("La institución necesita reactivar este servicio para continuar.",403);
    const cookieName = resumeCookieName(code);
    const cookieToken = readCookie(request, cookieName);
    if (session.estado === "bloqueado") return jsonError("Esta sesión está bloqueada.", 423);

    if (body.action === "check") {
      // No escribe datos ni inicia el reloj. Conserva la credencial válida en una cookie HttpOnly de primera parte.
      if (session.estado === "completado") return jsonError("Esta aplicación ya fue recibida. No necesitas enviarla de nuevo.", 409);
      if (session.estado === "en_progreso" && session.reanudacion_token && cookieToken !== session.reanudacion_token) return jsonError("Esta evaluación ya está activa en otro navegador. Retómala desde el navegador donde la comenzaste.", 409);
      if (session.estado !== "creado" && session.estado !== "en_progreso") return jsonError("La sesión no está disponible.", 409);
      const headers = new Headers({ "Cache-Control": "no-store" });
      if (session.access_token) headers.append("Set-Cookie", resumeCookie(accessCookieName, session.access_token));
      return Response.json({ ok: true, code: session.codigo, status: session.estado }, { headers });
    }

    if(body.action==="progress") {
      if(body.sessionId!==session.id||session.estado!=="en_progreso"||!session.reanudacion_token||cookieToken!==session.reanudacion_token)return jsonError("La sesión no está activa en este navegador.",409);
      if(!body.responses||typeof body.responses!=="object"||Array.isArray(body.responses)||!Number.isInteger(body.draftRevision)||body.draftRevision!<0)return jsonError("Avance inválido.");
      const presentation=await evaluationPresentation(session.baterias?.pruebas?.map(assignmentTestId)??[],session.id);
      const validation=validateResponses(presentation.items,body.responses,true);if(validation)return jsonError(validation);
      try {const revision=await checkpoint(session.id,cookieToken,body.responses,body.draftRevision!);return Response.json({ok:true,draftRevision:revision},{headers:{"Cache-Control":"no-store"}});}
      catch(error){if(error instanceof SupabaseRestError&&error.code==="42501")return jsonError("La sesión ya no está activa.",409);if(error instanceof SupabaseRestError&&error.code==="40001")return jsonError("Existe un avance más reciente. Retoma la aplicación antes de seguir.",409);throw error;}
    }
    if (body.action === "security-event") {
      if (!body.sessionId || body.sessionId !== session.id || !body.type || !securityEventTypes.includes(body.type)) return jsonError("Evento de seguridad inválido.");
      if (session.estado !== "en_progreso") return jsonError("La sesión no está activa.", 409);
      if (session.reanudacion_token && cookieToken !== session.reanudacion_token) return jsonError("La sesión pertenece a otro navegador.", 409);
      const serializedDetail = typeof body.detail === "object" && body.detail !== null ? JSON.stringify(body.detail) : undefined;
      const rawDetail = serializedDetail ?? String(body.detail ?? "");
      const detail = { value: rawDetail.slice(0, 500) };
      await supabaseRest("eventos_seguridad", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ sesion_id: session.id, tipo: body.type, detalle: detail, ip: requestIp(request) }) });
      return Response.json({ ok: true });
    }

    if (body.action === "complete") {
      if (!body.sessionId || body.sessionId !== session.id || !body.responses) return jsonError("Sesión o respuestas inválidas.");
      if (session.estado === "completado") return jsonError("Este código ya fue utilizado.", 409);
      if (session.estado !== "en_progreso") return jsonError("La sesión no está disponible para finalizar.", 409);
      if (session.reanudacion_token && cookieToken !== session.reanudacion_token) return jsonError("La sesión pertenece a otro navegador.", 409);

      const testIds = session.baterias?.pruebas?.map(assignmentTestId).filter(Boolean) ?? [];
      const presentation = await evaluationPresentation(testIds, session.id);
      const assignedItems = presentation.items;
      const elapsedMs = session.iniciado_en ? Date.now() - Date.parse(session.iniciado_en) : Number.NaN;
      const timeLimitMs = (session.baterias?.tiempo_total_min ?? 240) * 60_000;
      const serverExpired = Number.isFinite(elapsedMs) && elapsedMs >= timeLimitMs;
      // El cliente solo puede solicitar un envío parcial al llegar al límite,
      // con un margen pequeño para latencia y desfase del intervalo del navegador.
      const clientTimedOutAtDeadline = body.timedOut === true && Number.isFinite(elapsedMs) && elapsedMs >= timeLimitMs - 15_000;
      const timedOut = serverExpired || clientTimedOutAtDeadline;
      const validationError = validateResponses(assignedItems, body.responses, timedOut);
      if (validationError) return jsonError(validationError);

      // Guardar antes de generar/subir el PDF: un fallo del archivo no elimina el envío recuperable.
      try{await checkpoint(session.id,cookieToken,body.responses,null);}
      catch(error){if(error instanceof SupabaseRestError&&error.code==="42501")return jsonError("La sesión ya fue finalizada o no está disponible.",409);throw error;}
      const canonicalResponses = presentation.decode(body.responses);
      if (presentation.version === 2) await prepararClavesRevisadas();
      const presentationPatternCounts = presentation.version === 2 ? presentation.patterns(body.responses) : undefined;
      const results = calculateConfiguredBatteryResult(testIds, canonicalResponses);
      const completedAt = new Date().toISOString();
      const maximumDurationSeconds = (session.baterias?.tiempo_total_min ?? 240) * 60;
      const testDurationsSeconds = Object.fromEntries(testIds.flatMap((assignmentId) => {
        const duration = body.testDurationsSeconds?.[assignmentId];
        const clinicalTestId = getClinicalTestIds([assignmentId])[0];
        return typeof duration === "number" && Number.isFinite(duration) && duration >= 0 && duration <= maximumDurationSeconds && clinicalTestId
          ? [[clinicalTestId, Math.round(duration)]]
          : [];
      }));
      const finalResults = { ...results, timedOut, testDurationsSeconds, presentationVersion: presentation.version, ...(presentationPatternCounts ? { presentationPatternCounts } : {}) };
      const folioHash = await createEvaluationFolioHash({ code, candidateName: session.candidato_nombre, candidateAge: session.candidato_edad, candidateCompany: session.candidato_empresa, completedAt, responses: canonicalResponses, results: finalResults });
      const reportPdf = createEvaluationPdf({
        code,
        classification: session.baterias?.clasificacion_puesto,
        candidateName: session.candidato_nombre,
        candidateAge: session.candidato_edad,
        candidateCompany: session.candidato_empresa,
        completedAt,
        folioHash,
        globalScore: results.globalScore,
        dimensions: results.dimensions,
        executiveSummary: results.clinicalResult?.resumenEjecutivo,
        tests: buildEvaluationPdfTests(results.clinicalResult?.resultadosPorPrueba, canonicalResponses, testDurationsSeconds, presentationPatternCounts),
        interpretations: interpretationEntries(results),
        timedOut,
      });
      let pdfPath = "";
      let pdfHash = "";
      try {
        const digest = await crypto.subtle.digest("SHA-256", reportPdf);
        pdfHash = Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, "0")).join("");
        // Un envío concurrente nunca sobrescribe el archivo ganador de la sesión.
        pdfPath = `evaluaciones-pdf/${session.id}/${pdfHash}.pdf`;
        await supabaseStorageUpload(pdfPath, reportPdf);
      } catch {
        return jsonError("No se pudo guardar el PDF. La aplicación sigue disponible para reintentar.", 503);
      }

      const resumeFilter = hasResumeColumn && session.reanudacion_token
        ? `&reanudacion_token=eq.${encodeURIComponent(session.reanudacion_token)}`
        : "";
      const updated = await supabaseRest<Array<{ id: string }>>(`sesiones_evaluacion?id=eq.${encodeURIComponent(session.id)}&estado=eq.en_progreso${resumeFilter}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ respuestas: canonicalResponses, resultados: finalResults, estado: "completado", finalizado_en: completedAt, pdf_path: pdfPath, pdf_hash: pdfHash, ip_fin: requestIp(request) }),
      });
      if (!updated?.[0]) return jsonError("La sesión ya fue finalizada por otra solicitud.", 409);
      return Response.json({ ok: true, results: { ...results, timedOut } });
    }

    if (session.estado === "completado") return jsonError("Este código ya fue utilizado.", 409);
    if (session.estado === "en_progreso") {
      if (session.reanudacion_token && cookieToken !== session.reanudacion_token) return jsonError("Esta evaluación ya está activa en otro navegador.", 409);
      const presentation = await evaluationPresentation(session.baterias?.pruebas?.map(assignmentTestId) ?? [], session.id);
      return Response.json({ ...(await savedDraft(session.id)), sessionId: session.id, status: "en_progreso", resumed: true, startedAt: session.iniciado_en, battery: session.baterias, items: presentation.items, presentationVersion: presentation.version }, { headers: { "Cache-Control": "no-store" } });
    }
    if (session.estado !== "creado") return jsonError("La sesión no está disponible.", 409);

    const candidateName = typeof body.name === "string" ? body.name.trim() : "";
    const candidateCompany = typeof body.company === "string" ? body.company.trim() : "";
    const candidateAge = Number(body.age);
    if (!candidateName || candidateName.length > 160) return jsonError("Escribe un nombre válido.");
    if (!Number.isInteger(candidateAge) || candidateAge < 14 || candidateAge > 100) return jsonError("La edad debe estar entre 14 y 100.");
    if (candidateCompany.length > 200) return jsonError("La empresa no puede superar 200 caracteres.");

    const presentation = await evaluationPresentation(session.baterias?.pruebas?.map(assignmentTestId) ?? [], session.id);

    const newResumeToken = crypto.randomUUID();
    const startedAt = new Date().toISOString();
    const claimed = await supabaseRest<Array<{ id: string }>>(`sesiones_evaluacion?id=eq.${encodeURIComponent(session.id)}&estado=eq.creado`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        candidato_nombre: candidateName,
        candidato_edad: candidateAge,
        candidato_empresa: candidateCompany || null,
        estado: "en_progreso",
        iniciado_en: startedAt,
        ip_inicio: requestIp(request),
        user_agent: request.headers.get("user-agent"),
        ...(hasResumeColumn ? { reanudacion_token: newResumeToken } : {}),
      }),
    });
    if (!claimed?.[0]) return jsonError("Esta sesión acaba de ser tomada por otra solicitud. Vuelve a abrir la liga.", 409);
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (hasResumeColumn) headers.append("Set-Cookie", resumeCookie(cookieName, newResumeToken));
    if (session.access_token) headers.append("Set-Cookie", resumeCookie(accessCookieName, session.access_token));
    return Response.json({draftRevision:0,draftResponses:{}, sessionId: session.id, status: "en_progreso", startedAt, battery: session.baterias, items: presentation.items, presentationVersion: presentation.version }, { headers });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "No se pudo procesar la sesión.", 500);
  }
}
