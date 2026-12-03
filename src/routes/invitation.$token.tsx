import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/invitation/$token")({
  head: () => ({ meta: [
    { title: "Invitation au bureau — Tontine Connect" }, { name: "description", content: "Rejoignez le bureau de votre tontine avec votre compte Tontine Connect." },
    { property: "og:title", content: "Invitation au bureau — Tontine Connect" }, { property: "og:description", content: "Acceptez votre invitation personnelle au bureau de la tontine." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }), component: Invitation,
});
function Invitation() {
  const { token } = Route.useParams(); const { user, loading } = useAuth(); const navigate = useNavigate(); const qc = useQueryClient();
  const accept = useMutation({ mutationFn: async () => { const { data, error } = await supabase.rpc("redeem_officer_invitation", { _token: token }); if (error) throw error; return data; }, onSuccess: (id) => { qc.invalidateQueries(); navigate({ to: "/gestion/$id", params: { id } }); } });
  return <main className="mx-auto max-w-md px-6 py-12"><ShieldCheck className="size-10 text-primary" /><p className="mt-4 font-display text-xl text-primary">Tontine Connect</p><h1 className="mt-3 font-display text-3xl font-semibold">Invitation au bureau</h1>
    {loading ? <p className="mt-5">Chargement…</p> : user ? <><Button className="mt-6 w-full" disabled={accept.isPending} onClick={() => accept.mutate()}>Accepter l’invitation</Button>{accept.isError && <p role="alert" className="mt-4 text-sm text-destructive">Invitation expirée, déjà utilisée ou poste déjà attribué. Demandez un nouveau lien au créateur.</p>}</> : <Button asChild className="mt-6 w-full"><Link to="/auth" search={{ next: `/invitation/${token}` }}>Se connecter pour rejoindre</Link></Button>}
    <Button asChild variant="ghost" className="mt-3 w-full"><Link to="/">Mes tontines</Link></Button>
  </main>;
}