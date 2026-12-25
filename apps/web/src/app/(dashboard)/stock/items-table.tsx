"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarX2, Minus, MoreHorizontal, Plus, Truck } from "lucide-react";
import { STOCK_CATEGORIES, type StockItemDto, type SupplierDto } from "@dentalflow/validation";
import { GroupTitle } from "@/components/follow-ups/parts";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { LevelBadge, quantityOf, StockBar } from "@/components/stock/level";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDay } from "@/lib/dates";
import { formatNumber } from "@/lib/numbers";
import { t } from "@/i18n/fr";
import { saveItemAction } from "./actions";
import { ItemDialog } from "./item-dialog";
import { MoveDialog, type StockMove } from "./move-dialog";

const l = t.stock;

/** The shelf, by family: what is left, how long it lasts, and one tap to change it. */
export function ItemsTable({
  items,
  suppliers,
  owner,
}: {
  items: StockItemDto[];
  suppliers: SupplierDto[];
  owner: boolean;
}) {
  const upgrade = useUpgrade();
  const [move, setMove] = useState<StockMove | null>(null);
  const [editing, setEditing] = useState<StockItemDto | null>(null);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  const open = (next: StockMove) => !upgrade.blocked() && setMove(next);
  const groups = STOCK_CATEGORIES.map((category) => ({
    category,
    items: items.filter((i) => i.category === category),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      {error ? (
        <div className="border-b p-3">
          <FormError message={error} />
        </div>
      ) : null}
      <div className="@container">
        <Table className="table-stack" data-testid="stock-items">
          <TableHeader>
            <TableRow>
              <TableHead className="px-4">{l.columns.product}</TableHead>
              <TableHead className="w-52 px-4 @[72rem]:w-64">{l.columns.level}</TableHead>
              <TableHead className="px-4">{l.columns.lasts}</TableHead>
              <TableHead className="px-4">{l.columns.expiry}</TableHead>
              <TableHead className="px-4">
                <span className="sr-only">{l.columns.actions}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          {groups.map((group) => (
            <TableBody key={group.category} className="border-t first-of-type:border-t-0">
              <TableRow className="bg-muted hover:bg-muted">
                <TableCell colSpan={5} className="px-4 py-2">
                  <GroupTitle count={group.items.length}>{l.categories[group.category]}</GroupTitle>
                </TableCell>
              </TableRow>
              {group.items.map((item) => (
                <TableRow key={item.id} data-product={item.name}>
                  <TableCell className="min-w-44 px-4 whitespace-normal">
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid gap-0.5">
                        <Link href={`/stock/${item.id}`} className="font-medium hover:underline">
                          {item.name}
                        </Link>
                        <span className="text-muted-foreground text-xs">
                          {[
                            item.packSize > 1 ? l.packOf(quantityOf(item.packSize, item.unit)) : null,
                            item.supplier?.name,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="@[52rem]:hidden">
                        <LevelBadge level={item.level} />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    <div className="grid gap-1.5">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold tabular-nums">{quantityOf(item.quantity, item.unit)}</span>
                        {item.minQuantity > 0 ? (
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {l.alertAt(formatNumber(item.minQuantity))}
                          </span>
                        ) : null}
                      </span>
                      <StockBar item={item} />
                      {item.onOrder > 0 ? (
                        <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                          <Truck aria-hidden className="size-3.5" />
                          {l.onOrder(formatNumber(item.onOrder))}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    <div className="grid gap-1.5">
                      <span className="@max-[52rem]:hidden">
                        <LevelBadge level={item.level} />
                      </span>
                      {item.daysLeft !== null && item.quantity > 0 ? (
                        <span className="text-muted-foreground text-xs">
                          <span className="@[52rem]:hidden">{l.columns.lasts} </span>
                          {l.daysLeft(item.daysLeft)}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    <Expiry item={item} />
                  </TableCell>
                  <TableCell className="px-4">
                    <div className="flex gap-1.5 @max-[52rem]:mt-1.5 @[52rem]:justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={l.useOne(item.name)}
                        disabled={item.quantity === 0}
                        onClick={() => open({ item, kind: "USED" })}
                      >
                        <Minus />
                        {l.use}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={l.receiveOne(item.name)}
                        onClick={() => open({ item, kind: "RECEIVED" })}
                      >
                        <Plus />
                        {l.receive}
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={l.more(item.name)}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/stock/${item.id}`}>{l.see}</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => !upgrade.blocked() && setEditing(item)}>
                            {t.setup.edit}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => open({ item, kind: "COUNTED" })}>{l.fix}</DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={item.quantity === 0}
                            onSelect={() => open({ item, kind: "LOST" })}
                          >
                            {l.lose}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() =>
                              startTransition(async () =>
                                setError((await saveItemAction(item.id, { archived: !item.archived })).error),
                              )
                            }
                          >
                            {item.archived ? l.restore : l.archive}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          ))}
        </Table>
      </div>
      {move ? <MoveDialog move={move} onClose={() => setMove(null)} /> : null}
      {editing ? (
        <ItemDialog
          item={editing}
          suppliers={suppliers}
          owner={owner}
          open
          onOpenChange={(next) => !next && setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** Only what needs attention: units past their date, then the next date. */
function Expiry({ item }: { item: StockItemDto }) {
  if (item.expired === 0 && !item.expiresSoonOn) return null;
  return (
    <span className="grid gap-1 text-xs font-medium">
      {item.expired > 0 ? (
        <Link href={`/stock/${item.id}`} className="text-destructive flex items-center gap-1.5 hover:underline">
          <CalendarX2 aria-hidden className="size-3.5" />
          {l.expiredUnits(formatNumber(item.expired))}
        </Link>
      ) : null}
      {item.expiresSoonOn ? (
        <span className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
          <CalendarX2 aria-hidden className="size-3.5" />
          {l.expiresOn(formatDay(item.expiresSoonOn))}
        </span>
      ) : null}
    </span>
  );
}
