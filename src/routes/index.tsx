import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  CircleHelp,
  Clapperboard,
  Compass,
  CreditCard,
  Flame,
  Lightbulb,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Reveal } from "@/components/site/Reveal";
import { SubscribeButton } from "@/components/app/SubscribeButton";
import { formatBRL, subscriptionPlanPriceCents, type SubscriptionPlan } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useResumeSubscriptionCheckout } from "@/hooks/use-subscription-checkout";
import hero from "@/assets/hero-empreendedora.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "4MEI — Escola de Empreendedores" },
      {
        name: "description",
        content:
          "Conhecimento prático para você tomar decisões melhores e desenvolver o seu negócio. Aulas, encontros ao vivo e ferramentas para a sua jornada empreendedora.",
      },
      { property: "og:title", content: "4MEI — Conhecimento para fazer seu negócio avançar" },
      {
        property: "og:description",
        content:
          "Aprenda com direção, aplique na realidade do seu negócio e continue evoluindo com a Escola de Empreendedores 4MEI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalesPage,
});

const PAINS = [
  {
    icon: Compass,
    title: "Informação demais, direção de menos",
    text: "Você consome conteúdo todos os dias, mas ainda trava na hora de decidir o que faz sentido para o seu negócio.",
  },
  {
    icon: Target,
    title: "Decisões no improviso",
    text: "Sem repertório e sem método, cada escolha parece um risco maior do que precisa ser.",
  },
  {
    icon: TrendingUp,
    title: "Conhecimento que não sai do papel",
    text: "Assistir é só o começo. O aprendizado ganha valor quando você consegue adaptar e aplicar na sua realidade.",
  },
];

const FEATURES = [
  {
    icon: Clapperboard,
    title: "Programas e cursos",
    text: "Conteúdos organizados por tema para você aprender no seu ritmo, de qualquer dispositivo.",
    detail: "Aulas gravadas",
  },
  {
    icon: CalendarClock,
    title: "Lives e Hot Seats",
    text: "Encontros para tirar dúvidas e analisar casos reais com atenção às decisões do dia a dia.",
    detail: "Aprendizado ao vivo",
  },
  {
    icon: Sparkles,
    title: "Aulas especiais",
    text: "Temas atuais e encontros complementares para ampliar seu repertório como empreendedor.",
    detail: "Novos conhecimentos",
  },
  {
    icon: ShoppingBag,
    title: "Materiais e ferramentas",
    text: "Ebooks, planilhas, apresentações e recursos digitais para apoiar a aplicação do que você aprende.",
    detail: "Recursos para praticar",
  },
];

const JOURNEY = [
  {
    number: "01",
    title: "Aprenda com direção",
    text: "Escolha o conteúdo que conversa com o momento do seu negócio e avance sem depender de uma agenda fixa.",
  },
  {
    number: "02",
    title: "Aplique na sua realidade",
    text: "Leve conceitos, exemplos e ferramentas para as decisões, processos e desafios que você já enfrenta.",
  },
  {
    number: "03",
    title: "Evolua com continuidade",
    text: "Volte às aulas, participe dos encontros e construa uma rotina de desenvolvimento, não um aprendizado isolado.",
  },
];

const PROFILE = [
  "Você é MEI, dono de um pequeno negócio ou está preparando a próxima etapa como empreendedor.",
  "Você quer entender melhor as decisões que faz, em vez de depender apenas de tentativa e erro.",
  "Você busca conteúdo que possa adaptar à sua realidade, sem fórmulas mágicas ou promessas fáceis.",
  "Você quer manter o aprendizado em movimento, mesmo com uma rotina cheia.",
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

const STEPS = [
  { icon: UserPlus, title: "Crie sua conta", text: "Cadastre-se em poucos minutos." },
  {
    icon: CreditCard,
    title: "Ative sua assinatura",
    text: "Escolha o plano ideal para o seu momento, sem fidelidade.",
  },
  {
    icon: PlayCircle,
    title: "Comece pelo que faz sentido",
    text: "Explore os conteúdos e escolha seu próximo aprendizado.",
  },
];

const TOPICS = ["Gestão", "Vendas", "Marketing", "Finanças", "Inovação", "Desenvolvimento"];

const FAQ = [
  {
    q: "A 4MEI é para quem já tem um negócio?",
    a: "A escola foi criada para MEIs, pequenos empreendedores e quem está estruturando sua jornada. Você pode aproveitar os conteúdos tanto para organizar decisões de um negócio existente quanto para construir uma base antes de começar.",
  },
  {
    q: "Como funcionam as lives e os Hot Seats?",
    a: "Na área de membros há uma agenda com data, horário e link de cada sessão. Nas lives você tira dúvidas; nos Hot Seats, alguns participantes apresentam o próprio caso para análise ao vivo. Quando houver gravação, o replay fica disponível na agenda.",
  },
  {
    q: "Preciso assistir em horários fixos?",
    a: "Não. Os programas gravados podem ser assistidos no seu ritmo. Apenas os encontros ao vivo têm data e horário; quando o replay estiver disponível, você também pode assistir depois.",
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
];

function SectionHeading({
  eyebrow,
  title,
  text,
  align = "left",
}: {
  eyebrow: string;
  title: string;
  text?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {text ? (
        <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">{text}</p>
      ) : null}
    </div>
  );
}

function SalesPage() {
  useResumeSubscriptionCheckout();

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <SiteHeader />

      <main>
        <section className="relative isolate overflow-hidden bg-header pt-16 text-header-foreground">
          <div className="pointer-events-none absolute -left-40 top-24 -z-10 size-[30rem] rounded-full bg-primary/15 blur-3xl" />
          <div className="pointer-events-none absolute -right-32 bottom-0 -z-10 size-[26rem] rounded-full bg-brand-blue/50 blur-3xl" />
          <div className="mx-auto grid min-h-[calc(100svh-4rem)] w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <div className="animate-hero-rise inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-primary">
                <BookOpenCheck className="size-4" /> Escola de Empreendedores
              </div>
              <h1 className="animate-hero-rise animation-delay-100 mt-6 text-4xl font-extrabold leading-[1.06] sm:text-5xl lg:text-[4.25rem]">
                Conhecimento para fazer seu negócio <span className="text-primary">avançar.</span>
              </h1>
              <p className="animate-hero-rise animation-delay-200 mt-6 max-w-xl text-lg leading-8 text-header-foreground/75">
                A 4MEI ajuda você a aprender com direção, aplicar no seu dia a dia e tomar decisões
                melhores para desenvolver o seu negócio.
              </p>
              <div className="animate-hero-rise animation-delay-300 mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Button asChild variant="hero" size="lg">
                  <a href="#preco">Quero desenvolver meu negócio</a>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-header-foreground/30 bg-transparent text-header-foreground hover:bg-header-foreground/10 hover:text-header-foreground"
                >
                  <a href="#como-funciona">
                    Conhecer a escola <ArrowRight />
                  </a>
                </Button>
              </div>
              <div className="animate-hero-rise animation-delay-400 mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-header-foreground/65">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-primary" /> Sem fidelidade
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-primary" /> 7 dias de arrependimento
                </span>
              </div>
            </div>

            <div className="animate-hero-rise animation-delay-200 relative mx-auto w-full max-w-lg lg:max-w-none">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] border border-primary/20" />
              <div className="relative overflow-hidden rounded-[2rem] border border-header-foreground/15 shadow-2xl">
                <img
                  src={hero}
                  alt="Empreendedora trabalhando no desenvolvimento do próprio negócio"
                  width={1920}
                  height={1088}
                  fetchPriority="high"
                  className="aspect-[4/5] h-full w-full object-cover object-[62%_center] sm:aspect-[5/4] lg:aspect-[4/5]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-header/80 via-transparent to-transparent" />
                <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-header-foreground/15 bg-header/85 p-5 backdrop-blur-md sm:inset-x-7 sm:bottom-7">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                    Seu próximo passo
                  </p>
                  <p className="mt-2 font-display text-xl font-bold">Aprender. Aplicar. Evoluir.</p>
                  <p className="mt-1 text-sm text-header-foreground/70">
                    Uma jornada contínua, no ritmo do seu negócio.
                  </p>
                </div>
              </div>
              <div className="animate-soft-float absolute -left-4 top-8 hidden items-center gap-3 rounded-2xl border border-header-foreground/15 bg-header/90 px-4 py-3 shadow-xl backdrop-blur sm:flex">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Lightbulb className="size-5" />
                </span>
                <div>
                  <p className="text-xs text-header-foreground/60">Na prática</p>
                  <p className="text-sm font-semibold">Conhecimento aplicável</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div
          className="overflow-hidden border-b border-border bg-surface py-5"
          aria-label="Áreas de desenvolvimento"
        >
          <div className="marquee-track flex w-max items-center gap-8">
            {[...TOPICS, ...TOPICS].map((topic, index) => (
              <span
                key={`${topic}-${index}`}
                className="flex items-center gap-8 text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground"
              >
                {topic} <span className="size-1.5 rounded-full bg-primary" aria-hidden />
              </span>
            ))}
          </div>
        </div>

        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading
              eyebrow="O desafio"
              title="Empreender já é desafiador. Aprender não precisa ser mais um."
              text="A 4MEI nasce para transformar conhecimento em repertório útil — com clareza para você entender, escolher e agir."
            />
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {PAINS.map(({ icon: Icon, title, text }, index) => (
              <Reveal key={title} delay={index * 100}>
                <article className="h-full rounded-3xl border border-border bg-card p-7 shadow-card transition duration-300 hover:-translate-y-1 hover:border-primary/40">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Icon className="size-6" />
                  </span>
                  <h3 className="mt-6 text-xl font-bold">{title}</h3>
                  <p className="mt-3 leading-7 text-muted-foreground">{text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="como-funciona" className="border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeading
                eyebrow="Uma escola para a vida real"
                title="Não é sobre acumular aulas. É sobre saber o que fazer com elas."
                text="Sua jornada na 4MEI conecta aprendizado e ação para que cada conteúdo tenha um lugar na rotina do seu negócio."
              />
            </Reveal>
            <div className="mt-14 grid gap-8 lg:grid-cols-3">
              {JOURNEY.map((step, index) => (
                <Reveal key={step.number} delay={index * 120}>
                  <article className="relative border-t-2 border-primary/30 pt-7">
                    <span className="font-display text-sm font-bold tracking-[0.2em] text-primary">
                      {step.number}
                    </span>
                    <h3 className="mt-4 text-2xl font-bold">{step.title}</h3>
                    <p className="mt-3 leading-7 text-muted-foreground">{step.text}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading
              eyebrow="Dentro da 4MEI"
              title="Diferentes formatos. Um mesmo objetivo: seu desenvolvimento."
              text="Combine aulas, conversas ao vivo e materiais de apoio para aprender do jeito que funciona na sua rotina."
            />
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text, detail }, index) => (
              <Reveal key={title} delay={index * 90}>
                <article className="group flex h-full flex-col rounded-3xl border border-border bg-card p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:border-primary/50">
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-brand text-primary-foreground">
                      <Icon className="size-6" />
                    </span>
                    <ArrowRight className="size-5 text-muted-foreground/40 transition group-hover:translate-x-1 group-hover:text-primary" />
                  </div>
                  <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.15em] text-primary">
                    {detail}
                  </p>
                  <h3 className="mt-2 text-xl font-bold">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bg-header text-header-foreground">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
            <Reveal>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  Para quem é
                </p>
                <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
                  Para quem quer construir um negócio com mais consciência e menos improviso.
                </h2>
                <p className="mt-5 text-lg leading-8 text-header-foreground/70">
                  Não importa se você está começando ou se já enfrenta os desafios da operação:
                  sempre existe um próximo conhecimento capaz de melhorar a forma como você
                  empreende.
                </p>
                <Button asChild variant="hero" size="lg" className="mt-8">
                  <a href="#preco">Quero começar minha jornada</a>
                </Button>
              </div>
            </Reveal>
            <div className="grid gap-4">
              {PROFILE.map((item, index) => (
                <Reveal key={item} delay={index * 80}>
                  <div className="flex gap-4 rounded-2xl border border-header-foreground/12 bg-header-foreground/5 p-5">
                    <Check className="mt-0.5 size-5 shrink-0 text-primary" />
                    <p className="leading-7 text-header-foreground/80">{item}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading
              eyebrow="Simples para começar"
              title="Seu próximo aprendizado está a três passos."
              align="center"
            />
          </Reveal>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <Reveal key={title} delay={index * 100}>
                <li className="relative h-full rounded-3xl border border-border bg-surface p-7 text-center">
                  <span className="absolute right-5 top-4 font-display text-5xl font-extrabold text-primary/10">
                    0{index + 1}
                  </span>
                  <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Icon className="size-6" />
                  </span>
                  <h3 className="mt-5 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-muted-foreground">{text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        <section id="preco" className="scroll-mt-20 border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeading
                eyebrow="Planos 4MEI"
                title="Escolha o ritmo de crescimento do seu negócio"
                text="Sem cursos intermináveis de 40 horas. Tenha acesso a ferramentas práticas de execução rápida, uma rede ativa para fechar novos clientes e acompanhamento próximo para destravar seus resultados."
                align="center"
              />
            </Reveal>
            <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-2">
              {PLANS.map((plan, index) => (
                <Reveal key={plan.name} delay={index * 120} className="h-full">
                  <article
                    className={cn(
                      "relative flex h-full flex-col overflow-hidden rounded-[2rem] border bg-card p-8 sm:p-10",
                      plan.featured ? "border-primary/60 shadow-glow" : "border-border shadow-card",
                    )}
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-brand" />
                    <p
                      className={cn(
                        "inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em]",
                        plan.featured ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {plan.featured && <Star className="size-3.5 fill-current" />}
                      {plan.tag}
                    </p>
                    <h3 className="mt-5 text-2xl font-extrabold sm:text-3xl">{plan.name}</h3>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">
                      {plan.description}
                    </p>
                    <div className="mt-8">
                      <p className="font-display text-5xl font-extrabold">
                        {formatBRL(plan.priceCents, { compact: true })}{" "}
                        <span className="text-lg font-medium text-muted-foreground">/mês</span>
                      </p>
                      <p className="mt-3 text-sm text-muted-foreground">{plan.billing}</p>
                    </div>
                    <SubscribeButton
                      size="lg"
                      className="mt-9 w-full"
                      label={plan.cta}
                      plan={plan.id}
                    />
                    <p className="mt-9 text-sm font-bold">{plan.benefitsTitle}</p>
                    <ul className="mt-4 space-y-3">
                      {plan.benefits.map(({ label, text }) => (
                        <li key={label} className="flex gap-3 text-sm leading-6">
                          {plan.featured ? (
                            <Flame className="mt-0.5 size-5 shrink-0 text-primary" />
                          ) : (
                            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                          )}
                          <span>
                            <strong className="font-semibold">{label}:</strong> {text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </Reveal>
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
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Entre, assista às trilhas, participe da comunidade e cadastre seu negócio no
                  Marketplace. Se nos primeiros 7 dias você sentir que a plataforma não é para o seu
                  momento, devolvemos 100% do seu investimento com um clique.
                </p>
              </div>
              <div className="rounded-2xl border border-primary/30 bg-card p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-gradient-brand text-foreground">
                    <CircleHelp className="size-5" />
                  </span>
                  <h3 className="text-lg font-bold">Dúvida sobre qual escolher?</h3>
                </div>
                <blockquote className="mt-3 border-l-2 border-primary pl-4 text-sm leading-6 text-muted-foreground">
                  "Se você quer organizar a casa e aumentar sua rede de clientes gastando menos que
                  um café por dia, comece pelo Plano Clube. Se você está travado em alguma decisão
                  comercial ou financeira e quer ajuda direta para destravar agora, o Plano
                  Aceleração vai se pagar já no primeiro Hot Seat."
                </blockquote>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
          <Reveal>
            <SectionHeading
              eyebrow="Ainda tem dúvidas?"
              title="Antes de entrar, vale saber."
              align="center"
            />
          </Reveal>
          <Reveal delay={100}>
            <Accordion type="single" collapsible className="mt-10">
              {FAQ.map(({ q, a }) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger className="text-left text-base font-semibold">
                    {q}
                  </AccordionTrigger>
                  <AccordionContent className="leading-7 text-muted-foreground">
                    {a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </section>

        <section className="px-4 pb-24 sm:px-6">
          <Reveal>
            <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-header px-6 py-16 text-center text-header-foreground sm:px-12 sm:py-20">
              <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-32 -right-20 size-80 rounded-full bg-brand-blue/60 blur-3xl" />
              <div className="relative">
                <BookOpenCheck className="mx-auto size-10 text-primary" />
                <h2 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">
                  O próximo nível do seu negócio começa com o que você aprende agora.
                </h2>
                <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-header-foreground/70">
                  Entre para a 4MEI e construa uma rotina de conhecimento, aplicação e
                  desenvolvimento.
                </p>
                <Button asChild variant="hero" size="lg" className="mt-8">
                  <a href="#preco">Quero fazer parte da 4MEI</a>
                </Button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 shadow-lg backdrop-blur md:hidden">
        <Button asChild variant="hero" className="w-full">
          <a href="#preco">Ver planos da 4MEI</a>
        </Button>
      </div>
    </div>
  );
}
