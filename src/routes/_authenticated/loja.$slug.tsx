import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Loader2, Lock, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/app/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage";
import { formatBRL } from "@/lib/format";
import { useMember } from "@/hooks/use-member";
import {
  effectivePriceCents,
  isDownloadableProduct,
  productTypeLabel,
  type Product,
} from "@/lib/products";
import { getPaymentAdapter, isDemoMode } from "@/lib/payments";
import {
  buildHotmartItemCheckoutUrl,
  isValidHotmartCheckoutUrl,
  programPaymentMethod,
} from "@/lib/hotmart";

export const Route = createFileRoute("/_authenticated/loja/$slug")({
  validateSearch: (search: Record<string, unknown>): { compra?: "ok" } =>
    search["compra"] === "ok" ? { compra: "ok" } : {},
  head: () => ({
    meta: [
      { title: "Produto — 4MEI" },
      { name: "description", content: "Detalhes do produto na loja 4MEI." },
    ],
  }),
  component: ProdutoPage,
});

function ProdutoPage() {
  const { slug } = Route.useParams();
  const { compra } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const member = useMember();
  const [buying, setBuying] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const q = useQuery({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("active", true)
        .maybeSingle();
      if (error) throw error;
      const product = data as Product | null;
      if (!product) return null;
      return {
        ...product,
        cover_url: await resolveStorageUrl(product.cover_url),
      };
    },
  });
  const ownedQ = useQuery({
    queryKey: ["order-owned", slug, member.data?.userId],
    enabled: !!member.data?.userId && !!q.data?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id")
        .eq("user_id", member.data!.userId)
        .eq("product_id", q.data!.id)
        .eq("status", "paid")
        .limit(1);
      if (error) return false;
      return Array.isArray(data) && data.length > 0;
    },
  });

  const owned = ownedQ.data === true;
  const ownedRef = useRef(owned);
  const userId = member.data?.userId ?? "";

  useEffect(() => {
    ownedRef.current = owned;
  }, [owned]);

  useEffect(() => {
    if (compra !== "ok" || !userId || !q.data?.id) return;
    let attempts = 0;
    let finished = false;

    const stop = () => {
      finished = true;
      window.clearInterval(interval);
    };

    const refresh = async () => {
      if (finished) return;
      attempts += 1;
      await queryClient.invalidateQueries({
        queryKey: ["order-owned", slug, userId],
        refetchType: "active",
      });
      if (finished) return;
      if (ownedRef.current) {
        toast.success("Pagamento confirmado! Produto liberado em Minhas compras.");
        stop();
        void navigate({ to: "/meus-produtos", search: { comprado: true } });
      } else if (attempts >= 15) {
        toast.info(
          "Pagamento recebido. Aguarde alguns instantes e confira em Minhas compras; se não aparecer, fale com a equipe 4MEI.",
        );
        stop();
        void navigate({ search: {}, replace: true });
      }
    };

    const interval = window.setInterval(() => void refresh(), 2000);
    void refresh();

    return () => {
      finished = true;
      window.clearInterval(interval);
    };
  }, [compra, navigate, queryClient, slug, userId, q.data?.id]);

  async function buy() {
    const product = q.data;
    if (!product) return;
    if (!member.data?.userId) {
      toast.error("Entre na sua conta para comprar.");
      return;
    }
    setBuying(true);
    try {
      if (programPaymentMethod(product) === "hotmart") {
        const link = product.hotmart_checkout_url ?? "";
        if (!isValidHotmartCheckoutUrl(link)) {
          toast.error(
            "O link de pagamento da Hotmart deste produto ainda não foi configurado. Avise a equipe 4MEI.",
          );
          return;
        }
        if (isDemoMode()) {
          await supabase.functions.invoke("mercadopago-checkout", {
            body: {
              kind: "product",
              productId: product.id,
              successUrl: `${window.location.origin}/meus-produtos?comprado=1`,
              cancelUrl: `${window.location.origin}/loja/${product.slug}`,
            },
          });
          await navigate({
            to: "/loja/$slug",
            params: { slug: product.slug },
            search: { compra: "ok" },
          });
          return;
        }
        window.location.href = buildHotmartItemCheckoutUrl({
          checkoutUrl: link,
          kind: "product",
          id: product.id,
          buyerEmail: member.data.email,
          buyerName: member.data.nome,
        });
        return;
      }

      const adapter = getPaymentAdapter();
      const res = await adapter.createCheckout({
        kind: "product",
        productId: product.id,
        successUrl: `${window.location.origin}/meus-produtos?comprado=1`,
        cancelUrl: `${window.location.origin}/loja/${product.slug}`,
      });
      if ("unavailable" in res) {
        toast.error(res.message);
      } else {
        window.location.href = res.url;
      }
    } catch {
      toast.error("Não foi possível iniciar a compra. Tente novamente.");
    } finally {
      setBuying(false);
    }
  }

  async function handleCheckPayment() {
    if (!q.data) return;
    setCheckingPayment(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["my-orders", userId] });
      const result = await ownedQ.refetch();
      if (result.data === true) {
        toast.success("Pagamento confirmado! Produto liberado em Minhas compras.");
        void navigate({ to: "/meus-produtos", search: { comprado: true } });
      } else {
        toast.info(
          "A confirmação ainda não chegou. Aguarde alguns instantes e confira se o e-mail usado no pagamento da Hotmart é o mesmo da sua conta 4MEI.",
        );
      }
    } finally {
      setCheckingPayment(false);
    }
  }

  if (q.isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-80 w-full max-w-3xl" />
      </PageContainer>
    );
  }
  if (q.isError || !q.data) {
    return (
      <PageContainer>
        <p className="font-display text-xl font-semibold">Produto não encontrado</p>
        <Button asChild className="mt-4">
          <Link to="/loja">Voltar para a loja</Link>
        </Button>
      </PageContainer>
    );
  }

  const p = q.data;
  const paymentMethod = programPaymentMethod(p);
  const isHotmart = paymentMethod === "hotmart";
  const hasSub = member.data?.hasAccess ?? false;
  const price = effectivePriceCents(p, hasSub && !isHotmart);
  const promo =
    !isHotmart &&
    hasSub &&
    typeof p.member_price_cents === "number" &&
    p.member_price_cents < p.price_cents;

  return (
    <PageContainer>
      <Link
        to="/loja"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Loja
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div>
          <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-border bg-surface-raised">
            {p.cover_url ? (
              <img src={p.cover_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <ShoppingCart className="size-12" />
              </div>
            )}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {productTypeLabel(p.type)}
            </p>
            <Badge variant={isHotmart ? "secondary" : "outline"}>
              {isHotmart ? "Hotmart" : "Mercado Pago"}
            </Badge>
          </div>
          <h1 className="mt-1 text-3xl font-bold">{p.name}</h1>
          {p.description && (
            <div className="prose prose-invert mt-4 max-w-none whitespace-pre-line text-muted-foreground">
              {p.description}
            </div>
          )}
        </div>
        <aside className="h-fit rounded-2xl border border-border bg-card p-6">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold">{formatBRL(price)}</span>
            {promo && (
              <span className="text-muted-foreground line-through">{formatBRL(p.price_cents)}</span>
            )}
          </div>
          {promo && (
            <p className="mt-1 text-sm font-medium text-primary">Preço especial para assinantes</p>
          )}
          <p className="mt-2 text-sm text-muted-foreground">
            {!p.file_path
              ? "Entrega: após a confirmação do pagamento, a liberação/orientação de uso será feita pela equipe 4MEI (produto sem arquivo digital anexado)."
              : isDownloadableProduct(p.type)
                ? "Entrega: arquivo para download em Minhas compras após a confirmação do pagamento."
                : "Entrega: acesso à ferramenta online dentro da plataforma após a confirmação."}
          </p>
          {owned ? (
            <Button asChild className="mt-6 w-full" variant="hero">
              <Link to="/meus-produtos" search={{ comprado: false }}>
                Abrir em Minhas compras <ExternalLink className="size-4" />
              </Link>
            </Button>
          ) : (
            <>
              <Button
                className="mt-6 w-full"
                variant="hero"
                onClick={() => void buy()}
                disabled={buying || !member.data}
              >
                {buying ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Iniciando...
                  </>
                ) : isHotmart ? (
                  <>
                    <ExternalLink className="size-4" /> Comprar na Hotmart
                  </>
                ) : (
                  <>
                    <ShoppingCart className="size-4" /> Comprar com Mercado Pago
                  </>
                )}
              </Button>
              {isHotmart ? (
                <>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Checkout seguro pela <strong>Hotmart</strong>. O valor cobrado é o da oferta na
                    Hotmart. Mantenha o mesmo e-mail da sua conta 4MEI para liberar automaticamente.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => void handleCheckPayment()}
                    disabled={buying || checkingPayment || !member.data}
                  >
                    {checkingPayment ? "Verificando..." : "Já paguei? Verificar acesso"}
                  </Button>
                </>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Pagamento processado pelo <strong>Mercado Pago</strong>. Após a confirmação, o
                  produto aparece em Minhas compras.
                </p>
              )}
            </>
          )}
          {!member.data && (
            <p className="mt-2 text-xs text-muted-foreground">
              <Lock className="mr-1 inline size-3" />
              Faça login/cadastro para comprar.
            </p>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
