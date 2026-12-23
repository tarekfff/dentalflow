"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { MOLAR } from "@/components/services/molar";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { MONTHS_PAID_PER_YEAR, PLANS, planIndexFor } from "./plans";

const l = t.landing.pricing;

/**
 * The three plans in one card. The visitor counts the clinic's dentists on a row of teeth,
 * and the white sheet slides under the plan that covers them.
 */
export function PricingCard() {
  const [dentists, setDentists] = useState(2);
  const [yearly, setYearly] = useState(false);
  const chosen = planIndexFor(dentists);

  return (
    <div className="bg-ink text-ink-foreground shadow-raised rounded-[2rem] p-3 sm:p-5 md:rounded-[2.5rem]">
      <div className="grid justify-items-center px-2 pt-7 pb-8 text-center md:pt-10 md:pb-10">
        <fieldset className="contents">
          <legend className="font-display float-left w-full text-xl font-semibold text-balance md:text-2xl">
            {l.count}
          </legend>
          <TeethPicker value={dentists} onChange={setDentists} />
        </fieldset>
        <p aria-live="polite" className="text-lg text-balance">
          {l.match(dentists, dentists === TEETH, l.plans[chosen]!.name)}
        </p>
        <BillingSwitch yearly={yearly} onChange={setYearly} />
      </div>

      <div className="relative grid gap-3 md:grid-cols-3 md:gap-0">
        <span
          aria-hidden
          className="bg-card absolute inset-y-0 w-1/3 rounded-3xl transition-[inset-inline-start] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] max-md:hidden"
          style={{ insetInlineStart: `${(chosen * 100) / 3}%` }}
        />
        {PLANS.map((plan, i) => (
          <Plan
            key={plan.id}
            index={i}
            chosen={i === chosen}
            yearly={yearly}
            onChoose={() => setDentists(i === 0 ? 1 : PLANS[i - 1]!.maxDentists + 1)}
          />
        ))}
      </div>

      <p className="text-ink-muted px-4 pt-6 pb-4 text-center text-balance">{l.trial}</p>
    </div>
  );
}

function Plan({
  index,
  chosen,
  yearly,
  onChoose,
}: {
  index: number;
  chosen: boolean;
  yearly: boolean;
  onChoose: () => void;
}) {
  const { id, monthly } = PLANS[index]!;
  const text = l.plans[index]!;
  const perYear = monthly * MONTHS_PAID_PER_YEAR;
  const quiet = cn("transition-colors duration-300", chosen ? "text-muted-foreground" : "text-ink-muted");

  return (
    <section
      data-testid={`plan-${id}`}
      data-chosen={chosen}
      aria-labelledby={`plan-${id}`}
      className={cn(
        "relative flex flex-col rounded-3xl p-6 transition-colors duration-300 lg:p-8",
        chosen ? "text-foreground max-md:bg-card" : "max-md:bg-ink-raised",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 md:max-xl:flex-col">
        <h3 id={`plan-${id}`} className="text-2xl font-semibold">
          {text.name}
        </h3>
        <span className={quiet}>{text.size}</span>
      </div>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-6">
        <span className="font-display text-4xl font-bold tracking-tight whitespace-nowrap tabular-nums lg:text-5xl">
          {formatMoney(yearly ? perYear : monthly)}
        </span>
        <span className={quiet}>{yearly ? l.perYear : l.perMonth}</span>
      </p>
      <p className={cn("mt-1.5 min-h-6", quiet)}>
        {yearly ? l.insteadOf(formatMoney(monthly * 12)) : l.orYearly(formatMoney(perYear))}
      </p>

      {/* On phones only the chosen plan is open; the others keep their name and price. */}
      <div className={cn("mt-6 flex flex-1 flex-col md:mt-8", !chosen && "max-md:hidden")}>
        <p className="font-semibold">{text.intro}</p>
        <ul className="mt-4 mb-8 grid gap-3">
          {text.features.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <Check
                aria-hidden
                strokeWidth={2.5}
                className={cn("mt-1 size-4 shrink-0", chosen ? "text-primary" : "text-ink-muted")}
              />
              {feature}
            </li>
          ))}
          {"soon" in text && (
            <li className="flex items-start gap-3">
              <span
                aria-hidden
                className="mt-1.5 me-0.5 ms-0.5 size-3 shrink-0 rounded-full border-2 border-current opacity-60"
              />
              <span>
                {text.soon} <span className={cn("whitespace-nowrap", quiet)}>({l.soon})</span>
              </span>
            </li>
          )}
        </ul>
        <Button
          asChild
          variant={chosen ? "highlight" : "ghost"}
          className={cn(
            "mt-auto h-12 rounded-xl text-base",
            !chosen && "bg-ink-raised hover:bg-ink-raised/70 hover:text-ink-foreground",
          )}
        >
          <Link href="/signup" aria-label={l.tryPlan(text.name)}>
            {l.try}
          </Link>
        </Button>
      </div>
      {!chosen && (
        <button
          type="button"
          onClick={onChoose}
          aria-label={l.seePlan(text.name)}
          className="mt-4 min-h-11 self-start font-medium underline underline-offset-4 md:hidden"
        >
          {l.see}
        </button>
      )}
    </section>
  );
}

function BillingSwitch({ yearly, onChange }: { yearly: boolean; onChange: (yearly: boolean) => void }) {
  return (
    <fieldset className="bg-ink-raised mt-7 flex rounded-full p-1">
      <legend className="sr-only">{l.billing}</legend>
      {[false, true].map((value) => (
        <label
          key={String(value)}
          className={cn(
            "has-focus-visible:ring-ring flex min-h-11 cursor-pointer items-center rounded-full px-4 font-medium transition-colors has-focus-visible:ring-3 sm:px-5",
            value === yearly && "bg-card text-foreground",
          )}
        >
          <input
            type="radio"
            name="billing"
            className="sr-only"
            checked={value === yearly}
            onChange={() => onChange(value)}
          />
          {value ? l.yearly : l.monthly}
        </label>
      ))}
    </fieldset>
  );
}

const TEETH = 6;
const VIEW = { width: 600, height: 150 };

/** Where each tooth stands on the smile: its center, and its lean along the curve. */
const PLACES = Array.from({ length: TEETH }, (_, i) => {
  const x = 95 + i * 82;
  const fromMiddle = (x - 300) / 205;
  return { x, y: 86 - 30 * fromMiddle ** 2, lean: -15 * fromMiddle };
});

function TeethPicker({ value, onChange }: { value: number; onChange: (dentists: number) => void }) {
  return (
    <div className="relative my-3 w-full max-w-xl">
      <svg aria-hidden viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} className="w-full overflow-visible">
        {PLACES.map(({ x, y, lean }, i) => {
          const on = i < value;
          return (
            <g key={x} transform={`translate(${x} ${y}) rotate(${lean})`}>
              <g
                className="transition-[translate,opacity] duration-300 ease-out"
                style={{ translate: on ? "0 0" : "0 5px", opacity: on ? 1 : 0.38 }}
              >
                <path
                  d={MOLAR}
                  transform="translate(-52 -52) scale(4.33)"
                  fill="white"
                  stroke="var(--ink)"
                  strokeWidth="0.7"
                  strokeLinejoin="round"
                />
                {/* Closes the gap between the roots, which would show above the gum. */}
                <rect x="-16" y="5" width="32" height="24" fill="white" />
                <text
                  y="2"
                  textAnchor="middle"
                  fill="var(--ink)"
                  className="font-display text-[28px] font-bold"
                >
                  {i + 1 === TEETH ? `${TEETH}+` : i + 1}
                </text>
              </g>
            </g>
          );
        })}
        {/* The gum covers the roots. */}
        <path
          d="M62 83Q300 161 538 83"
          fill="none"
          stroke="var(--gum)"
          strokeWidth="48"
          strokeLinecap="round"
        />
      </svg>
      {PLACES.map(({ x }, i) => (
        <label
          key={x}
          className="has-focus-visible:ring-ring absolute inset-y-0 cursor-pointer rounded-2xl has-focus-visible:ring-3"
          style={{ left: `${((x - 41) / VIEW.width) * 100}%`, width: `${(82 / VIEW.width) * 100}%` }}
        >
          <input
            type="radio"
            name="dentists"
            className="sr-only"
            checked={value === i + 1}
            onChange={() => onChange(i + 1)}
          />
          <span className="sr-only">{l.dentists(i + 1, i + 1 === TEETH)}</span>
        </label>
      ))}
    </div>
  );
}
