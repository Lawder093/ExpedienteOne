import { notFound } from "next/navigation";
import { CandidateEvaluationShell, candidatePageMetadata } from "@/components/candidate-evaluation-shell";

export const metadata = candidatePageMetadata;
export const dynamic = "force-dynamic";

export default async function PrivateCandidateEvaluationPage({ params }: { params: Promise<{ codigo: string; token: string }> }) {
  const { codigo, token } = await params;
  if (!/^[A-Z0-9][A-Z0-9_-]{0,31}$/i.test(codigo) || !/^[A-Za-z0-9_-]{16,256}$/.test(token)) notFound();
  return <CandidateEvaluationShell code={codigo.toUpperCase()} accessToken={token} />;
}
