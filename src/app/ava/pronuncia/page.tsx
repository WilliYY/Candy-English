import { AvaWorkspaceShell } from "@/components/ava/ava-workspace-shell";
import { CattySpeaking } from "@/components/ava/catty-speaking";
import { requireAvaRole } from "@/lib/authorization";
import { isStudentMaintenanceBlocked } from "@/lib/app-settings";
import { redirect } from "next/navigation";

export const metadata = { title: "Pronúncia com a Catty" };

export default async function PronunciationPage() {
  const session = await requireAvaRole(["STUDENT", "TEACHER", "ADMIN"], "/ava/pronuncia");
  if (await isStudentMaintenanceBlocked(session.user.role)) redirect("/ava");
  return <AvaWorkspaceShell area="AVA"><CattySpeaking /></AvaWorkspaceShell>;
}
