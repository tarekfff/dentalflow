"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Info, LoaderCircle, MessageCircle, Unplug } from "lucide-react";
import { formatPhone, type WhatsappStatusDto } from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import {
  cancelWhatsappAction,
  connectWhatsappAction,
  disconnectWhatsappAction,
  whatsappCodeAction,
  whatsappLinkAction,
  type WhatsappResult,
} from "./actions";

const POLL_MS = 3_000;

const STATE_STYLE: Record<WhatsappStatusDto["state"], string> = {
  OFF: "bg-muted text-muted-foreground",
  LINKING: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  CONNECTED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  RECONNECTING: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  LOST: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

export function WhatsappPanel({
  initial,
  owner,
  timeZone,
}: {
  initial: WhatsappStatusDto;
  owner: boolean;
  timeZone: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const { state } = status;

  const run = (action: () => Promise<WhatsappResult>) =>
    startTransition(async () => {
      setError(undefined);
      const result = await action();
      if (result.status) setStatus(result.status);
      setError(result.error);
    });

  if (!status.available && state === "OFF") return <Note>{t.whatsapp.unavailable}</Note>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5" data-testid="whatsapp">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="bg-accent text-primary flex size-11 shrink-0 items-center justify-center rounded-full">
          <MessageCircle aria-hidden className="size-5" />
        </span>
        <div className="grid min-w-0 flex-1 gap-1">
          <span className="font-semibold tabular-nums">
            {status.phone ? formatPhone(status.phone) : t.setup.tabs.whatsapp}
          </span>
          {state === "CONNECTED" && status.linkedAt ? (
            <span className="text-muted-foreground truncate text-sm">
              {[status.displayName, t.whatsapp.since(formatDate(status.linkedAt, timeZone))].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </div>
        <StatusPill className={STATE_STYLE[state]}>{t.whatsapp.states[state]}</StatusPill>
      </div>

      {state === "RECONNECTING" ? <Note>{t.whatsapp.reconnecting}</Note> : null}
      {state === "LOST" ? <Note>{t.whatsapp.lost}</Note> : null}
      {status.waiting > 0 ? <p className="text-sm font-medium">{t.whatsapp.waiting(status.waiting)}</p> : null}
      {status.failed && !pending ? <FormError message={t.whatsapp.failed} /> : null}
      <FormError message={error} />

      {!owner ? (
        <p className="text-muted-foreground text-sm">{t.whatsapp.ownerOnly}</p>
      ) : state === "LINKING" ? (
        <Linking
          onChange={(next) => {
            setStatus(next);
            router.refresh();
          }}
        >
          <Button variant="ghost" disabled={pending} onClick={() => run(cancelWhatsappAction)}>
            {t.whatsapp.cancel}
          </Button>
        </Linking>
      ) : (
        <>
          {state === "OFF" || state === "LOST" ? (
            <>
              <p className="text-muted-foreground flex gap-2.5 text-sm">
                <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t.whatsapp.advice}
              </p>
              <Button
                size="lg"
                className="w-fit max-sm:w-full"
                disabled={pending}
                onClick={() => run(connectWhatsappAction)}
              >
                {pending ? <LoaderCircle className="animate-spin" /> : <MessageCircle />}
                {state === "LOST" ? t.whatsapp.reconnect : t.whatsapp.connect}
              </Button>
            </>
          ) : null}
          {state !== "OFF" ? (
            <Disconnect pending={pending} onConfirm={() => run(disconnectWhatsappAction)} />
          ) : null}
        </>
      )}
    </div>
  );
}

function Note({ children }: { children: string }) {
  return (
    <p className="bg-accent text-accent-foreground flex gap-2.5 rounded-xl px-4 py-3 text-sm">
      <Info aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

/** Asks for the QR code again and again, since it changes, until the phone is linked. */
function Linking({
  onChange,
  children,
}: {
  onChange: (status: WhatsappStatusDto) => void;
  children: React.ReactNode;
}) {
  const [method, setMethod] = useState<"qr" | "phone">("qr");
  const [qrCode, setQrCode] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const poll = async () => {
      const link = await whatsappLinkAction().catch(() => null);
      if (stopped) return;
      if (link && link.state !== "LINKING") return onChange(link);
      if (link) setQrCode(link.qrCode);
      timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // Once per try to link: onChange only passes the result on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 border-t pt-5">
      <div
        role="group"
        aria-label={t.whatsapp.methods.label}
        className="bg-secondary flex w-fit max-w-full rounded-xl p-1"
      >
        {(["qr", "phone"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={method === value}
            onClick={() => setMethod(value)}
            className={cn(
              "focus-visible:ring-ring/50 rounded-lg px-3.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-[3px]",
              method === value
                ? "bg-card text-foreground shadow-surface"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.whatsapp.methods[value]}
          </button>
        ))}
      </div>
      {method === "qr" ? (
        <div className="grid gap-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-center sm:gap-8">
          <div className="flex size-56 items-center justify-center rounded-2xl border bg-white p-3 max-sm:mx-auto">
            {qrCode ? (
              // A data URL that changes every few seconds: nothing for next/image to optimize.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrCode} alt={t.whatsapp.qrLabel} className="size-full" />
            ) : (
              <span role="status" className="grid justify-items-center gap-3 text-center text-sm text-neutral-600">
                <LoaderCircle aria-hidden className="size-6 animate-spin" />
                {t.whatsapp.qrLoading}
              </span>
            )}
          </div>
          <Steps steps={t.whatsapp.qrSteps} />
        </div>
      ) : (
        <PhoneCode ready={qrCode !== null} />
      )}
      <div>{children}</div>
    </div>
  );
}

/** WhatsApp gives a code only once it also has a QR code. */
function PhoneCode({ ready }: { ready: boolean }) {
  const id = useId();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <form
        className="grid max-w-md gap-3"
        action={() =>
          startTransition(async () => {
            const result = await whatsappCodeAction(phone);
            setCode(result.code);
            setError(result.error);
          })
        }
      >
        <FormField
          id={id}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          label={t.whatsapp.phone}
          hint={t.patients.phoneHint}
          error={error ? { message: error } : undefined}
        />
        <Button type="submit" className="w-fit" disabled={!ready || pending}>
          {!ready || pending ? <LoaderCircle className="animate-spin" /> : null}
          {t.whatsapp.getCode}
        </Button>
      </form>
      {code ? (
        <div className="grid gap-4" role="status">
          <div className="bg-accent grid w-fit gap-1 rounded-2xl px-6 py-4">
            <span className="text-muted-foreground text-sm">{t.whatsapp.codeLabel}</span>
            <span className="font-mono text-3xl font-semibold tracking-widest" data-testid="pairing-code">
              {code.slice(0, 4)}-{code.slice(4)}
            </span>
          </div>
          <Steps steps={t.whatsapp.codeSteps} />
        </div>
      ) : null}
    </div>
  );
}

function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <ol className="grid gap-3 text-sm">
      {steps.map((step, i) => (
        <li key={step} className="flex gap-3">
          <span
            aria-hidden
            className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function Disconnect({ pending, onConfirm }: { pending: boolean; onConfirm: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-fit" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Unplug />}
          {t.whatsapp.disconnect}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.whatsapp.disconnectTitle}</DialogTitle>
          <DialogDescription>{t.whatsapp.disconnectText}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t.whatsapp.cancel}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={onConfirm}>
              {t.whatsapp.disconnect}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
