import { AvaWorkspaceShell } from "@/components/ava/ava-workspace-shell";
import { CattySpeaking } from "@/components/ava/catty-speaking";
import { requireAvaRole } from "@/lib/authorization";
import { isStudentMaintenanceBlocked } from "@/lib/app-settings";
import { speakingIndex, speakingTurns } from "@/lib/catty-speaking";
import { redirect } from "next/navigation";

export const metadata = { title: "Pronúncia com a Catty" };

type Params = { practice?: string | string[] };

export default async function PronunciationPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { practice } = await searchParams;
  const initialIndex = speakingIndex(practice);
  const selected = speakingTurns[initialIndex];
  const callback = selected.id === practice ? "/ava/pronuncia?practice=" + selected.id : "/ava/pronuncia";
  const session = await requireAvaRole(["STUDENT", "TEACHER", "ADMIN"], callback);
  if (await isStudentMaintenanceBlocked(session.user.role)) redirect("/ava");
  return <AvaWorkspaceShell area="AVA"><CattySpeaking key={initialIndex} initialIndex={initialIndex} /></AvaWorkspaceShell>;
}
