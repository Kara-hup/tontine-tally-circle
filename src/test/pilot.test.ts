import { describe, expect, it } from "vitest";
import { pilotClosureDue, pilotDaysElapsed, pilotDaysRemaining, pilotEndDate } from "@/lib/pilot";

describe("Pilote de 90 jours", () => {
  it("fixe la fin à exactement 90 jours après le début", () => {
    expect(pilotEndDate("2026-01-01")).toBe("2026-04-01");
  });

  it("conserve 90 jours au démarrage et zéro à l’échéance", () => {
    expect(pilotDaysRemaining("2026-01-01", new Date("2026-01-01T12:00:00Z"))).toBe(90);
    expect(pilotDaysElapsed("2026-01-01", new Date("2026-04-01T12:00:00Z"))).toBe(90);
    expect(pilotDaysRemaining("2026-01-01", new Date("2026-04-01T12:00:00Z"))).toBe(0);
  });

  it("demande une clôture à 90 jours sans clôturer automatiquement", () => {
    expect(pilotClosureDue("2026-01-01", "actif", new Date("2026-04-01T12:00:00Z"))).toBe(true);
    expect(pilotClosureDue("2026-01-01", "termine", new Date("2026-04-01T12:00:00Z"))).toBe(false);
    expect(pilotClosureDue(null, "preparation", new Date("2026-04-01T12:00:00Z"))).toBe(false);
  });
});
