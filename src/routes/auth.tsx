import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safePostLoginPath } from "@/lib/navigation";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { next?: string; mode?: "recovery" } => {
    const next = safePostLoginPath(typeof search["next"] === "string" ? search["next"] : null);
    return { ...(next ? { next } : {}), ...(search["mode"] === "recovery" ? { mode: "recovery" as const } : {}) };
  },
  head: () => ({ meta: [
    { title: "Connexion — Tontine Connect" },
    { name: "description", content: "Connectez-vous à votre espace d’association indépendant." },
    { property: "og:title", content: "Connexion — Tontine Connect" },
    { property: "og:description", content: "Accédez à vos groupes, membres et cotisations." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AuthPage,
});

type Mode = "in" | "up" | "reset" | "update";

function AuthPage() {
  const navigate = useNavigate();
  const { next, mode: searchMode } = Route.useSearch();
  const [mode, setMode] = useState<Mode>(searchMode === "recovery" ? "update" : "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  function finishSignIn() {
    const destination = safePostLoginPath(next) || safePostLoginPath(sessionStorage.getItem("cotiz-invitation"));
    sessionStorage.removeItem("cotiz-invitation");
    if (destination) window.location.assign(destination);
    else navigate({ to: "/" });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth?mode=recovery` });
      setBusy(false);
      if (error) toast.error("Impossible d’envoyer le message de récupération");
      else toast.success("Consultez votre e-mail pour choisir un nouveau mot de passe.");
      return;
    }
    if (mode === "update") {
      const { error } = await supabase.auth.updateUser({ password });
      setBusy(false);
      if (error) { toast.error("Le nouveau mot de passe n’a pas pu être enregistré"); return; }
      toast.success("Mot de passe mis à jour"); navigate({ to: "/" }); return;
    }
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password }); setBusy(false);
      if (error) { toast.error("Email ou mot de passe incorrect"); return; }
      finishSignIn();
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }); setBusy(false);
      if (error) { toast.error(error.message); return; }
      toast.success("Vérifiez votre email pour confirmer votre compte.");
    }
  }
  async function google() {
    const destination = safePostLoginPath(next);
    if (destination) sessionStorage.setItem("cotiz-invitation", destination);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error("Connexion Google impossible"); return; }
    if (r.redirected) return;
    finishSignIn();
  }
  const title = mode === "in" ? "Connexion" : mode === "up" ? "Créer un compte" : mode === "reset" ? "Récupérer le compte" : "Nouveau mot de passe";
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
    <p className="font-display text-2xl font-semibold text-primary">Tontine Connect</p><h1 className="mt-4 font-display text-3xl font-semibold">{title}</h1>
    <form onSubmit={submit} className="mt-6 space-y-4">
      {mode !== "update" && <div className="space-y-1.5"><Label htmlFor="em">Email</Label><Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>}
      {mode !== "reset" && <div className="space-y-1.5"><Label htmlFor="pw">{mode === "update" ? "Nouveau mot de passe" : "Mot de passe"}</Label><Input id="pw" type="password" minLength={mode === "in" ? 1 : 12} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />{mode !== "in" && <p className="text-xs text-muted-foreground">Au moins 12 caractères.</p>}</div>}
      <Button size="lg" className="w-full" disabled={busy}>{mode === "in" ? "Se connecter" : mode === "up" ? "Créer mon compte" : mode === "reset" ? "Envoyer le lien" : "Enregistrer le mot de passe"}</Button>
    </form>
    {(mode === "in" || mode === "up") && <>
      <Button type="button" variant="outline" size="lg" className="mt-3 w-full" onClick={google}>Continuer avec Google</Button>
      <Button type="button" variant="link" className="mt-6 text-sm text-muted-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Pas de compte ? Créer un compte" : "Déjà un compte ? Se connecter"}</Button>
      {mode === "in" && <Button type="button" variant="link" className="mt-3 text-sm text-muted-foreground" onClick={() => setMode("reset")}>Mot de passe oublié ?</Button>}
    </>}
    {(mode === "reset" || mode === "update") && <Button type="button" variant="link" className="mt-6 text-sm text-muted-foreground" onClick={() => setMode("in")}>Retour à la connexion</Button>}
  </main>;
}
