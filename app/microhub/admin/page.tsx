import { redirect } from "next/navigation";
import { microtalentoPath } from "@/lib/microtalento-navigation";
import { MicrohubAccess } from "@/components/microhub-access";
import { MicroAdmin } from "@/components/micro-admin";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = { title: "MicroAdmin — Microrealidades", robots: { index: false, follow: false } };

export default async function RootPage({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  const tab=(await searchParams).tab;
  if(tab==="laboratory"||tab==="reliability")redirect(microtalentoPath(tab));
  return <main className="inner-page microhub-page"><SiteHeader compact /><MicrohubAccess><MicroAdmin /></MicrohubAccess><SiteFooter /></main>;
}
