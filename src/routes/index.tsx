import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, LogOut, Users, ChevronRight, NotebookPen, Radio, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/messages";
import { financeTotals } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cotiz — La tontine sans cahier" },
      { name: "description", content: "Notez chaque cotisation sur votre téléphone, prévenez les membres et suivez la caisse en direct." },
      { property: "og:title", content: "Cotiz — La tontine sans cahier" },
      { property: "og:description", content: "Cotisations notées sur le téléphone, messages aux membres, suivi en direct." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!user) return;
    const destination = sessionStorage.getItem("cotiz-invitation");
    if (destination && /^\/invitation\/[0-9a-f-]{36}$/i.test(destination)) {
      sessionStorage.removeItem("cotiz-invitation");
      window.location.assign(destination);
    }
  }, [user]);
  if (loading) return <div className="min-h-screen" />;
  return user ? <Dashboard /> : <Landing />;
}

function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-10">
      <p className="font-display text-2xl font-semibold text-primary">Cotiz</p>
      <h1 className="mt-10 font-display text-4xl font-semibold leading-tight">
        Fini le cahier.<br />Votre tontine tient dans la poche.
      </h1>
      <p className="mt-4 text-muted-foreground">
        Notez chaque cotisation en quelques secondes, prévenez tous les membres par SMS ou WhatsApp, et laissez chacun suivre la caisse en direct.
      </p>
      <ul className="mt-8 space-y-4">
        {[
          { i: NotebookPen, t: "Chaque cotisation notée et datée" },
          { i: MessageCircle, t: "Un message prêt pour tous les membres" },
          { i: Radio, t: "Un lien de suivi en direct à partager" },
        ].map(({ i: Icon, t }) => (
          <li key={t} className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-5" /></span>
            <span className="font-medium">{t}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-10">
        <Button asChild size="lg" className="w-full"><Link to="/auth">Commencer</Link></Button>
      </div>
    </main>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("mensuelle");
  const [closingDate, setClosingDate] = useState("");

  const { data: tontines = [] } = useQuery({
    queryKey: ["tontines"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tontines")
        .select("id, name, amount, currency, frequency, closing_date, members(count), contributions(amount), payouts(amount,status)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tontines").insert({ name, amount: Number(amount) || 0, frequency, closing_date: closingDate || null });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tontines"] });
      setOpen(false); setName(""); setAmount(""); setClosingDate("");
      toast.success("Tontine créée");
    },
    onError: () => toast.error("Impossible de créer la tontine"),
  });

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-6">
      <header className="flex items-center justify-between">
        <p className="font-display text-2xl font-semibold text-primary">Cotiz</p>
        <Button variant="ghost" size="icon" aria-label="Se déconnecter" onClick={() => supabase.auth.signOut()}><LogOut /></Button>
      </header>
      <h1 className="mt-6 font-display text-3xl font-semibold">Mes tontines</h1>

      <div className="mt-6 space-y-3">
        {tontines.map((t) => {
          const total = financeTotals(t.contributions ?? [], t.payouts ?? []).balance;
          const count = t.members?.[0]?.count ?? 0;
          return (
            <Link key={t.id} to="/tontine/$id" params={{ id: t.id }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
              <div className="min-w-0">
                <p className="truncate font-semibold">{t.name}</p>
                <p className="text-sm text-muted-foreground"><Users className="mr-1 inline size-3.5" />{count} membres · {formatMoney(Number(t.amount), t.currency)} / {t.frequency}</p>
                <p className="mt-1 font-display text-lg text-primary">{formatMoney(total, t.currency)}</p>
                {t.closing_date && <p className="mt-1 text-xs text-muted-foreground">Clôture : {new Date(`${t.closing_date}T12:00:00`).toLocaleDateString("fr-FR")}</p>}
              </div>
              <ChevronRight className="text-muted-foreground" />
            </Link>
          );
        })}
        {tontines.length === 0 && !open && (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">Aucune tontine pour l'instant. Créez la première.</p>
        )}
      </div>

      {open ? (
        <form className="mt-6 space-y-4 rounded-xl border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}>
          <div className="space-y-1.5"><Label htmlFor="tn">Nom de la tontine</Label><Input id="tn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tontine des amies" required /></div>
          <div className="space-y-1.5"><Label htmlFor="ta">Cotisation par membre (FCFA)</Label><Input id="ta" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="10000" /></div>
          <div className="space-y-1.5"><Label htmlFor="tf">Fréquence</Label>
            <select id="tf" value={frequency} onChange={(e) => setFrequency(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="hebdomadaire">Hebdomadaire</option><option value="mensuelle">Mensuelle</option><option value="quotidienne">Quotidienne</option>
            </select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="tclosing">Date de clôture (facultatif)</Label><Input id="tclosing" type="date" value={closingDate} onChange={(e) => setClosingDate(e.target.value)} /></div>
          <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Annuler</Button><Button className="flex-1" disabled={create.isPending}>Créer</Button></div>
        </form>
      ) : (
        <Button size="lg" className="mt-6 w-full" onClick={() => setOpen(true)}><Plus /> Nouvelle tontine</Button>
      )}
    </main>
  );
}
