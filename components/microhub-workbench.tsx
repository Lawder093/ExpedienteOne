"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Suspense, useId, useState, type KeyboardEvent } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { useEcosystem } from "@/components/ecosystem-provider";
import { MicrohubPreview } from "@/components/microhub-preview";
import { WorkspaceSelector } from "@/components/module-catalog";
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

export function MicrohubWorkbench() {
  const { session, loading } = useMicrohubAuth();
  if (loading)
    return (
      <section className="microhub-preview-section" aria-busy="true">
        <p>Preparando tu mesa de trabajo…</p>
      </section>
    );
  if (!session) return <MicrohubPreview />;
  return <ProfessionalWorkbench key={session.user.id} />;
}

function ProfessionalWorkbench() {
  const id = useId();
  const { session, signOut } = useMicrohubAuth();
  const { data, loading, error, workspaceId, reload } = useEcosystem();
  const [choice, setChoice] = useState({
    workspace: "",
    module: "microtalento",
    tool: "configure",
  });
  const active =
    choice.workspace === workspaceId
      ? choice
      : { workspace: workspaceId, module: "microtalento", tool: "configure" };
  const modules =
    data?.modules.filter((module) => module.status !== "disabled") ?? [];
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
  const organization = data?.organizations.find(
    (org) => org.id === workspace?.organization_id,
  );
  const name =
    data?.profile.display_name ||
    session?.user.user_metadata?.display_name ||
    "tu equipo";
  const selectTool = (tool: string) =>
    setChoice({ workspace: workspaceId, module: active.module, tool });
  const moduleLabel =
    activeModule?.id === "microtalento"
      ? "Talento"
      : (activeModule?.name ?? "Tus herramientas");
  const toolLabel =
    active.tool === "team"
      ? "Usuarios y permisos"
      : (tools.find((tool) => tool.id === active.tool)?.label ??
        "Herramientas");
  return (
    <section
      className={`microhub-preview-section ${styles.root}`}
      aria-labelledby={`${id}-title`}
      data-microhub-state="professional"
    >
      <div className="preview-heading">
        <div>
          <p className="section-label">MicroHub · Espacio profesional</p>
          <h2 id={`${id}-title`}>
            Tu trabajo,
            <br />
            <em>en un solo lugar.</em>
          </h2>
        </div>
        <div className={styles.account}>
          <p>Hola, {name}.</p>
          <Link href="/micro-id">Mi Micro ID</Link>
          {administrator && <Link href="/microhub/admin">MicroAdmin</Link>}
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
          aria-label="Herramientas de tu paquete"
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
                  active.tool !== "team" && activeModule?.id === module.id
                    ? 0
                    : -1
                }
                key={module.id}
                id={`${id}-${module.id}`}
                aria-selected={
                  active.tool !== "team" && activeModule?.id === module.id
                }
                aria-controls={`${id}-content`}
                onClick={() =>
                  setChoice({
                    workspace: workspaceId,
                    module: module.id,
                    tool: "configure",
                  })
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
        </div>
        <div className={`preview-workspace ${styles.workspace}`}>
          <aside className="preview-tools">
            <div className="preview-tools-heading">
              <p className="preview-eyebrow">Herramientas</p>
              <h3>{active.tool === "team" ? "MicroAdmin" : moduleLabel}</h3>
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
              active.tool === "team"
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
                {active.tool === "team" ? "Administración" : moduleLabel} /{" "}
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
            ) : active.tool === "team" && administrator ? (
              <Admin embedded initialTab="users" />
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
