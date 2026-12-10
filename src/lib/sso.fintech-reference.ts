/**
 * Referência/contrato para a PLATAFORMA FINTECH (Destino) — NÃO é usada pelo Startex.
 * Copie este trecho para o backend da Mestrra/Fintech e adapte ao framework/DB dela.
 *
 * Variáveis de ambiente (iguais nos dois lados, segredo compartilhado):
 *   MESTRRA_SSO_SECRET=... (>=32 chars, o MESMO valor da plataforma de educação)
 *   MESTRRA_SSO_ISSUER=startex
 *   MESTRRA_SSO_AUDIENCE=mestrra
 *
 * Segurança obrigatória:
 * - HTTPS em produção.
 * - Aceitar token apenas por POST (body) ou, se GET, ler do #fragment no client e reenviar por POST.
 * - Validar assinatura HS256, iss, aud, exp (<=60s) e jti.
 * - Anti-replay: rejeitar jti já usado (tabela sso_jti_usados com TTL/unique).
 * - Não logar o token.
 */
// Exemplo (Node/TS, framework-agnóstico):
//
// import { jwtVerify } from "jose";
// import { createClient } from "@supabase/supabase-js"; // ou seu ORM
//
// export async function handleSsoCallback(req: Request): Promise<Response> {
//   const body = await req.json().catch(() => ({}));
//   const token = typeof body.token === "string" ? body.token : null;
//   if (!token) return redirect("/login?erro=sso");
//
//   const secret = new TextEncoder().encode(process.env.MESTRRA_SSO_SECRET!);
//   let payload;
//   try {
//     const r = await jwtVerify(token, secret, {
//       algorithms: ["HS256"],
//       issuer: process.env.MESTRRA_SSO_ISSUER ?? "startex",
//       audience: process.env.MESTRRA_SSO_AUDIENCE ?? "mestrra",
//       maxTokenAge: "60s",
//     });
//     payload = r.payload;
//   } catch {
//     return redirect("/login?erro=sso_invalido");
//   }
//
//   const email = String(payload.email || "").toLowerCase().trim();
//   const name = String(payload.name || "Aluno").slice(0, 120);
//   const userIdOrigin = String(payload.userId || payload.sub || "");
//   const planStatus = String(payload.planStatus || "inactive_student");
//   const jti = String(payload.jti || "");
//   if (!email || !jti) return redirect("/login?erro=sso_invalido");
//
//   // 1) Anti-replay: insere jti (unique). Se já existir => rejeita.
//   const { error: jtiErr } = await db.from("sso_jti_used").insert({ jti, exp: payload.exp });
//   if (jtiErr) return redirect("/login?erro=sso_replay");
//
//   // 2) JIT provisioning
//   let user = await db.from("users").select("*").eq("email", email).maybeSingle();
//   if (!user.data) {
//     const randomPasswordHash = await hashRandomUnusablePassword(); // nunca expor
//     const created = await db.from("users").insert({
//       email, name, password_hash: randomPasswordHash,
//       is_sso_user: true, origin: "startex", origin_user_id: userIdOrigin,
//       plan_status: planStatus, // aplicar benefício/trial conforme regra
//     }).select().single();
//     user = created;
//   } else {
//     await db.from("users").update({
//       name, origin: "startex", origin_user_id: userIdOrigin, plan_status: planStatus,
//     }).eq("id", user.data.id);
//   }
//
//   // 3) Criar sessão local nativa da Fintech (cookie httpOnly/secure/sameSite=lax)
//   const sessionCookie = await createLocalSession(user.data.id);
//   return new Response(null, {
//     status: 302,
//     headers: { Location: "/dashboard", "Set-Cookie": sessionCookie },
//   });
// }

export {};
