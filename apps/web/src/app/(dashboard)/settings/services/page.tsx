import { Suspense } from "react";
import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import type { ServiceDto } from "@dentalflow/validation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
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
          <CardDescription>
            {isOwner ? t.setup.services.subtitle : t.setup.ownerOnly}
          </CardDescription>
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
          <Table data-testid="services">
            <TableHeader>
              <TableRow>
                <TableHead>{t.setup.services.name}</TableHead>
                <TableHead>{t.setup.services.duration}</TableHead>
                <TableHead>{t.setup.services.buffer}</TableHead>
                <TableHead>{t.setup.status}</TableHead>
                {isOwner ? <TableHead className="text-right">{t.setup.actions}</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map((s) => (
                <TableRow key={s.id} className={s.active ? undefined : "opacity-60"}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="tabular-nums">{t.setup.services.minutes(s.durationMinutes)}</TableCell>
                  <TableCell className="tabular-nums">
                    {s.bufferMinutes ? t.setup.services.minutes(s.bufferMinutes) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.active ? "secondary" : "outline"}>
                      {s.active ? t.setup.active : t.setup.archived}
                    </Badge>
                  </TableCell>
                  {isOwner ? (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <ServiceDialog
                          service={s}
                          trigger={
                            <Button variant="ghost" size="sm" aria-label={`${t.setup.edit} ${s.name}`}>
                              <Pencil />
                              {t.setup.edit}
                            </Button>
                          }
                        />
                        <form action={setServiceActiveAction.bind(null, s.id, !s.active)}>
                          <Button type="submit" variant="ghost" size="sm">
                            {s.active ? t.setup.archive : t.setup.restore}
                          </Button>
                        </form>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
