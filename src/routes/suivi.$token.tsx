import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/messages";

type PublicTontine = {
  name: string; amount: number; frequency: string; currency: string;
  closing_date: string | null; collected: number; distributed: number;
  members: { id: string; name: string; total: number }[];
  contributions: { id: string; member: string; amount: number; paid_at: string; payment_method: string }[];
  payouts: { id: string; member: string; amount: number; scheduled_date: string; status: string; paid_at: string | null }[];
};

export const Route = createFileRoute("/suivi/$token")({
  head: () => ({
    meta: [
      { title: "Suivi en direct — Cotiz" },
      { name: "description", content: "Suivez les cotisations de la tontine en direct." },
      { property: "og:title", content: "Suivi en direct de la tontine" },
      { property: "og:description", content: "Toutes les cotisations, mises à jour en direct." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Suivi,
});

function Suivi() {
  const { token } = Route.useParams();
  const { data, isLoading, dataUpdatedAt } = useQuery({
    queryKey: ["suivi", token],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_tontine", { _token: token });
      if (error) throw error;
      return data as unknown as PublicTontine | null;
    },
  });

  if (isLoading) return <div className="min-h-screen" />;
  if (!data) return <main className="mx-auto max-w-md p-6"><p>Ce lien de suivi n'existe pas.</p></main>;
   const total = Number(data.collected) - Number(data.distributed);

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-6">
      <p className="flex items-center gap-2 text-sm font-medium text-primary">
        <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-primary" /></span>
        En direct · mis à jour à {new Date(dataUpdatedAt).toLocaleTimeString("fr-FR")}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold">{data.name}</h1>
      <p className="text-muted-foreground">{formatMoney(Number(data.amount), data.currency)} par membre · {data.frequency}</p>
      {data.closing_date && <p className="mt-1 text-sm text-muted-foreground">Clôture : {new Date(`${data.closing_date}T12:00:00`).toLocaleDateString("fr-FR")}</p>}
      <section className="mt-5 rounded-2xl bg-primary p-5 text-primary-foreground">
        <p className="text-sm opacity-80">Solde disponible</p>
        <p className="font-display text-4xl font-semibold">{formatMoney(total, data.currency)}</p>
        <p className="mt-2 text-sm opacity-80">Collecté : {formatMoney(Number(data.collected), data.currency)} · Remis : {formatMoney(Number(data.distributed), data.currency)}</p>
      </section>
      <h2 className="mt-6 font-display text-xl font-semibold">Par membre</h2>
      <ul className="mt-3 divide-y rounded-xl border bg-card">
        {data.members.map((m) => (
          <li key={m.id} className="flex justify-between px-4 py-3"><span className="truncate">{m.name}</span><b className="shrink-0 text-primary">{formatMoney(Number(m.total), data.currency)}</b></li>
        ))}
      </ul>
      <h2 className="mt-6 font-display text-xl font-semibold">Calendrier des bénéficiaires</h2>
      <ul className="mt-3 divide-y border-y">{data.payouts.map((p) => <li key={p.id} className="py-3"><div className="flex justify-between gap-3"><b className="min-w-0 break-words">{p.member}</b><span className="shrink-0 text-sm font-semibold text-primary">{formatMoney(Number(p.amount), data.currency)}</span></div><p className="mt-1 text-sm text-muted-foreground">Prévu le {new Date(`${p.scheduled_date}T12:00:00`).toLocaleDateString("fr-FR")} · {p.status === "paid" ? `Remis${p.paid_at ? ` le ${new Date(p.paid_at).toLocaleDateString("fr-FR")}` : ""}` : "À recevoir"}</p></li>)}</ul>
      {data.payouts.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Aucune remise planifiée.</p>}
      <h2 className="mt-6 font-display text-xl font-semibold">Dernières cotisations</h2>
      <ul className="mt-3 space-y-2">
        {data.contributions.map((c) => (
          <li key={c.id} className="flex justify-between rounded-lg border bg-card px-4 py-2.5 text-sm">
            <span className="truncate"><b>{c.member}</b> · {new Date(c.paid_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
            <span className="shrink-0 font-semibold">{formatMoney(Number(c.amount), data.currency)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
