import type { Metadata } from "next";
import { cache, Suspense, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Check, ChevronDown } from "lucide-react";
import type { PlanOfferDto } from "@dentalflow/validation";
import { Bite } from "@/components/landing/bite";
import { CallListPreview } from "@/components/landing/call-list-preview";
import { CalendarPreview } from "@/components/landing/calendar-preview";
import { ClosingMouth } from "@/components/landing/closing-mouth";
import { HeroMouth } from "@/components/landing/hero-mouth";
import { PhonePreview } from "@/components/landing/phone-preview";
import { PricingCard } from "@/components/landing/pricing-card";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { StatsPreview } from "@/components/landing/stats-preview";
import { StartSteps } from "@/components/landing/start-steps";
import { ClockToothIcon, MoveToothIcon, ShieldToothIcon } from "@/components/landing/tooth-icons";
import { WhatsappStory } from "@/components/landing/whatsapp-story";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import "./landing.css";

const l = t.landing;

export const metadata: Metadata = {
  title: { absolute: l.metaTitle },
  description: l.metaDescription,
};

/**
 * Public home page: one message on the first screen, then one idea per section.
 * The proxy sends logged-in people straight to /overview.
 */
export default function Home() {
  return (
    // Titles here use the brand's letters; pictures of the app keep the app's (product-ui).
    <div className="landing bg-enamel overflow-x-clip">
      <div className="bg-ink text-ink-foreground flex min-h-svh flex-col overflow-clip">
        <SiteHeader />
        <HeroMouth>
          <Hero />
        </HeroMouth>
        <ScrollHint />
      </div>
      <main>
        <Agenda />
        <Bite side="upper" className="bg-gum text-enamel" />
        <Booking />
        <Whatsapp />
        <Bite side="lower" className="bg-ink text-enamel" />
        <FollowUps />
        <Stats />
        <More />
        <Start />
        <Pricing />
        <Questions />
      </main>
      <Bite side="upper" className="bg-ink text-enamel" />
      <Closing />
      <RevealOnScroll />
    </div>
  );
}

function Band({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-4 px-5 py-20 sm:px-8 md:py-32", className)}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-[2.6rem] leading-[1.02] font-bold tracking-[-0.02em] md:text-6xl lg:text-7xl">{children}</h2>;
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-lg leading-relaxed text-pretty md:text-xl">{children}</p>;
}

/** Read on each visit, so a change by the admin shows at once. */
const getOffer = cache(async () => {
  await connection();
  return apiFetch<PlanOfferDto>("/public/plans").catch(() => null);
});

/** The main button, a blue tooth set in its gum. It offers the free trial while the admin keeps one. */
function SignUpButton({ className }: { className?: string }) {
  const button = (label: string) => (
    <Link href="/signup" className={cn("tooth-button font-display", className)}>
      {label}
    </Link>
  );
  return (
    <Suspense fallback={button(l.signup)}>
      <WithTrial>{(days) => button(days > 0 ? l.startTrial : l.signup)}</WithTrial>
    </Suspense>
  );
}

/** Its line of small print: how long the trial is, and that no card is asked for. */
function TrialNote({ className }: { className?: string }) {
  return (
    <p className={cn("min-h-7", className)}>
      <Suspense>
        <WithTrial>{(days) => (days > 0 ? t.plans.trial(days) : null)}</WithTrial>
      </Suspense>
    </p>
  );
}

/** Days of free trial; 0 when there is none, or when the API does not answer. */
async function WithTrial({ children }: { children: (days: number) => ReactNode }) {
  return children((await getOffer())?.trialDays ?? 0);
}

function SiteHeader() {
  const links = [
    ["#agenda", l.nav.agenda],
    ["#reservation", l.nav.booking],
    ["#whatsapp", l.nav.whatsapp],
    ["#suivis", l.nav.followUps],
    ["#tarifs", l.nav.pricing],
    ["#questions", l.nav.questions],
  ];
  return (
    <header className="px-5 sm:px-8">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 md:h-24">
        <Link href="/">
          <Logo />
        </Link>
        <nav aria-label={t.nav.main} className="text-ink-muted hidden gap-6 lg:flex xl:gap-8">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-ink-foreground lg:max-xl:last:hidden">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hover:bg-ink-raised hover:text-ink-foreground rounded-xl text-base">
            <Link href="/login">{l.login}</Link>
          </Button>
          <Button
            asChild
            className="bg-ink-foreground text-ink hover:bg-ink-foreground/90 h-11 rounded-xl px-5 text-base font-semibold max-sm:hidden"
          >
            <Link href="/signup">
              <Suspense fallback={l.signupShort}>
                <WithTrial>{(days) => (days > 0 ? l.startTrialShort : l.signupShort)}</WithTrial>
              </Suspense>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <>
      <h1 className="hero-title font-bold tracking-[-0.02em]">
        {l.hero.title}
      </h1>
      <p className="text-ink-foreground/90 hero-text mt-4 leading-snug text-balance">
        {l.hero.text}
      </p>
      <SignUpButton className="mt-6 max-sm:px-4 max-sm:text-[1.0625rem]" />
      <TrialNote className="mt-5 max-sm:text-[0.9375rem]" />
    </>
  );
}

/** Shown at the foot of the first screen: a mouse whose wheel turns, and what to do. */
function ScrollHint() {
  return (
    <a
      href="#agenda"
      className="text-ink-foreground mx-auto flex items-center gap-3 rounded-2xl px-4 py-3 font-medium md:pb-5"
    >
      <span aria-hidden className="border-ink-foreground/80 flex h-9 w-6 justify-center rounded-full border-2 pt-1.5">
        <span className="scroll-wheel bg-gum h-2 w-1 rounded-full" />
      </span>
      {l.hero.scroll}
    </a>
  );
}

const AGENDA_ICONS = [
  { Icon: MoveToothIcon, ground: "bg-[oklch(0.92_0.06_168)]" },
  { Icon: ShieldToothIcon, ground: "bg-gum" },
  { Icon: ClockToothIcon, ground: "bg-[oklch(0.86_0.075_245)]" },
];

function Agenda() {
  return (
    <Band id="agenda">
      <div data-reveal className="grid max-w-4xl gap-5">
        <SectionTitle>{l.agenda.title}</SectionTitle>
        <Lead>{l.agenda.text}</Lead>
      </div>
      <div data-reveal data-from="zoom" className="mt-12 md:mt-16">
        <CalendarPreview />
      </div>
      <p className="text-muted-foreground mt-5 text-sm">{l.agenda.sample}</p>
      {/* Three posters, edge to edge. */}
      <ul className="mx-[calc(50%-50vw)] mt-16 grid md:mt-24 md:grid-cols-3">
        {l.agenda.points.map((point, i) => {
          const { Icon, ground } = AGENDA_ICONS[i]!;
          return (
            <li key={point.title} className={cn("grid justify-items-center gap-8 px-8 pt-14 pb-12 text-center", ground)}>
              <div data-reveal className="h-44 lg:h-56">
                <Icon />
              </div>
              <div className="grid max-w-sm gap-2">
                <h3 className="text-3xl font-bold lg:text-4xl">{point.title}</h3>
                <p className="text-lg leading-snug">{point.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Band>
  );
}

function Feature({
  title,
  text,
  points,
  picture,
  className,
}: {
  title: string;
  text: string;
  points: readonly string[];
  picture: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid items-center gap-14 lg:grid-cols-2 lg:gap-24", className)}>
      <div data-reveal className="grid gap-6">
        <SectionTitle>{title}</SectionTitle>
        <Lead>{text}</Lead>
        <ul className="mt-2 grid gap-4 text-lg">
          {points.map((point, i) => (
            <li
              key={point}
              style={{ "--i": i } as CSSProperties}
              className="in-pop flex origin-left items-start gap-3 rtl:origin-right"
            >
              <Check aria-hidden className="text-primary mt-1 size-5 shrink-0" strokeWidth={2.5} />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div data-reveal data-from="zoom" className="min-w-0">
        {picture}
      </div>
    </div>
  );
}

function Booking() {
  return (
    <Band id="reservation" className="bg-gum [--muted-foreground:var(--foreground)] [--primary:var(--ink)]">
      <Feature {...l.booking} picture={<PhonePreview />} className="xl:grid-cols-[minmax(0,1fr)_39rem] xl:gap-16" />
    </Band>
  );
}

function Whatsapp() {
  return (
    <Band id="whatsapp" className="bg-ink text-ink-foreground [--muted-foreground:var(--ink-muted)]">
      <WhatsappStory
        heading={
          <div data-reveal className="grid justify-items-start gap-6">
            <Suspense>
              <WhatsappSoon />
            </Suspense>
            <SectionTitle>{l.whatsapp.title}</SectionTitle>
            <Lead>{l.whatsapp.text}</Lead>
          </div>
        }
        action={
          <div data-reveal className="grid justify-items-start gap-8">
            <ul className="grid gap-3 text-lg">
              {l.whatsapp.facts.map((fact) => (
                <li key={fact} className="flex items-start gap-3">
                  <Check aria-hidden className="text-ink-muted mt-1 size-5 shrink-0" strokeWidth={2.5} />
                  {fact}
                </li>
              ))}
            </ul>
            <SignUpButton />
          </div>
        }
      />
    </Band>
  );
}

/** While the admin marks WhatsApp as coming soon, this section says so like the pricing card. */
async function WhatsappSoon() {
  const offer = await getOffer();
  if (!offer?.comingSoon.includes("WHATSAPP")) return null;
  return <p className="border-ink-muted rounded-full border px-4 py-1.5 font-medium">{l.whatsapp.soon}</p>;
}

function FollowUps() {
  return (
    <Band id="suivis">
      <div data-reveal className="grid gap-x-16 gap-y-5 lg:grid-cols-2 lg:items-end">
        <SectionTitle>{l.followUps.title}</SectionTitle>
        <Lead>{l.followUps.text}</Lead>
      </div>
      <div data-reveal className="mt-12 md:mt-16">
        <CallListPreview />
      </div>
    </Band>
  );
}

function Stats() {
  return (
    <Band
      id="statistiques"
      className="bg-primary text-white [--muted-foreground:oklch(0.97_0.02_168)]"
    >
      <div data-reveal className="grid gap-x-16 gap-y-5 lg:grid-cols-2 lg:items-end">
        <SectionTitle>{l.stats.title}</SectionTitle>
        <Lead>{l.stats.text}</Lead>
      </div>
      <div data-reveal data-from="still" className="mt-14 md:mt-20">
        <StatsPreview />
      </div>
      <p className="mt-8 text-sm lg:text-end">{l.stats.sample}</p>
    </Band>
  );
}

/** The rest of the product, as a plain list to run through. */
function More() {
  return (
    <Band id="et-aussi">
      <div data-reveal>
        <SectionTitle>{l.more.title}</SectionTitle>
      </div>
      <dl className="border-ink mt-12 border-t-2">
        {l.more.items.map((item) => (
          <div
            key={item.title}
            className="border-ink/20 hover:bg-gum grid items-baseline gap-x-12 gap-y-1 border-b py-5 transition-[background-color,padding] duration-300 sm:grid-cols-2 md:py-6 md:hover:px-6"
          >
            <dt className="font-display text-2xl leading-tight font-bold md:text-4xl">{item.title}</dt>
            <dd className="text-lg md:text-xl">{item.text}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

function Start() {
  return (
    <Band id="demarrer" className="bg-[oklch(0.92_0.06_168)] [--muted-foreground:oklch(0.36_0.03_212)]">
      <div className="grid gap-14 lg:grid-cols-[5fr_7fr] lg:gap-20">
        {/* The title stays in view while the steps go by. */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div data-reveal className="grid justify-items-start gap-6">
            <SectionTitle>{l.start.title}</SectionTitle>
            <Lead>{l.start.text}</Lead>
            <SignUpButton className="mt-2 max-lg:hidden" />
          </div>
        </div>
        <StartSteps />
      </div>
    </Band>
  );
}

function Pricing() {
  return (
    <Band id="tarifs" className="bg-gum [--muted-foreground:var(--foreground)]">
      <div data-reveal className="mx-auto grid max-w-3xl gap-5 text-center">
        <SectionTitle>{l.pricing.title}</SectionTitle>
        <Suspense fallback={<Lead>{l.pricing.textLimited}</Lead>}>
          <PricingLead />
        </Suspense>
      </div>
      <div data-reveal className="mt-12 md:mt-16">
        <Suspense fallback={<div className="bg-ink h-[70rem] rounded-[2rem] md:h-[64rem] md:rounded-[2.5rem]" />}>
          <Plans />
        </Suspense>
      </div>
    </Band>
  );
}

async function PricingLead() {
  const offer = await getOffer();
  const anyReception = offer?.plans.every((plan) => plan.maxReceptionists === null);
  return <Lead>{anyReception ? l.pricing.text : l.pricing.textLimited}</Lead>;
}

async function Plans() {
  const offer = await getOffer();
  if (!offer) return <p className="text-muted-foreground text-center text-lg">{l.pricing.unavailable}</p>;
  return <PricingCard offer={offer} />;
}

function Questions() {
  return (
    <Band id="questions">
      <div data-reveal className="mx-auto max-w-3xl">
        <SectionTitle>{l.questions.title}</SectionTitle>
        <div className="border-ink mt-10 divide-y border-t-2">
          {l.questions.items.map((item) => (
            <details key={item.q} className="group">
              <summary className="font-display flex items-center justify-between gap-4 py-6 text-xl font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown
                  aria-hidden
                  className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="text-muted-foreground max-w-prose pb-7 text-lg leading-relaxed">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Band>
  );
}

function Closing() {
  return (
    <footer className="bg-ink text-ink-foreground px-2 pt-8 sm:px-6 md:pt-12">
      <ClosingMouth>
        <h2 className="text-[clamp(2rem,6.4vw,6rem)] leading-[0.98] font-bold tracking-[-0.02em]">{l.closing.title}</h2>
        <SignUpButton className="mt-7 max-sm:px-4 max-sm:text-[1.0625rem] md:mt-10" />
        <TrialNote className="mt-5 max-sm:text-[0.9375rem]" />
      </ClosingMouth>
      <div className="text-ink-muted mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-4 px-3 py-8 md:mt-16">
        <Logo className="text-ink-foreground" />
        <span>{t.app.tagline}</span>
      </div>
    </footer>
  );
}
