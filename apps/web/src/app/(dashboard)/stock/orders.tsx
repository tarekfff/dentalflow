"use client";

import { useState, useTransition } from "react";
import { Check, MessageCircle, PackageCheck, Truck, X } from "lucide-react";
import type { StockItemDto, StockOrderDto, SupplierDto } from "@dentalflow/validation";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-field";
import { NativeSelect } from "@/components/native-select";
import { useUpgrade } from "@/components/plans/upgrade";
import { quantityOf } from "@/components/stock/level";
import { NumberStepper } from "@/components/stock/number-stepper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/numbers";
import { whatsappLink } from "@/lib/whatsapp-link";
import { t } from "@/i18n/fr";
import { cancelOrderAction, createOrderAction, receiveOrderAction } from "./actions";

const l = t.stock;

/** What to order now, one card per supplier, then what is on its way. */
export function Orders({
  items,
  orders,
  clinic,
  timeZone,
}: {
  items: StockItemDto[];
  orders: StockOrderDto[];
  clinic: string;
  timeZone: string;
}) {
  const waiting = orders.filter((o) => o.status === "ORDERED");
  const closed = orders.filter((o) => o.status !== "ORDERED");
  const suppliers = new Map<string, SupplierDto | null>();
  for (const { supplier, toOrder } of items) if (toOrder > 0) suppliers.set(supplier?.id ?? "", supplier);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="grid gap-4" data-testid="to-order">
        <div className="grid gap-1">
          <h2 className="text-lg font-bold">{l.suggested}</h2>
          <p className="text-muted-foreground text-sm">{l.suggestedHint}</p>
        </div>
        {suppliers.size === 0 ? (
          <Card className="py-0">
            <EmptyState icon={PackageCheck}>{l.nothingToOrder}</EmptyState>
          </Card>
        ) : (
          [...suppliers].map(([id, supplier]) => {
            const own = items.filter((i) => (i.supplier?.id ?? "") === id);
            return (
              <SupplierOrder
                // A new product to order starts the card again; typed numbers of the others stay out of it.
                key={`${id}-${own.filter((i) => i.toOrder > 0).map((i) => i.id)}`}
                supplier={supplier}
                items={own}
                clinic={clinic}
              />
            );
          })
        )}
      </section>

      <div className="grid gap-4 md:gap-5">
        <Card data-testid="orders-waiting">
          <CardHeader>
            <CardTitle>{l.ordered}</CardTitle>
            {waiting.length === 0 ? <CardDescription>{t.stats.none}</CardDescription> : null}
          </CardHeader>
          {waiting.length > 0 ? (
            <CardContent className="grid gap-5">
              {waiting.map((order) => (
                <WaitingOrder key={order.id} order={order} timeZone={timeZone} />
              ))}
            </CardContent>
          ) : null}
        </Card>
        {closed.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>{l.closed}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y text-sm">
                {closed.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 py-2.5">
                    {o.status === "RECEIVED" ? (
                      <Check aria-hidden className="text-primary size-4 shrink-0" />
                    ) : (
                      <X aria-hidden className="text-muted-foreground size-4 shrink-0" />
                    )}
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-medium">{o.supplier?.name ?? l.noSupplier}</span>
                      <span className="text-muted-foreground text-xs">
                        {l.closedLine(o.lines.length, formatDate(o.closedAt ?? o.createdAt, timeZone))}
                      </span>
                    </span>
                    <span className="text-muted-foreground text-xs">{l.orderStatuses[o.status]}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

/** The order for one supplier, ready to check and send. */
function SupplierOrder({
  supplier,
  items,
  clinic,
}: {
  supplier: SupplierDto | null;
  items: StockItemDto[];
  clinic: string;
}) {
  const upgrade = useUpgrade();
  const [packs, setPacks] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(items.filter((i) => i.toOrder > 0).map((i) => [i.id, i.toOrder])),
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const lines = items.filter((i) => i.id in packs);
  const others = items.filter((i) => !(i.id in packs));
  const ordered = lines.filter((i) => (packs[i.id] ?? 0) > 0);
  const cost = ordered.reduce((sum, i) => sum + (i.packPrice ?? 0) * (packs[i.id] ?? 0), 0);
  const message = l.orderText(
    clinic,
    ordered.map((i) => l.orderLine(packs[i.id]!, i.name, i.packSize, i.unit)),
  );

  const save = () =>
    startTransition(async () => {
      const result = await createOrderAction({
        supplierId: supplier?.id,
        lines: ordered.map((i) => ({ itemId: i.id, packs: packs[i.id] })),
      });
      setError(result.error);
    });

  return (
    <Card data-supplier={supplier?.name ?? ""} className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <Truck aria-hidden className="text-primary size-4.5" />
          {supplier?.name ?? l.noSupplier}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <FormError message={error} />
        <ul className="divide-y border-y text-sm">
          {lines.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <span className="grid min-w-0 flex-1 basis-40 gap-0.5">
                <span className="font-medium">{i.name}</span>
                <span className="text-muted-foreground text-xs">
                  {l.left(quantityOf(i.quantity, i.unit))}{" "}
                  {i.packSize > 1 ? `${l.packOf(quantityOf(i.packSize, i.unit))}.` : null}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <NumberStepper
                  aria-label={l.packsOf(i.name)}
                  value={packs[i.id] ?? null}
                  onChange={(value) => setPacks((c) => ({ ...c, [i.id]: value }))}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={l.leaveOut(i.name)}
                  onClick={() =>
                    setPacks((c) => {
                      const next = { ...c };
                      delete next[i.id];
                      return next;
                    })
                  }
                >
                  <X />
                </Button>
              </span>
            </li>
          ))}
          {others.length > 0 ? (
            <li className="py-3">
              <NativeSelect
                aria-label={l.addLine}
                size="sm"
                className="max-w-64"
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (id) setPacks((c) => ({ ...c, [id]: 1 }));
                }}
              >
                <option value="">+ {l.addLine}</option>
                {others.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </NativeSelect>
            </li>
          ) : null}
        </ul>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          {supplier?.phone && ordered.length > 0 ? (
            <Button asChild className={pending ? "pointer-events-none opacity-50" : undefined}>
              <a
                href={whatsappLink(supplier.phone, message)}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  if (upgrade.blocked()) e.preventDefault();
                  else save();
                }}
              >
                <MessageCircle />
                {l.sendWhatsapp}
              </a>
            </Button>
          ) : null}
          <Button
            variant={supplier?.phone ? "outline" : "default"}
            disabled={pending || ordered.length === 0}
            onClick={() => !upgrade.blocked() && save()}
          >
            {l.markOrdered}
          </Button>
          {cost > 0 ? <span className="ms-auto text-sm font-semibold tabular-nums">{l.estimate(formatMoney(cost))}</span> : null}
        </div>
        {supplier?.phone ? <p className="text-muted-foreground text-xs">{l.sendNote}</p> : null}
      </CardContent>
    </Card>
  );
}

function WaitingOrder({ order, timeZone }: { order: StockOrderDto; timeZone: string }) {
  const upgrade = useUpgrade();
  const [receiving, setReceiving] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-3 text-sm not-first:border-t not-first:pt-5">
      <div className="grid gap-0.5">
        <span className="font-semibold">{order.supplier?.name ?? l.noSupplier}</span>
        <span className="text-muted-foreground text-xs">
          {l.orderedOn(formatDate(order.createdAt, timeZone), order.createdBy)}
        </span>
      </div>
      <FormError message={error} />
      <ul className="grid gap-1">
        {order.lines.map((line) => (
          <li key={line.id}>{l.orderLine(line.packs, line.name, line.packSize, line.unit)}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => !upgrade.blocked() && setReceiving(true)}>
          <PackageCheck />
          {l.received}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => startTransition(async () => setError((await cancelOrderAction(order.id)).error))}
        >
          {l.cancelOrder}
        </Button>
      </div>
      {receiving ? <ReceiveDialog order={order} onClose={() => setReceiving(false)} /> : null}
    </div>
  );
}

function ReceiveDialog({ order, onClose }: { order: StockOrderDto; onClose: () => void }) {
  const [lines, setLines] = useState(() =>
    order.lines.map((line) => ({ ...line, came: line.packs as number | null, expiresOn: "", lotNumber: "" })),
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = (id: string, change: Partial<(typeof lines)[number]>) =>
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...change } : line)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await receiveOrderAction(order.id, {
                lines: lines.map(({ id, came, expiresOn, lotNumber }) => ({
                  lineId: id,
                  packs: came ?? 0,
                  expiresOn,
                  lotNumber,
                })),
              });
              if (result.ok) onClose();
              else setError(result.error);
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{l.receiveTitle}</DialogTitle>
            <DialogDescription>{l.receiveSubtitle}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <ul className="grid gap-4 text-sm">
            {lines.map((line) => (
              <li key={line.id} className="grid gap-3 rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="grid">
                    <span className="font-medium">{line.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {l.asked(line.packs)}. {l.makes(quantityOf((line.came ?? 0) * line.packSize, line.unit))}
                    </span>
                  </span>
                  <NumberStepper
                    aria-label={l.receivePacks(line.name)}
                    value={line.came}
                    onChange={(came) => set(line.id, { came })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1.5 text-xs font-medium">
                    {l.columns.expiry}
                    <Input
                      type="date"
                      value={line.expiresOn}
                      onChange={(e) => set(line.id, { expiresOn: e.target.value })}
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-medium">
                    {l.lotShort}
                    <Input
                      autoComplete="off"
                      maxLength={60}
                      value={line.lotNumber}
                      onChange={(e) => set(line.id, { lotNumber: e.target.value })}
                    />
                  </label>
                </div>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t.setup.cancel}
            </Button>
            <Button type="submit" disabled={pending || !lines.some((x) => (x.came ?? 0) > 0)}>
              {l.receiveSave}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
