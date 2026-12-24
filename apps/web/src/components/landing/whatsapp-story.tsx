"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { Phone } from "./phone-preview";

const l = t.landing.whatsapp;
const LAST = l.moments.length - 1;
const STEP_MS = 1500;

/**
 * What a patient receives on WhatsApp. Picking a moment shows the chat as it is then, with
 * its message last. The chat plays once when it comes into view, until someone picks.
 */
export function WhatsappStory({ heading, action }: { heading: ReactNode; action: ReactNode }) {
  const [shown, setShown] = useState(LAST);
  const phone = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(undefined);

  useEffect(() => {
    if (!phone.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const play = (index: number) => {
      setShown(index);
      if (index < LAST) timer = setTimeout(play, STEP_MS, index + 1);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        play(0);
      },
      { threshold: 0.4 },
    );
    observer.observe(phone.current);
    stop.current = () => {
      observer.disconnect();
      clearTimeout(timer);
    };
    return stop.current;
  }, []);

  const pick = (index: number) => {
    stop.current?.();
    setShown(index);
  };

  return (
    // On phones the chat comes before the moments, so its last message stays in view while picking.
    <div className="grid gap-x-24 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-center">
      <div className="lg:self-end">{heading}</div>
      <div ref={phone} className="mx-auto w-full max-w-84 lg:col-start-2 lg:row-span-3 lg:row-start-1">
        <Chat shown={shown} />
      </div>
      <fieldset className="grid gap-1 sm:-mx-5">
        <legend className="sr-only">{l.pick}</legend>
        {l.moments.map((moment, i) => (
          <label
            key={moment.title}
            className={cn(
              "has-focus-visible:ring-ring flex cursor-pointer items-start gap-4 rounded-2xl px-4 py-3.5 transition-colors has-focus-visible:ring-3 sm:px-5",
              i === shown ? "bg-ink-raised" : "hover:bg-ink-raised/50",
            )}
          >
            <input
              type="radio"
              name="whatsapp-moment"
              className="sr-only"
              checked={i === shown}
              onChange={() => pick(i)}
            />
            <span
              aria-hidden
              className={cn(
                "mt-1.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                i === shown ? "border-ink-foreground" : "border-ink-muted",
              )}
            >
              {i === shown ? <span className="bg-ink-foreground size-2 rounded-full" /> : null}
            </span>
            <span className="grid gap-0.5">
              <span className="font-display text-xl font-semibold">{moment.title}</span>
              <span className="text-ink-muted">{moment.text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="lg:self-start">{action}</div>
    </div>
  );
}

/** The patient's phone. The newest message is at the bottom; older ones leave by the top. */
function Chat({ shown }: { shown: number }) {
  const { chat } = l;
  return (
    <Phone className="text-foreground xl:w-full" screenClassName="bg-card">
      <div className="-mx-4 flex items-center gap-3 border-b px-4 pt-1 pb-3">
        <LogoMark className="size-10 rounded-full" />
        <span className="min-w-0 flex-1 truncate font-semibold">{chat.clinic}</span>
        <WhatsappGlyph className="size-6 text-[#25d366]" />
      </div>
      <ul
        data-testid="whatsapp-chat"
        className="-mx-4 flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden bg-[#efe7dd] px-3 pb-3 text-[0.8125rem] leading-snug"
      >
        {chat.messages.slice(0, shown + 1).map((message) => (
          <li key={message.day} className="message-in grid shrink-0 gap-2.5">
            <span className="mx-auto rounded-lg bg-white/85 px-2.5 py-1 text-xs">{message.day}</span>
            <span className="me-6 grid gap-2.5 rounded-2xl rounded-ss-sm bg-white px-3 pt-2.5 pb-1.5 shadow-xs">
              <strong className="font-semibold">{chat.clinic}</strong>
              <span>
                {chat.hello}
                <br />
                {message.intro}
              </span>
              <span>
                📅 {message.when}
                <br />
                🦷 {chat.service}
                <br />
                👤 {chat.dentist}
              </span>
              <span>
                {chat.change} <span className="whitespace-nowrap text-[#0b6bcb]">{chat.link}</span>
              </span>
              <span className="-mt-2 text-end text-[0.6875rem] text-[#5b6b70] tabular-nums">{message.sentAt}</span>
            </span>
          </li>
        ))}
      </ul>
    </Phone>
  );
}

function WhatsappGlyph({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="WhatsApp" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}
