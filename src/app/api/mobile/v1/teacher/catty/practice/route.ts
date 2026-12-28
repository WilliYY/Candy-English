import { getTeacherPractice, teacherPracticeQuery } from "@/lib/catty-teacher";
import { authorizeMobileAccess } from "@/lib/mobile-auth/access-session";
import { getMobileRequestId, mobileError, mobileJson, mobileSessionError } from "@/lib/mobile-auth/api-response";
import { parseBearerToken } from "@/lib/mobile-auth/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = getMobileRequestId(request);
  try {
    const token = parseBearerToken(request.headers.get("authorization"));
    const access = token ? await authorizeMobileAccess(token) : null;
    if (!access?.ok) return mobileSessionError(access, requestId);
    if (access.user.role !== "ADMIN" && access.user.role !== "TEACHER") {
      return mobileError("ROLE_FORBIDDEN", "Acesso restrito à equipe pedagógica.", 403, requestId);
    }
    const query = teacherPracticeQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) return mobileError("INVALID_INPUT", "Confira os filtros de prática.", 400, requestId);
    const practice = await getTeacherPractice(access.user, query.data);
    if (!practice) return mobileError("ROLE_FORBIDDEN", "Acesso restrito à equipe pedagógica.", 403, requestId);
    return mobileJson({ ok: true, practice }, 200, requestId);
  } catch {
    return mobileError("PRACTICE_UNAVAILABLE", "Não foi possível consultar a prática agora.", 503, requestId);
  }
}
