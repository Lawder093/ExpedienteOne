import { Suspense } from "react";
import { MicrotalentoWorkbench } from "@/components/microhub-workbench";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = {
  title: "Microtalento — Microrealidades",
  description: "Baterías, aplicaciones, resultados y PDF. Un espacio para administrar las evaluaciones de tu organización y revisar tus instrumentos.",
  robots: { index: false, follow: false },
};
export default function MicrotalentoPage() {
  return <main className="inner-page microhub-page microtalento-page"><SiteHeader compact />
    <section className="page-intro microtalento-intro" aria-labelledby="microtalento-title"><p className="section-label">Microrealidades · Evaluaciones y talento</p><h1 id="microtalento-title">Micro<em>talento.</em></h1><p>Tus pruebas, aplicaciones y reportes, en un mismo espacio.</p></section>
    <Suspense fallback={<section className="hub-section" role="status">Preparando Microtalento…</section>}><MicrotalentoWorkbench /></Suspense>
    <SiteFooter /></main>;
}
