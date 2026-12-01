import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, LogOut, Users, ChevronRight, NotebookPen, Radio, MessageCircle, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safePostLoginPath } from "@/lib/navigation";
import { pilotClosureDue, pilotDaysRemaining, pilotStatusLabels, type PilotStatus } from "@/lib/pilot";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tontine Connect — Les tontines sans cahier" },
      { name: "description", content: "Associations indépendantes, cotisations historisées, adhésions validées et suivi du pilote de 90 jours." },
      { property: "og:title", content: "Tontine Connect — Les tontines sans cahier" },
      { property: "og:description", content: "Gérez vos groupes, membres et cotisations avec une traçabilité en direct." },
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
    const destination = safePostLoginPath(sessionStorage.getItem("cotiz-invitation"));
    if (destination) {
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
      <p className="font-display text-2xl font-semibold text-primary">Tontine Connect</p>
      <h1 className="mt-10 font-display text-4xl font-semibold leading-tight">Fini le cahier.<br />Votre tontine tient dans la poche.</h1>
      <p className="mt-4 text-muted-foreground">Chaque association possède son espace indépendant. Notez les cotisations, validez les membres et suivez le pilote en toute transparence.</p>
      <ul className="mt-8 space-y-4">
        {[
          { i: NotebookPen, t: "Chaque cotisation notée et datée" },
          { i: MessageCircle, t: "Des messages prêts pour les membres" },
          { i: Radio, t: "Un suivi en direct contrôlé par l’association" },
        ].map(({ i: Icon, t }) => <li key={t} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-5" /></span><span className="font-medium">{t}</span></li>)}
      </ul>
      <div className="mt-auto pt-10"><Button asChild size="lg" className="w-full"><Link to="/auth">Commencer</Link></Button></div>
    </main>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { data: associations = [], isLoading } = useQuery({
    queryKey: ["associations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("associations").select("id,name,pilot_status,pilot_started_at,tontines(count)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const { data: adminRows = [] } = useQuery({
    queryKey: ["platform-admin-self"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_admins").select("id").limit(1);
      if (error) throw error;
      return data;
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("associations").insert({ name: name.trim() }).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["associations"] });
      toast.success("Association créée");
      navigate({ to: "/association/$id", params: { id } });
    },
    onError: () => toast.error("Impossible de créer l’association"),
  });
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return <main className="mx-auto min-h-screen max-w-md px-5 py-6 pb-16">
    <header className="flex items-center justify-between">
      <p className="font-display text-2xl font-semibold text-primary">Tontine Connect</p>
      <Button variant="ghost" size="icon" aria-label="Se déconnecter" onClick={signOut}><LogOut /></Button>
    </header>
    <div className="mt-6 flex items-end justify-between gap-3"><div><h1 className="font-display text-3xl font-semibold">Mes associations</h1><p className="mt-1 text-sm text-muted-foreground">Chaque espace reste indépendant.</p></div>{adminRows.length > 0 && <Button asChild size="sm" variant="outline"><Link to="/admin"><ShieldCheck /> Pilote</Link></Button>}</div>
    <div className="mt-6 space-y-3">
      {associations.map((a) => {
        const status = a.pilot_status as PilotStatus;
        const groups = a.tontines?.[0]?.count ?? 0;
        return <Link key={a.id} to="/association/$id" params={{ id: a.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
          <div className="min-w-0"><p className="truncate font-semibold">{a.name}</p><p className="text-sm text-muted-foreground"><Users className="mr-1 inline size-3.5" />{groups} groupe{groups > 1 ? "s" : ""} · {pilotStatusLabels[status]}</p>
            {a.pilot_started_at && status !== "termine" && <p className={`mt-1 text-xs ${pilotClosureDue(a.pilot_started_at, status) ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{pilotClosureDue(a.pilot_started_at, status) ? "Clôture à confirmer" : `${pilotDaysRemaining(a.pilot_started_at)} jours restants`}</p>}
          </div><ChevronRight className="text-muted-foreground" />
        </Link>;
      })}
      {!isLoading && associations.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">Aucune association. Créez le premier espace indépendant.</p>}
    </div>
    {open ? <form className="mt-6 space-y-4 rounded-xl border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}>
      <div className="space-y-1.5"><Label htmlFor="association-name">Nom de l’association</Label><Input id="association-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Association des commerçantes" required /></div>
      <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Annuler</Button><Button className="flex-1" disabled={create.isPending}>Créer</Button></div>
    </form> : <Button size="lg" className="mt-6 w-full" onClick={() => setOpen(true)}><Plus /> Nouvelle association</Button>}
  </main>;
}
