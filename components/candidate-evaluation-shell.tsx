import { Suspense } from "react";
import { SuperBattery01 } from "@/components/super-battery-01";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const candidatePageMetadata = {
  title: "Evaluación — Microtalento",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
  description: "Aplicación privada de una batería psicométrica de Microrealidades.",
};

export function CandidateEvaluationShell({ code, accessToken = "" }: { code: string; accessToken?: string }) {
  return <main className="inner-page psychometric-page">
    <SiteHeader compact />
    <Suspense fallback={<p aria-busy="true">Preparando Microtalento…</p>}>
      <SuperBattery01 key={code} initialCandidateCode={code} initialCandidateAccessToken={accessToken} />
    </Suspense>
    <SiteFooter />
  </main>;
}
