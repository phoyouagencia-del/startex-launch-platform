import { createFileRoute } from "@tanstack/react-router";
import {
  CalendarClock,
  Check,
  CircleHelp,
  Clapperboard,
  CreditCard,
  Flame,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SubscribeButton } from "@/components/app/SubscribeButton";
import { Button } from "@/components/ui/button";
import { formatBRL, subscriptionPlanPriceCents, type SubscriptionPlan } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useResumeSubscriptionCheckout } from "@/hooks/use-subscription-checkout";
import hero from "@/assets/hero-empreendedora.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ousados — Para quem ousa ser diferente" },
      {
        name: "description",
        content:
          "Um movimento para impulsionar, motivar e conectar empreendedores que não aceitam viver na média.",
      },
      { property: "og:title", content: "Ousados — Comunidade de Empreendedores" },
      {
        property: "og:description",
        content:
          "Um movimento para impulsionar, motivar e conectar empreendedores que não aceitam viver na média.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalesPage,
});

const FEATURES = [
  {
    icon: Clapperboard,
    title: "Programas e cursos",
    text: "Organizadas por tema, para assistir no seu ritmo, de qualquer dispositivo.",
  },
  {
    icon: CalendarClock,
    title: "Lives de tira-dúvidas e Hot Seats",
    text: "Agenda com datas e link de acesso. Traga suas dúvidas e o seu caso real.",
  },
  {
    icon: Sparkles,
    title: "Aulas especiais ao vivo",
    text: "Encontros temáticos sinalizados na agenda, com replay quando disponível.",
  },
  {
    icon: ShoppingBag,
    title: "Loja de materiais",
    text: "Ebooks, planilhas em Excel, apresentações em PowerPoint e ferramentas online.",
  },
];

const STEPS = [
  { icon: UserPlus, title: "Cadastre-se", text: "Crie sua conta em menos de um minuto." },
  {
    icon: CreditCard,
    title: "Assine",
    text: "Escolha o plano ideal para o seu momento, sem fidelidade.",
  },
  {
    icon: PlayCircle,
    title: "Comece a assistir",
    text: "Acesse os programas, a agenda de lives e a loja.",
  },
];

const PILLARS = [
  {
    title: "Impulsionar",
    text: "Empurramos empreendedores para o próximo nível, com pressão positiva e repertório.",
  },
  {
    title: "Motivar",
    text: "Energia, referência e prova social de quem também está construindo na prática.",
  },
  { title: "Conectar", text: "As pessoas certas, na mesma mesa, com a mesma ambição de crescer." },
  {
    title: "Gerar negócios",
    text: "Conexão que vira parceria, indicação, contrato e resultado real.",
  },
];

const VALUES = [
  {
    title: "Inovadora",
    text: "Não tem medo de propor ideias novas, quebrar padrões ou pensar diferente do senso comum.",
  },
  {
    title: "Destemida",
    text: "Enfrenta desafios, assume riscos calculados e age apesar do medo para alcançar seus objetivos.",
  },
  {
    title: "Autêntica",
    text: "Fiel aos próprios instintos e vontades, sem se importar excessivamente com a opinião alheia.",
  },
];

const MANIFESTO = [
  "não aceitamos a média.",
  "sonhamos grande, mesmo quando ninguém acredita.",
  "questionamos o que todo mundo repete.",
  "sentimos o medo — e agimos mesmo assim.",
  "corremos riscos calculados, nunca riscos covardes.",
  "somos autênticos: ninguém constrói algo único copiando.",
  "crescemos juntos, porque ninguém chega longe sozinho.",
];

const PROFILE = [
  "Você sonha maior do que o ambiente ao seu redor permite.",
  "Você prefere tentar e errar a nunca ter tentado.",
  "Você não precisa de aprovação para seguir seu instinto.",
  "Você sabe que as relações certas aceleram resultados.",
  "Você contribui tanto quanto quer receber.",
];

const PLANS: {
  id: SubscriptionPlan;
  tag: string;
  name: string;
  description: string;
  priceCents: number;
  billing: string;
  cta: string;
  benefitsTitle: string;
  benefits: { label: string; text: string }[];
  featured: boolean;
}[] = [
  {
    id: "clube",
    tag: "ESSENCIAL PARA EXECUTAR E CONECTAR",
    name: "Plano Clube",
    description:
      "Ideal para empreendedores que buscam atalhos práticos para aplicar no dia a dia e um ambiente ativo para fazer networking e gerar negócios.",
    priceCents: subscriptionPlanPriceCents("clube"),
    billing: "Cancele quando quiser, sem multa ou fidelidade.",
    cta: "Quero entrar para o Clube",
    benefitsTitle: "O que está incluso:",
    benefits: [
      {
        label: "Trilhas de Execução Rápida",
        text: "Acesso ilimitado às aulas gravadas de 20 minutos (Vendas, Marketing, Finanças, Gestão e IA).",
      },
      {
        label: "Aulas ao Vivo com Especialistas",
        text: "Participe das aulas semanais com praticantes de mercado e tire dúvidas no chat.",
      },
      {
        label: "Materiais Prontos para Usar",
        text: "Baixe planilhas, checklists, scripts e prompts validados.",
      },
      {
        label: "Comunidade Exclusiva",
        text: "Ambiente diário de troca, parcerias e apoio entre donos de negócios.",
      },
      {
        label: "Acesso ao Marketplace Interno",
        text: "Divulgue seus produtos ou serviços para toda a base e contrate fornecedores confiáveis.",
      },
      {
        label: "Sessão Mensal de Networking (Ao Vivo)",
        text: "Encontro estruturado em salas simultâneas para apresentar sua empresa e fechar parcerias.",
      },
      {
        label: "Descontos de Membro",
        text: "Condições especiais nos cursos completos e consultorias dos especialistas parceiros.",
      },
    ],
    featured: false,
  },
  {
    id: "aceleracao",
    tag: "MAIS ESCOLHIDO • ACOMPANHAMENTO PRÓXIMO",
    name: "Plano Aceleração",
    description:
      "Para quem não quer apenas aprender, mas colocar a própria empresa na mesa para receber diagnóstico direto e acelerar decisões.",
    priceCents: subscriptionPlanPriceCents("aceleracao"),
    billing: "Vagas limitadas para manter a qualidade dos encontros.",
    cta: "Quero acelerar meu negócio",
    benefitsTitle: "Tudo do Plano Clube, mais:",
    benefits: [
      {
        label: "2 Sessões de Hot Seat por Mês (Quinzenal)",
        text: "Encontros fechados de mentoria em grupo onde analisamos gargalos reais do seu negócio na prática.",
      },
      {
        label: "Destaque no Marketplace Interno",
        text: "Seu perfil e oferta aparecem no topo da vitrine com selo de Membro Aceleração para gerar mais visibilidade.",
      },
      {
        label: "Prioridade nas Perguntas ao Vivo",
        text: "Suas dúvidas têm preferência durante as aulas com os professores parceiros.",
      },
      {
        label: "Benefícios VIP na Loja de Parceiros",
        text: "Acesso antecipado e bônus exclusivos nos programas avançados da plataforma.",
      },
    ],
    featured: true,
  },
];

const FAQ = [
  {
    q: "Como funcionam as lives e os Hot Seats?",
    a: "Na área de membros há uma agenda com data, horário e link de cada sessão (Google Meet ou YouTube). Nas lives você tira dúvidas; nos Hot Seats, alguns participantes apresentam o próprio caso para análise ao vivo. Quando houver gravação, o replay fica disponível na agenda.",
  },
  {
    q: "Como cancelo a assinatura?",
    a: 'Você pode cancelar quando quiser pela área "Minha conta". O acesso continua até o fim do período já pago e não há multa nem fidelidade.',
  },
  {
    q: "Quais são as formas de pagamento?",
    a: "Cartão de crédito via Mercado Pago, com cobrança recorrente mensal. Outras formas de pagamento poderão ser adicionadas no futuro.",
  },
  {
    q: "Tenho direito de arrependimento?",
    a: "Sim. Conforme o Código de Defesa do Consumidor (art. 49), você pode desistir em até 7 dias após a contratação e receber o valor pago de volta integralmente.",
  },
  {
    q: "Como acesso a loja?",
    a: 'Pelo menu da área de membros, em "Loja". Qualquer pessoa cadastrada pode comprar; assinantes podem ter preço especial. Os itens comprados ficam em "Minhas compras" para baixar ou abrir.',
  },
];

function SalesPage() {
  useResumeSubscriptionCheckout();
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero */}
      <section className="relative isolate flex min-h-[88vh] items-end overflow-hidden pt-16 md:items-center">
        <img
          src={hero}
          alt=""
          width={1920}
          height={1088}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-hero-overlay" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-fade-bottom" />
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 md:pb-0">
          <div className="max-w-2xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              Movimento de empreendedores
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              Para quem ousa ser <span className="text-gradient-brand">diferente</span>.
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Um movimento para impulsionar, motivar e conectar empreendedores que não aceitam viver
              na média.
            </p>
            <Button asChild variant="hero" size="lg">
              <a href="#preco">Quero fazer parte</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">O problema</p>
        <h2 className="mt-3 max-w-3xl text-3xl font-bold sm:text-5xl">A média é confortável.</h2>
        <p className="mt-3 max-w-3xl text-xl font-semibold text-muted-foreground sm:text-2xl">
          E é por isso que ela não leva ninguém longe.
        </p>
        <p className="mt-6 max-w-2xl text-muted-foreground">
          Seguir o roteiro é seguro. Repetir o que todo mundo faz é aceito. Mas nenhum negócio
          relevante nasceu de quem só fez o que já estava aprovado.
        </p>
      </section>

      {/* Pillars */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">Um movimento. Não uma plateia.</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map(({ title, text }, i) => (
              <article
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-card"
              >
                <span className="font-display text-3xl font-extrabold text-primary">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
          <p className="mt-10 text-lg font-semibold">
            Quando as pessoas certas se encontram, os negócios acontecem.
          </p>
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="max-w-3xl text-3xl font-bold sm:text-4xl">
          Ousado não é quem não sente medo.{" "}
          <span className="text-primary">É quem age apesar dele.</span>
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {VALUES.map(({ title, text }, i) => (
            <article key={title} className="border-l-2 border-primary pl-5">
              <span className="text-sm font-semibold text-primary">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-1 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Manifesto */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Manifesto</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-5xl">
            <span className="text-primary">Nós</span> somos Ousados.
          </h2>
          <ul className="mt-8 space-y-3 text-lg">
            {MANIFESTO.map((t) => (
              <li key={t}>
                <strong className="text-primary">Nós</strong> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-bold sm:text-4xl">O que você encontra dentro do Ousados</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-card transition-transform hover:-translate-y-1"
            >
              <div className="mb-5 inline-flex size-12 items-center justify-center rounded-xl bg-gradient-brand text-foreground">
                <Icon className="size-6" />
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">Como funciona</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-4">
                <span className="font-display text-5xl font-extrabold text-primary/30">
                  {i + 1}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <Icon className="size-5 text-primary" />
                    <h3 className="text-lg font-semibold">{title}</h3>
                  </div>
                  <p className="mt-1 text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* For whom */}
      <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Para quem é</p>
        <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Não é para todos.</h2>
      </div>
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-20 sm:px-6 md:grid-cols-2">
        <div className="rounded-2xl border border-success/30 bg-card p-8">
          <h2 className="text-2xl font-bold">Ousados É</h2>
          <ul className="mt-6 space-y-3">
            {[
              "Movimento de gente que faz",
              "Conexões que viram negócios",
              "Provocação positiva para crescer",
              "Autenticidade, sem máscara",
              "Ganha-ganha e generosidade",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-success" /> <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-destructive/30 bg-card p-8">
          <h2 className="text-2xl font-bold">Ousados NÃO é</h2>
          <ul className="mt-6 space-y-3">
            {[
              "Networking raso de cartão trocado",
              "Evento motivacional que acaba no dia seguinte",
              "Espaço para quem só observa",
              "Ambiente de quem vive da opinião alheia",
              "Clube de quem se contenta com a média",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <X className="mt-0.5 size-5 shrink-0 text-destructive" /> <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Profile */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="rounded-3xl border border-border bg-surface p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">O perfil</p>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Esse movimento é para você, se...</h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {PROFILE.map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-primary" /> <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pricing */}
      <section className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-6" id="preco">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Planos</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-5xl">
            Escolha o ritmo de crescimento do seu negócio
          </h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">
            Sem cursos intermináveis de 40 horas. Tenha acesso a ferramentas práticas de execução
            rápida, uma rede ativa para fechar novos clientes e acompanhamento próximo para
            destravar seus resultados.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-2">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={cn(
                "relative flex flex-col overflow-hidden rounded-3xl border bg-card p-8 sm:p-10",
                plan.featured ? "border-primary/60 shadow-glow" : "border-border shadow-card",
              )}
            >
              <div
                className={cn(
                  "absolute inset-x-0 top-0 h-1 bg-gradient-brand",
                  !plan.featured && "opacity-60",
                )}
              />
              <p
                className={cn(
                  "inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider",
                  plan.featured ? "text-primary" : "text-muted-foreground",
                )}
              >
                {plan.featured && <Star className="size-3.5 fill-current" />}
                {plan.tag}
              </p>
              <h3 className="mt-4 text-2xl font-bold sm:text-3xl">{plan.name}</h3>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">{plan.description}</p>

              <div className="mt-8">
                <p className="font-display text-5xl font-extrabold">
                  {formatBRL(plan.priceCents, { compact: true })}{" "}
                  <span className="text-lg font-medium text-muted-foreground">/mês</span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{plan.billing}</p>
              </div>

              <SubscribeButton size="lg" className="mt-8 w-full" label={plan.cta} plan={plan.id} />

              <p className="mt-8 text-sm font-semibold">{plan.benefitsTitle}</p>
              <ul className="mt-4 space-y-3">
                {plan.benefits.map(({ label, text }) => (
                  <li key={label} className="flex gap-3 text-sm">
                    {plan.featured ? (
                      <Flame className="mt-0.5 size-5 shrink-0 text-primary" />
                    ) : (
                      <Check className="mt-0.5 size-5 shrink-0 text-primary" />
                    )}
                    <span>
                      <strong className="font-semibold">{label}:</strong> {text}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-gradient-brand text-foreground">
                <ShieldCheck className="size-5" />
              </span>
              <h3 className="text-lg font-bold">Garantia Incondicional de 7 Dias</h3>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Entre, assista às trilhas, participe da comunidade e cadastre seu negócio no
              Marketplace. Se nos primeiros 7 dias você sentir que a plataforma não é para o seu
              momento, devolvemos 100% do seu investimento com um clique.
            </p>
          </div>
          <div className="rounded-2xl border border-primary/30 bg-surface p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-gradient-brand text-foreground">
                <CircleHelp className="size-5" />
              </span>
              <h3 className="text-lg font-bold">Dúvida sobre qual escolher?</h3>
            </div>
            <blockquote className="mt-3 border-l-2 border-primary pl-4 text-sm text-muted-foreground">
              "Se você quer organizar a casa e aumentar sua rede de clientes gastando menos que um
              café por dia, comece pelo Plano Clube. Se você está travado em alguma decisão
              comercial ou financeira e quer ajuda direta para destravar agora, o Plano Aceleração
              vai se pagar já no primeiro Hot Seat."
            </blockquote>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">Perguntas frequentes</h2>
          <Accordion type="single" collapsible className="mt-8">
            {FAQ.map(({ q, a }) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left text-base font-semibold">
                  {q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <h2 className="mx-auto max-w-2xl text-3xl font-bold sm:text-4xl">
          A média já tem gente demais. <span className="text-primary">Falta quem ouse.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          Faça parte do Ousados. O próximo passo é seu.
        </p>
        <Button asChild variant="hero" size="lg" className="mt-8">
          <a href="#preco">Quero fazer parte do movimento</a>
        </Button>
      </section>

      <SiteFooter />
    </div>
  );
}
