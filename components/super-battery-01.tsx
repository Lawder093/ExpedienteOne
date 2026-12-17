"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useEcosystem } from "@/components/ecosystem-provider";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { useSearchParams } from "next/navigation";
import type { Respuesta } from "@/lib/evaluacion/motor";
import { likertLabels, type EvaluationItem } from "@/lib/evaluation-items";
import { assignmentTestId, currentBatteryPresets as batteryPresets, batteryTestCatalog, currentBatteryTestCatalog, currentDefaultBattery as defaultBattery, getBatteryItems, type BatteryAssignment } from "@/lib/psychometric-battery-public";
import { TalentContactSheet } from "@/components/talent-contact-sheet";
import { EvaluationPdfPreview } from "@/components/evaluation-pdf-preview";
import { candidateEvaluationLink } from "@/lib/evaluation-links";
import { candidateAccessFromLocation, candidatePrivatePathFromInput } from "@/lib/candidate-access";

export type RecruiterView = "all" | "configure" | "batteries" | "sessions" | "results";
type SuperBatteryMode = "recruiter" | "candidate";
type CandidateStage = "access" | "quiz" | "break" | "thanks";
type DashboardResult = { globalScore?: number | null; dimensions?: Array<{ dimension: string; score: number | null; answered: number; total: number }>; timedOut?: boolean; clinicalResult?: { resultadosPorPrueba?: Array<{ pruebaId: string; porcentaje?: number; banda?: string; interpretacion?: string; interpretacionTecnica?: string }> } };
type DashboardSession = { id: string; read_only?: boolean; codigo: string; access_token?: string | null; bateria_id: string; motivo_bloqueo?: string; iniciado_en?: string | null; candidato_nombre?: string; candidato_empresa?: string; estado: string; resultados?: DashboardResult; created_at: string; finalizado_en?: string; baterias?: { nombre?: string; clasificacion_puesto?: string; pruebas?: BatteryAssignment[] } | null };
type DashboardBattery = { id: string; read_only?: boolean; nombre: string; clasificacion_puesto: string; tiempo_total_min: number; activa: boolean; pruebas?: BatteryAssignment[] };

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const hasSupabase = Boolean(supabaseUrl && supabaseAnonKey);

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function CandidateItem({ item, value, onChange }: { item: EvaluationItem; value?: Respuesta; onChange: (answer: Respuesta) => void }) {
  if (item.type === "likert") {
    return <div className="super-battery-likert" role="radiogroup" aria-label={item.prompt}>{likertLabels.map((label, index) => { const score = index + 1; return <label className={value === score ? "is-selected" : ""} key={score}><input type="radio" name={item.id} checked={value === score} onChange={() => onChange(score)} /><strong>{score}</strong><small>{label.split(" · ")[1]}</small></label>; })}</div>;
  }
  return <div className="super-battery-options" role="radiogroup" aria-label={item.prompt}>{(item.options ?? []).map((option) => <label className={value === option.value ? "is-selected" : ""} key={option.value}><input type="radio" name={item.id} checked={value === option.value} onChange={() => onChange(option.value)} /><span>{option.label}</span></label>)}</div>;
}

function DemoNotice() {
  return <div className="super-battery-notice"><span aria-hidden="true">!</span><p><strong>Modo de preparación.</strong> Supabase no está conectado en este entorno. Las acciones locales son únicamente de prueba y no deben contener información real.</p></div>;
}

function ResultDetails({ session, onClose }: { session: DashboardSession; onClose: () => void }) {
  const result = session.resultados;
  return <section className="super-battery-results" aria-live="polite"><div className="super-battery-results-head"><div><p className="section-label">Resultado individual</p><h4>{session.candidato_nombre ?? "Candidatura sin nombre"}</h4><small>{session.codigo} · {session.baterias?.nombre ?? "Batería"}</small></div><button className="super-battery-small-action" type="button" onClick={onClose}>Cerrar ↗</button></div><div className="super-battery-results-score"><span>Índice descriptivo global</span><strong>{result?.globalScore ?? "—"}<small>{result?.globalScore == null ? "Sin datos" : "/100"}</small></strong><p>{result?.timedOut ? "La aplicación terminó por tiempo; interpreta estos resultados como parciales." : "Resultado descriptivo para revisión profesional; no automatiza decisiones."}</p></div><div className="super-battery-result-dimensions">{result?.dimensions?.map((dimension) => <article key={dimension.dimension}><span>{dimension.dimension}</span><strong>{dimension.score ?? "—"}<small>/100 · {dimension.answered}/{dimension.total}</small></strong></article>)}</div>{result?.clinicalResult?.resultadosPorPrueba?.map((interpretation) => <article className="super-battery-interpretation" key={interpretation.pruebaId}><p className="section-label">{interpretation.pruebaId}</p><p>{interpretation.interpretacionTecnica || interpretation.interpretacion || "Sin interpretación disponible."}</p></article>)}</section>;
}

export function SuperBattery01({ initialCandidateCode, initialCandidateAccessToken, initialMode = "candidate", embedded = false, recruiterView: requestedRecruiterView = "all", onRecruiterViewChange }: { initialCandidateCode?: string; initialCandidateAccessToken?: string; initialMode?: SuperBatteryMode; embedded?: boolean; recruiterView?: RecruiterView; onRecruiterViewChange?: (view:RecruiterView)=>void } = {}) {
  const [localRecruiterView,setLocalRecruiterView]=useState<RecruiterView|null>(null);
  const recruiterView=onRecruiterViewChange?requestedRecruiterView:localRecruiterView??requestedRecruiterView;
  const changeRecruiterView=(view:RecruiterView)=>{if(onRecruiterViewChange)onRecruiterViewChange(view);else setLocalRecruiterView(view);};
  const [pdfPreview,setPdfPreview]=useState<{url:string;code:string}|null>(null);
  const [pdfPendingId,setPdfPendingId]=useState("");
  useEffect(()=>()=>{if(pdfPreview)URL.revokeObjectURL(pdfPreview.url);},[pdfPreview]);
  const { workspaceFetch: authFetch } = useEcosystem();
  const { session: authSession, signOut } = useMicrohubAuth();
  const recruiterToken = authSession?.access_token ?? "";
  const searchParams = useSearchParams();
  const candidateAccessToken = initialCandidateAccessToken || searchParams.get("t") || "";
  const resolvedCandidateCode = initialCandidateCode?.trim().toUpperCase() ?? searchParams.get("codigo")?.trim().toUpperCase() ?? "";
  const mode = initialMode;
  const [candidateStage, setCandidateStage] = useState<CandidateStage>("access");
  const [candidateSessionId, setCandidateSessionId] = useState("");
  const [candidateCode, setCandidateCode] = useState(resolvedCandidateCode);
  const [candidateName, setCandidateName] = useState("");
  const [candidateAge, setCandidateAge] = useState("");
  const [candidateCompany, setCandidateCompany] = useState("");
  const [candidateResponses, setCandidateResponses] = useState<Record<string, Respuesta>>({});
  const [presentedItems, setPresentedItems] = useState<EvaluationItem[] | null>(null);
  const [candidateTestIds, setCandidateTestIds] = useState<string[]>(defaultBattery.tests.map((test) => test.testId));
  const [candidateTestIndex, setCandidateTestIndex] = useState(0);
  const [candidateBatteryName, setCandidateBatteryName] = useState(defaultBattery.name);
  const [candidateError, setCandidateError] = useState("");
  const [saveStatus,setSaveStatus]=useState("");
  const draftRevision=useRef(0),saveQueue=useRef(Promise.resolve()),lastServerSnapshot=useRef(""),submissionConfirmed=useRef(false);
  const [accessCheck, setAccessCheck] = useState<{ code: string; token: string; status: "checking" | "ready" | "error"; message: string } | null>(null);
  const [accessCheckAttempt, setAccessCheckAttempt] = useState(0);
  const [privateLinkInput, setPrivateLinkInput] = useState("");
  const [linkRecoveryError, setLinkRecoveryError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(defaultBattery.totalMinutes * 60);
  const [recruiterError, setRecruiterError] = useState("");
  const [batteryName, setBatteryName] = useState(defaultBattery.name);
  const [batteryClassification, setBatteryClassification] = useState("custom");
  const [batteryMinutes, setBatteryMinutes] = useState(String(defaultBattery.totalMinutes));
  const [selectedTestIds, setSelectedTestIds] = useState(defaultBattery.tests.map((test) => test.testId));
  const [selectedPresetId, setSelectedPresetId] = useState(defaultBattery.id);
  const [batteries, setBatteries] = useState<DashboardBattery[]>([]);
  const [sessions, setSessions] = useState<DashboardSession[]>([]);
  const [sessionSearch,setSessionSearch]=useState("");
  const [showWithdrawn,setShowWithdrawn]=useState(false);
  const [withdrawId,setWithdrawId]=useState("");
  const [withdrawing,setWithdrawing]=useState(false);
  const [dashboardLoading,setDashboardLoading]=useState(false);
  const visibleSessions=sessions.filter(entry=>(showWithdrawn||entry.motivo_bloqueo!=="retirada_sin_uso")&&(recruiterView!=="results"||entry.estado==="completado")&&[entry.codigo,entry.candidato_nombre,entry.candidato_empresa,entry.baterias?.nombre].some(value=>value?.toLocaleLowerCase("es").includes(sessionSearch.trim().toLocaleLowerCase("es"))));
  const [demoCode, setDemoCode] = useState("");
  const [demoSequence, setDemoSequence] = useState(0);
  const [shareLink, setShareLink] = useState("");
  const [message, setMessage] = useState("");
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [isCreatingBattery, setIsCreatingBattery] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedResultSessionId, setSelectedResultSessionId] = useState("");
  const [selectedContactId,setSelectedContactId]=useState("");
  const timeoutTriggeredRef = useRef(false);
  const candidatePanel = useRef<HTMLDivElement>(null);
  const testDurationsRef = useRef<Record<string, number>>({});
  const activeTestStartedAtRef = useRef<number | null>(null);

  const currentCandidateAccess = useCallback(() => candidateAccessFromLocation(window.location.href, candidateCode, candidateAccessToken), [candidateCode, candidateAccessToken]);
  const checkingAccess = hasSupabase && mode === "candidate" && candidateStage === "access" && Boolean(resolvedCandidateCode)
    && (!accessCheck || accessCheck.code !== candidateCode || accessCheck.token !== candidateAccessToken || accessCheck.status === "checking");
  const accessCheckFailed = accessCheck?.code === candidateCode && accessCheck.token === candidateAccessToken && accessCheck.status === "error";

  function recoverPrivateAccess() {
    try {
      const path = candidatePrivatePathFromInput(privateLinkInput, window.location.origin, candidateCode);
      // Cambiar únicamente la dirección conserva los datos del formulario; la verificación sigue siendo del servidor.
      window.history.replaceState(null, "", path);
      setLinkRecoveryError("");
      setAccessCheck(null);
      setAccessCheckAttempt((attempt) => attempt + 1);
    } catch (error) { setLinkRecoveryError(error instanceof Error ? error.message : "No se pudo recuperar el acceso con esta liga."); }
  }

  useEffect(() => {
    if (!hasSupabase || mode !== "candidate" || candidateStage !== "access" || !resolvedCandidateCode) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => abort.abort(), 15000);
    let active = true;
    async function check() {
      try {
        const access = currentCandidateAccess();
        const response = await fetch("/api/evaluaciones/sesion", { method: "POST", signal: abort.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", ...access }) });
        const data = await response.json() as { ok?: boolean; error?: string };
        if (active) setAccessCheck({ code: candidateCode, token: candidateAccessToken, status: response.ok && data.ok ? "ready" : "error", message: response.ok && data.ok ? `Acceso privado verificado · ${candidateCode}` : data.error || "No se pudo verificar esta liga. Vuelve a abrir el enlace completo enviado por tu reclutador." });
      } catch {
        if (active) setAccessCheck({ code: candidateCode, token: candidateAccessToken, status: "error", message: "No pudimos verificar la liga en este momento. Revisa tu conexión y pulsa Reintentar acceso." });
      } finally { window.clearTimeout(timer); }
    }
    void check();
    return () => { active = false; abort.abort(); window.clearTimeout(timer); };
  }, [accessCheckAttempt, candidateCode, candidateAccessToken, candidateStage, currentCandidateAccess, mode, resolvedCandidateCode]);

  const recordCurrentTestDuration = useCallback((testId: string) => {
    const startedAt = activeTestStartedAtRef.current;
    if (!testId || startedAt === null) return;
    testDurationsRef.current[testId] = (testDurationsRef.current[testId] ?? 0) + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    activeTestStartedAtRef.current = null;
  }, []);

  const candidateItems = useMemo(() => presentedItems ?? getBatteryItems(candidateTestIds), [presentedItems, candidateTestIds]);
  const currentTestId = candidateTestIds[candidateTestIndex] ?? "";
  const currentTest = batteryTestCatalog.find((test) => test.id === currentTestId);
  const currentTestItems = useMemo(() => candidateItems.filter(item => `clinical-${item.sourceTestId}` === currentTestId), [candidateItems, currentTestId]);
  const answered = candidateItems.filter((item) => candidateResponses[item.id] !== undefined).length;
  const currentTestAnswered = currentTestItems.filter((item) => candidateResponses[item.id] !== undefined).length;
  const progress = candidateItems.length ? Math.round((answered / candidateItems.length) * 100) : 0;

  const loadDashboard = useCallback(async () => {
    if (!hasSupabase || !recruiterToken) return;
    setDashboardLoading(true);
    try {
    const response = await authFetch("/api/evaluaciones/recruiter");
    const data = await response.json() as { batteries?: DashboardBattery[]; sessions?: DashboardSession[]; error?: string };
    if (!response.ok) {
      setRecruiterError(data.error ?? "No se pudo cargar el dashboard.");
      setMessage(data.error ?? "No se pudo cargar el dashboard.");
      return;
    }
    setBatteries(data.batteries ?? []);
    const nextSessions = data.sessions ?? [];
    setSessions(nextSessions);
    const pendingSession = nextSessions.find((session) => !session.read_only && session.access_token && session.estado !== "completado" && session.estado !== "bloqueado");
    setShareLink(pendingSession ? candidateEvaluationLink(window.location.origin, pendingSession.codigo, pendingSession.access_token) : "");
    setDemoCode(pendingSession?.codigo ?? "");
    setRecruiterError("");
    }finally{setDashboardLoading(false);}
  }, [authFetch, recruiterToken]);

  useEffect(() => {
    if (candidateStage !== "quiz" && candidateStage !== "break") return undefined;
    const timer = window.setInterval(() => setSecondsLeft((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [candidateStage]);

  useEffect(() => {
    if ((candidateStage !== "quiz" && candidateStage !== "break") || !candidateCode) return undefined;
    try {
      window.sessionStorage.setItem(`microrealidades:super-bateria:draft:${candidateCode}`, JSON.stringify(candidateResponses));
    } catch {
      // Algunos navegadores bloquean el almacenamiento privado; la sesión sigue funcionando en memoria.
    }
    return undefined;
  }, [candidateCode, candidateResponses, candidateStage]);

  useEffect(()=>{
    if(!hasSupabase||(candidateStage!=="quiz"&&candidateStage!=="break")||!Object.keys(candidateResponses).length)return;
    const warn=(event:BeforeUnloadEvent)=>{if(!submissionConfirmed.current&&JSON.stringify(candidateResponses)!==lastServerSnapshot.current){event.preventDefault();event.returnValue="";}};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[candidateResponses,candidateStage]);

  useEffect(()=>{
    if(!hasSupabase||!candidateSessionId||(candidateStage!=="quiz"&&candidateStage!=="break")||!Object.keys(candidateResponses).length)return;
    const timer=window.setTimeout(()=>{
      const snapshot={...candidateResponses};
      saveQueue.current=saveQueue.current.catch(()=>{}).then(async()=>{
        setSaveStatus("Guardando avance…");
        try{
          const response=await fetch("/api/evaluaciones/sesion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"progress",...currentCandidateAccess(),sessionId:candidateSessionId,responses:snapshot,draftRevision:draftRevision.current})});
          const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo respaldar el avance.");
          draftRevision.current=data.draftRevision;lastServerSnapshot.current=JSON.stringify(snapshot);setSaveStatus(`Avance respaldado en el servidor · ${Object.keys(snapshot).length} respuestas.`);
        }catch{setSaveStatus("No se pudo respaldar el último avance. Conserva esta pestaña abierta y revisa tu conexión.");}
      });
    },800);
    return()=>window.clearTimeout(timer);
  },[candidateResponses,candidateSessionId,candidateStage,currentCandidateAccess]);

  useEffect(() => {
    if (candidateStage !== "quiz" || !hasSupabase || !candidateSessionId) return undefined;
    const sendSecurityEvent = (type: "tab_change" | "copy" | "paste" | "blur" | "right_click", detail: Record<string, unknown>) => {
      // Safari puede descargar el documento antes de entregar el evento auxiliar.
      void fetch("/api/evaluaciones/sesion", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "security-event", ...currentCandidateAccess(), sessionId: candidateSessionId, type, detail }) }).catch(() => {
        // Un cierre o una desconexión no deben producir un rechazo sin manejar.
      });
    };
    const onVisibility = () => sendSecurityEvent("tab_change", { hidden: document.hidden });
    const onBlur = () => sendSecurityEvent("blur", { source: "window" });
    const onCopy = () => sendSecurityEvent("copy", { source: "document" });
    const onPaste = () => sendSecurityEvent("paste", { source: "document" });
    const onContextMenu = () => sendSecurityEvent("right_click", { source: "document" });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onContextMenu);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onContextMenu);
    };
  }, [candidateAccessToken, candidateCode, candidateSessionId, candidateStage, currentCandidateAccess]);

  useEffect(() => {
    if (mode !== "recruiter" || !recruiterToken) return undefined;
    const initialLoad = window.setTimeout(() => { void loadDashboard().catch(() => setRecruiterError("No se pudo cargar el dashboard. Revisa tu conexión.")); }, 0);
    const refresh = window.setInterval(() => { void loadDashboard().catch(() => setRecruiterError("No se pudo actualizar el dashboard.")); }, 10000);
    return () => { window.clearTimeout(initialLoad); window.clearInterval(refresh); };
  }, [loadDashboard, mode, recruiterToken]);

  function selectPreset(presetId: string) {
    const preset = batteryPresets.find((candidate) => candidate.id === presetId) ?? defaultBattery;
    setSelectedPresetId(preset.id);
    setBatteryName(preset.name);
    setBatteryClassification(preset.classification);
    setBatteryMinutes(String(preset.totalMinutes));
    setSelectedTestIds(preset.tests.map((test) => test.testId));
  }

  function configuredTimeLimit(testId: string) {
    const preset = batteryPresets.find((entry) => entry.id === selectedPresetId);
    return preset?.tests.find((entry) => entry.testId === testId)?.timeLimitSeconds
      ?? (testId.startsWith("clinical-liderazgo_coordinacion_") ? 1200 : batteryClassification === "PSIC-CLIN-INF" ? 900 : 360);
  }

  async function createBattery() {
    if (isCreatingBattery) return;
    setMessage("");
    setRecruiterError("");
    if (selectedTestIds.length === 0) {
      setRecruiterError("Selecciona al menos una prueba antes de crear la batería.");
      return;
    }
    if (hasSupabase && !recruiterToken) { setRecruiterError("Inicia sesión para continuar."); setIsGeneratingLink(false); return; }
    if (!hasSupabase) {
      const demoAssignments: BatteryAssignment[] = selectedTestIds.map((testId, index) => ({ prueba_id: testId, orden: index + 1, tiempo_limite_seg: configuredTimeLimit(testId) }));
      const demoBattery: DashboardBattery = { id: `demo-${Date.now()}`, nombre: batteryName.trim() || defaultBattery.name, clasificacion_puesto: batteryClassification, tiempo_total_min: Number(batteryMinutes) || defaultBattery.totalMinutes, activa: true, pruebas: demoAssignments };
      setBatteries((current) => [demoBattery, ...current]);
      setMessage("Batería creada en modo demo.");
      return;
    }
    setIsCreatingBattery(true);
    try {
      const response = await authFetch("/api/evaluaciones/recruiter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-battery", name: batteryName, classification: batteryClassification, totalMinutes: Number(batteryMinutes), tests: selectedTestIds.map((testId, index) => ({ prueba_id: testId, orden: index + 1, tiempo_limite_seg: configuredTimeLimit(testId) })) }) });
      const data = await response.json() as { battery?: DashboardBattery; error?: string };
      if (data.battery) {
        setBatteries((current) => [data.battery as DashboardBattery, ...current]);
        setMessage("Batería creada.");
      } else {
        setRecruiterError(data.error ?? "No se pudo crear la batería.");
        setMessage(data.error ?? "No se pudo crear la batería.");
      }
    } catch {
      setRecruiterError("No se pudo conectar para crear la batería. Inténtalo de nuevo.");
    } finally { setIsCreatingBattery(false); }
  }

  async function createCode(batteryId: string) {
    setMessage("");
    setRecruiterError("");
    setIsGeneratingLink(true);
    if (hasSupabase && !recruiterToken) { setRecruiterError("Inicia sesión para continuar."); setIsGeneratingLink(false); return; }
    if (!hasSupabase) {
      const code = `IB-${String(demoSequence + 1).padStart(4, "0")}`;
      setDemoSequence((current) => current + 1);
      setDemoCode(code);
      setShareLink(`${window.location.origin}/evaluacion/${encodeURIComponent(code)}`);
      setMessage("Código de prueba generado. No abre una sesión real.");
      setIsGeneratingLink(false);
      return;
    }
    try {
      const response = await authFetch("/api/evaluaciones/recruiter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create-session", batteryId }) });
      const data = await response.json() as { session?: DashboardSession; sharePath?: string; error?: string; upgraded?: boolean };
      if (response.status === 401) {
        void signOut();
        setRecruiterError("La sesión del reclutador expiró. Inicia sesión nuevamente.");
        setMessage("No se generó la liga porque la sesión expiró.");
      } else if (data.session) {
        const createdSession = data.session as DashboardSession;
        setSessions((current) => [createdSession, ...current]);
        const code = createdSession.codigo;
        const link = candidateEvaluationLink(window.location.origin, code, createdSession.access_token);
        setShareLink(link);
        if (data.upgraded) await loadDashboard();
        setDemoCode(code);
        setMessage(`${data.upgraded ? "Se creó una copia con reactivos v2; las aplicaciones anteriores conservan su versión. " : ""}Código único de aplicación: ${code}. La liga da acceso a toda la batería; compártela con el candidato.`);
      } else {
        const errorMessage = data.error ?? `No se pudo generar la liga (HTTP ${response.status}).`;
        setRecruiterError(errorMessage);
        setMessage(errorMessage);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo generar la liga. Revisa la conexión e inténtalo nuevamente.";
      setRecruiterError(message);
      setMessage(message);
    } finally {
      setIsGeneratingLink(false);
    }
  }

  async function cloneBattery(batteryId:string){
    if(isCreatingBattery)return;setIsCreatingBattery(true);setRecruiterError("");
    try{const response=await authFetch("/api/evaluaciones/recruiter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"clone-battery",batteryId})});const result=await response.json() as {battery?:DashboardBattery;error?:string};if(!response.ok||!result.battery)throw Error(result.error??"No se pudo duplicar la batería.");setBatteries(current=>[result.battery!,...current]);setMessage("Batería duplicada. Puedes generar una liga nueva sin modificar el histórico.");}
    catch(error){setRecruiterError(error instanceof Error?error.message:"No se pudo duplicar la batería.");}finally{setIsCreatingBattery(false);}
  }

  async function withdrawUnused(id:string) {
    setWithdrawing(true);setRecruiterError("");
    try { const response=await authFetch("/api/evaluaciones/recruiter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"discard-unused",sessionId:id})});const data=await response.json();if(!response.ok)throw Error(data.error||"No se pudo retirar la aplicación.");setWithdrawId("");setMessage("Liga sin uso retirada. El folio y su auditoría se conservan; la liga anterior ya no funciona.");await loadDashboard(); }
    catch(error){setRecruiterError(error instanceof Error?error.message:"No se pudo retirar.");}finally{setWithdrawing(false);}
  }

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Enlace privado copiado.");
    } catch {
      setMessage("No se pudo copiar automáticamente. Selecciona el enlace para copiarlo.");
    }
  }

  async function copyShareLink() {
    if (!shareLink) return;
    await copyLink(shareLink);
  }

  async function copyShareLinkForCode(code: string, accessToken?: string | null) {
    try {
      const link = candidateEvaluationLink(window.location.origin, code, accessToken);
      setShareLink(link);
      await copyLink(link);
    } catch (error) {
      setRecruiterError(error instanceof Error ? error.message : "No se pudo preparar la liga privada.");
    }
  }

  async function downloadPdf(sessionId: string, preview=false) {
    if (!recruiterToken || pdfPendingId) return;
    setPdfPendingId(sessionId);setRecruiterError("");
    try {
      const response=await authFetch(`/api/evaluaciones/pdf?sessionId=${encodeURIComponent(sessionId)}`);
      if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||"No se pudo abrir el reporte.");}
      const url=URL.createObjectURL(await response.blob());
      const code=sessions.find(session=>session.id===sessionId)?.codigo??sessionId;
      if(preview)setPdfPreview({url,code});
      else {const link=document.createElement("a");link.href=url;link.download=`microtalento-${code}.pdf`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
    } catch(error){setRecruiterError(error instanceof Error?error.message:"No se pudo abrir el reporte. Revisa tu conexión.");}
    finally{setPdfPendingId("");}
  }

  async function startCandidate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCandidateError("");
    if (!candidateCode.trim() || !candidateName.trim() || !candidateAge) {
      setCandidateError("Completa código, nombre y edad para iniciar.");
      return;
    }
    let draftResponses: Record<string, Respuesta> = {};
    try {
      const draft = window.sessionStorage.getItem(`microrealidades:super-bateria:draft:${candidateCode.trim().toUpperCase()}`);
      if (draft) draftResponses = JSON.parse(draft) as Record<string, Respuesta>;
    } catch {
      draftResponses = {};
    }
    let activeTestIds = defaultBattery.tests.map((test) => test.testId);
    let activeItems = getBatteryItems(activeTestIds);
    if (hasSupabase) {
      try {
        const response = await fetch("/api/evaluaciones/sesion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", ...currentCandidateAccess(), name: candidateName, age: Number(candidateAge), company: candidateCompany }) });
        const data = await response.json() as { sessionId?: string; startedAt?: string; draftRevision?:number; draftResponses?:Record<string,Respuesta>; error?: string; items?: EvaluationItem[]; battery?: { nombre?: string; pruebas?: Array<{ testId?: string; prueba_id?: string }>; tiempo_total_min?: number } };
        if (!response.ok || !data.sessionId) {
          setCandidateError(data.error ?? "No se pudo iniciar la sesión.");
          return;
        }
        draftRevision.current=data.draftRevision??0;lastServerSnapshot.current=JSON.stringify(data.draftResponses??{});submissionConfirmed.current=false;
        draftResponses={...(data.draftResponses??{}),...draftResponses};
        setCandidateSessionId(data.sessionId);
        const assignedTests = data.battery?.pruebas?.map(assignmentTestId).filter(Boolean) ?? [];
        activeTestIds = assignedTests.length ? assignedTests : activeTestIds;
        activeItems = data.items ?? getBatteryItems(activeTestIds);
        setPresentedItems(activeItems);
        setCandidateTestIds(activeTestIds);
        setCandidateBatteryName(data.battery?.nombre ?? defaultBattery.name);
        const durationMinutes = data.battery?.tiempo_total_min ?? defaultBattery.totalMinutes;
        const startedAt = data.startedAt ? Date.parse(data.startedAt) : Date.now();
        const elapsedSeconds = Number.isFinite(startedAt) ? Math.max(0, (Date.now() - startedAt) / 1000) : 0;
        setSecondsLeft(Math.max(0, Math.ceil(durationMinutes * 60 - elapsedSeconds)));
      } catch {
        setCandidateError("No se pudo conectar con el servidor. Intenta nuevamente.");
        return;
      }
    }
    const normalizedDraft = { ...draftResponses };
    const legacyCleaverValue: Record<number, string> = { 5: "A", 4: "B", 3: "C", 2: "D" };
    for (const item of activeItems) {
      const previousValue = normalizedDraft[item.id];
      if (item.sourceTestId === "cleaver_disc" && typeof previousValue === "number") {
        const canonical = legacyCleaverValue[previousValue];
        if (item.options?.some(option => option.value === canonical)) normalizedDraft[item.id] = canonical;
      }
      const value = normalizedDraft[item.id];
      if (value !== undefined && (item.type === "likert" ? typeof value !== "number" || value < 1 || value > 5 : !item.options?.some(option => option.value === value))) delete normalizedDraft[item.id];
    }
    setCandidateResponses(normalizedDraft);
    const firstUnansweredTest = activeTestIds.findIndex((testId) => activeItems.filter(item => `clinical-${item.sourceTestId}` === testId).some((item) => normalizedDraft[item.id] === undefined));
    const initialTestIndex = firstUnansweredTest === -1 ? Math.max(0, activeTestIds.length - 1) : firstUnansweredTest;
    setCandidateTestIndex(initialTestIndex);
    testDurationsRef.current = {};
    activeTestStartedAtRef.current = Date.now();
    if (!hasSupabase) setSecondsLeft(defaultBattery.totalMinutes * 60);
    setCandidateStage("quiz");
  }

  function finishCurrentTest() {
    const missing = currentTestItems.length - currentTestAnswered;
    if (missing > 0) {
      setCandidateError(`Faltan ${missing} respuestas en esta prueba antes de continuar.`);
      return;
    }
    recordCurrentTestDuration(currentTestId);
    setCandidateError("");
    if (candidateTestIndex < candidateTestIds.length - 1) {
      setCandidateStage("break");
      return;
    }
    void finishCandidate();
  }

  function continueToNextTest() {
    if (candidateTestIndex >= candidateTestIds.length - 1) return;
    setCandidateError("");
    activeTestStartedAtRef.current = Date.now();
    setCandidateTestIndex((current) => current + 1);
    setCandidateStage("quiz");
  }

  const finishCandidate = useCallback(async (timedOut = false) => {
    if (isSubmitting) return;
    if (!timedOut && answered < candidateItems.length) {
      setCandidateError(`Faltan ${candidateItems.length - answered} respuestas. Puedes enviar cuando completes la batería.`);
      return;
    }
    recordCurrentTestDuration(candidateTestIds[candidateTestIndex] ?? "");
    setIsSubmitting(true);
    setCandidateError("");
    try {
      if (hasSupabase && candidateSessionId) {
        const response = await fetch("/api/evaluaciones/sesion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "complete", ...currentCandidateAccess(), sessionId: candidateSessionId, responses: candidateResponses, testDurationsSeconds: testDurationsRef.current, timedOut }) });
        const data = await response.json() as { error?: string };
        if (!response.ok) {
          setCandidateError(data.error ?? "No se pudo guardar la aplicación. El código no se consumió; intenta de nuevo.");
          return;
        }
        submissionConfirmed.current=true;
        try {
          window.sessionStorage.removeItem(`microrealidades:super-bateria:draft:${candidateCode.trim().toUpperCase()}`);
        } catch {
          // El almacenamiento temporal no afecta la entrega del resultado.
        }
        window.location.assign(`/evaluacion/${encodeURIComponent(candidateCode)}/gracias`);
        return;
      }
      setMessage("Aplicación de prueba recibida. Los resultados se calculan únicamente en el servidor cuando Supabase está conectado.");
      setCandidateStage("thanks");
    } catch {
      setCandidateError("No pudimos confirmar el envío. Tus respuestas siguen en esta pantalla; revisa la conexión y vuelve a enviar.");
    } finally {
      setIsSubmitting(false);
    }
  }, [answered, candidateCode, candidateItems, candidateResponses, candidateSessionId, candidateTestIds, candidateTestIndex, currentCandidateAccess, isSubmitting, recordCurrentTestDuration]);

  useEffect(() => {
    if (candidateStage !== "quiz" && candidateStage !== "break") {
      timeoutTriggeredRef.current = false;
      return undefined;
    }
    if (secondsLeft <= 0 && !timeoutTriggeredRef.current) {
      timeoutTriggeredRef.current = true;
      setCandidateError("El tiempo terminó. Se enviarán las respuestas disponibles.");
      void finishCandidate(true);
    }
    return undefined;
  }, [candidateStage, finishCandidate, secondsLeft]);

  function resetCandidate() {
    setCandidateStage("access");
    setCandidateCode("");
    setCandidateTestIndex(0);
    setCandidateSessionId("");
    setCandidateName("");
    setCandidateAge("");
    setCandidateCompany("");
    setCandidateResponses({});
    testDurationsRef.current = {};
    activeTestStartedAtRef.current = null;
    setCandidateError("");
    setMessage("");
  }

  useEffect(() => {
    if (candidateStage === "access" || !window.matchMedia("(max-width: 980px)").matches) return;
    // Cada sección nueva empieza visible; no dejar al candidato al final del formulario anterior.
    const frame = window.requestAnimationFrame(() => candidatePanel.current?.scrollIntoView({ block: "start", behavior: "instant" }));
    return () => window.cancelAnimationFrame(frame);
  }, [candidateStage, candidateTestIndex]);

  const selectedContact=sessions.find(s=>s.id===selectedContactId);
  const selectedResultSession = sessions.find((session) => session.id === selectedResultSessionId && session.estado === "completado");

  return (
    <section className="super-battery-module" aria-labelledby={embedded ? "talent-recruiter-heading" : "super-battery-title"}>
      {!hasSupabase && <DemoNotice />}
      {!embedded && <div className="super-battery-header microtalento-header"><div><p className="section-label">Microrealidades · evaluación profesional</p><h1 id="super-battery-title">Micro<em>talento.</em></h1></div><Link prefetch={false} className="super-battery-small-action microtalento-recruiter-access" href="/microtalento">{mode === "recruiter" ? "Volver a Microtalento" : "Acceso reclutadores ↗"}</Link></div>}
{mode === "recruiter" && pdfPreview && <EvaluationPdfPreview url={pdfPreview.url} code={pdfPreview.code} onClose={()=>setPdfPreview(null)} />}
{mode === "recruiter" && <div className="super-battery-panel">{!recruiterToken ? <p>Inicia sesión desde Microhub para entrar al espacio de reclutamiento.</p> : <div className="super-battery-dashboard" aria-busy={dashboardLoading}>
  {recruiterError && <p className="super-battery-error" role="alert">{recruiterError}</p>}
  {(recruiterView === "configure" || recruiterView === "all") && selectedPresetId === "liderazgo-coordinacion-sucursal" && <p>Enfoque en coordinación, supervisión y comunicación con familias. El banco de liderazgo es original y exploratorio; contrasta los resultados con entrevista y una tarea práctica.</p>}
  {recruiterView !== "configure" && recruiterView !== "all" && <p role="status">{message}</p>}
  <div className="super-battery-dashboard-head"><div><p className="section-label">Microtalento · Tu espacio</p><h3 id="talent-recruiter-heading">{recruiterView === "batteries" ? "Baterías y ligas" : recruiterView === "sessions" ? "Seguimiento de aplicaciones" : recruiterView === "results" ? "Resultados y reportes" : <>Configurar una <em>batería.</em></>}</h3><small>{recruiterView === "configure" || recruiterView === "all" ? "Selecciona las pruebas para el puesto y genera una aplicación por candidato." : "Consulta los registros autorizados de tu espacio, incluido el histórico recuperado."}</small></div>{!embedded && <button className="super-battery-back" type="button" onClick={() => void signOut()}>Cerrar sesión</button>}</div>
  <div className="talent-report-access"><div><strong>Resultados y PDF</strong><p>{sessions.filter(session=>session.estado==="completado").length} aplicaciones completadas en este espacio.</p></div>{recruiterView!=="results"?<button className="super-battery-small-action" type="button" onClick={()=>changeRecruiterView("results")}>Ver resultados y PDF</button>:<button className="super-battery-small-action" type="button" onClick={()=>changeRecruiterView("configure")}>Volver a preparar batería</button>}</div>
  {(recruiterView === "all" || recruiterView === "configure") && <div className="super-battery-admin-grid"><section><p className="section-label">Nueva batería</p><label>Preset auditable<select value={selectedPresetId} onChange={(event) => selectPreset(event.target.value)}>{batteryPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select></label><label>Nombre<input value={batteryName} maxLength={200} placeholder="Ej. Coordinación educativa · Convocatoria 2026" onChange={(event) => setBatteryName(event.target.value)} /></label><p>Identifica aquí el puesto o la convocatoria. La batería se guarda sin cambiar las aplicaciones anteriores.</p><label>Clasificación de puesto<select value={batteryClassification} onChange={(event) => setBatteryClassification(event.target.value)}>{["1-A", "1-B", "2-A", "2-B", "3-A", "3-B", "3-C", "3-D", "PSIC-CLIN-INF", "custom"].map((value) => <option key={value} value={value}>{value === "custom" ? "Personalizada · Nuevo puesto" : value}</option>)}</select></label><label>Tiempo total (minutos)<input type="number" inputMode="numeric" min="1" max="240" value={batteryMinutes} onChange={(event) => setBatteryMinutes(event.target.value)} /></label><button className="super-battery-action" type="button" disabled={isCreatingBattery || selectedTestIds.length === 0} onClick={() => void createBattery()}>{isCreatingBattery ? "Creando…" : "Crear batería ↗"}</button><p className="super-battery-feedback" role="status">{message}</p>{shareLink && <div className="super-battery-share"><p className="super-battery-share-note">Código único de aplicación (batería completa): <strong>{demoCode}</strong>. Comparte una sola liga para responder todos sus tests.</p><label>Liga para el candidato<input readOnly value={shareLink} onFocus={(event) => event.currentTarget.select()} /></label><button className="super-battery-small-action" type="button" onClick={copyShareLink}>Copiar liga del candidato ↗</button></div>}</section><section><p className="section-label">Banco configurable</p><h4>{selectedTestIds.length} pruebas · {getBatteryItems(selectedTestIds).length} ítems</h4><p>Selecciona las pruebas pertinentes para el puesto. Los resultados son descriptivos y requieren revisión profesional.</p><ul>{currentBatteryTestCatalog.map((test) => <li key={test.id}><label className="super-battery-test-toggle"><input type="checkbox" checked={selectedTestIds.includes(test.id)} onChange={() => setSelectedTestIds((current) => current.includes(test.id) ? current.filter((id) => id !== test.id) : [...current, test.id])} /><span>{test.name}</span><small>{test.itemIds.length} ítems</small></label></li>)}</ul></section></div>}
  {(recruiterView === "all" || recruiterView === "batteries" || recruiterView === "configure") && <div className="super-battery-list"><div className="super-battery-list-head"><h4>Baterías disponibles</h4><span>{batteries.length}</span></div>{batteries.length ? batteries.map((battery) => <article key={battery.id}><div><strong>{battery.nombre}</strong><small>{battery.clasificacion_puesto} · {battery.tiempo_total_min} min{battery.read_only ? " · Histórico compartido" : ""}</small></div><div>{!battery.read_only && <button className="super-battery-small-action" type="button" disabled={isGeneratingLink} onClick={() => void createCode(battery.id)}>{isGeneratingLink ? "Generando…" : "Generar liga para candidato ↗"}</button>}<button className="super-battery-small-action" type="button" disabled={isCreatingBattery} onClick={() => void cloneBattery(battery.id)}>Duplicar para otro puesto</button></div></article>) : <p>{dashboardLoading ? "Cargando baterías…" : "Aún no hay baterías en este espacio."}</p>}{recruiterView === "batteries" && shareLink && <div className="super-battery-share"><label>Liga para el candidato<input readOnly value={shareLink} onFocus={event=>event.currentTarget.select()} /></label><p>Una sola liga para toda la batería · {demoCode}</p><button type="button" className="super-battery-small-action" onClick={copyShareLink}>Copiar liga del candidato</button></div>}</div>}
  {(recruiterView === "all" || recruiterView === "sessions" || recruiterView === "results") && <div className="super-battery-list"><div className="super-battery-list-head"><h4>Sesiones y resultados</h4><button className="super-battery-small-action" type="button" onClick={() => { void loadDashboard().catch(() => setRecruiterError("No se pudo actualizar el dashboard.")); }}>Actualizar ↻</button></div><label>Buscar aplicaciones<input type="search" value={sessionSearch} onChange={event=>setSessionSearch(event.target.value)} placeholder="Código, candidatura, empresa o batería" /></label><label className="talent-withdrawn-filter"><input type="checkbox" checked={showWithdrawn} onChange={event=>setShowWithdrawn(event.target.checked)} />Mostrar ligas retiradas</label><p>{visibleSessions.length} de {sessions.length} aplicaciones{recruiterView === "results" ? " · Solo completadas" : ""}</p>{visibleSessions.length ? visibleSessions.map((session) => <article key={session.id}><div><strong>{session.codigo}</strong><small>{session.baterias?.nombre ?? "Batería"} · {session.candidato_nombre ?? "Sin nombre capturado"} · {session.estado} · {formatDate(session.created_at)}{session.read_only ? " · Histórico compartido" : ""}</small>{session.estado === "completado" && <p className="super-battery-feedback">Resultados recibidos · Perfil descriptivo: <strong>{session.resultados?.globalScore ?? "—"}/100</strong>{session.resultados?.dimensions ? ` · ${session.resultados.dimensions.length} dimensiones` : ""}</p>}</div><div><button className="super-battery-small-action" type="button" onClick={()=>setSelectedContactId(session.id)}>Ficha de contacto</button>{(session.estado === "creado" || session.estado === "en_progreso") && !session.read_only && <button className="super-battery-small-action" type="button" onClick={() => copyShareLinkForCode(session.codigo, session.access_token)}>Copiar liga ↗</button>}{session.estado === "creado" && !session.iniciado_en && !session.read_only && (withdrawId===session.id?<div className="talent-withdraw-confirm" role="group" aria-label="Confirmar retiro de liga"><p>¿Retirar {session.codigo}? La liga dejará de funcionar.</p><button className="super-battery-small-action" disabled={withdrawing} onClick={()=>void withdrawUnused(session.id)}>Confirmar retiro sin uso</button><button className="super-battery-small-action" disabled={withdrawing} onClick={()=>setWithdrawId("")}>Cancelar</button></div>:<button className="super-battery-small-action" onClick={()=>setWithdrawId(session.id)}>Retirar liga sin uso</button>)}{session.motivo_bloqueo==="retirada_sin_uso"&&<small>Liga retirada · folio conservado</small>}{session.estado === "completado" && <><button className="super-battery-small-action" type="button" onClick={() => setSelectedResultSessionId(session.id)}>Ver resultados ↗</button><button className="super-battery-small-action" type="button" disabled={Boolean(pdfPendingId)} onClick={() => void downloadPdf(session.id,true)}>{pdfPendingId===session.id?"Abriendo PDF…":"Ver PDF"}</button><button className="super-battery-small-action" type="button" disabled={Boolean(pdfPendingId)} onClick={() => void downloadPdf(session.id)}>Descargar PDF ↗</button></>}</div></article>) : <p>{dashboardLoading ? "Cargando aplicaciones…" : "No hay aplicaciones que coincidan con esta vista."}</p>}{selectedContact&&<TalentContactSheet key={selectedContact.id} sessionId={selectedContact.id} code={selectedContact.codigo} onClose={()=>setSelectedContactId("")}/>}
{selectedResultSession && <ResultDetails session={selectedResultSession} onClose={() => setSelectedResultSessionId("")} />}</div>}
</div>}</div>}
      {mode === "candidate" && (
        <div ref={candidatePanel} className="super-battery-panel">
          {candidateStage === "access" && (
            <form className="super-battery-candidate-form" onSubmit={startCandidate}>
              <div>
                <p className="section-label">Enlace privado · aplicación</p>
                <h3>Tu camino <em>empieza aquí.</em></h3>
                <p>Esta evaluación fue preparada especialmente para ti por tu reclutador. Completa tus datos e introduce el código de aplicación para comenzar.</p>
              </div>
              {resolvedCandidateCode && hasSupabase && <p className={accessCheckFailed ? "super-battery-error" : "super-battery-feedback"} role={accessCheckFailed ? "alert" : "status"}>{checkingAccess ? "Verificando el acceso privado de tu evaluación…" : accessCheck?.message}</p>}
              {accessCheckFailed && <button className="super-battery-small-action" type="button" onClick={() => { setAccessCheck(null); setAccessCheckAttempt((attempt) => attempt + 1); }}>Reintentar acceso</button>}
              {accessCheckFailed && <div className="super-battery-share"><label>Liga privada completa<input type="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={privateLinkInput} onChange={(event) => setPrivateLinkInput(event.target.value)} placeholder="Pega aquí la liga que te compartieron" /></label><button className="super-battery-small-action" type="button" onClick={recoverPrivateAccess}>Usar liga privada</button>{linkRecoveryError && <p className="super-battery-error" role="alert">{linkRecoveryError}</p>}</div>}
              <label>Código de aplicación<input autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="next" value={candidateCode} readOnly={Boolean(resolvedCandidateCode)} onChange={(event) => setCandidateCode(event.target.value.toUpperCase())} placeholder="IB-0001" maxLength={32} required /></label>
              <label>Nombre<input autoComplete="name" enterKeyHint="next" value={candidateName} onChange={(event) => setCandidateName(event.target.value)} required /></label>
              <label>Edad<input type="number" inputMode="numeric" enterKeyHint="next" min="14" max="100" value={candidateAge} onChange={(event) => setCandidateAge(event.target.value)} required /></label>
              <label>Empresa a la que aplicas<input autoComplete="organization" enterKeyHint="go" value={candidateCompany} onChange={(event) => setCandidateCompany(event.target.value)} /></label>
              <button className="super-battery-action" type="submit" disabled={checkingAccess || accessCheckFailed}>{checkingAccess ? "Verificando acceso…" : "Comenzar evaluación ↗"}</button>
              {candidateError && <p className="super-battery-error">{candidateError}</p>}
            </form>
          )}
          {candidateStage === "quiz" && (
            <div className="super-battery-quiz" onContextMenu={(event) => event.preventDefault()} onCopy={(event) => event.preventDefault()} onPaste={(event) => event.preventDefault()}>
              <div className="super-battery-quiz-head">
                <div>
                  <p className="section-label">{candidateBatteryName} · {candidateCode}</p>
                  <h3>Responde desde tu <em>experiencia.</em></h3>
                </div>
                <div>
                  <strong>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</strong>
                  <small>tiempo restante</small>
                </div>
              </div>
              <div className="super-battery-mobile-progress" aria-label="Progreso de la evaluación"><span>Prueba {candidateTestIndex + 1}/{candidateTestIds.length}<small>{currentTestAnswered}/{currentTestItems.length} respuestas</small></span><span><strong>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</strong><small>tiempo restante</small></span></div>
              <div className="super-battery-progress"><span style={{ width: `${progress}%` }} /></div>
              <section className="super-battery-dimension">
                <p className="section-label">Prueba {candidateTestIndex + 1} de {candidateTestIds.length}</p>
                <h4>{currentTest?.name ?? "Prueba asignada"}</h4>
                {currentTest?.clinicalTestId?.startsWith("liderazgo_coordinacion_") && <p>{currentTest.description}</p>}
                {currentTestItems.map((item, index) => (
                  <article key={item.id}>
                    <small>{String(index + 1).padStart(2, "0")} · {item.type}</small>
                    <h5>{item.prompt}</h5>
                    <CandidateItem item={item} value={candidateResponses[item.id]} onChange={(answer) => setCandidateResponses((current) => ({ ...current, [item.id]: answer }))} />
                  </article>
                ))}
              </section>
              <div className="super-battery-quiz-foot">
                <p>{answered}/{candidateItems.length} respuestas · {currentTestAnswered}/{currentTestItems.length} en esta prueba</p>
                <button className="super-battery-action" type="button" disabled={isSubmitting} onClick={finishCurrentTest}>
                  {isSubmitting ? "Guardando…" : candidateTestIndex < candidateTestIds.length - 1 ? "Terminar prueba y descansar ↗" : "Enviar batería ↗"}
                </button>
              </div>
              {saveStatus&&<p role="status">{saveStatus}</p>}{candidateError && <p className="super-battery-error">{candidateError}</p>}
            </div>
          )}
          {candidateStage === "break" && (
            <section className="super-battery-thanks super-battery-rest" aria-live="polite">
              <span aria-hidden="true">✳</span>
              <p className="section-label">Prueba {candidateTestIndex + 1} de {candidateTestIds.length} completada</p>
              <h3>Toma un descanso <em>y continúa.</em></h3>
              <p>Toma unos momentos para descansar y luego continuar con la siguiente prueba.</p>
              <small>La siguiente prueba es <strong>{batteryTestCatalog.find((test) => test.id === candidateTestIds[candidateTestIndex + 1])?.name ?? "la siguiente sección"}. </strong>El tiempo total de la batería sigue corriendo.</small>
              <button className="super-battery-action" type="button" disabled={secondsLeft <= 0} onClick={continueToNextTest}>Continuar ↗</button>
              {saveStatus&&<p role="status">{saveStatus}</p>}{candidateError && <p className="super-battery-error">{candidateError}</p>}
            </section>
          )}
          {candidateStage === "thanks" && (
            <div className="super-battery-thanks">
              <span>✳</span>
              <h3>Gracias por <em>participar.</em></h3>
              <p>{message || "Tu aplicación fue recibida."}</p>
              <small>El equipo responsable revisará la información junto con el resto del proceso. Esta herramienta no toma decisiones automáticas.</small>
              <button className="super-battery-action" type="button" onClick={resetCandidate}>Cerrar sesión de aplicación</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
