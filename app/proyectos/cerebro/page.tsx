import { BrainExperience } from "@/components/brain/brain-experience";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "Cerebro — Atlas neurocientífico | Microrealidades",
  description:
    "Atlas educativo de neuroanatomía, redes cerebrales, neurotransmisión y sistema nervioso. Superficies 3D y esquemas explicativos; no diagnóstico.",
};

export default function BrainProjectPage() {
  return (
    <main className="inner-page brain-page">
      <SiteHeader compact />
      <BrainExperience />
      <SiteFooter />
    </main>
  );
}
