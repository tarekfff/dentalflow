import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, ChevronDown } from "lucide-react";
import { FOLLOW_UP_BADGE } from "@/app/(dashboard)/follow-ups/follow-up-style";
import { DayPreview } from "@/components/landing/day-preview";
import { PhonePreview } from "@/components/landing/phone-preview";
import { Logo } from "@/components/logo";
import { PersonAvatar } from "@/components/person-avatar";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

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
      <div className="bg-ink text-ink-foreground flex flex-col rounded-b-[50%_2.5rem] md:min-h-[min(100svh,60rem)] md:rounded-b-[50%_6rem]">
        <SiteHeader />
        <Hero />
      </div>
      <main>
        <Agenda />
        <Booking />
        <FollowUps />
        <Start />
        <Questions />
      </main>
      <Closing />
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

function SignUpButton({ className }: { className?: string }) {
  return (
    <Button asChild variant="highlight" className={cn("h-14 rounded-xl px-7 text-lg has-[>svg]:px-7", className)}>
      <Link href="/signup">
        {l.signup}
        <ArrowRight className="size-5 rtl:rotate-180" />
      </Link>
    </Button>
  );
}

function SiteHeader() {
  const links = [
    ["#agenda", l.nav.agenda],
    ["#reservation", l.nav.booking],
    ["#suivis", l.nav.followUps],
    ["#questions", l.nav.questions],
  ];
  return (
    <header className="px-5 sm:px-8">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 md:h-24">
        <Link href="/">
          <Logo />
        </Link>
        <nav aria-label={t.nav.main} className="text-ink-muted hidden gap-8 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-ink-foreground">
              {label}
            </a>
          ))}
        </nav>
        <Button asChild variant="ghost" className="hover:bg-ink-raised hover:text-ink-foreground text-base">
          <Link href="/login">{l.login}</Link>
        </Button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 pt-14 pb-28 text-center sm:px-8 md:pt-10 md:pb-40">
      <h1 className="max-w-5xl text-[2.75rem] leading-[1.08] font-semibold tracking-tight sm:text-6xl lg:text-[5.25rem]">
        {l.hero.title}
      </h1>
      <p className="text-ink-foreground/85 mt-7 max-w-2xl text-xl leading-relaxed text-pretty md:mt-9 md:text-2xl md:leading-relaxed">
        {l.hero.text}
      </p>
      <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 md:mt-12">
        <SignUpButton />
        <Button
          asChild
          variant="ghost"
          className="hover:bg-ink-raised hover:text-ink-foreground h-14 rounded-xl px-6 text-lg has-[>svg]:px-6"
        >
          <a href="#agenda">
            {l.hero.how}
            <ArrowDown className="size-5" />
          </a>
        </Button>
      </div>
    </div>
  );
}

function Agenda() {
  return (
    <Band id="agenda">
      <div className="mx-auto grid max-w-3xl gap-5 text-center">
        <SectionTitle>{l.agenda.title}</SectionTitle>
        <Lead>{l.agenda.text}</Lead>
      </div>
      <DayPreview className="mt-12 md:mt-16" />
      <p className="text-muted-foreground mt-5 text-center text-sm">{l.agenda.sample}</p>
      <dl className="mt-14 grid gap-10 md:mt-20 md:grid-cols-3">
        {l.agenda.points.map((point) => (
          <div key={point.title} className="grid content-start gap-2">
            <dt className="font-display text-xl font-semibold">{point.title}</dt>
            <dd className="text-muted-foreground text-lg leading-relaxed">{point.text}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

function Feature({
  title,
  text,
  points,
  picture,
  reverse,
}: {
  title: string;
  text: string;
  points: readonly string[];
  picture: ReactNode;
  reverse?: boolean;
}) {
  return (
    <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-24">
      <div className={cn("grid gap-6", reverse && "lg:order-last")}>
        <SectionTitle>{title}</SectionTitle>
        <Lead>{text}</Lead>
        <ul className="mt-2 grid gap-4 text-lg">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-3">
              <Check aria-hidden className="text-primary mt-1 size-5 shrink-0" strokeWidth={2.5} />
              {point}
            </li>
          ))}
        </ul>
      </div>
      {picture}
    </div>
  );
}

function Booking() {
  return (
    <Band id="reservation" className="bg-accent">
      <Feature {...l.booking} picture={<PhonePreview />} />
    </Band>
  );
}

function FollowUps() {
  const { title, text, points, sampleTitle, sample } = l.followUps;
  return (
    <Band id="suivis">
      <Feature
        title={title}
        text={text}
        points={points}
        reverse
        picture={
          <div aria-hidden className="bg-card shadow-raised rounded-3xl border p-6 select-none sm:p-8">
            <p className="font-display text-xl font-semibold">{sampleTitle}</p>
            <ul className="mt-4 divide-y">
              {sample.map((row) => (
                <li key={row.name} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5 last:pb-0">
                  <PersonAvatar name={row.name} className="size-12 text-sm max-sm:hidden" />
                  <span className="grid min-w-0 flex-1">
                    <span className="text-lg font-semibold">{row.name}</span>
                    <span className="text-muted-foreground">{row.reason}</span>
                  </span>
                  <StatusPill className={cn("px-3 py-1.5 text-sm", FOLLOW_UP_BADGE[row.status])}>
                    {t.followUps.statuses[row.status]}
                  </StatusPill>
                </li>
              ))}
            </ul>
          </div>
        }
      />
    </Band>
  );
}

function Start() {
  return (
    <Band className="border-t">
      <SectionTitle>{l.start.title}</SectionTitle>
      <ol className="mt-12 grid gap-12 md:mt-16 md:grid-cols-3 md:gap-10">
        {l.start.steps.map((step, i) => (
          <li key={step.title} className="grid content-start gap-2">
            <span aria-hidden className="font-display text-primary mb-2 text-6xl leading-none font-semibold">
              {i + 1}
            </span>
            <h3 className="text-xl font-semibold">{step.title}</h3>
            <p className="text-muted-foreground text-lg leading-relaxed">{step.text}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}

function Questions() {
  return (
    <Band id="questions" className="border-t">
      <div className="mx-auto max-w-3xl">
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
        <div className="flex flex-col items-center gap-10 py-24 text-center md:py-36">
          <h2 className="max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight md:text-6xl">
            {l.closing.title}
          </h2>
          <SignUpButton />
        </div>
        <div className="border-ink-raised text-ink-muted flex flex-wrap items-center justify-between gap-4 border-t py-8">
          <Logo className="text-ink-foreground" />
          <span>{t.app.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
