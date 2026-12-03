import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, CalendarDays, Check, Download, Plus, Settings, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadCsv, financeTotals, officerFields, paymentMethods } from "@/lib/finance";
import { formatMoney } from "@/lib/messages";

export const Route = createFileRoute("/_authenticated/gestion/$id")({
  head: () => ({ meta: [
    { title: "Gestion et audit de la tontine — Tontine Connect" },
    { name: "description", content: "Planifiez les remises, gérez les responsables et vérifiez les comptes de votre tontine." },
    { property: "og:title", content: "Gestion et audit de la tontine — Tontine Connect" },
    { property: "og:description", content: "Calendrier des bénéficiaires, responsables et journal financier." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: Management,
});

const selectClass = "h-11 w-full rounded-md border bg-background px-3 text-sm";
const dateLabel = (date: string) => new Date(date.length === 10 ? `${date}T12:00:00` : date).toLocaleDateString("fr-FR");

function Management() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState("payouts");
  const query = useQuery({
    queryKey: ["gestion", id], enabled: !!user,
    queryFn: async () => {
      const [t, m, c, p, r, i, w] = await Promise.all([
        supabase.from("tontines").select("*").eq("id", id).maybeSingle(),
        supabase.from("members").select("id,name").eq("tontine_id", id).order("name"),
        supabase.from("contributions").select("id,member_id,amount,paid_at,payment_method,reference").eq("tontine_id", id).order("paid_at"),
        supabase.from("payouts").select("*").eq("tontine_id", id).order("scheduled_date"),
        supabase.from("user_roles").select("*").eq("tontine_id", id),
        supabase.from("officer_invitations").select("*").eq("tontine_id", id),
        supabase.rpc("has_tontine_access", { _tontine_id: id, _write: true }),
      ]);
      const error = t.error ?? m.error ?? c.error ?? p.error ?? r.error ?? i.error;
      if (error) throw error;
      return { tontine: t.data, members: m.data ?? [], contributions: c.data ?? [], payouts: p.data ?? [], roles: r.data ?? [], invitations: i.data ?? [], writable: w.data ?? false };
    },
  });
  function refresh() {
    qc.invalidateQueries({ queryKey: ["gestion", id] });
    qc.invalidateQueries({ queryKey: ["tontine", id] });
    qc.invalidateQueries({ queryKey: ["tontines"] });
    qc.invalidateQueries({ queryKey: ["audit", id] });
  }
  if (loading || query.isLoading) return <main className="mx-auto max-w-md p-6">Chargement…</main>;
  if (!user) return <main className="mx-auto max-w-md p-6"><h1 className="font-display text-2xl">Connexion nécessaire</h1><Button asChild className="mt-4"><Link to="/auth">Connexion</Link></Button></main>;
  if (query.isError) return <main className="mx-auto max-w-md p-6"><p>Impossible de charger les comptes.</p><Button onClick={() => query.refetch()} className="mt-4">Réessayer</Button></main>;
  const data = query.data;
  if (!data?.tontine) return <main className="p-6">Tontine introuvable.<Link to="/" className="ml-2 underline">Retour</Link></main>;
  const t = data.tontine;
  const isOwner = t.owner_id === user.id;
  const writable = data.writable;
  const totals = financeTotals(data.contributions, data.payouts);
  return <main className="mx-auto min-h-screen max-w-xl px-5 py-6 pb-16">
    <Link to="/tontine/$id" params={{ id }} className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="size-4" /> Cotisations</Link>
    <h1 className="mt-3 break-words font-display text-3xl font-semibold">{t.name}</h1>
    <p className="mt-1 text-sm text-muted-foreground">{t.closing_date ? `Clôture : ${dateLabel(t.closing_date)}` : "Clôture non définie"}{!writable ? " · Consultation uniquement" : ""}</p>
    <section className="mt-5 border-y py-4">
      <p className="text-sm text-muted-foreground">Solde disponible</p><p className="break-words font-display text-3xl font-semibold text-primary">{formatMoney(totals.balance, t.currency)}</p>
      <div className="mt-3 grid grid-cols-2 gap-4 text-sm"><p>Collecté<br /><b>{formatMoney(totals.collected, t.currency)}</b></p><p>Remis<br /><b>{formatMoney(totals.distributed, t.currency)}</b></p></div>
    </section>
    <nav aria-label="Gestion de la tontine" className="mt-5 grid grid-cols-3 gap-1">
      {[{ id: "payouts", label: "Remises", icon: CalendarDays }, { id: "settings", label: "Bureau", icon: UserRound }, { id: "audit", label: "Audit", icon: ShieldCheck }].map(({ id: value, label, icon: Icon }) => <Button key={value} variant={tab === value ? "default" : "ghost"} aria-pressed={tab === value} onClick={() => setTab(value)}><Icon className="size-4" />{label}</Button>)}
    </nav>
    {tab === "payouts" && <Payouts tontine={t} members={data.members} payouts={data.payouts} writable={writable} refresh={refresh} />}
    {tab === "settings" && <>
      <Officers key={JSON.stringify([t.closing_date, ...officerFields.map((f) => t[f.key])])} tontine={t} isOwner={isOwner} refresh={refresh} />
      {isOwner && <Invitations tontine={t} invitations={data.invitations} roles={data.roles} refresh={refresh} />}
    </>}
    {tab === "audit" && <Audit tontine={t} members={data.members} contributions={data.contributions} payouts={data.payouts} roles={data.roles} />}
  </main>;
}

function Officers({ tontine: t, isOwner, refresh }: { tontine: Tables<"tontines">; isOwner: boolean; refresh: () => void }) {
  const [values, setValues] = useState<TablesUpdate<"tontines">>(Object.fromEntries(officerFields.map((f) => [f.key, t[f.key]])));
  const [closing, setClosing] = useState(t.closing_date ?? "");
  const rotateLink = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc("rotate_tontine_share_token", { _id: t.id }); if (error) throw error; }, onSuccess: () => { refresh(); toast.success("Ancien lien de suivi invalidé"); }, onError: () => toast.error("Renouvellement impossible") });
  const save = useMutation({ mutationFn: async () => {
    const { error } = await supabase.from("tontines").update({ ...values, closing_date: closing || null }).eq("id", t.id).select("id").single();
    if (error) throw error;
  }, onSuccess: () => { refresh(); toast.success("Bureau et clôture enregistrés"); }, onError: () => toast.error("Enregistrement impossible") });
  return <section className="mt-6">
    <h2 className="font-display text-xl font-semibold">Bureau et clôture</h2>
    {isOwner && <Button variant="outline" className="mt-3" disabled={rotateLink.isPending} onClick={() => { if (confirm("Invalider le lien de suivi public actuel ?")) rotateLink.mutate(); }}>Renouveler le lien de suivi public</Button>}
    <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="closing">Date de clôture de la tontine</Label><Input id="closing" type="date" value={closing} disabled={!isOwner} onChange={(e) => setClosing(e.target.value)} /></div>
      {officerFields.map((f) => <div key={f.key} className="space-y-1.5"><Label htmlFor={f.key}>{f.label}</Label><Input id={f.key} value={String(values[f.key] ?? "")} disabled={!isOwner} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} /></div>)}
      {isOwner && <Button className="w-full" disabled={save.isPending}><Settings className="size-4" /> Enregistrer le bureau</Button>}
    </form>
  </section>;
}

function Invitations({ tontine: t, invitations, roles, refresh }: { tontine: Tables<"tontines">; invitations: Tables<"officer_invitations">[]; roles: Tables<"user_roles">[]; refresh: () => void }) {
  const [link, setLink] = useState("");
  const invite = useMutation({ mutationFn: async (role: typeof officerFields[number]["key"]) => {
    const { error: removed } = await supabase.from("officer_invitations").delete().eq("tontine_id", t.id).eq("role", role);
    if (removed) throw removed;
    const { data, error } = await supabase.from("officer_invitations").insert({ tontine_id: t.id, owner_id: t.owner_id, role, display_name: t[role] }).select("token").single();
    if (error) throw error;
    return `${window.location.origin}/invitation/${data.token}`;
  }, onSuccess: (url) => { setLink(url); refresh(); }, onError: () => toast.error("Invitation impossible") });
  const revoke = useMutation({ mutationFn: async (roleId: string) => {
    const { error } = await supabase.from("user_roles").delete().eq("id", roleId).select("id").single(); if (error) throw error;
  }, onSuccess: () => { refresh(); toast.success("Accès retiré"); }, onError: () => toast.error("Impossible de retirer cet accès") });
  const cancel = useMutation({ mutationFn: async (inviteId: string) => {
    const { error } = await supabase.from("officer_invitations").delete().eq("id", inviteId); if (error) throw error;
  }, onSuccess: () => { setLink(""); refresh(); }, onError: () => toast.error("Annulation impossible") });
  return <section className="mt-8 border-t pt-5"><h2 className="font-display text-xl font-semibold">Accès individuels</h2>
    {link && <div className="mt-4 space-y-2"><Label htmlFor="invite-url">Invitation · valable 7 jours</Label><Input id="invite-url" value={link} readOnly /><Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(link); toast.success("Invitation copiée"); } catch { toast.error("Copiez le lien affiché"); } }} className="w-full">Copier l’invitation</Button></div>}
    <ul className="mt-3 divide-y">{officerFields.map((f) => {
      const assigned = roles.find((r) => r.role === f.key);
      const pending = invitations.find((i) => i.role === f.key);
      return <li key={f.key} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="text-sm font-medium">{f.label}</p><p className="break-words text-xs text-muted-foreground">{assigned ? `${assigned.display_name || t[f.key] || "Compte connecté"} · Accès actif` : pending ? `Invitation ${new Date(pending.expires_at) < new Date() ? "expirée" : "en attente"}` : "Aucun accès"}</p></div>
        {assigned ? <Button variant="ghost" size="icon" aria-label={`Retirer l’accès ${f.label}`} disabled={revoke.isPending} onClick={() => { if (confirm(`Retirer l’accès du ${f.label.toLowerCase()} ?`)) revoke.mutate(assigned.id); }}><Trash2 className="size-4" /></Button> : <div className="flex shrink-0 gap-1"><Button size="sm" variant="outline" disabled={invite.isPending} onClick={() => { if (pending && new Date(pending.expires_at) > new Date()) setLink(`${window.location.origin}/invitation/${pending.token}`); else invite.mutate(f.key); }}>{pending && new Date(pending.expires_at) > new Date() ? "Lien" : "Inviter"}</Button>{pending && <Button size="icon" variant="ghost" aria-label={`Annuler l’invitation ${f.label}`} disabled={cancel.isPending} onClick={() => cancel.mutate(pending.id)}><Trash2 className="size-4" /></Button>}</div>}
      </li>;
    })}</ul>
  </section>;
}

function Payouts({ tontine: t, members, payouts, writable, refresh }: { tontine: Tables<"tontines">; members: { id: string; name: string }[]; payouts: Tables<"payouts">[]; writable: boolean; refresh: () => void }) {
  const [member, setMember] = useState(""); const [amount, setAmount] = useState(""); const [date, setDate] = useState("");
  const [payId, setPayId] = useState(""); const [method, setMethod] = useState<string>(paymentMethods[0]); const [reference, setReference] = useState(""); const [paidDate, setPaidDate] = useState("");
  const [editId, setEditId] = useState("");
  const save = useMutation({ mutationFn: async () => {
    const row = { member_id: member, amount: Number(amount), scheduled_date: date };
    const response = editId ? await supabase.from("payouts").update(row).eq("id", editId).eq("status", "planned").select("id").single() : await supabase.from("payouts").insert({ ...row, tontine_id: t.id, owner_id: t.owner_id });
    if (response.error) throw response.error;
  }, onSuccess: () => { setMember(""); setAmount(""); setDate(""); setEditId(""); refresh(); toast.success("Remise planifiée"); }, onError: () => toast.error("Planification impossible") });
  const pay = useMutation({ mutationFn: async () => {
    const { error } = await supabase.from("payouts").update({ status: "paid", paid_at: new Date(`${paidDate}T12:00:00`).toISOString(), payment_method: method, reference }).eq("id", payId).eq("status", "planned").select("id").single();
    if (error) throw error;
  }, onSuccess: () => { setPayId(""); setReference(""); refresh(); toast.success("Remise enregistrée"); }, onError: () => toast.error("Remise impossible : vérifiez le solde disponible et réessayez") });
  const cancel = useMutation({ mutationFn: async (payoutId: string) => {
    const { error } = await supabase.from("payouts").delete().eq("id", payoutId).eq("status", "planned").select("id").single(); if (error) throw error;
  }, onSuccess: () => { refresh(); toast.success("Remise annulée"); }, onError: () => toast.error("Annulation impossible") });
  return <section className="mt-6"><h2 className="font-display text-xl font-semibold">Calendrier des bénéficiaires</h2>
    {payouts.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Aucune remise planifiée.</p>}
    <ul className="mt-3 divide-y">{payouts.map((p) => <li key={p.id} className="py-4"><div className="flex justify-between gap-3"><div className="min-w-0"><p className="break-words font-semibold">{members.find((m) => m.id === p.member_id)?.name ?? "Membre"}</p><p className="text-sm text-muted-foreground">Prévue le {dateLabel(p.scheduled_date)}</p></div><b className="shrink-0 text-sm text-primary">{formatMoney(p.amount, t.currency)}</b></div>
      {p.status === "paid" ? <p className="mt-2 flex items-center gap-1 text-sm text-primary"><Check className="size-4" /> Remis le {p.paid_at ? dateLabel(p.paid_at) : "—"} · {p.payment_method}</p> : <p className="mt-2 text-sm text-muted-foreground">À remettre</p>}
      {p.reference && <p className="mt-1 break-words text-xs text-muted-foreground">Réf. {p.reference}</p>}
      {writable && p.status === "planned" && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => { setPayId(p.id); setPaidDate(new Date().toLocaleDateString("en-CA")); }}><Check className="size-4" /> Noter la remise</Button><Button size="sm" variant="outline" onClick={() => { setEditId(p.id); setMember(p.member_id); setAmount(String(p.amount)); setDate(p.scheduled_date); }}>Modifier</Button><Button size="icon" variant="ghost" aria-label={`Annuler la remise à ${members.find((m) => m.id === p.member_id)?.name}`} disabled={cancel.isPending} onClick={() => { if (confirm("Annuler cette remise prévue ?")) cancel.mutate(p.id); }}><Trash2 className="size-4" /></Button></div>}
      {payId === p.id && <form className="mt-4 space-y-3 border-l-2 border-primary pl-3" onSubmit={(e) => { e.preventDefault(); pay.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor="paid-date">Date de remise effective</Label><Input id="paid-date" type="date" required value={paidDate} onChange={(e) => setPaidDate(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="payout-method">Mode de remise</Label><select id="payout-method" className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>{paymentMethods.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="space-y-1.5"><Label htmlFor="payout-reference">Référence / reçu (facultatif)</Label><Input id="payout-reference" value={reference} onChange={(e) => setReference(e.target.value)} /></div>
        <div className="flex gap-2"><Button disabled={pay.isPending}>Confirmer la remise</Button><Button type="button" variant="ghost" onClick={() => setPayId("")}>Annuler</Button></div>
      </form>}
    </li>)}</ul>
    {writable && members.length > 0 && <form className="mt-6 space-y-3 border-t pt-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h3 className="font-semibold">{editId ? "Modifier la remise prévue" : "Planifier une remise"}</h3>
      <div className="space-y-1.5"><Label htmlFor="beneficiary">Bénéficiaire</Label><select id="beneficiary" required className={selectClass} value={member} onChange={(e) => setMember(e.target.value)}><option value="">Choisir…</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
      <div className="space-y-1.5"><Label htmlFor="payout-amount">Montant à recevoir ({t.currency})</Label><Input id="payout-amount" type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
      <div className="space-y-1.5"><Label htmlFor="scheduled-date">Date prévue de réception</Label><Input id="scheduled-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <Button disabled={save.isPending} className="w-full"><Plus className="size-4" />{editId ? "Enregistrer les changements" : "Planifier la remise"}</Button>
      {editId && <Button type="button" variant="ghost" className="w-full" onClick={() => { setEditId(""); setMember(""); setAmount(""); setDate(""); }}>Annuler la modification</Button>}
    </form>}
    {writable && members.length === 0 && <Button asChild className="mt-4" variant="outline"><Link to="/tontine/$id" params={{ id: t.id }}>Ajouter des membres</Link></Button>}
  </section>;
}

type Contribution = Pick<Tables<"contributions">, "id" | "member_id" | "amount" | "paid_at" | "payment_method" | "reference">;
function Audit({ tontine: t, members, contributions, payouts, roles }: { tontine: Tables<"tontines">; members: { id: string; name: string }[]; contributions: Contribution[]; payouts: Tables<"payouts">[]; roles: Tables<"user_roles">[] }) {
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const query = useQuery({ queryKey: ["audit", t.id, from, to], queryFn: async () => {
    const result: Tables<"audit_entries">[] = [];
    for (let offset = 0; ; offset += 1000) {
      let request = supabase.from("audit_entries").select("*").eq("tontine_id", t.id).order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
      if (from) request = request.gte("created_at", new Date(`${from}T00:00:00`).toISOString());
      if (to) { const end = new Date(`${to}T00:00:00`); end.setDate(end.getDate() + 1); request = request.lt("created_at", end.toISOString()); }
      const { data, error } = await request; if (error) throw error;
      result.push(...data); if (data.length < 1000) break;
    }
    return result;
  } });
  const names: Record<string, string> = { tontines: "Tontine", members: "Membre", contributions: "Cotisation", payouts: "Remise", user_roles: "Accès responsable", membership_requests: "Adhésion" };
  const actions: Record<string, string> = { INSERT: "Ajout", UPDATE: "Modification", DELETE: "Suppression", BASELINE: "Situation initiale", ACCEPTED: "Adhésion acceptée", REFUSED: "Adhésion refusée" };
  const actor = (id: string | null) => id === t.owner_id ? "Créateur" : roles.find((r) => r.user_id === id)?.display_name || (id ? `Compte ${id.slice(0, 8)}` : "Reprise initiale");
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  function exportLedger() {
    const rows = [
      ...contributions.map((c) => [c.paid_at, "Cotisation", nameOf(c.member_id), c.amount, t.currency, c.payment_method, c.reference, c.id]),
      ...payouts.filter((p) => p.status === "paid").map((p) => [p.paid_at ?? "", "Remise", nameOf(p.member_id), -p.amount, t.currency, p.payment_method, p.reference, p.id]),
    ].filter((r) => (!from || String(r[0]).slice(0, 10) >= from) && (!to || String(r[0]).slice(0, 10) <= to)).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    downloadCsv("cotiz-releve.csv", [["Date", "Opération", "Membre", "Montant signé", "Monnaie", "Mode", "Référence", "Identifiant"], ...rows]);
  }
  return <section className="mt-6"><h2 className="font-display text-xl font-semibold">Audit des comptes</h2>
    <div className="mt-4 grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="audit-from">Du</Label><Input id="audit-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="audit-to">Au</Label><Input id="audit-to" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} /></div></div>
    <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={exportLedger}><Download className="size-4" />Relevé CSV</Button><Button variant="outline" size="sm" disabled={!query.data} onClick={() => downloadCsv("cotiz-journal-audit.csv", [["Date", "Opération", "Élément", "Auteur", "Compte", "Identifiant", "Avant", "Après"], ...(query.data ?? []).map((e) => [e.created_at, actions[e.action], names[e.entity], actor(e.actor_id), e.actor_id, e.entity_id, JSON.stringify(e.before_data), JSON.stringify(e.after_data)])])}><Download className="size-4" />Journal CSV</Button></div>
    <h3 className="mt-6 font-semibold">Journal protégé · {query.data?.length ?? 0} événements</h3>
    {query.isLoading && <p className="mt-3 text-sm text-muted-foreground">Chargement du journal…</p>}
    {query.isError && <Button className="mt-3" variant="outline" onClick={() => query.refetch()}>Réessayer</Button>}
    {query.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Aucun événement sur cette période.</p>}
    <ul className="mt-3 divide-y">{query.data?.map((e) => <li key={e.id} className="py-3"><p className="text-sm font-semibold">{actions[e.action]} · {names[e.entity]}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("fr-FR")} · {actor(e.actor_id)}</p><details className="mt-2 text-sm"><summary className="cursor-pointer text-primary">Détail de l’opération</summary><div className="mt-2 space-y-3 text-xs">{[{ label: "Avant", data: e.before_data }, { label: "Après", data: e.after_data }].map((part) => <div key={part.label}><b>{part.label}</b><dl className="mt-1 space-y-1">{part.data && typeof part.data === "object" && !Array.isArray(part.data) ? Object.entries(part.data).map(([key, value]) => <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2"><dt className="break-words text-muted-foreground">{key}</dt><dd className="break-words">{String(value ?? "—")}</dd></div>) : <dd>—</dd>}</dl></div>)}</div></details></li>)}</ul>
  </section>;
}