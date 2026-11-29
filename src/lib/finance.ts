export const paymentMethods = ["Espèces", "Mobile Money", "Virement bancaire", "Chèque", "Autre"] as const;
export const officerFields = [
  { key: "responsible", label: "Responsable" },
  { key: "deputy_responsible", label: "Adjoint du responsable" },
  { key: "treasurer", label: "Trésorier" },
  { key: "deputy_treasurer", label: "Adjoint du trésorier" },
  { key: "auditor", label: "Commissaire aux comptes" },
  { key: "deputy_auditor", label: "Adjoint du commissaire aux comptes" },
] as const;

export function canManageFinance(isOwner: boolean, roles: string[]) {
  return isOwner || roles.some((role) => ["responsible", "deputy_responsible", "treasurer", "deputy_treasurer"].includes(role));
}

export function financeTotals(contributions: { amount: number }[], payouts: { amount: number; status: string }[]) {
  const collected = contributions.reduce((sum, row) => sum + Number(row.amount), 0);
  const distributed = payouts.filter((row) => row.status === "paid").reduce((sum, row) => sum + Number(row.amount), 0);
  return { collected, distributed, balance: collected - distributed };
}

export function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadCsv(filename: string, rows: unknown[][]) {
  const blob = new Blob(["\uFEFF", rows.map((row) => row.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename; link.click();
  URL.revokeObjectURL(url);
}