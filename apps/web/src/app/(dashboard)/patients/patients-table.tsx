"use client";

import Link from "next/link";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { formatPhone, type PatientDto } from "@dentalflow/validation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PersonAvatar } from "@/components/person-avatar";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

// Search, sorting and pagination run on the server, so no extra features.
const features = tableFeatures({});
const column = createColumnHelper<typeof features, PatientDto>();
const columns = column.columns([
  column.display({
    id: "name",
    header: t.patients.name,
    cell: ({ row }) => (
      <span className="flex items-center gap-3">
        <PersonAvatar name={`${row.original.firstName} ${row.original.lastName}`} />
        {/* The link covers the whole row. */}
        <Link
          href={`/patients/${row.original.id}`}
          className="focus-visible:after:ring-ring/50 font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-inset"
        >
          {row.original.lastName.toUpperCase()} {row.original.firstName}
        </Link>
      </span>
    ),
  }),
  column.accessor("phone", {
    header: t.patients.phone,
    cell: ({ getValue }) => <span className="tabular-nums">{formatPhone(getValue())}</span>,
  }),
  column.accessor("email", {
    header: t.patients.email,
    cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() ?? "—"}</span>,
  }),
  column.accessor("preferredChannel", {
    header: t.patients.preferredChannel,
    cell: ({ getValue }) => t.patients.channels[getValue()],
  }),
  column.accessor("dateOfBirth", {
    header: t.patients.dateOfBirth,
    cell: ({ getValue }) => {
      const dob = getValue();
      return dob ? new Date(`${dob}T00:00:00Z`).toLocaleDateString("fr-DZ", { timeZone: "UTC" }) : "—";
    },
  }),
]);

const HIDDEN_ON_PHONES = ["email", "preferredChannel", "dateOfBirth"];

/** Renders one page of patients from the server. */
export function PatientsTable({ patients }: { patients: PatientDto[] }) {
  const table = useTable({
    features,
    columns,
    data: patients,
    getRowId: (row) => row.id,
  });

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table data-testid="patients">
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id} className={cn(HIDDEN_ON_PHONES.includes(header.id) && "max-md:hidden")}>
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} className="relative">
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id} className={cn(HIDDEN_ON_PHONES.includes(cell.column.id) && "max-md:hidden")}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
