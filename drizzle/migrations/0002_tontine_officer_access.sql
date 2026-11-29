CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tontine_id uuid NOT NULL REFERENCES public.tontines(id), user_id uuid NOT NULL, owner_id uuid NOT NULL, role text NOT NULL CHECK(role IN ('responsible','deputy_responsible','treasurer','deputy_treasurer','auditor','deputy_auditor')), display_name text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tontine_id,role)
);
GRANT SELECT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX user_roles_user_tontine_idx ON public.user_roles(user_id,tontine_id);
CREATE INDEX user_roles_owner_idx ON public.user_roles(owner_id);
CREATE INDEX user_roles_tontine_idx ON public.user_roles(tontine_id);
CREATE TABLE public.officer_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE, tontine_id uuid NOT NULL REFERENCES public.tontines(id), owner_id uuid NOT NULL DEFAULT auth.uid(), role text NOT NULL CHECK(role IN ('responsible','deputy_responsible','treasurer','deputy_treasurer','auditor','deputy_auditor')), display_name text NOT NULL DEFAULT '', expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days'), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tontine_id,role)
);
GRANT SELECT, INSERT, DELETE ON public.officer_invitations TO authenticated;
GRANT ALL ON public.officer_invitations TO service_role;
ALTER TABLE public.officer_invitations ENABLE ROW LEVEL SECURITY;
CREATE INDEX officer_invites_owner_idx ON public.officer_invitations(owner_id);
CREATE INDEX officer_invites_tontine_idx ON public.officer_invitations(tontine_id);
CREATE OR REPLACE FUNCTION public.has_tontine_access(_tontine_id uuid, _write boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.tontines WHERE id=_tontine_id AND owner_id=(select auth.uid())) OR EXISTS(SELECT 1 FROM public.user_roles WHERE tontine_id=_tontine_id AND user_id=(select auth.uid()) AND (NOT _write OR role IN ('responsible','deputy_responsible','treasurer','deputy_treasurer')))
$$;
REVOKE EXECUTE ON FUNCTION public.has_tontine_access(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_tontine_access(uuid,boolean) TO authenticated, service_role;
CREATE POLICY "read own team roles" ON public.user_roles FOR SELECT TO authenticated USING (public.has_tontine_access(tontine_id,false));
CREATE POLICY "owner revoke roles" ON public.user_roles FOR DELETE TO authenticated USING (owner_id=(select auth.uid()));
CREATE POLICY "owner invitations" ON public.officer_invitations FOR ALL TO authenticated USING (owner_id=(select auth.uid()) AND EXISTS(SELECT 1 FROM public.tontines WHERE id=tontine_id AND owner_id=(select auth.uid()))) WITH CHECK (owner_id=(select auth.uid()) AND EXISTS(SELECT 1 FROM public.tontines WHERE id=tontine_id AND owner_id=(select auth.uid())));
CREATE OR REPLACE FUNCTION public.redeem_officer_invitation(_token uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE invitation public.officer_invitations; caller uuid := (select auth.uid());
BEGIN
 IF caller IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour accepter cette invitation'; END IF;
 SELECT * INTO invitation FROM public.officer_invitations WHERE token=_token FOR UPDATE;
 IF invitation.id IS NULL OR invitation.expires_at <= now() THEN RAISE EXCEPTION 'Invitation expirée ou déjà utilisée'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE tontine_id=invitation.tontine_id AND role=invitation.role) THEN RAISE EXCEPTION 'Ce poste possède déjà un accès'; END IF;
 INSERT INTO public.user_roles(tontine_id,user_id,owner_id,role,display_name) VALUES(invitation.tontine_id,caller,invitation.owner_id,invitation.role,invitation.display_name);
 DELETE FROM public.officer_invitations WHERE id=invitation.id;
 RETURN invitation.tontine_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.redeem_officer_invitation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_officer_invitation(uuid) TO authenticated;
CREATE TRIGGER audit_officer_role AFTER INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.record_tontine_audit();
DROP POLICY "own tontines" ON public.tontines;
CREATE POLICY "team tontines read" ON public.tontines FOR SELECT TO authenticated USING (public.has_tontine_access(id,false));
CREATE POLICY "owner tontines insert" ON public.tontines FOR INSERT TO authenticated WITH CHECK(owner_id=(select auth.uid()));
CREATE POLICY "owner tontines update" ON public.tontines FOR UPDATE TO authenticated USING(owner_id=(select auth.uid())) WITH CHECK(owner_id=(select auth.uid()));
CREATE POLICY "owner tontines delete" ON public.tontines FOR DELETE TO authenticated USING(owner_id=(select auth.uid()));
DROP POLICY "own members" ON public.members;
CREATE POLICY "team members read" ON public.members FOR SELECT TO authenticated USING(public.has_tontine_access(tontine_id,false));
CREATE POLICY "finance members insert" ON public.members FOR INSERT TO authenticated WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance members update" ON public.members FOR UPDATE TO authenticated USING(public.has_tontine_access(tontine_id,true)) WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance members delete" ON public.members FOR DELETE TO authenticated USING(public.has_tontine_access(tontine_id,true));
DROP POLICY "own contributions" ON public.contributions;
CREATE POLICY "team contributions read" ON public.contributions FOR SELECT TO authenticated USING(public.has_tontine_access(tontine_id,false));
CREATE POLICY "finance contributions insert" ON public.contributions FOR INSERT TO authenticated WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance contributions update" ON public.contributions FOR UPDATE TO authenticated USING(public.has_tontine_access(tontine_id,true)) WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance contributions delete" ON public.contributions FOR DELETE TO authenticated USING(public.has_tontine_access(tontine_id,true));
DROP POLICY "own payouts" ON public.payouts;
CREATE POLICY "team payouts read" ON public.payouts FOR SELECT TO authenticated USING(public.has_tontine_access(tontine_id,false));
CREATE POLICY "finance payouts insert" ON public.payouts FOR INSERT TO authenticated WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance payouts update" ON public.payouts FOR UPDATE TO authenticated USING(public.has_tontine_access(tontine_id,true)) WITH CHECK(public.has_tontine_access(tontine_id,true));
CREATE POLICY "finance payouts delete" ON public.payouts FOR DELETE TO authenticated USING(public.has_tontine_access(tontine_id,true));
DROP POLICY "own audit read" ON public.audit_entries;
CREATE POLICY "team audit read" ON public.audit_entries FOR SELECT TO authenticated USING(public.has_tontine_access(tontine_id,false));