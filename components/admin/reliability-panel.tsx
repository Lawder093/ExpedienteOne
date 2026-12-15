"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";

type Document = { name: string; kind: string; createdAt: string; size: number };
const labels: Record<string, string> = { informe: "Informe interno", registro: "Registro de fiabilidad", reactivos: "Reactivos y claves", evidencia: "Evidencia de revisión" };

export function ReliabilityPanel() {
  const { authFetch } = useMicrohubAuth();
  const [files, setFiles] = useState<Document[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const fetchList = useCallback(async (signal?: AbortSignal) => {
    const response = await authFetch(`/api/admin/fiabilidad?page=${page}`, { signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudo cargar la sección.");
    return data as { files: Document[]; hasMore: boolean };
  }, [authFetch, page]);
  async function load() {
    try { const data = await fetchList(); setFiles(data.files); setHasMore(data.hasMore); setError(""); }
    catch (failure) { setFiles([]); throw failure; }
  }
  useEffect(() => {
    const abort = new AbortController();
    void fetchList(abort.signal).then(data => {
      if (!abort.signal.aborted) { setFiles(data.files); setHasMore(data.hasMore); setError(""); }
    }).catch(failure => { if (!abort.signal.aborted) { setFiles([]); setError(failure.message); } });
    return () => abort.abort();
  }, [fetchList]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true); setError(""); setMessage("");
    try {
      const response = await authFetch("/api/admin/fiabilidad", { method: "POST", body: new FormData(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo subir el documento.");
      form.reset();
      setMessage("Versión guardada en privado. Subir un documento no acredita su validación psicométrica.");
      if (page) setPage(0); else await load();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "No se pudo guardar."); }
    finally { setPending(false); }
  }
  async function download(name: string) {
    setPending(true); setError("");
    try {
      const response = await authFetch(`/api/admin/fiabilidad?file=${encodeURIComponent(name)}`);
      if (!response.ok) { const data = await response.json(); throw new Error(data.error || "No se pudo descargar."); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = name; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "No se pudo descargar."); }
    finally { setPending(false); }
  }
  return <section className="reliability-panel" aria-labelledby="reliability-heading">
    <p className="section-label">Interno restringido · Acceso temporal de superadministración</p>
    <h2 id="reliability-heading">Fiabilidad y <em>evidencia.</em></h2>
    <p>Archivo de informes, funcionamiento, revisiones de reactivos y estudios por versión. No contiene respuestas de candidatos. La fiabilidad psicométrica sigue sin estimarse mientras no exista evidencia pertinente revisada; las pruebas de software no la sustituyen.</p>
    <form className="root-blog-form ecosystem-admin-form" onSubmit={upload}>
      <fieldset disabled={pending}><legend>Incorporar un documento interno</legend>
        <div className="root-form-grid"><label>Tipo de documento<select name="kind">{Object.entries(labels).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label>Archivo · hasta 3 MB<input type="file" name="file" accept=".pdf,.csv,.md,.json" required /></label></div>
        <p>Solo informes y evidencia desidentificada. Cada carga conserva una versión nueva. No adjuntes datos personales ni expedientes.</p>
        <button className="publication-primary-action" type="submit">{pending ? "Procesando…" : "Guardar en privado"}</button>
      </fieldset>
    </form>
    {error && <p className="super-battery-error" role="alert">{error}</p>}
    <p role="status">{message}</p>
    <div className="root-actions"><h3>Documentos internos</h3><button type="button" className="super-battery-small-action" disabled={pending} onClick={() => void load().catch(failure => setError(failure.message))}>Actualizar</button></div>
    {!files.length && !error && <p>No hay documentos cargados en este espacio.</p>}
    {files.map(file => <article className="root-post-row" key={file.name}><div><strong>{labels[file.kind]}</strong><p className="root-post-slug">{file.name}</p><small>{new Date(file.createdAt).toLocaleString("es-MX")} · {Math.ceil(file.size / 1024)} KB</small></div><button type="button" className="super-battery-small-action" disabled={pending} onClick={() => void download(file.name)}>Descargar {labels[file.kind]?.toLowerCase()}</button></article>)}
    <div className="root-actions"><button type="button" className="super-battery-small-action" disabled={pending || !page} onClick={() => setPage(value => value - 1)}>Anterior</button><span>Página {page + 1}</span><button type="button" className="super-battery-small-action" disabled={pending || !hasMore} onClick={() => setPage(value => value + 1)}>Siguiente</button></div>
  </section>;
}
