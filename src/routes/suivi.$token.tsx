import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/messages";

type PublicTontine = {
  name: string; amount: number; frequency: string; currency: string;
  members: { id: string; name: string; total: number }[];
  contributions: { id: string; member: string; amount: number; paid_at: string }[];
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
  const total = data.contributions.reduce((s, c) => s + Number(c.amount), 0);

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-6">
      <p className="flex items-center gap-2 text-sm font-medium text-primary">
        <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-primary" /></span>
        En direct · mis à jour à {new Date(dataUpdatedAt).toLocaleTimeString("fr-FR")}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold">{data.name}</h1>
      <p className="text-muted-foreground">{formatMoney(Number(data.amount), data.currency)} par membre · {data.frequency}</p>
      <section className="mt-5 rounded-2xl bg-primary p-5 text-primary-foreground">
        <p className="text-sm opacity-80">Caisse totale</p>
        <p className="font-display text-4xl font-semibold">{formatMoney(total, data.currency)}</p>
      </section>
      <h2 className="mt-6 font-display text-xl font-semibold">Par membre</h2>
      <ul className="mt-3 divide-y rounded-xl border bg-card">
        {data.members.map((m) => (
          <li key={m.id} className="flex justify-between px-4 py-3"><span className="truncate">{m.name}</span><b className="shrink-0 text-primary">{formatMoney(Number(m.total), data.currency)}</b></li>
        ))}
      </ul>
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
