# SSO Startex (Educação) -> Mestrra (Fintech) — Implementado (lado Origem)

## O que este repo faz (Provedor/Origem)

- Usuário logado clica "Acessar Mestrra" em `/mestrra` (área autenticada).
- Server function `createMestrraSsoRedirect` (`src/lib/sso.functions.ts`):
  - exige sessão Supabase (`requireSupabaseAuth`).
  - carrega perfil + acesso real (`has_active_access`) + admin.
  - gera JWT HS256 assinado (`jose`) com expiração de 60s e claims:
    `sub,userId,email,name,planStatus,iss,aud,jti,iat,exp`.
  - redireciona para `MESTRRA_SSO_CALLBACK_URL#token=<jwt>`.

Arquivos:

- `src/lib/sso.server.ts` (assinatura/validação/config server-only)
- `src/lib/sso.functions.ts` (endpoint server function POST)
- `src/routes/_authenticated/mestrra.tsx` (botão de acesso SSO)
- `src/lib/sso.fintech-reference.ts` (contrato/referência para o lado Fintech)

## Configuração (.env do servidor Startex)

Defina (NUNCA no cliente/VITE_):

- `MESTRRA_SSO_SECRET` = segredo forte compartilhado (>=32 chars). Mesmo valor na Fintech.
- `MESTRRA_SSO_CALLBACK_URL` = `https://fintech.exemplo.com/sso/callback` (HTTPS em prod)
- `MESTRRA_SSO_ISSUER` = `startex` (padrão)
- `MESTRRA_SSO_AUDIENCE` = `mestrra` (padrão)

Gerar segredo:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## O que falta implementar na Mestrra/Fintech (Destino)

Este repo NÃO contém o backend da Fintech. Implementar no repo da Mestrra:

1. `POST/GET /sso/callback`:
   - receber token (preferir POST body; se vier no `#token=`, o front da Fintech lê o fragmento e POSTa ao backend).
   - verificar JWT HS256 com `MESTRRA_SSO_SECRET`, validar `iss/aud/exp` (max 60s).
   - anti-replay: persistir `jti` (unique) e rejeitar reutilizado.
2. JIT provisioning por `email`:
   - se existe: atualiza nome/origem/planStatus e autentica.
   - se não existe: cria usuário (`is_sso_user=true`, senha aleatória inutilizável hash), aplica benefício por `planStatus`.
3. Criar sessão local nativa (cookie httpOnly, Secure, SameSite=Lax), limpar token da URL, redirecionar `/dashboard`.

## Segurança / boas práticas

- Segredo só em env server-side; nunca expor como `VITE_*`.
- HTTPS obrigatório em produção (ambos os lados).
- Token curtíssimo (60s) + `jti` de uso único = mitiga interceptação/replay.
- Não logar token/JWT; não colocar token em localStorage.
- CORS: callback deve aceitar apenas origem/domínio esperado; preferir POST same-site.
- `planStatus` vem do acesso real no banco (não confiar em dado do client).
- Se token inválido/expirado: redirecionar para login da Fintech com mensagem amigável.

## Limitações conhecidas

- O link antigo `https://mestrra.lovable.app/` permanece só como fallback do modo demo; produção exige `MESTRRA_SSO_CALLBACK_URL` configurado.
- O JIT/sessão da Fintech depende do stack/DB dela (ver `src/lib/sso.fintech-reference.ts`).
