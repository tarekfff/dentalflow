"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, ChevronLeft, Mic, Phone as Call, Plus, Video } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { Phone } from "./phone";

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
    <div className="grid gap-x-24 gap-y-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="lg:self-end">{heading}</div>
      <div ref={phone} className="mx-auto lg:col-start-2 lg:row-span-3 lg:row-start-1">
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
    <Phone
      time={chat.messages[shown]!.sentAt}
      className="max-[350px]:[--phone:0.62] sm:[--phone:0.76]"
      screenClassName="bg-[#f6f5f3]"
    >
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-black/10 pr-5 pl-2">
        <ChevronLeft aria-hidden className="size-7" />
        <LogoMark className="size-10 rounded-full" />
        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{chat.clinic}</span>
        <Video aria-hidden className="size-6" />
        <Call aria-hidden className="ms-3 size-5.5" />
      </div>
      <ul
        data-testid="whatsapp-chat"
        className="chat-wallpaper flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden px-3 pb-3 text-base leading-[1.3]"
      >
        {chat.messages.slice(0, shown + 1).map((message) => (
          <li key={message.day} className="message-in grid shrink-0 gap-3">
            <span className="mx-auto rounded-lg bg-white px-3 py-1 text-[13px] text-[#54656f] shadow-xs">
              {message.day}
            </span>
            <span className="relative me-12 ms-1.5 grid gap-3 rounded-xl rounded-ss-none bg-white px-3 pt-2 pb-1.5 shadow-xs">
              {/* The bubble's tail. */}
              <svg aria-hidden viewBox="0 0 8 13" className="absolute top-0 -left-2 w-2" fill="white">
                <path d="M8 0H1.5C.3 0-.3 1.300.5 2.200L8 11Z" />
              </svg>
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
              <span className="-mt-3 text-end text-xs text-[#667781] tabular-nums">{message.sentAt}</span>
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="flex h-[84px] shrink-0 items-start gap-3.5 px-3.5 pt-2">
        <Plus className="mt-1.5 size-6" />
        <span className="flex h-9 flex-1 items-center rounded-full border border-black/10 bg-white px-3.5 text-[#8696a0]">
          {chat.placeholder}
        </span>
        <Camera className="mt-1.5 size-6" />
        <Mic className="mt-1.5 size-6" />
      </div>
    </Phone>
  );
}
