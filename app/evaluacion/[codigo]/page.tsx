import { Suspense } from "react";
import { SuperBattery01 } from "@/components/super-battery-01";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "Evaluación — Microtalento",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
  description: "Aplicación privada de una batería psicométrica de Microrealidades.",
};

export const dynamic = "force-dynamic";

export default async function CandidateEvaluationPage({ params, searchParams }: { params: Promise<{ codigo: string }>; searchParams: Promise<{ t?: string | string[] }> }) {
  const { codigo } = await params;
  const query = await searchParams;
  const accessToken = typeof query.t === "string" ? query.t : "";
  return (
    <main className="inner-page psychometric-page">
      <SiteHeader compact />
      <Suspense fallback={<p aria-busy="true">Preparando Microtalento…</p>}><SuperBattery01 key={codigo} initialCandidateCode={codigo} initialCandidateAccessToken={accessToken} /></Suspense>
      <SiteFooter />
    </main>
  );
}
