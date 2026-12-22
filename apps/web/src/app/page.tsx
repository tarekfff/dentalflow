import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, CalendarCheck, ChevronDown, Phone } from "lucide-react";
import { FOLLOW_UP_BADGE } from "@/app/(dashboard)/follow-ups/follow-up-style";
import { STATUS_BADGE } from "@/app/(dashboard)/appointments/status-style";
import { DayPreview } from "@/components/landing/day-preview";
import { PhonePreview } from "@/components/landing/phone-preview";
import { Logo } from "@/components/logo";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing;

export const metadata: Metadata = {
  title: { absolute: l.metaTitle },
  description: l.metaDescription,
};

/** Public home page. The proxy sends logged-in people straight to /overview. */
export default function Home() {
  return (
    <>
      <div className="bg-ink text-ink-foreground">
        <SiteHeader />
        <Hero />
      </div>
      <main>
        <Agenda />
        <FollowUps />
        <Patients />
        <Questions />
      </main>
      <Closing />
    </>
  );
}

function Band({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-6 px-5 py-20 sm:px-8 md:py-28", className)}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-3xl leading-[1.12] font-bold tracking-tight md:text-[2.75rem]">{children}</h2>;
}

function SiteHeader() {
  return (
    <header className="px-5 sm:px-8">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4">
        <Link href="/">
          <Logo />
        </Link>
        <nav aria-label={t.nav.main} className="text-ink-muted hidden gap-7 text-sm font-medium lg:flex">
          <a href="#agenda" className="hover:text-ink-foreground">
            {l.nav.features}
          </a>
          <a href="#suivis" className="hover:text-ink-foreground">
            {l.nav.followUps}
          </a>
          <a href="#patients" className="hover:text-ink-foreground">
            {l.nav.patients}
          </a>
          <a href="#questions" className="hover:text-ink-foreground">
            {l.nav.questions}
          </a>
        </nav>
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" className="hover:bg-ink-raised hover:text-ink-foreground">
            <Link href="/login">{l.login}</Link>
          </Button>
          <Button asChild className="bg-ink-foreground text-ink hover:bg-ink-foreground/90 max-sm:hidden">
            <Link href="/signup">{l.signup}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="relative overflow-x-clip px-5 pt-12 sm:px-8 md:pt-20">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <h1 className="text-[2.5rem] leading-[1.06] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            {l.hero.title}
          </h1>
          <div className="grid gap-6">
            <p className="text-ink-muted text-lg leading-relaxed">{l.hero.text}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="lg" variant="highlight">
                <Link href="/signup">
                  {l.signup}
                  <ArrowRight className="rtl:rotate-180" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="hover:bg-ink-raised hover:text-ink-foreground">
                <a href="#agenda">
                  {l.hero.how}
                  <ArrowDown />
                </a>
              </Button>
            </div>
          </div>
        </div>
        <div className="relative mt-14 md:mt-20">
          {/* The calendar straddles the edge of the dark field. */}
          <div aria-hidden className="bg-background absolute inset-x-[-50vw] bottom-0 h-1/3" />
          <DayPreview className="relative" />
        </div>
      </div>
    </div>
  );
}

function Agenda() {
  return (
    <Band id="agenda" className="pt-6 md:pt-6">
      <p className="text-muted-foreground text-center text-sm">{l.hero.sample}</p>
      <div className="mt-16 grid gap-10 md:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
        <SectionTitle>{l.agenda.title}</SectionTitle>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {l.agenda.points.map((point) => (
            <div key={point.title} className="border-foreground/80 grid content-start gap-1.5 border-t-2 pt-4">
              <dt className="font-display text-lg leading-snug font-bold">{point.title}</dt>
              <dd className="text-muted-foreground">{point.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Band>
  );
}

function FollowUps() {
  const s = l.followUps.sample;
  const pictures = [
    <div key="create" className="grid gap-3">
      <span className="py-0.5 font-semibold">Nadia Cherif</span>
      <p className="grid gap-0.5">
        <span className="font-medium">{s.reason}</span>
        <span className="text-muted-foreground">{s.period}</span>
      </p>
      <span className="text-muted-foreground border-t pt-3">{s.requestedBy}</span>
    </div>,
    <div key="call" className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Nadia Cherif</span>
        <StatusPill className={FOLLOW_UP_BADGE.PENDING}>{t.followUps.statuses.PENDING}</StatusPill>
      </div>
      <p className="grid gap-0.5">
        <span className="font-medium italic">{s.note}</span>
        <span className="text-muted-foreground">{s.calls}</span>
      </p>
      <span className="text-primary flex items-center gap-2 border-t pt-3 font-medium tabular-nums">
        <Phone className="size-4" />
        0555 01 02 03
      </span>
    </div>,
    <div key="booked" className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Nadia Cherif</span>
        <StatusPill className={STATUS_BADGE.CONFIRMED}>{t.calendar.statuses.CONFIRMED}</StatusPill>
      </div>
      <p className="grid gap-0.5">
        <span className="font-medium">{s.booked}</span>
        <span className="text-muted-foreground">{s.service}</span>
      </p>
      <span className="text-primary flex items-center gap-2 border-t pt-3 font-medium">
        <CalendarCheck className="size-4" />
        {t.followUps.statuses.BOOKED}
      </span>
    </div>,
  ];
  return (
    <Band id="suivis" className="bg-accent">
      <div className="grid max-w-3xl gap-4">
        <SectionTitle>{l.followUps.title}</SectionTitle>
        <p className="text-muted-foreground text-lg">{l.followUps.text}</p>
      </div>
      <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-6">
        {l.followUps.steps.map((step, i) => (
          <li key={step.title} className="relative grid content-start gap-5">
            <div aria-hidden className="bg-card shadow-surface rounded-2xl p-5 text-sm">
              {pictures[i]}
            </div>
            {i < 2 ? (
              <span
                aria-hidden
                className="bg-highlight text-highlight-foreground absolute z-10 flex size-9 items-center justify-center rounded-full max-md:start-1/2 max-md:-bottom-9.5 max-md:-translate-x-1/2 max-md:rotate-90 md:-end-7.5 md:top-16"
              >
                <ArrowRight className="size-4 rtl:rotate-180" />
              </span>
            ) : null}
            <div className="grid gap-1.5 max-md:pb-4">
              <h3 className="text-lg font-bold">{step.title}</h3>
              <p className="text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Band>
  );
}

function Patients() {
  return (
    <Band id="patients">
      <div className="grid items-center gap-14 lg:grid-cols-2">
        <PhonePreview />
        <div className="grid gap-10 max-lg:order-first">
          <div className="grid gap-4">
            <SectionTitle>{l.patients.title}</SectionTitle>
            <p className="text-muted-foreground text-lg">{l.patients.text}</p>
          </div>
          <dl className="divide-y border-y">
            {l.patients.points.map((point) => (
              <div key={point.title} className="grid gap-1 py-5">
                <dt className="font-display text-lg font-bold">{point.title}</dt>
                <dd className="text-muted-foreground">{point.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Band>
  );
}

function Questions() {
  return (
    <Band id="questions" className="border-t">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
        <SectionTitle>{l.questions.title}</SectionTitle>
        <div className="divide-y border-y">
          {l.questions.items.map((item) => (
            <details key={item.q} className="group">
              <summary className="font-display flex items-center justify-between gap-4 py-5 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown
                  aria-hidden
                  className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="text-muted-foreground max-w-prose pb-6">{item.a}</p>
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
        <div className="flex flex-wrap items-end justify-between gap-8 py-20 md:py-28">
          <div className="grid max-w-2xl gap-4">
            <h2 className="text-4xl leading-[1.08] font-extrabold tracking-tight md:text-5xl">{l.closing.title}</h2>
            <p className="text-ink-muted text-lg">{l.closing.text}</p>
          </div>
          <Button asChild size="lg" variant="highlight">
            <Link href="/signup">
              {l.signup}
              <ArrowRight className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
        <div className="border-ink-raised text-ink-muted flex flex-wrap items-center justify-between gap-4 border-t py-8 text-sm">
          <Logo className="text-ink-foreground" />
          <span>{t.app.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
