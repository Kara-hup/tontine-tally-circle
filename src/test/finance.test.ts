import { describe, expect, it } from "vitest";
import { canManageFinance, csvCell, financeTotals, officerFields, paymentMethods } from "@/lib/finance";

describe("Gestion financière", () => {
  it("les responsables et trésoriers peuvent gérer les versements", () => {
    for (const role of ["responsible", "deputy_responsible", "treasurer", "deputy_treasurer"]) expect(canManageFinance(false, [role])).toBe(true);
  });
  it("les commissaires et leurs adjoints ne peuvent pas modifier les comptes", () => {
    expect(canManageFinance(false, ["auditor"])).toBe(false);
    expect(canManageFinance(false, ["deputy_auditor"])).toBe(false);
    expect(canManageFinance(false, [])).toBe(false);
  });
  it("propose plusieurs modes de versement", () => {
    expect(paymentMethods).toEqual(["Espèces", "Mobile Money", "Virement bancaire", "Chèque", "Autre"]);
  });
  it("prévoit les trois responsables et leurs trois adjoints", () => {
    expect(officerFields.map((field) => field.key)).toEqual(["responsible", "deputy_responsible", "treasurer", "deputy_treasurer", "auditor", "deputy_auditor"]);
  });
  it("ne déduit que les remises réellement payées", () => {
    expect(financeTotals([{ amount: 10000 }, { amount: 5000 }], [{ amount: 4000, status: "paid" }, { amount: 8000, status: "planned" }])).toEqual({ collected: 15000, distributed: 4000, balance: 11000 });
  });
  it("protège le relevé contre les formules de tableur", () => {
    expect(csvCell("=1+1")).toBe('"\'=1+1"');
    expect(csvCell('A"wa')).toBe('"A""wa"');
  });
});