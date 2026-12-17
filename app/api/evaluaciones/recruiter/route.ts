import {
  assignmentTestId,
  batteryTestCatalog,
  defaultBattery,
  type BatteryAssignment,
} from "@/lib/psychometric-battery";
import { workspaceAccess } from "@/lib/ecosystem-server";
import { candidateEvaluationPath } from "@/lib/evaluation-links";
import { currentAssignmentId } from "@/lib/evaluacion/revisiones";
import {
  accessFailure,
  identityRest,
  identityRpc,
} from "@/lib/micro-id-server";

function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

async function ensureRecruiter(
  token: string,
  user: { id: string; email?: string },
) {
  const email = user.email ?? `${user.id}@reclutador.local`;
  const nombre = user.email?.split("@")[0] || "Reclutador";
  const existing = await identityRest<Array<{ id: string }>>(
    token,
    `reclutadores?id=eq.${user.id}&select=id&limit=1`,
  );
  if (existing.length) return;
  await identityRest(token, "reclutadores", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ id: user.id, nombre, email }),
  });
}

function asAssignments(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is BatteryAssignment =>
        Boolean(item && typeof item === "object"),
      )
    : [];
}

export async function GET(request: Request) {
  try {
    const { token, user, workspace } = await workspaceAccess(request);
    const batteries = await identityRest<Array<Record<string, unknown>>>(
      token,
      `baterias?workspace_id=eq.${workspace.id}&select=id,reclutador_id,nombre,clasificacion_puesto,pruebas,tiempo_total_min,activa,created_at&order=created_at.desc`,
    );
    const sessions = await identityRest<Array<Record<string, unknown>>>(
      token,
      `sesiones_evaluacion?workspace_id=eq.${workspace.id}&select=id,reclutador_id,codigo,access_token,bateria_id,candidato_nombre,candidato_edad,candidato_empresa,estado,motivo_bloqueo,iniciado_en,resultados,pdf_path,created_at,finalizado_en,baterias!sesiones_evaluacion_bateria_id_fkey(nombre,clasificacion_puesto,pruebas)&order=created_at.desc`,
    );
    return Response.json(
      {
        batteries: batteries.map((row) => ({
          ...row,
          read_only: row.reclutador_id !== user.id,
        })),
        sessions: sessions.map((row) => ({
          ...row,
          read_only: row.reclutador_id !== user.id,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return accessFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    const { token, user, workspace } = await workspaceAccess(request);
    const body = (await request.json()) as {
      action?: "create-battery" | "create-session" | "clone-battery" | "discard-unused";
      sessionId?: string;
      name?: string;
      classification?: string;
      totalMinutes?: number;
      tests?: BatteryAssignment[];
      batteryId?: string;
    };
    if (!body || typeof body !== "object")
      return jsonError("Solicitud inválida.");
    if (body.action === "discard-unused") {
      if (typeof body.sessionId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.sessionId)) return jsonError("Aplicación inválida.");
      await identityRpc(token, "micro_talent_discard_unused", {p_workspace:workspace.id,p_session:body.sessionId});
      return Response.json({ok:true}, {headers:{"Cache-Control":"no-store"}});
    }
    if (
      body.name !== undefined &&
      (typeof body.name !== "string" || body.name.length > 200)
    )
      return jsonError("Nombre de batería inválido.");
    await ensureRecruiter(token, user);
    if (body.action === "clone-battery" && body.batteryId) {
      const source = await identityRest<
        Array<{
          nombre: string;
          clasificacion_puesto: string;
          tiempo_total_min: number;
          pruebas: BatteryAssignment[];
        }>
      >(
        token,
        `baterias?workspace_id=eq.${workspace.id}&id=eq.${encodeURIComponent(body.batteryId)}&select=nombre,clasificacion_puesto,tiempo_total_min,pruebas&limit=1`,
      );
      if (!source[0]) return jsonError("Batería no encontrada.", 404);
      const assignments = asAssignments(source[0].pruebas);
      if (
        !assignments.length ||
        assignments.some(
          (item) =>
            !batteryTestCatalog.some(
              (test) => test.id === assignmentTestId(item),
            ),
        )
      )
        return jsonError(
          "Esta batería usa un banco anterior. Crea una configuración nueva con las pruebas actuales; el histórico se conserva.",
        );
      const copies = await identityRest<Array<Record<string, unknown>>>(
        token,
        "baterias",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            reclutador_id: user.id,
            organization_id: workspace.organization_id,
            workspace_id: workspace.id,
            nombre: (body.name?.trim() || source[0].nombre + " · copia").slice(
              0,
              200,
            ),
            clasificacion_puesto: source[0].clasificacion_puesto,
            tiempo_total_min: source[0].tiempo_total_min,
            pruebas: assignments.map((item, index) => ({
              prueba_id: currentAssignmentId(assignmentTestId(item)),
              orden: index + 1,
              tiempo_limite_seg:
                item.tiempo_limite_seg ?? item.timeLimitSeconds ?? 900,
            })),
          }),
        },
      );
      return Response.json({ battery: { ...copies[0], read_only: false } });
    }
    if (body.action === "create-battery") {
      const requestedTests = Array.isArray(body.tests) ? body.tests : [];
      if (requestedTests.some((test) => !test || typeof test !== "object"))
        return jsonError("Formato de pruebas inválido.");
      if (requestedTests.length === 0)
        return jsonError(
          "Selecciona al menos una prueba para crear la batería.",
        );
      const requestedIds = requestedTests.map(
        (test) => currentAssignmentId(test.testId ?? test.prueba_id ?? ""),
      );
      const allowedIds = new Set(batteryTestCatalog.map((test) => test.id));
      const hasDuplicateTests =
        new Set(requestedIds).size !== requestedIds.length;
      const hasUnknownTests = requestedIds.some(
        (testId) => !allowedIds.has(testId),
      );
      if (requestedTests.length > 0 && (hasDuplicateTests || hasUnknownTests))
        return jsonError("La batería contiene pruebas inválidas o duplicadas.");
      const totalMinutes = Number(
        body.totalMinutes ?? defaultBattery.totalMinutes,
      );
      if (
        !Number.isInteger(totalMinutes) ||
        totalMinutes < 1 ||
        totalMinutes > 240
      )
        return jsonError(
          "El tiempo total debe ser un número entero entre 1 y 240 minutos.",
        );
      const invalidTimeLimit = requestedTests.some((test) => {
        const seconds = Number(
          test.timeLimitSeconds ?? test.tiempo_limite_seg ?? 900,
        );
        return !Number.isInteger(seconds) || seconds < 60 || seconds > 14400;
      });
      if (invalidTimeLimit)
        return jsonError(
          "Cada prueba debe tener un tiempo límite entero entre 60 y 14,400 segundos.",
        );
      const assignments = requestedTests.map((test, index) => {
        const testId = currentAssignmentId(test.testId ?? test.prueba_id ?? "");
        const seconds = Number(
          test.timeLimitSeconds ?? test.tiempo_limite_seg ?? 900,
        );
        const order = index + 1;
        return { prueba_id: testId, orden: order, tiempo_limite_seg: seconds };
      });
      const battery = await identityRest<Array<Record<string, unknown>>>(
        token,
        "baterias",
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            reclutador_id: user.id,
            organization_id: workspace.organization_id,
            workspace_id: workspace.id,
            nombre: body.name?.trim() || defaultBattery.name,
            clasificacion_puesto: body.classification || "custom",
            pruebas: assignments,
            tiempo_total_min: totalMinutes,
          }),
        },
      );
      return Response.json({ battery: battery[0] });
    }
    if (body.action === "create-session" && body.batteryId) {
      const ownedBatteries = await identityRest<
        Array<{ id: string; nombre: string; pruebas: BatteryAssignment[]; clasificacion_puesto: string; tiempo_total_min: number }>
      >(
        token,
        `baterias?workspace_id=eq.${workspace.id}&id=eq.${encodeURIComponent(body.batteryId)}&reclutador_id=eq.${encodeURIComponent(user.id)}&select=id,nombre,pruebas,clasificacion_puesto,tiempo_total_min&limit=1`,
      );
      const ownedBattery = ownedBatteries[0];
      if (!ownedBattery)
        return jsonError(
          "La batería no existe o no pertenece a este reclutador.",
          404,
        );
      const storedAssignments = asAssignments(ownedBattery.pruebas);
      const assignments = storedAssignments.map((assignment, index) => {
        return {
          prueba_id: currentAssignmentId(assignmentTestId(assignment)),
          orden: assignment.orden ?? assignment.order ?? index + 1,
          tiempo_limite_seg:
            assignment.tiempo_limite_seg ?? assignment.timeLimitSeconds ?? 900,
        };
      });
      if (!assignments.length)
        return jsonError("La batería no tiene pruebas asignadas.");
      if (assignments.some(item => !batteryTestCatalog.some(test => test.id === item.prueba_id))) return jsonError("La batería requiere revisar sus pruebas antes de generar otra liga.");
      const upgraded = storedAssignments.some((item, index) => assignmentTestId(item) !== assignments[index].prueba_id);
      let activeBatteryId = ownedBattery.id;
      const activeBatteryName = upgraded ? `${ownedBattery.nombre.slice(0, 190)} · v2` : ownedBattery.nombre;
      if (upgraded) {
        // La copia recibe el nuevo código; las sesiones previas siguen ligadas a su batería inmutable.
        const copies = await identityRest<Array<{ id: string }>>(token, "baterias", {
          method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({
            reclutador_id: user.id, organization_id: workspace.organization_id, workspace_id: workspace.id,
            nombre: activeBatteryName, clasificacion_puesto: ownedBattery.clasificacion_puesto,
            tiempo_total_min: ownedBattery.tiempo_total_min, pruebas: assignments,
          }),
        });
        activeBatteryId = copies[0].id;
      }
      let nextCode = await identityRpc<string>(
        token,
        "micro_next_evaluation_code",
        { p_workspace: workspace.id },
      );
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const code = nextCode;
        try {
          const session = await identityRest<Array<Record<string, unknown>>>(
            token,
            "sesiones_evaluacion",
            {
              method: "POST",
              headers: { Prefer: "return=representation" },
              body: JSON.stringify({
                codigo: code,
                bateria_id: activeBatteryId,
                reclutador_id: user.id,
                organization_id: workspace.organization_id,
                workspace_id: workspace.id,
                estado: "creado",
              }),
            },
          );
          return Response.json({
            session: {
              ...session[0],
              baterias: { nombre: activeBatteryName, pruebas: assignments },
            },
            upgraded,
            sharePath: candidateEvaluationPath(code, typeof session[0].access_token === "string" ? session[0].access_token : undefined),
          });
        } catch (error) {
          if (attempt === 2) throw error;
          nextCode = await identityRpc<string>(
            token,
            "micro_next_evaluation_code",
            { p_workspace: workspace.id },
          );
        }
      }
    }
    return jsonError("Acción no reconocida.");
  } catch (error) {
    return accessFailure(error);
  }
}
