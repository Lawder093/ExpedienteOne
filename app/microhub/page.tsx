import { MicrohubWorkbench } from "@/components/microhub-workbench";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "Microhub — Microrealidades",
  description:
    "Evaluaciones, tests y herramientas para psicólogos en un mismo espacio.",
};

export default function MicrohubPage() {
  return (
    <main className="inner-page microhub-page">
      <SiteHeader compact />
      <section className="page-intro" aria-labelledby="microhub-title">
        <p className="section-label">
          [ 02 ] &nbsp; Herramientas para psicólogos
        </p>
        <h1 id="microhub-title">
          Tu espacio en
          <br />
          <em>Microhub.</em>
        </h1>
        <p>
          Evaluaciones, tests y herramientas para acompañar tu práctica, en un
          mismo lugar.
        </p>
      </section>
      <MicrohubWorkbench />
      <SiteFooter />
    </main>
  );
}
