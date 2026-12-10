import { SignJWT, jwtVerify } from "jose";

export type SsoPlanStatus = "active_student" | "inactive_student" | "admin";

export type EducationSsoPayload = {
  sub: string;
  userId: string;
  email: string;
  name: string;
  planStatus: SsoPlanStatus;
  iss: string;
  aud: string;
  jti: string;
};

const encoder = new TextEncoder();

function secretKey() {
  const secret = process.env["MESTRRA_SSO_SECRET"] ?? process.env["SSO_SECRET_KEY"];
  if (!secret || secret.length < 32) {
    throw new Error(
      "MESTRRA_SSO_SECRET ausente ou fraca (mínimo 32 caracteres). Configure no ambiente do servidor.",
    );
  }
  return encoder.encode(secret);
}

export function getMestrraCallbackUrl(): string {
  const url = process.env["MESTRRA_SSO_CALLBACK_URL"];
  if (!url) throw new Error("MESTRRA_SSO_CALLBACK_URL não configurada.");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("MESTRRA_SSO_CALLBACK_URL inválida.");
  }
  // Em produção exija HTTPS; localhost é permitido para desenvolvimento.
  const isLocal = ["localhost", "127.0.0.1"].includes(parsed.hostname);
  if (!isLocal && parsed.protocol !== "https:") {
    throw new Error("MESTRRA_SSO_CALLBACK_URL deve usar HTTPS em produção.");
  }
  return parsed.toString();
}

export async function signEducationSsoToken(
  payload: Omit<EducationSsoPayload, "iss" | "aud" | "jti">,
): Promise<string> {
  const aud = process.env["MESTRRA_SSO_AUDIENCE"] ?? "mestrra";
  const iss = process.env["MESTRRA_SSO_ISSUER"] ?? "startex";
  const jti = crypto.randomUUID();
  return await new SignJWT({ ...payload, planStatus: payload.planStatus })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(payload.sub)
    .setIssuer(iss)
    .setAudience(aud)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime("60s")
    .sign(secretKey());
}

export async function verifyEducationSsoToken(token: string) {
  const aud = process.env["MESTRRA_SSO_AUDIENCE"] ?? "mestrra";
  const iss = process.env["MESTRRA_SSO_ISSUER"] ?? "startex";
  const { payload } = await jwtVerify(token, secretKey(), {
    algorithms: ["HS256"],
    issuer: iss,
    audience: aud,
    maxTokenAge: "60s",
  });
  return payload;
}

export function buildSsoRedirectUrl(callbackUrl: string, token: string): string {
  const url = new URL(callbackUrl);
  // Token no fragmento evita vazamento em logs de servidor/referrer por padrão.
  // O callback da Fintech deve ler location.hash (ou fallback query). Mantemos também
  // suporte a ?token= no receptor; aqui preferimos hash.
  url.hash = `token=${encodeURIComponent(token)}`;
  return url.toString();
}
