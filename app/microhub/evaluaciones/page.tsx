import { redirect } from "next/navigation";
import { microtalentoPath } from "@/lib/microtalento-navigation";

export default async function LegacyEvaluationsPage({searchParams}:{searchParams:Promise<{seccion?:string;vista?:string}>}) {
  const query=await searchParams;
  redirect(microtalentoPath(query.seccion??query.vista));
}
