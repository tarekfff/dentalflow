import type { Metadata } from "next";
import { cache, Suspense, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  History,
  MonitorSmartphone,
  Tags,
  UsersRound,
} from "lucide-react";
import type { PlanOfferDto } from "@dentalflow/validation";
import { CallListPreview } from "@/components/landing/call-list-preview";
import { CalendarPreview } from "@/components/landing/calendar-preview";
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
    <div className="bg-card overflow-x-clip">
      {/* The first screen holds only the message; its lower edge curves like a smile. */}
      <div className="bg-ink text-ink-foreground flex min-h-[min(100svh,60rem)] flex-col rounded-b-[50%_2.5rem] md:rounded-b-[50%_6rem]">
        <SiteHeader />
        <Hero />
      </div>
      <main>
        <Agenda />
        <Booking />
        <Whatsapp />
        <FollowUps />
        <Stats />
        <Start />
        <Pricing />
        <Questions />
      </main>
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
  return <h2 className="text-4xl leading-[1.12] font-semibold tracking-tight md:text-5xl">{children}</h2>;
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-lg leading-relaxed text-pretty md:text-xl">{children}</p>;
}

/** Read on each visit, so a change by the admin shows at once. */
const getOffer = cache(async () => {
  await connection();
  return apiFetch<PlanOfferDto>("/public/plans").catch(() => null);
});

/** The main button. It offers the free trial for as long as the admin keeps one. */
function SignUpButton({ className }: { className?: string }) {
  const button = (label: string) => (
    <Button
      asChild
      variant="highlight"
      className={cn(
        "group h-16 gap-4 rounded-full ps-7 pe-2.5 text-lg font-semibold shadow-[0_14px_34px_-10px_var(--highlight)] sm:ps-8 sm:text-xl",
        className,
      )}
    >
      <Link href="/signup">
        {label}
        <span className="bg-highlight-foreground text-highlight flex size-11 items-center justify-center rounded-full">
          <ArrowRight
            strokeWidth={2.5}
            className="size-5 transition-transform motion-safe:group-hover:translate-x-1 rtl:rotate-180 rtl:motion-safe:group-hover:-translate-x-1"
          />
        </span>
      </Link>
    </Button>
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
    <p className={cn("min-h-7 text-lg", className)}>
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
          <Button asChild variant="ghost" className="hover:bg-ink-raised hover:text-ink-foreground rounded-full text-base">
            <Link href="/login">{l.login}</Link>
          </Button>
          <Button
            asChild
            className="bg-ink-foreground text-ink hover:bg-ink-foreground/90 h-11 rounded-full px-5 text-base font-semibold max-sm:hidden"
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
    <div className="flex flex-1 flex-col items-center px-5 pt-8 text-center sm:px-8">
      <h1 className="mt-auto max-w-5xl text-[2.75rem] leading-[1.08] font-semibold tracking-tight sm:text-6xl lg:text-[5.25rem] lg:[@media(max-height:45rem)]:text-6xl">
        {l.hero.title}
      </h1>
      <p className="text-ink-foreground/85 mt-7 max-w-2xl text-xl leading-relaxed text-pretty md:mt-9 md:text-2xl md:leading-relaxed">
        {l.hero.text}
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-x-4 gap-y-5 sm:flex-row sm:flex-wrap md:mt-12">
        <SignUpButton />
        <Button
          asChild
          variant="ghost"
          className="hover:bg-ink-raised hover:text-ink-foreground h-14 rounded-full px-6 text-lg max-sm:order-last"
        >
          <a href="#agenda">{l.hero.how}</a>
        </Button>
        <TrialNote className="text-ink-foreground/85 sm:basis-full" />
      </div>
      <ScrollHint />
    </div>
  );
}

/** Shown at the foot of the first screen: a mouse whose wheel turns, and what to do. */
function ScrollHint() {
  return (
    <a
      href="#agenda"
      className="text-ink-foreground group mt-auto flex flex-col items-center gap-3 rounded-2xl px-4 pt-8 pb-8 font-medium md:pb-10"
    >
      <span
        aria-hidden
        className="border-ink-foreground/80 group-hover:border-sidebar-primary flex h-12 w-7.5 justify-center rounded-full border-2 pt-2.5 transition-colors"
      >
        <span className="scroll-wheel bg-sidebar-primary h-2.5 w-1 rounded-full" />
      </span>
      {l.hero.scroll}
    </a>
  );
}

const AGENDA_ICONS = [
  { Icon: MoveToothIcon, ground: "bg-accent" },
  { Icon: ShieldToothIcon, ground: "bg-highlight/20" },
  { Icon: ClockToothIcon, ground: "bg-primary/20" },
];

function Agenda() {
  return (
    <Band id="agenda">
      <div data-reveal className="mx-auto grid max-w-3xl gap-5 text-center">
        <SectionTitle>{l.agenda.title}</SectionTitle>
        <Lead>{l.agenda.text}</Lead>
      </div>
      <div data-reveal data-from="zoom" className="mt-12 md:mt-16">
        <CalendarPreview />
      </div>
      <p className="text-muted-foreground mt-5 text-center text-sm">{l.agenda.sample}</p>
      <ul className="mt-14 grid gap-6 md:mt-20 md:grid-cols-3">
        {l.agenda.points.map((point, i) => {
          const { Icon, ground } = AGENDA_ICONS[i]!;
          return (
            <li
              key={point.title}
              data-reveal
              style={{ "--i": i } as CSSProperties}
              className="bg-card shadow-raised overflow-hidden rounded-3xl"
            >
              <div className={cn("flex h-52 items-center justify-center p-7", ground)}>
                <Icon />
              </div>
              <div className="grid gap-2 p-7">
                <h3 className="text-2xl font-semibold">{point.title}</h3>
                <p className="text-muted-foreground text-lg leading-relaxed">{point.text}</p>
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
    <Band id="reservation" className="bg-[oklch(0.92_0.06_168)] [--muted-foreground:oklch(0.4_0.03_212)]">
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
    <Band id="suivis" className="bg-muted">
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

const MORE_ICONS = [ClipboardList, UsersRound, Clock3, Tags, History, MonitorSmartphone];

function Stats() {
  return (
    <Band id="statistiques">
      <div data-reveal className="mx-auto grid max-w-3xl gap-5 text-center">
        <SectionTitle>{l.stats.title}</SectionTitle>
        <Lead>{l.stats.text}</Lead>
      </div>
      <div data-reveal data-from="zoom" className="mt-12 md:mt-16">
        <StatsPreview />
      </div>
      <p className="text-muted-foreground mt-5 text-center text-sm">{l.stats.sample}</p>

      <div className="mt-20 border-t pt-14 md:mt-28 md:pt-20">
        <h3 data-reveal className="text-3xl font-semibold tracking-tight md:text-4xl">
          {l.more.title}
        </h3>
        <ul className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {l.more.items.map((item, i) => {
            const Icon = MORE_ICONS[i]!;
            return (
              <li key={item.title} data-reveal style={{ "--i": i % 3 } as CSSProperties} className="flex gap-4">
                <Icon aria-hidden className="text-primary mt-1 size-6 shrink-0" />
                <div className="grid gap-1.5">
                  <h4 className="font-display text-xl font-semibold">{item.title}</h4>
                  <p className="text-muted-foreground text-lg leading-relaxed">{item.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Band>
  );
}

function Start() {
  return (
    <Band id="demarrer" className="border-t">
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
    <Band id="tarifs" className="bg-accent">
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
    <Band id="questions" className="border-t">
      <div data-reveal className="mx-auto max-w-3xl">
        <SectionTitle>{l.questions.title}</SectionTitle>
        <div className="mt-10 divide-y border-y">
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
    <footer className="bg-ink text-ink-foreground px-5 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div data-reveal className="flex flex-col items-center gap-10 py-24 text-center md:py-36">
          <h2 className="max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight md:text-6xl">
            {l.closing.title}
          </h2>
          <div className="grid justify-items-center gap-5">
            <SignUpButton />
            <TrialNote className="text-ink-foreground/85" />
          </div>
        </div>
        <div className="border-ink-raised text-ink-muted flex flex-wrap items-center justify-between gap-4 border-t py-8">
          <Logo className="text-ink-foreground" />
          <span>{t.app.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
