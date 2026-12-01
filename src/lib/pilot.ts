export const PILOT_DURATION_DAYS = 90;

export type PilotStatus = "preparation" | "actif" | "termine";

export const pilotStatusLabels: Record<PilotStatus, string> = {
  preparation: "En préparation",
  actif: "Actif",
  termine: "Terminé",
};

function utcDay(value: string | Date) {
  if (value instanceof Date) {
    return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error("Date invalide");
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function pilotEndDate(startedAt: string) {
  const end = new Date(utcDay(startedAt) + PILOT_DURATION_DAYS * 86_400_000);
  return end.toISOString().slice(0, 10);
}

export function pilotDaysElapsed(startedAt: string, now = new Date()) {
  return Math.max(0, Math.floor((utcDay(now) - utcDay(startedAt)) / 86_400_000));
}

export function pilotDaysRemaining(startedAt: string, now = new Date()) {
  return Math.max(0, PILOT_DURATION_DAYS - pilotDaysElapsed(startedAt, now));
}

export function pilotClosureDue(startedAt: string | null, status: PilotStatus, now = new Date()) {
  return status !== "termine" && !!startedAt && pilotDaysElapsed(startedAt, now) >= PILOT_DURATION_DAYS;
}

export function formatPilotDate(value: string | null) {
  if (!value) return "—";
  return new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("fr-FR");
}
