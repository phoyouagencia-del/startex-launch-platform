import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_OWNER_EMAIL } from "@/lib/owner";

export type MestrraSsoResult = { url: string } | { error: string };

function friendly(message: string) {
  return { error: message } as const;
}

export const createMestrraSsoRedirect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MestrraSsoResult> => {
    try {
      const { signEducationSsoToken, getMestrraCallbackUrl, buildSsoRedirectUrl } =
        await import("@/lib/sso.server");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      const email =
        typeof context.claims["email"] === "string"
          ? context.claims["email"].trim().toLowerCase()
          : "";
      if (!email) return friendly("Sua conta não tem e-mail cadastrado.");

      const userId = context.userId;

      const [profileRes, accessRes, roleRes] = await Promise.all([
        supabaseAdmin.from("profiles").select("nome").eq("id", userId).maybeSingle(),
        supabaseAdmin.rpc("has_active_access", { _user_id: userId }),
        supabaseAdmin.rpc("has_role", { _user_id: userId, _role: "admin" }),
      ]);
      if (profileRes.error) throw profileRes.error;
      if (accessRes.error) throw accessRes.error;
      if (roleRes.error) throw roleRes.error;

      const name = (profileRes.data?.nome?.trim() ||
        (typeof context.claims["user_metadata"] === "object" && context.claims["user_metadata"]
          ? (context.claims["user_metadata"] as Record<string, unknown>)["nome"]
          : undefined) ||
        (typeof context.claims["name"] === "string" ? context.claims["name"] : "") ||
        email.split("@")[0] ||
        "Aluno") as string;

      const isAdmin = email === ADMIN_OWNER_EMAIL.toLowerCase() || roleRes.data === true;
      const hasAccess = accessRes.data === true || isAdmin;
      const planStatus = isAdmin ? "admin" : hasAccess ? "active_student" : "inactive_student";

      const token = await signEducationSsoToken({
        sub: userId,
        userId,
        email,
        name: String(name).slice(0, 120),
        planStatus,
      });

      const callbackUrl = getMestrraCallbackUrl();
      const url = buildSsoRedirectUrl(callbackUrl, token);

      return { url };
    } catch (error) {
      console.error("[sso] mestrra redirect", error);
      const message =
        error instanceof Error && /MESTRRA_SSO_/.test(error.message)
          ? "SSO não configurado no servidor. Avise o administrador."
          : "Não foi possível abrir a Mestrra agora. Tente novamente.";
      return { error: message };
    }
  });
