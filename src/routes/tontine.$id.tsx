import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, UserPlus, Share2, MessageSquare, Check, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { contributionMessage, formatMoney, smsLink, whatsappLink } from "@/lib/messages";

export const Route = createFileRoute("/tontine/$id")({
  head: () => ({
    meta: [
      { title: "Ma tontine — Cotiz" },
      { name: "description", content: "Membres, cotisations et messages de votre tontine." },
      { property: "og:title", content: "Ma tontine — Cotiz" },
      { property: "og:description", content: "Membres, cotisations et messages de votre tontine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TontinePage,
});

type Notice = { text: string };

function TontinePage() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["tontine", id],
    enabled: !!user,
    queryFn: async () => {
      const [t, m, c] = await Promise.all([
        supabase.from("tontines").select("*").eq("id", id).maybeSingle(),
        supabase.from("members").select("*").eq("tontine_id", id).order("name"),
        supabase.from("contributions").select("id, amount, paid_at, member_id").eq("tontine_id", id).order("paid_at", { ascending: false }),
      ]);
      if (t.error || m.error || c.error) throw t.error ?? m.error ?? c.error;
      return { tontine: t.data, members: m.data, contributions: c.data };
    },
  });

  const addMember = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("members").insert({ tontine_id: id, name: memberName.trim(), phone: memberPhone.trim() });
      if (error) throw error;
    },
    onSuccess: () => { setMemberName(""); setMemberPhone(""); qc.invalidateQueries({ queryKey: ["tontine", id] }); qc.invalidateQueries({ queryKey: ["tontines"] }); toast.success("Membre ajouté"); },
    onError: () => toast.error("Impossible d'ajouter le membre"),
  });

  const removeMember = useMutation({
    mutationFn: async (mid: string) => {
      const { error } = await supabase.from("members").delete().eq("id", mid);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tontine", id] }); qc.invalidateQueries({ queryKey: ["tontines"] }); },
  });

  const record = useMutation({
    mutationFn: async () => {
      const value = Number(amount || data?.tontine?.amount || 0);
      const { error } = await supabase.from("contributions").insert({ tontine_id: id, member_id: memberId, amount: value });
      if (error) throw error;
      return value;
    },
    onSuccess: (value) => {
      const t = data?.tontine;
      const m = data?.members.find((x) => x.id === memberId);
      if (t && m) {
        const total = (data?.contributions ?? []).reduce((s, c) => s + Number(c.amount), 0) + value;
        setNotice({ text: contributionMessage({ tontine: t.name, member: m.name, amount: value, currency: t.currency, total, link: `${window.location.origin}/suivi/${t.share_token}` }) });
      }
      setAmount(""); setMemberId("");
      qc.invalidateQueries({ queryKey: ["tontine", id] }); qc.invalidateQueries({ queryKey: ["tontines"] });
      toast.success("Cotisation enregistrée");
    },
    onError: () => toast.error("Impossible d'enregistrer la cotisation"),
  });

  if (loading || isLoading) return <div className="min-h-screen" />;
  if (!user) return <main className="mx-auto max-w-md p-6"><p>Connectez-vous pour voir cette tontine.</p><Button asChild className="mt-4"><Link to="/auth">Connexion</Link></Button></main>;
  if (!data?.tontine) return <main className="mx-auto max-w-md p-6"><p>Tontine introuvable.</p><Link to="/" className="underline">Retour</Link></main>;

  const { tontine, members, contributions } = data;
  const total = contributions.reduce((s, c) => s + Number(c.amount), 0);
  const nameOf = (mid: string) => members.find((m) => m.id === mid)?.name ?? "—";
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/suivi/${tontine.share_token}` : "";
  const phones = members.map((m) => m.phone).filter(Boolean);

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-6 pb-16">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="size-4" /> Mes tontines</Link>
      <h1 className="mt-3 font-display text-3xl font-semibold">{tontine.name}</h1>
      <p className="text-muted-foreground">{formatMoney(Number(tontine.amount), tontine.currency)} par membre · {tontine.frequency}</p>

      <section className="mt-5 rounded-2xl bg-primary p-5 text-primary-foreground">
        <p className="text-sm opacity-80">Caisse totale</p>
        <p className="font-display text-4xl font-semibold">{formatMoney(total, tontine.currency)}</p>
        <p className="mt-1 text-sm opacity-80">{contributions.length} cotisations · {members.length} membres</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={async () => {
          try { if (navigator.share) await navigator.share({ title: tontine.name, url: shareUrl }); else { await navigator.clipboard.writeText(shareUrl); toast.success("Lien de suivi copié"); } } catch { /* annulé */ }
        }}><Share2 /> Partager le suivi en direct</Button>
      </section>

      {notice && (
        <section className="mt-5 rounded-2xl border-2 border-accent bg-card p-4">
          <p className="flex items-center gap-2 font-semibold"><Check className="size-5 text-primary" /> Prévenir les membres</p>
          <p className="mt-2 rounded-lg bg-muted p-3 text-sm">{notice.text}</p>
          {phones.length > 0 ? (
            <>
              <Button asChild className="mt-3 w-full"><a href={smsLink(phones, notice.text)}><MessageSquare /> SMS à tous ({phones.length})</a></Button>
              <div className="mt-3 space-y-2">
                {members.filter((m) => m.phone).map((m) => (
                  <a key={m.id} href={whatsappLink(m.phone, notice.text)} target="_blank" rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"><span className="truncate">{m.name}</span><span className="shrink-0 font-medium text-primary">WhatsApp</span></a>
                ))}
              </div>
            </>
          ) : <p className="mt-2 text-sm text-muted-foreground">Ajoutez les numéros des membres pour leur envoyer le message.</p>}
          <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setNotice(null)}>Fermer</Button>
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-display text-xl font-semibold">Noter une cotisation</h2>
        {members.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Ajoutez d'abord des membres ci-dessous.</p> : (
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (memberId) record.mutate(); }}>
            <div className="space-y-1.5"><Label htmlFor="cm">Membre</Label>
              <select id="cm" value={memberId} onChange={(e) => setMemberId(e.target.value)} required className="h-11 w-full rounded-md border bg-background px-3">
                <option value="">Choisir…</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="ca">Montant ({tontine.currency})</Label><Input id="ca" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(tontine.amount)} /></div>
            <Button size="lg" className="w-full" disabled={record.isPending}>Enregistrer la cotisation</Button>
          </form>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold">Membres</h2>
        <ul className="mt-3 divide-y rounded-xl border bg-card">
          {members.map((m) => {
            const mt = contributions.filter((c) => c.member_id === m.id).reduce((s, c) => s + Number(c.amount), 0);
            return (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-4 py-3">
                <div className="min-w-0"><p className="truncate font-medium">{m.name}</p><p className="text-xs text-muted-foreground">{m.phone || "Pas de numéro"}</p></div>
                <span className="text-sm font-semibold text-primary">{formatMoney(mt, tontine.currency)}</span>
                <Button variant="ghost" size="icon" aria-label={`Retirer ${m.name}`} onClick={() => { if (confirm(`Retirer ${m.name} et ses cotisations ?`)) removeMember.mutate(m.id); }}><Trash2 className="size-4" /></Button>
              </li>
            );
          })}
        </ul>
        <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (memberName.trim()) addMember.mutate(); }}>
          <Input aria-label="Nom du membre" placeholder="Nom du membre" value={memberName} onChange={(e) => setMemberName(e.target.value)} />
          <Input aria-label="Téléphone" type="tel" placeholder="Téléphone (ex. +225 07 00 00 00)" value={memberPhone} onChange={(e) => setMemberPhone(e.target.value)} />
          <Button variant="outline" disabled={addMember.isPending}><UserPlus /> Ajouter le membre</Button>
        </form>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold">Historique</h2>
        <ul className="mt-3 space-y-2">
          {contributions.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg border bg-card px-4 py-2.5 text-sm">
              <span className="min-w-0 truncate"><b>{nameOf(c.member_id)}</b> · {new Date(c.paid_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
              <span className="shrink-0 font-semibold">{formatMoney(Number(c.amount), tontine.currency)}</span>
            </li>
          ))}
          {contributions.length === 0 && <p className="text-sm text-muted-foreground">Aucune cotisation notée.</p>}
        </ul>
      </section>
    </main>
  );
}
