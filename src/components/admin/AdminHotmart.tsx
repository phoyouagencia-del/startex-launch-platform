import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, CreditCard, Eye, EyeOff, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { hotmartWebhookUrl, HOTMART_PROVIDER } from "@/lib/hotmart";
import { checkoutOrigin } from "@/lib/mercadopago-pricing";

export function AdminHotmart() {
  const queryClient = useQueryClient();
  const appOrigin = useMemo(
    () => checkoutOrigin(typeof window === "undefined" ? null : window.location.origin),
    [],
  );
  const webhookUrl = useMemo(() => hotmartWebhookUrl(appOrigin), [appOrigin]);
  const redirectBaseUrl = `${appOrigin}/programas`;
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);

  const settingsQ = useQuery({
    queryKey: ["admin-hotmart-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("webhook_secret, enabled, updated_at")
        .eq("provider", HOTMART_PROVIDER)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (settingsQ.data) setToken(settingsQ.data.webhook_secret ?? "");
  }, [settingsQ.data]);

  const configured = Boolean((settingsQ.data?.webhook_secret ?? "").trim());

  async function copyText(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(message);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  async function save() {
    setSaving(true);
    try {
      const trimmed = token.trim();
      const { error } = await supabase.from("payment_settings").upsert(
        {
          provider: HOTMART_PROVIDER,
          enabled: Boolean(trimmed),
          webhook_secret: trimmed,
          notification_url: webhookUrl,
        },
        { onConflict: "provider" },
      );
      if (error) {
        if (/payment_settings_provider_check|check constraint/i.test(error.message)) {
          throw new Error(
            "A tabela payment_settings ainda não aceita a Hotmart. Execute o script sql/programas-pagamento-hotmart.sql no SQL Editor.",
          );
        }
        throw error;
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-hotmart-settings"] });
      toast.success(
        trimmed
          ? "Token da Hotmart salvo. Os webhooks já podem liberar acessos."
          : "Token removido. O webhook da Hotmart ficou desativado.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar a configuração.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold">Hotmart (coprodução e split)</h2>
            <Badge variant={configured ? "default" : "secondary"}>
              {configured ? "Webhook configurado" : "Webhook pendente"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolha a Hotmart nos programas que usam split com o professor/coprodutor. A divisão do
            valor é feita automaticamente pela Hotmart e o acesso às aulas é liberado aqui pelo
            webhook.
          </p>
        </div>
      </div>

      {settingsQ.isLoading && <Skeleton className="h-44 w-full rounded-2xl" />}
      {settingsQ.isError && (
        <div className="rounded-2xl border border-destructive/40 bg-card p-4 text-sm text-destructive">
          Não foi possível ler a configuração da Hotmart. Verifique se a tabela payment_settings
          existe e se o seu usuário tem papel de admin no banco.
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="hotmart-hottok">Token do webhook da Hotmart (hottok)</Label>
          <div className="flex gap-2">
            <Input
              id="hotmart-hottok"
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="Cole o código hottok da sua conta Hotmart"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setShowToken((current) => !current)}
              aria-label={showToken ? "Ocultar token" : "Mostrar token"}
            >
              {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Na Hotmart, acesse <strong>Ferramentas &gt; Webhooks</strong> (Ferramentas do
            desenvolvedor &gt; Webhooks). O código <code>hottok</code> é o token único da sua conta
            exibido nessa página. Ele fica salvo apenas no servidor (nunca aparece para os alunos).
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="hotmart-webhook-url">URL que recebe os avisos de venda (webhook)</Label>
          <div className="flex gap-2">
            <Input
              id="hotmart-webhook-url"
              value={webhookUrl}
              readOnly
              className="font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => void copyText(webhookUrl, "URL do webhook copiada.")}
              aria-label="Copiar URL do webhook"
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void save()} disabled={saving}>
            <Save className="size-4" /> {saving ? "Salvando..." : "Salvar configuração da Hotmart"}
          </Button>
          {configured && (
            <Button type="button" variant="ghost" onClick={() => setToken("")} disabled={saving}>
              Limpar token (após clicar em Salvar desativa)
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="size-5 text-primary" />
          <h3 className="font-semibold">Como configurar cada programa em coprodução</h3>
        </div>
        <ol className="list-decimal space-y-3 pl-5 text-sm text-muted-foreground">
          <li>
            <strong className="text-foreground">Produto e preço na Hotmart:</strong> o produto deve
            estar cadastrado na sua conta Hotmart (você é o produtor principal). O preço cobrado é o
            da <strong>oferta</strong> na Hotmart — mantenha o campo <em>Preço (R$)</em> do programa
            igual para o aluno ver o mesmo valor. Preço R$ 0,00 no programa deixa o acesso gratuito.
          </li>
          <li>
            <strong className="text-foreground">Split para o criador (coprodutor):</strong> na
            Hotmart, vá em <em>Ferramentas &gt; Gerencie seu negócio &gt; Coproduções</em> (ou
            dentro do próprio produto em <em>Coprodução</em>), clique em{" "}
            <em>Convidar Coprodutor(a)</em>, informe o e-mail Hotmart da pessoa e escolha a{" "}
            <strong>porcentagem</strong> e o modelo de coprodução. Após a pessoa aceitar o convite,
            a Hotmart divide o valor automaticamente em cada venda — sem repasse manual.
          </li>
          <li>
            <strong className="text-foreground">Link de pagamento no programa:</strong> na aba{" "}
            <strong>Programas</strong>, clique em <em>Editar</em> no programa e selecione{" "}
            <strong>Forma de pagamento: Hotmart</strong>. Cole o <strong>Link de pagamento</strong>{" "}
            oficial da oferta (formato{" "}
            <code className="font-mono text-xs">https://pay.hotmart.com/...</code>) em{" "}
            <em>Links de divulgação</em> do produto.
          </li>
          <li>
            <strong className="text-foreground">Webhook na Hotmart:</strong> em{" "}
            <em>Ferramentas &gt; Webhooks</em>, cadastre a URL acima com{" "}
            <strong>versão 2.0.0</strong> e selecione os produtos dos seus programas. Marque os
            eventos: <strong>Compra aprovada</strong> (<code>PURCHASE_APPROVED</code>),{" "}
            <strong>Compra completa</strong> (<code>PURCHASE_COMPLETE</code>),{" "}
            <strong>Reembolso</strong> (<code>PURCHASE_REFUNDED</code>), <strong>Chargeback</strong>{" "}
            (<code>PURCHASE_CHARGEBACK</code>) e <strong>Compra cancelada</strong> (
            <code>PURCHASE_CANCELED</code>). Depois use o botão de teste do painel Hotmart para
            confirmar.
          </li>
          <li>
            <strong className="text-foreground">Retorno após o pagamento (recomendado):</strong> no
            produto da Hotmart, em configurações de página de pagamento / pós-venda, configure a{" "}
            <strong>URL de redirecionamento após a compra</strong> para{" "}
            <span className="inline-flex flex-wrap items-center gap-1">
              <code className="font-mono text-xs break-all">{redirectBaseUrl}</code>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2"
                onClick={() => void copyText(redirectBaseUrl, "URL de redirecionamento copiada.")}
              >
                <Copy className="size-3" />
              </Button>
            </span>
            . Mesmo que o aluno volte ao site por outro caminho, a liberação do acesso já acontece
            pelo webhook em segundos.
          </li>
          <li>
            <strong className="text-foreground">E-mail do comprador:</strong> o botão de compra já
            abre a Hotmart com o e-mail da conta do aluno preenchido. Se ele pagar com outro e-mail
            que ainda não tenha cadastro, guardamos a compra e liberamos automaticamente assim que
            ele se cadastrar com esse mesmo e-mail.
          </li>
        </ol>
      </div>
    </div>
  );
}
