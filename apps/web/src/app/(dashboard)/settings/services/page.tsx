import { Suspense } from "react";
import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import type { ServiceDto } from "@dentalflow/validation";
import { ServiceIcon } from "@/components/booking/parts";
import { PlanForm } from "@/components/plans/upgrade";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/numbers";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { setServiceActiveAction } from "./actions";
import { ServiceDialog } from "./service-dialog";

export const metadata: Metadata = { title: t.setup.services.title };

export default function ServicesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Services />
    </Suspense>
  );
}

async function Services() {
  const { token, user } = await requireSession();
  const isOwner = user.role === "OWNER";
  const services = await apiFetch<ServiceDto[]>("/services", { token });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <CardTitle>{t.setup.services.title}</CardTitle>
          <CardDescription>{isOwner ? t.setup.services.subtitle : t.setup.ownerOnly}</CardDescription>
        </div>
        {isOwner ? (
          <ServiceDialog
            trigger={
              <Button>
                <Plus />
                {t.setup.services.add}
              </Button>
            }
          />
        ) : null}
      </CardHeader>
      <CardContent>
        {services.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.setup.services.empty}</p>
        ) : (
          <div className="@container overflow-hidden rounded-xl border">
            <Table data-testid="services" className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>{t.setup.services.name}</TableHead>
                  <TableHead>{t.setup.services.duration}</TableHead>
                  <TableHead>{t.setup.services.buffer}</TableHead>
                  {isOwner ? <TableHead>{t.setup.services.priceShort}</TableHead> : null}
                  <TableHead>{t.setup.status}</TableHead>
                  {isOwner ? <TableHead className="text-end">{t.setup.actions}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((s) => (
                  <TableRow key={s.id} className={s.active ? undefined : "opacity-60"}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-3">
                        <ServiceIcon service={s} />
                        {s.name}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">{t.setup.services.minutes(s.durationMinutes)}</TableCell>
                    <TableCell className="tabular-nums">
                      <span className="text-muted-foreground @[52rem]:hidden">{t.setup.services.buffer} : </span>
                      {s.bufferMinutes ? t.setup.services.minutes(s.bufferMinutes) : "—"}
                    </TableCell>
                    {isOwner ? (
                      <TableCell className="tabular-nums">
                        <span className="text-muted-foreground @[52rem]:hidden">{t.setup.services.priceShort} : </span>
                        {s.price === null ? "—" : formatMoney(s.price)}
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <StatusPill
                        className={
                          s.active
                            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                            : "bg-secondary text-muted-foreground"
                        }
                      >
                        {s.active ? t.setup.active : t.setup.archived}
                      </StatusPill>
                    </TableCell>
                    {isOwner ? (
                      <TableCell>
                        <div className="flex flex-wrap gap-1 @max-[52rem]:-ms-2 @[52rem]:justify-end">
                          <ServiceDialog
                            service={s}
                            trigger={
                              <Button variant="ghost" size="sm" aria-label={`${t.setup.edit} ${s.name}`}>
                                <Pencil />
                                {t.setup.edit}
                              </Button>
                            }
                          />
                          <PlanForm action={setServiceActiveAction.bind(null, s.id, !s.active)}>
                            <Button type="submit" variant="ghost" size="sm">
                              {s.active ? t.setup.archive : t.setup.restore}
                            </Button>
                          </PlanForm>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
