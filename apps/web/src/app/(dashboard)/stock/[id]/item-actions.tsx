"use client";

import { useState } from "react";
import { Minus, Pencil, Plus, Scale } from "lucide-react";
import type { StockItemDto, StockLotDto, SupplierDto } from "@dentalflow/validation";
import { useUpgrade } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/fr";
import { ItemDialog } from "../item-dialog";
import { MoveDialog, type StockMove } from "../move-dialog";

const l = t.stock;

export function ItemActions({
  item,
  suppliers,
  owner,
}: {
  item: StockItemDto;
  suppliers: SupplierDto[];
  owner: boolean;
}) {
  const upgrade = useUpgrade();
  const [move, setMove] = useState<StockMove | null>(null);
  const open = (kind: StockMove["kind"]) => !upgrade.blocked() && setMove({ item, kind });
  return (
    <div className="flex flex-wrap gap-2">
      <Button disabled={item.quantity === 0} onClick={() => open("USED")}>
        <Minus />
        {l.use}
      </Button>
      <Button variant="outline" onClick={() => open("RECEIVED")}>
        <Plus />
        {l.receive}
      </Button>
      <Button variant="outline" onClick={() => open("COUNTED")}>
        <Scale />
        {l.fix}
      </Button>
      <ItemDialog
        item={item}
        suppliers={suppliers}
        owner={owner}
        trigger={
          <Button variant="ghost">
            <Pencil />
            {t.setup.edit}
          </Button>
        }
      />
      {move ? <MoveDialog move={move} onClose={() => setMove(null)} /> : null}
    </div>
  );
}

export function ThrowAwayButton({ item, lot }: { item: StockItemDto; lot: StockLotDto }) {
  const upgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => !upgrade.blocked() && setOpen(true)}>
        {l.throwAway}
      </Button>
      {open ? <MoveDialog move={{ item, kind: "LOST", lot }} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
