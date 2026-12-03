CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid DEFAULT auth.uid()) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT _user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = (select auth.uid())) $$;
CREATE OR REPLACE FUNCTION public.is_association_manager(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.associations WHERE id=_id AND owner_id=(select auth.uid())) OR EXISTS(SELECT 1 FROM public.user_roles r JOIN public.tontines t ON t.id=r.tontine_id WHERE t.association_id=_id AND r.user_id=(select auth.uid()) AND r.role IN ('responsible','deputy_responsible')) $$;
REVOKE EXECUTE ON FUNCTION public.is_association_manager(uuid) FROM public,anon; GRANT EXECUTE ON FUNCTION public.is_association_manager(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.has_tontine_access(_tontine_id uuid,_write boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.tontines t WHERE t.id=_tontine_id AND (t.owner_id=(select auth.uid()) OR public.is_association_manager(t.association_id))) OR EXISTS(SELECT 1 FROM public.user_roles WHERE tontine_id=_tontine_id AND user_id=(select auth.uid()) AND (NOT _write OR role IN ('responsible','deputy_responsible','treasurer','deputy_treasurer'))) $$;
DROP POLICY "member group read" ON public.tontines;
DROP POLICY "team tontines read" ON public.tontines;
CREATE POLICY "team tontines read" ON public.tontines FOR SELECT TO authenticated USING (public.has_tontine_access(id,false) OR EXISTS(SELECT 1 FROM public.members m WHERE m.tontine_id=tontines.id AND m.user_id=(select auth.uid())));
DROP POLICY "owner tontines insert" ON public.tontines;
CREATE POLICY "owner tontines insert" ON public.tontines FOR INSERT TO authenticated WITH CHECK (public.is_association_manager(association_id));
DROP POLICY "member own member read" ON public.members;
DROP POLICY "team members read" ON public.members;
CREATE POLICY "team members read" ON public.members FOR SELECT TO authenticated USING (public.has_tontine_access(tontine_id,false) OR user_id=(select auth.uid()));
DROP POLICY "member own contributions read" ON public.contributions;
DROP POLICY "team contributions read" ON public.contributions;
CREATE POLICY "team contributions read" ON public.contributions FOR SELECT TO authenticated USING (public.has_tontine_access(tontine_id,false) OR EXISTS(SELECT 1 FROM public.members m WHERE m.id=contributions.member_id AND m.user_id=(select auth.uid())));
DROP POLICY "member own payouts read" ON public.payouts;
DROP POLICY "team payouts read" ON public.payouts;
CREATE POLICY "team payouts read" ON public.payouts FOR SELECT TO authenticated USING (public.has_tontine_access(tontine_id,false) OR EXISTS(SELECT 1 FROM public.members m WHERE m.id=payouts.member_id AND m.user_id=(select auth.uid())));
REVOKE INSERT ON public.associations FROM authenticated;
GRANT INSERT(name) ON public.associations TO authenticated;
REVOKE INSERT,UPDATE ON public.members FROM authenticated;
GRANT INSERT(tontine_id,owner_id,name,phone) ON public.members TO authenticated;
GRANT UPDATE(name,phone) ON public.members TO authenticated;
REVOKE INSERT,UPDATE ON public.tontines FROM authenticated;
GRANT INSERT(name,amount,frequency,currency,closing_date,association_id) ON public.tontines TO authenticated;
GRANT UPDATE(name,amount,frequency,currency,closing_date,responsible,deputy_responsible,treasurer,deputy_treasurer,auditor,deputy_auditor) ON public.tontines TO authenticated;
REVOKE INSERT,UPDATE ON public.satisfaction_ratings FROM authenticated;
GRANT INSERT(association_id,author_id,rating,comment,updated_at) ON public.satisfaction_ratings TO authenticated;
GRANT UPDATE(rating,comment,updated_at) ON public.satisfaction_ratings TO authenticated;
REVOKE INSERT ON public.pilot_feedback FROM authenticated;
GRANT INSERT(association_id,author_id,category,message) ON public.pilot_feedback TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_association_boundary() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.associations; target public.tontines;
BEGIN
 IF TG_TABLE_NAME='tontines' THEN
  IF TG_OP='UPDATE' AND (NEW.association_id IS DISTINCT FROM OLD.association_id OR NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.id IS DISTINCT FROM OLD.id) THEN RAISE EXCEPTION 'Déplacement du groupe interdit'; END IF;
  IF NEW.association_id IS NULL THEN RAISE EXCEPTION 'Association requise'; END IF;
  SELECT * INTO a FROM public.associations WHERE id=NEW.association_id;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Association invalide'; END IF;
  NEW.owner_id:=a.owner_id;
 ELSE
  SELECT * INTO target FROM public.tontines WHERE id=NEW.tontine_id;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Groupe invalide'; END IF;
  IF TG_OP='UPDATE' AND (NEW.association_id IS DISTINCT FROM OLD.association_id OR NEW.tontine_id IS DISTINCT FROM OLD.tontine_id) THEN RAISE EXCEPTION 'Déplacement du membre interdit'; END IF;
  NEW.association_id:=target.association_id;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_association_boundary() FROM public,anon,authenticated;
CREATE TRIGGER association_boundary BEFORE INSERT OR UPDATE ON public.tontines FOR EACH ROW EXECUTE FUNCTION public.enforce_association_boundary();
CREATE TRIGGER association_boundary BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.enforce_association_boundary();

CREATE OR REPLACE FUNCTION public.can_decide_membership(_group_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.tontines t WHERE t.id=_group_id AND public.is_association_manager(t.association_id)) $$;
REVOKE EXECUTE ON FUNCTION public.can_decide_membership(uuid) FROM public,anon; GRANT EXECUTE ON FUNCTION public.can_decide_membership(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.decide_membership_request(_request_id uuid,_approve boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.membership_requests; g public.tontines; member_id uuid;
BEGIN
 SELECT * INTO r FROM public.membership_requests WHERE id=_request_id FOR UPDATE;
 IF r.id IS NULL OR r.status<>'pending' THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
 IF NOT public.can_decide_membership(r.tontine_id) THEN RAISE EXCEPTION 'Validation réservée au responsable'; END IF;
 SELECT * INTO g FROM public.tontines WHERE id=r.tontine_id;
 IF g.association_id IS DISTINCT FROM r.association_id THEN RAISE EXCEPTION 'Association incohérente'; END IF;
 IF _approve THEN
  SELECT id INTO member_id FROM public.members WHERE tontine_id=r.tontine_id AND user_id=r.user_id;
  IF member_id IS NULL THEN INSERT INTO public.members(tontine_id,association_id,owner_id,user_id,name,phone) VALUES(r.tontine_id,r.association_id,g.owner_id,r.user_id,r.display_name,r.phone) RETURNING id INTO member_id; END IF;
 END IF;
 UPDATE public.membership_requests SET status=CASE WHEN _approve THEN 'accepted' ELSE 'refused' END,decision_by=(select auth.uid()),decision_at=now() WHERE id=r.id;
 INSERT INTO public.audit_entries(tontine_id,owner_id,actor_id,entity,entity_id,action,after_data) VALUES(r.tontine_id,g.owner_id,(select auth.uid()),'membership_requests',r.id,CASE WHEN _approve THEN 'ACCEPTED' ELSE 'REFUSED' END,jsonb_build_object('member_id',member_id,'display_name',r.display_name));
 RETURN COALESCE(member_id,r.id);
END $$;

CREATE OR REPLACE FUNCTION public.rotate_tontine_share_token(_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE token uuid; BEGIN IF NOT EXISTS(SELECT 1 FROM public.tontines WHERE id=_id AND owner_id=(select auth.uid())) THEN RAISE EXCEPTION 'Seul le propriétaire peut renouveler le lien'; END IF; UPDATE public.tontines SET share_token=gen_random_uuid() WHERE id=_id RETURNING share_token INTO token; RETURN token; END $$;
REVOKE EXECUTE ON FUNCTION public.rotate_tontine_share_token(uuid) FROM public,anon;GRANT EXECUTE ON FUNCTION public.rotate_tontine_share_token(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_public_tontine(_token uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT jsonb_build_object('name',t.name,'amount',t.amount,'frequency',t.frequency,'currency',t.currency,'closing_date',t.closing_date,'collected',COALESCE((SELECT sum(amount) FROM public.contributions WHERE tontine_id=t.id),0),'distributed',COALESCE((SELECT sum(amount) FROM public.payouts WHERE tontine_id=t.id AND status='paid'),0),'members','[]'::jsonb,'contributions','[]'::jsonb,'payouts','[]'::jsonb) FROM public.tontines t JOIN public.associations a ON a.id=t.association_id WHERE t.share_token=_token AND a.public_tracking_enabled $$;

CREATE OR REPLACE FUNCTION public.admin_update_association_pilot(_association_id uuid,_pilot_started_at date DEFAULT NULL,_pilot_status text DEFAULT 'preparation',_closure_note text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous jsonb;
BEGIN
 IF NOT public.is_platform_admin((select auth.uid())) THEN RAISE EXCEPTION 'Accès administrateur général requis'; END IF;
 IF _pilot_status NOT IN ('preparation','actif','termine') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
 IF _pilot_status IN ('actif','termine') AND _pilot_started_at IS NULL THEN RAISE EXCEPTION 'Date de début requise'; END IF;
 IF _pilot_status='termine' AND length(trim(_closure_note))<3 THEN RAISE EXCEPTION 'Bilan de clôture requis'; END IF;
 SELECT jsonb_build_object('status',pilot_status,'started_at',pilot_started_at) INTO previous FROM public.associations WHERE id=_association_id FOR UPDATE;
 IF previous IS NULL THEN RAISE EXCEPTION 'Association introuvable'; END IF;
 UPDATE public.associations SET pilot_started_at=_pilot_started_at,pilot_status=_pilot_status,pilot_closed_at=CASE WHEN _pilot_status='termine' THEN COALESCE(pilot_closed_at,now()) ELSE NULL END,pilot_closure_note=CASE WHEN _pilot_status='termine' THEN trim(_closure_note) ELSE '' END WHERE id=_association_id;
 INSERT INTO public.pilot_admin_events(admin_id,association_id,action,details) VALUES((select auth.uid()),_association_id,'PILOT_UPDATED',jsonb_build_object('before',previous,'status',_pilot_status,'started_at',_pilot_started_at,'closure_note',_closure_note));
END $$;
CREATE INDEX IF NOT EXISTS associations_owner_created_idx ON public.associations(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS pilot_feedback_author_idx ON public.pilot_feedback(author_id);
CREATE INDEX IF NOT EXISTS satisfaction_ratings_author_idx ON public.satisfaction_ratings(author_id);
CREATE INDEX IF NOT EXISTS membership_requests_tontine_idx ON public.membership_requests(tontine_id);
CREATE INDEX IF NOT EXISTS pilot_admin_events_admin_idx ON public.pilot_admin_events(admin_id);
