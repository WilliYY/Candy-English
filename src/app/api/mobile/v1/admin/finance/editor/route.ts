import { revalidatePath } from "next/cache";
import { authorizeMobileAccess } from "@/lib/mobile-auth/access-session";
import { getMobileRequestId, mobileError, mobileJson } from "@/lib/mobile-auth/api-response";
import { parseBearerToken } from "@/lib/mobile-auth/tokens";
import { getFinanceEditor, saveFinanceEditor } from "@/lib/finance-editor";
import { FinanceAgendaError } from "@/lib/finance-agenda-editor";
import { FinancialPeriodError } from "@/lib/financial-period-operations";
import { financeEditorKey } from "@/lib/validations/finance-editor";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function editorRequest(request: Request) {
  const requestId = getMobileRequestId(request);
  const token = parseBearerToken(request.headers.get("authorization"));
  const access = token ? await authorizeMobileAccess(token) : null;
  if (!access?.ok) return mobileError("SESSION_INVALID", "Entre novamente para continuar.", 401, requestId);
  if (access.user.role !== "ADMIN") return mobileError("ROLE_FORBIDDEN", "Acesso administrativo necessário.", 403, requestId);
  try {
    if (request.method === "GET") {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      const parsed = financeEditorKey.safeParse({ ...query, year: Number(query.year), month: Number(query.month) });
      if (!parsed.success) return mobileError("INVALID_QUERY", "Revise o aluno e o mês.", 400, requestId);
      const editor = await getFinanceEditor(access.user.id, parsed.data);
      return mobileJson({ ok: true, editor }, 200, requestId);
    }
    const input = await request.json().catch(() => null);
    if (!input) return mobileError("INVALID_INPUT", "Confira os dados enviados.", 400, requestId);
    const result = await saveFinanceEditor(access.user.id, input);
    for (const path of ["/ava/admin", "/ava/teacher", "/ava/rotina", "/ava/vendas"]) revalidatePath(path);
    return mobileJson({ ok: true, message: result.message }, 200, requestId);
  } catch (error) {
    return error instanceof FinancialPeriodError || error instanceof FinanceAgendaError
      ? mobileError("FINANCE_EDITOR_CONFLICT", error.message, 409, requestId)
      : mobileError("FINANCE_EDITOR_UNAVAILABLE", "Atualize a ficha e confira o resultado.", 503, requestId);
  }
}

export { editorRequest as GET, editorRequest as POST };
