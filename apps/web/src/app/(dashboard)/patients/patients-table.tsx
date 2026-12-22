"use client";

import Link from "next/link";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { formatPhone, type PatientDto } from "@dentalflow/validation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { t } from "@/i18n/fr";

// Search, sorting and pagination run on the server, so no extra features.
const features = tableFeatures({});
const column = createColumnHelper<typeof features, PatientDto>();
const columns = column.columns([
  column.display({
    id: "name",
    header: t.patients.name,
    cell: ({ row }) => (
      <Link href={`/patients/${row.original.id}`} className="font-medium hover:underline">
        {row.original.lastName.toUpperCase()} {row.original.firstName}
      </Link>
    ),
  }),
  column.accessor("phone", {
    header: t.patients.phone,
    cell: ({ getValue }) => <span className="tabular-nums">{formatPhone(getValue())}</span>,
  }),
  column.accessor("email", {
    header: t.patients.email,
    cell: ({ getValue }) => getValue() ?? "—",
  }),
  column.accessor("preferredChannel", {
    header: t.patients.preferredChannel,
    cell: ({ getValue }) => t.patients.channels[getValue()],
  }),
  column.accessor("dateOfBirth", {
    header: t.patients.dateOfBirth,
    cell: ({ getValue }) => {
      const dob = getValue();
      return dob
        ? new Date(`${dob}T00:00:00Z`).toLocaleDateString("fr-DZ", { timeZone: "UTC" })
        : "—";
    },
  }),
]);

/** Renders one page of patients from the server. */
export function PatientsTable({ patients }: { patients: PatientDto[] }) {
  const table = useTable({
    features,
    columns,
    data: patients,
    getRowId: (row) => row.id,
  });

  return (
    <Table data-testid="patients">
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => (
              <TableHead key={header.id}>
                {header.isPlaceholder ? null : <table.FlexRender header={header} />}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getAllCells().map((cell) => (
              <TableCell key={cell.id}>
                <table.FlexRender cell={cell} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
