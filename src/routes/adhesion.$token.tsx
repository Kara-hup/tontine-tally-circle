import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type JoinInfo = { id: string; name: string; groups: { id: string; name: string }[] };

export const Route = createFileRoute("/adhesion/$token")({
  head: () => ({ meta: [
    { title: "Demande d’adhésion — Tontine Connect" },
    { name: "description", content: "Demandez à rejoindre une association. Le responsable validera votre adhésion." },
    { property: "og:title", content: "Demande d’adhésion — Tontine Connect" },
    { property: "og:description", content: "Votre demande sera examinée par le responsable de l’association." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: JoinPage,
});

function JoinPage() {
  const { token } = Route.useParams();
  const { user, loading } = useAuth();
  const [group, setGroup] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["join-info", token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_association_join_info", { _token: token });
      if (error) throw error;
      return data as unknown as JoinInfo | null;
    },
  });
  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("request_association_membership", { _token: token, _tontine_id: group, _display_name: name, _phone: phone });
      if (error) throw error;
    },
    onSuccess: () => { setSent(true); toast.success("Demande envoyée au responsable"); },
    onError: (error) => toast.error(error.message || "Impossible d’envoyer la demande"),
  });
  return <main className="mx-auto min-h-screen max-w-md px-6 py-10">
    <p className="font-display text-2xl font-semibold text-primary">Tontine Connect</p>
    <UserPlus className="mt-8 size-9 text-primary" />
    <h1 className="mt-3 font-display text-3xl font-semibold">Demande d’adhésion</h1>
    {isLoading || loading ? <p className="mt-5 text-muted-foreground">Chargement…</p> : !data ? <p className="mt-5">Ce lien d’adhésion n’existe pas ou a été renouvelé.</p> : <>
      <p className="mt-3 text-muted-foreground">Association : <b className="text-foreground">{data.name}</b>. Votre demande sera validée par un responsable avant l’accès au groupe.</p>
      {sent ? <section className="mt-6 rounded-xl border bg-card p-5"><h2 className="font-semibold text-primary">Demande enregistrée</h2><p className="mt-2 text-sm text-muted-foreground">Vous recevrez l’accès après validation. Aucune donnée financière n’est accessible en attendant.</p><Button asChild className="mt-4 w-full"><Link to="/">Retour à mes associations</Link></Button></section> : user ? <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (group && name.trim()) request.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor="join-group">Groupe souhaité</Label><select id="join-group" required value={group} onChange={(e) => setGroup(e.target.value)} className="h-11 w-full rounded-md border bg-background px-3"><option value="">Choisir…</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
        <div className="space-y-1.5"><Label htmlFor="join-name">Nom complet</Label><Input id="join-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="join-phone">Téléphone (facultatif)</Label><Input id="join-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <Button className="w-full" disabled={request.isPending || data.groups.length === 0}>Envoyer ma demande</Button>
        {data.groups.length === 0 && <p className="text-sm text-muted-foreground">Le responsable doit d’abord créer un groupe.</p>}
      </form> : <Button asChild size="lg" className="mt-6 w-full"><Link to="/auth" search={{ next: `/adhesion/${token}` }}>Se connecter pour demander l’adhésion</Link></Button>}
    </>}
  </main>;
}
