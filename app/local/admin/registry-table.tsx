import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "../../../shared/ui/table";
import type { ReactNode } from "react";

type Row = { id: string; cells: ReactNode[] };

export function RegistryTable({ name, columns, rows }: { name: string; columns: string[]; rows: Row[] }) {
  if (!rows.length) return <p className="panel">Записи по заданным условиям отсутствуют.</p>;
  return (
    <div className="admin-table" tabIndex={0} role="region" aria-label={name}>
      <Table>
        <TableHeader><TableRow>{columns.map((label) => <TableHead key={label} scope="col">{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map(({ id, cells }) => (
          <TableRow key={id}>{cells.map((cell, index) => index === 0
            ? <TableHead key={columns[index]} scope="row">{cell}</TableHead>
            : <TableCell key={columns[index]}>{cell}</TableCell>)}</TableRow>
        ))}</TableBody>
      </Table>
    </div>
  );
}

export function queryText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
