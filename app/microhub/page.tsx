import { MicrohubWorkbench } from "@/components/microhub-workbench";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "Microhub — Microrealidades",
  description:
    "Catálogo del ecosistema de herramientas profesionales de Microrealidades.",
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
          Explora las herramientas del ecosistema y entra a los módulos de tu paquete. Las evaluaciones y sus reportes tienen su propio espacio en Microtalento.
        </p>
      </section>
      <MicrohubWorkbench />
      <SiteFooter />
    </main>
  );
}
