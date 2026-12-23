"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createDentistSchema, DENTIST_COLORS, type DentistDto, type MemberDto } from "@dentalflow/validation";
import { z } from "zod";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/native-select";
import { FormError, FormField } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { CopyLinkBox } from "@/components/share/share-link";
import { formatDate } from "@/lib/dates";
import { zodFormOptions } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { saveDentistAction } from "./actions";

const text = t.setup.dentists;

// The form keeps every field; only those of the chosen way have to be right.
const fields = createDentistSchema
  .pick({ displayName: true, color: true })
  .extend({ email: z.string(), userId: z.string() });
/** The profile, and one of three ways to handle the login. */
const formSchema = z.discriminatedUnion("account", [
  fields.extend({ account: z.literal("create"), email: createDentistSchema.shape.inviteEmail.unwrap() }),
  fields.extend({ account: z.literal("member"), userId: z.uuid() }),
  fields.extend({ account: z.literal("none") }),
]);

interface FormInput {
  displayName: string;
  color: string;
  account: "create" | "member" | "none";
  email: string;
  userId: string;
}

export function DentistDialog({
  dentist,
  account = false,
  accounts,
  clinic,
  timeZone,
  members,
  trigger,
}: {
  dentist?: DentistDto;
  /** Opens ready to create the account of a dentist who has none. */
  account?: boolean;
  /** The plan includes a login for each dentist. */
  accounts: boolean;
  clinic: string;
  timeZone: string;
  /** Members who can be linked (not linked to another profile yet). */
  members: Pick<MemberDto, "userId" | "name">[];
  trigger: ReactNode;
}) {
  // Unique ids: a closed dialog can stay mounted in a hidden earlier page.
  const uid = useId();
  const upgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<{ name: string; email: string; link: string }>();
  const defaults: FormInput = {
    displayName: dentist?.displayName ?? "",
    color: dentist?.color ?? DENTIST_COLORS[0],
    account: dentist?.userId ? "member" : (dentist && !account) || !accounts ? "none" : "create",
    email: dentist?.invited?.email ?? "",
    userId: dentist?.userId ?? "",
  };
  const form = useForm<FormInput, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema, zodFormOptions),
    defaultValues: defaults,
  });
  // Each way has its own field, so their errors are read by name.
  const errors: Partial<Record<keyof FormInput, { message?: string }>> = form.formState.errors;
  const [color, choice] = useWatch({ control: form.control, name: ["color", "account"] });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveDentistAction(dentist?.id ?? null, {
        displayName: values.displayName,
        color: values.color,
        userId: values.account === "member" ? values.userId : null,
        inviteEmail: values.account === "create" ? values.email : undefined,
      });
      setError(result.error);
      if (!result.ok) return;
      if (result.link && values.account === "create") {
        setCreated({ name: values.displayName, email: values.email, link: result.link });
      } else setOpen(false);
    }),
  );

  const invited = dentist?.invited;
  const ways = [
    // Someone with an account keeps it, or gets unlinked first.
    ...(dentist?.userId
      ? []
      : [
          {
            value: "create",
            label: invited ? text.accounts.renew : text.accounts.create,
            hint: invited ? text.accounts.renewHint : text.accounts.createHint,
          },
        ]),
    ...(members.length > 0 ? [{ value: "member", label: text.accounts.member, hint: text.accounts.memberHint }] : []),
    invited
      ? {
          value: "none",
          label: text.accounts.waiting,
          hint: text.accounts.waitingHint(invited.email, formatDate(invited.expiresAt, timeZone)),
        }
      : { value: "none", label: text.accounts.none, hint: text.accounts.noneHint },
  ];

  const mayOpen = () => {
    if (upgrade.blocked()) return false;
    if (!account || accounts) return true;
    upgrade.show("DENTIST_ACCOUNTS");
    return false;
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && !mayOpen()) return;
        setOpen(next);
        if (!next) return;
        setError(undefined);
        setCreated(undefined);
        form.reset(defaults);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-dvh grid-cols-[minmax(0,1fr)] overflow-y-auto">
        {created ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <DialogHeader>
              <DialogTitle>{text.linkTitle}</DialogTitle>
              <DialogDescription>{text.linkSubtitle(created.name, created.email)}</DialogDescription>
            </DialogHeader>
            <CopyLinkBox url={created.link} />
            <p className="text-muted-foreground flex gap-2 text-sm">
              <ShieldCheck aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
              {text.linkNote}
            </p>
            <DialogFooter>
              <Button asChild variant="outline">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(text.whatsappText(clinic, created.link))}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle />
                  {text.whatsapp}
                </a>
              </Button>
              <Button type="button" onClick={() => setOpen(false)}>
                {text.done}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form method="post" onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <DialogHeader>
              <DialogTitle>{dentist ? text.edit : text.add}</DialogTitle>
              <DialogDescription>{text.subtitle}</DialogDescription>
            </DialogHeader>
            <FormError message={error} />
            <FormField
              id={`${uid}-name`}
              label={text.displayName}
              placeholder={text.displayNamePlaceholder}
              error={errors.displayName}
              {...form.register("displayName")}
            />
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{text.color}</legend>
              <div className="flex flex-wrap gap-2">
                {DENTIST_COLORS.map((c) => (
                  <label key={c} className="cursor-pointer">
                    <input type="radio" value={c} className="peer sr-only" aria-label={c} {...form.register("color")} />
                    <span
                      className={cn(
                        "block size-8 rounded-full border-2 border-transparent ring-offset-2 peer-focus-visible:ring-2",
                        color === c && "ring-ring ring-2",
                      )}
                      style={{ backgroundColor: c }}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{text.account}</legend>
              <div className="divide-y overflow-hidden rounded-xl border">
                {ways.map((way) => (
                  <div key={way.value} className={cn("transition-colors", choice === way.value && "bg-accent/50")}>
                    <label className="flex cursor-pointer gap-3 px-4 py-3">
                      <input
                        type="radio"
                        value={way.value}
                        aria-describedby={`${uid}-${way.value}-hint`}
                        className="accent-primary mt-0.5 size-4 shrink-0"
                        {...form.register("account")}
                      />
                      <span className="grid gap-0.5 text-sm">
                        <span className="font-medium">{way.label}</span>
                        <span id={`${uid}-${way.value}-hint`} className="text-muted-foreground">
                          {way.hint}
                        </span>
                      </span>
                    </label>
                    {choice !== way.value ? null : way.value === "create" ? (
                      <div className="ps-11 pe-4 pb-4">
                        <FormField
                          id={`${uid}-email`}
                          type="email"
                          autoComplete="off"
                          className="bg-card"
                          label={text.email}
                          hint={text.emailHint}
                          error={errors.email}
                          {...form.register("email")}
                        />
                      </div>
                    ) : way.value === "member" ? (
                      <div className="grid gap-2 ps-11 pe-4 pb-4">
                        <NativeSelect aria-label={text.member} {...form.register("userId")}>
                          <option value="" disabled>
                            {text.chooseMember}
                          </option>
                          {members.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.name}
                            </option>
                          ))}
                        </NativeSelect>
                        {errors.userId ? <p className="text-destructive text-sm">{t.errors.required}</p> : null}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </fieldset>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t.setup.cancel}
              </Button>
              <Button type="submit" disabled={pending}>
                {choice === "create" ? text.saveAndCreate : t.setup.save}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
