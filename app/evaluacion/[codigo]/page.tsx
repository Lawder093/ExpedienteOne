import { redirect } from "next/navigation";
import { CandidateEvaluationShell, candidatePageMetadata } from "@/components/candidate-evaluation-shell";
import { candidateEvaluationPath } from "@/lib/evaluation-links";

export const metadata = candidatePageMetadata;

export const dynamic = "force-dynamic";

export default async function CandidateEvaluationPage({ params, searchParams }: { params: Promise<{ codigo: string }>; searchParams: Promise<{ t?: string | string[] }> }) {
  const { codigo } = await params;
  const query = await searchParams;
  const accessToken = typeof query.t === "string" ? query.t : "";
  // Convertir las ligas ya compartidas en el servidor, antes de hidratar o leer parámetros en el navegador.
  if (/^[A-Z0-9][A-Z0-9_-]{0,31}$/i.test(codigo) && /^[A-Za-z0-9_-]{16,256}$/.test(accessToken)) redirect(candidateEvaluationPath(codigo, accessToken));
  return <CandidateEvaluationShell code={codigo} accessToken={accessToken} />;
}
