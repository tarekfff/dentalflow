import { Check } from "lucide-react";
import { TOOTH_SHAPES } from "@/components/brand/teeth";
import { ServiceIcon } from "@/components/booking/parts";
import { VisitCard, visitColors } from "@/components/calendar/visit-card";
import { LINK_BOX } from "@/components/share/link-box";
import { SiteQrCode } from "./site-qr-code";
import { t } from "@/i18n/fr";

const l = t.landing.start;

/** The three steps, one under the other, each with a picture of what it looks like. */
export function StartSteps() {
  const pictures = [<ClinicForm key="clinic" />, <Team key="team" />, <ShareLink key="link" />];
  return (
    <ol className="grid">
      {l.steps.map((step, i) => (
        <li key={step.title} data-reveal className="relative flex gap-5 pb-14 last:pb-0 sm:gap-8 md:pb-20">
          {i < l.steps.length - 1 && (
            <span
              aria-hidden
              className="in-line bg-ink absolute start-6 top-16 bottom-2 w-0.5 origin-top -translate-x-1/2 rounded-full [--wait:500ms] sm:start-7 sm:top-18 rtl:translate-x-1/2"
            />
          )}
          <span
            aria-hidden
            className="in-pop text-enamel font-display relative flex size-12 shrink-0 items-center justify-center text-2xl font-bold sm:size-14 sm:text-3xl"
          >
            <svg viewBox="-10 -10 20 20" className="text-ink absolute inset-0">
              <path d={TOOTH_SHAPES.molar.outline} fill="currentColor" />
            </svg>
            <span className="relative">{i + 1}</span>
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="pt-1.5 text-2xl font-semibold sm:pt-2 md:text-3xl">{step.title}</h3>
            <p className="text-muted-foreground mt-2 text-lg leading-relaxed">{step.text}</p>
            <div
              aria-hidden
              className="product-ui bg-card shadow-raised relative mt-6 overflow-hidden rounded-2xl select-none max-sm:-ms-17"
            >
              {pictures[i]}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function ClinicForm() {
  return (
    <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
      {l.form.fields.map((field) => (
        <div key={field.label} className="grid gap-1.5 first:sm:col-span-2">
          <span className="text-sm font-medium">{field.label}</span>
          <span className="flex h-10 items-center justify-between gap-2 rounded-lg border px-3 text-sm">
            <span className="truncate">{field.value}</span>
            <Check className="text-primary size-4 shrink-0" strokeWidth={2.5} />
          </span>
        </div>
      ))}
    </div>
  );
}

function Team() {
  return (
    <ul className="divide-y px-5 sm:px-7">
      {l.team.map((person) => (
        <li key={person.name} className="flex flex-wrap items-center gap-x-6 gap-y-2.5 py-5">
          <span className="grid min-w-40 flex-1 gap-0.5">
            <span className="flex items-center gap-2 font-semibold">
              <span className="size-2 rounded-full" style={{ backgroundColor: person.color }} />
              {person.name}
            </span>
            <span className="text-muted-foreground ps-4 text-sm tabular-nums">{person.hours}</span>
          </span>
          <span className="flex min-w-44 items-center gap-3 max-sm:ps-4">
            <ServiceIcon service={{ name: person.service }} />
            <span className="grid text-sm">
              <span className="font-medium">{person.service}</span>
              <span className="text-muted-foreground">{t.setup.services.minutes(person.minutes)}</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The two ways to share, as in the clinic's settings, then the visit that comes in. */
function ShareLink() {
  const visit = { ...l.share.visit, service: { name: l.share.visit.service } };
  return (
    <>
      <div className="grid sm:grid-cols-[1fr_auto]">
        <div className="grid content-center gap-3 p-5 sm:p-7">
          <p className="font-semibold">{t.share.linkTitle}</p>
          <div className={LINK_BOX}>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.share.link}</span>
            <span className="bg-primary text-primary-foreground flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium">
              <Check className="size-4" />
              {t.booking.copied}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-5 border-t p-5 sm:flex-col sm:gap-3 sm:border-s sm:border-t-0 sm:p-7">
          <SiteQrCode className="in-pop w-28 shrink-0 sm:order-last sm:w-36 [--wait:500ms]" />
          <p className="font-semibold text-balance sm:text-center">{l.share.scan}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t p-5 sm:px-7">
        <p className="text-muted-foreground min-w-40 flex-1 text-sm">{l.share.arrives}</p>
        <div
          className="in-drop h-25 w-full overflow-hidden rounded-xl sm:w-56 [--wait:1100ms]"
          style={visitColors(visit.service)}
        >
          <VisitCard {...visit} status="PENDING" online height={100} />
        </div>
      </div>
    </>
  );
}
