"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Suspense, useId, type KeyboardEvent } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { useEcosystem } from "@/components/ecosystem-provider";
import { MicrohubPreview } from "@/components/microhub-preview";
import { WorkspaceSelector, ModuleCatalog } from "@/components/module-catalog";
import { MicrohubAccess, MicrohubAccount } from "@/components/microhub-access";
import { useSearchParams } from "next/navigation";
import { microtalentoPath, microtalentoSection, microtalentoSections } from "@/lib/microtalento-navigation";
import type { RecruiterView } from "@/components/super-battery-01";
import styles from "./microhub-workbench.module.css";

// El visitante no descarga el banco completo de reactivos ni la administración.
const SuperBattery01 = dynamic(
  () =>
    import("@/components/super-battery-01").then(
      (module) => module.SuperBattery01,
    ),
  { loading: () => <p role="status">Preparando Microtalento…</p> },
);
const Admin = dynamic(
  () => import("@/components/micro-admin").then((module) => module.MicroAdmin),
  { loading: () => <p role="status">Preparando administración…</p> },
);
function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
  const tabs = Array.from(
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      'button[role="tab"]',
    ) ?? [],
  );
  const index = tabs.indexOf(event.currentTarget);
  let next = index;
  if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
  else if (event.key === "ArrowLeft")
    next = (index + tabs.length - 1) % tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else return;
  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
}
const tools: Array<{ id: RecruiterView; label: string }> = [
  { id: "configure", label: "Preparar batería" },
  { id: "batteries", label: "Ligas para candidatos" },
  { id: "sessions", label: "Seguimiento" },
  { id: "results", label: "Resultados y PDF" },
];
const Laboratory = dynamic(() => import("@/components/admin/laboratory-panel").then(module => module.LaboratoryPanel), {loading:()=> <p role="status">Abriendo laboratorio…</p>});

export function MicrohubWorkbench() {
  const { session, loading } = useMicrohubAuth();
  if (loading)
    return (
      <section className="microhub-preview-section" aria-busy="true">
        <p>Preparando tu mesa de trabajo…</p>
      </section>
    );
  if (!session) return <MicrohubPreview />;
  return <section className="hub-section" data-microhub-state="catalog"><div className="hub-section-heading"><p className="section-label">MicroHub · Catálogo de herramientas</p><h2>Elige tu <em>espacio.</em></h2><p>Microtalento reúne las pruebas, aplicaciones y reportes de tu equipo.</p></div><MicrohubAccount /><ModuleCatalog /></section>;
}

export function MicrotalentoWorkbench() {
  const {session,loading}=useMicrohubAuth();
  if(loading)return <section className="hub-section" role="status">Preparando Microtalento…</section>;
  if(!session)return <MicrohubAccess product="Microtalento">{null}</MicrohubAccess>;
  return <ProfessionalWorkbench key={session.user.id}/>;
}

const Reliability = dynamic(() => import("@/components/admin/reliability-panel").then(module => module.ReliabilityPanel), {loading:()=> <p role="status">Abriendo archivo de fiabilidad…</p>});

function ProfessionalWorkbench() {
  const id = useId();
  const { session, signOut } = useMicrohubAuth();
  const { data, loading, error, workspaceId, reload } = useEcosystem();
  const query=useSearchParams();
  const active={workspace:workspaceId,module:"microtalento",tool:microtalentoSection(query.get("seccion"))};
  const modules =
    data?.modules.filter((module) => module.id === "microtalento" && module.status !== "disabled") ?? [];
  const activeModule =
    modules.find((module) => module.id === active.module) ?? modules[0];
  const allowed = Boolean(
    activeModule?.status === "active" &&
      data?.access.some(
        (entry) =>
          entry.workspace_id === workspaceId &&
          entry.module_id === activeModule.id &&
          entry.allowed,
      ),
  );
  const administrator = Boolean(
    data?.permissions.superadmin ||
      data?.organizations.some((org) => org.role === "institution_admin"),
  );
  const workspace = data?.workspaces.find((space) => space.id === workspaceId);
  const navigationReady=Boolean(data&&!loading&&(!data.workspaces.length||workspaceId));
  const organization = data?.organizations.find(
    (org) => org.id === workspace?.organization_id,
  );
  const name =
    data?.profile.display_name ||
    session?.user.user_metadata?.display_name ||
    "tu equipo";
  // Son secciones de una misma vista: Next sincroniza useSearchParams con
  // History sin solicitar otra página ni repetir una redirección de entrada.
  const selectTool = (tool: string) => window.history.replaceState(null,"",microtalentoPath(tool));
  const moduleLabel =
    activeModule?.id === "microtalento"
      ? "Talento"
      : (activeModule?.name ?? "Tus herramientas");
  const toolLabel = microtalentoSections.find(section=>section.id===active.tool)!.label;
  return (
    <section
      className={`microhub-preview-section ${styles.root}`}
      aria-labelledby={`${id}-title`}
      data-microhub-state="professional" data-product="microtalento"
    >
      <div className="preview-heading">
        <div>
          <p className="section-label">Microtalento · Espacio profesional</p>
          <h2 id={`${id}-title`}>
            Tu trabajo,
            <br />
            <em>en un solo lugar.</em>
          </h2>
        </div>
        <div className={styles.account}>
          <p>Hola, {name}.</p>
          <Link href="/micro-id">Mi Micro ID</Link>
          {administrator && <button type="button" onClick={()=>selectTool("team")}>Administración</button>}
          <button type="button" onClick={() => void signOut()}>
            Cerrar sesión
          </button>
        </div>
      </div>
      <div className="preview-shell">
        <div className={`preview-window-heading ${styles.windowHeading}`}>
          <span>Tu mesa de trabajo</span>
          <span>
            {organization?.name ?? "Cuenta Micro ID"} ·{" "}
            {workspace?.name ?? "Sin espacio asignado"}
          </span>
        </div>
        <div
          className={`preview-tabs ${styles.tabs}`}
          role="tablist"
          aria-label="Áreas de Microtalento"
        >
          {modules.map((module) => {
            const enabled =
              module.status === "active" &&
              data?.access.some(
                (entry) =>
                  entry.workspace_id === workspaceId &&
                  entry.module_id === module.id &&
                  entry.allowed,
              );
            return (
              <button
                type="button"
                role="tab"
                onKeyDown={moveTab}
                tabIndex={
                  active.tool !== "team" && active.tool !== "laboratory" && active.tool !== "reliability" && activeModule?.id === module.id
                    ? 0
                    : -1
                }
                key={module.id}
                id={`${id}-${module.id}`}
                aria-selected={
                  active.tool !== "team" && active.tool !== "laboratory" && active.tool !== "reliability" && activeModule?.id === module.id
                }
                aria-controls={`${id}-content`}
                onClick={() =>
                  selectTool("configure")
                }
              >
                {module.id === "microtalento" ? "Talento" : module.name}
                <small>
                  {module.status === "coming_soon"
                    ? "Próximamente"
                    : enabled
                      ? "Activo"
                      : "Sin asignar"}
                </small>
              </button>
            );
          })}
          {administrator && (
            <button
              type="button"
              role="tab"
              onKeyDown={moveTab}
              tabIndex={active.tool === "team" ? 0 : -1}
              id={`${id}-team`}
              aria-controls={`${id}-content`}
              aria-selected={active.tool === "team"}
              onClick={() => selectTool("team")}
            >
              Administración<small>Usuarios y servicios</small>
            </button>
          )}
          {data?.permissions.superadmin && <button type="button" role="tab" onKeyDown={moveTab} tabIndex={active.tool==="laboratory"?0:-1} id={`${id}-laboratory`} aria-controls={`${id}-content`} aria-selected={active.tool==="laboratory"} onClick={()=>selectTool("laboratory")}>Laboratorio<small>Reactivos y evidencia</small></button>}
          {data?.permissions.superadmin && <button type="button" role="tab" onKeyDown={moveTab} tabIndex={active.tool==="reliability"?0:-1} id={`${id}-reliability`} aria-controls={`${id}-content`} aria-selected={active.tool==="reliability"} onClick={()=>selectTool("reliability")}>Fiabilidad · Interno<small>Informes y documentación</small></button>}
        </div>
        {data?.permissions.superadmin && <div className={styles.internalEntry}><span>Laboratorio y evidencia accesibles solo a superadministración.</span></div>}
        <div className={`preview-workspace ${styles.workspace}`}>
          <aside className="preview-tools">
            <label className={styles.mobileTools}>Ir a una herramienta<select disabled={!navigationReady} value={active.tool} onChange={event=>selectTool(event.target.value)}>{tools.map(tool=><option key={tool.id} value={tool.id}>{tool.label}</option>)}{administrator&&<option value="team">Administración</option>}{data?.permissions.superadmin&&<><option value="laboratory">Laboratorio</option><option value="reliability">Fiabilidad · Interno</option></>}</select></label>
            <div className="preview-tools-heading">
              <p className="preview-eyebrow">Herramientas</p>
              <h3>{active.tool === "laboratory" ? "Laboratorio" : active.tool === "reliability" ? "Fiabilidad" : active.tool === "team" ? "Administración" : moduleLabel}</h3>
              <p>
                {allowed
                  ? "Baterías, candidatos y resultados de tu espacio."
                  : "Acceso según tus servicios y permisos."}
              </p>
            </div>
            <nav aria-label="Herramientas de tu espacio">
              {activeModule?.id === "microtalento" &&
                tools.map((tool) => (
                  <button
                    type="button"
                    key={tool.id}
                    aria-pressed={active.tool === tool.id}
                    onClick={() => selectTool(tool.id)}
                  >
                    {tool.label}
                  </button>
                ))}
              {administrator && (
                <button
                  type="button"
                  aria-pressed={active.tool === "team"}
                  onClick={() => selectTool("team")}
                >
                  Usuarios y permisos
                </button>
              )}
            {data?.permissions.superadmin&&<button type="button" aria-pressed={active.tool==="laboratory"} onClick={()=>selectTool("laboratory")}>Laboratorio</button>}
            {data?.permissions.superadmin&&<button type="button" aria-pressed={active.tool==="reliability"} onClick={()=>selectTool("reliability")}>Fiabilidad · Interno</button>}
            </nav>
            <div className={styles.workspacePicker}>
              <WorkspaceSelector />
            </div>
          </aside>
          <div
            className={`preview-panel ${styles.panel}`}
            id={`${id}-content`}
            role="tabpanel"
            aria-labelledby={
              active.tool === "laboratory" ? `${id}-laboratory` : active.tool === "reliability" ? `${id}-reliability` : active.tool === "team"
                ? `${id}-team`
                : activeModule
                  ? `${id}-${activeModule.id}`
                  : undefined
            }
            aria-label={
              !activeModule && active.tool !== "team"
                ? "Tu espacio de trabajo"
                : undefined
            }
          >
            <div className="preview-panel-path">
              <span>
                {active.tool === "laboratory" || active.tool === "reliability" ? "Interno" : active.tool === "team" ? "Administración" : moduleLabel} /{" "}
                {toolLabel}
              </span>
              <span>Espacio de trabajo</span>
            </div>
            {error ? (
              <div role="alert">
                <p>{error}</p>
                <button
                  className="preview-secondary"
                  type="button"
                  onClick={() => void reload()}
                >
                  Reintentar
                </button>
              </div>
            ) : loading && !data ? (
              <p role="status">Consultando tus servicios…</p>
            ) : ((active.tool==="laboratory"||active.tool==="reliability")&&!data?.permissions.superadmin)||(active.tool==="team"&&!administrator) ? (
              <div className={styles.empty}><h3>Acceso restringido.</h3><p>Tu cuenta no tiene permisos para esta sección.</p><button className="preview-secondary" onClick={()=>selectTool("configure")}>Volver a mis evaluaciones</button></div>
            ) : active.tool === "laboratory" && data?.permissions.superadmin ? <Laboratory /> : active.tool === "reliability" && data?.permissions.superadmin ? <Reliability /> : active.tool === "team" && administrator ? (
              <Admin embedded initialTab="users" returnHref="/microtalento" />
            ) : !allowed ? (
              <div className={styles.empty}>
                <h3>
                  {activeModule?.status === "coming_soon"
                    ? "En desarrollo."
                    : "Tu cuenta ya está lista."}
                </h3>
                <p>
                  {activeModule?.status === "coming_soon"
                    ? "Esta herramienta todavía no está disponible para su uso profesional."
                    : workspace
                      ? "Esta herramienta no está incluida en los servicios activos del espacio seleccionado. Tu administrador puede revisar el paquete y su vigencia."
                      : "Falta asignarte una institución, un espacio y las herramientas de tu paquete. Cuando estén habilitados, aparecerán aquí tus baterías y resultados."}
                </p>
                <button
                  type="button"
                  className="preview-secondary"
                  onClick={() => void reload()}
                >
                  Actualizar mis accesos
                </button>
                <Link href="/micro-id">Revisar mi cuenta</Link>
              </div>
            ) : activeModule?.id === "microtalento" ? (
              <Suspense fallback={<p>Preparando Microtalento…</p>}>
                <SuperBattery01
                  key={workspaceId}
                  initialMode="recruiter"
                  embedded
                  recruiterView={active.tool as RecruiterView}
                  onRecruiterViewChange={selectTool}
                />
              </Suspense>
            ) : (
              <div className={styles.empty}>
                <h3>{activeModule?.name}</h3>
                <p>{activeModule?.description}</p>
                <Link
                  className="preview-primary"
                  href={activeModule?.route ?? "/microhub"}
                >
                  Abrir herramienta
                </Link>
              </div>
            )}
          </div>
        </div>
        <div className="preview-footer">
          <span>
            Herramientas disponibles según tu paquete, institución y permisos.
          </span>
          <button
            className={styles.refresh}
            type="button"
            onClick={() => void reload()}
          >
            Actualizar accesos
          </button>
        </div>
      </div>
    </section>
  );
}
