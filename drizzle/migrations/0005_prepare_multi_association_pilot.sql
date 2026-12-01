CREATE TABLE public.associations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  join_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  public_tracking_enabled boolean NOT NULL DEFAULT true,
  pilot_registered_at timestamptz NOT NULL DEFAULT now(),
  pilot_started_at date,
  pilot_status text NOT NULL DEFAULT 'preparation' CHECK (pilot_status IN ('preparation','actif','termine')),
  pilot_closed_at timestamptz,
  pilot_closure_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.associations TO authenticated;
GRANT ALL ON public.associations TO service_role;
ALTER TABLE public.associations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.platform_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tontines ADD COLUMN association_id uuid;
INSERT INTO public.associations (id, owner_id, name, pilot_registered_at, created_at)
SELECT id, owner_id, name, created_at, created_at FROM public.tontines;
UPDATE public.tontines SET association_id = id WHERE association_id IS NULL;
ALTER TABLE public.tontines ADD CONSTRAINT tontines_association_id_fkey FOREIGN KEY (association_id) REFERENCES public.associations(id) ON DELETE CASCADE;
CREATE INDEX tontines_association_id_idx ON public.tontines(association_id);

ALTER TABLE public.members ADD COLUMN association_id uuid;
ALTER TABLE public.members ADD COLUMN user_id uuid;
UPDATE public.members m SET association_id = t.association_id FROM public.tontines t WHERE t.id = m.tontine_id AND m.association_id IS NULL;
ALTER TABLE public.members ADD CONSTRAINT members_association_id_fkey FOREIGN KEY (association_id) REFERENCES public.associations(id) ON DELETE CASCADE;
CREATE INDEX members_association_id_idx ON public.members(association_id);
CREATE INDEX members_user_id_idx ON public.members(user_id);
CREATE UNIQUE INDEX members_unique_user_per_group ON public.members(tontine_id, user_id) WHERE user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = _user_id)
$$;
REVOKE EXECUTE ON FUNCTION public.is_platform_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_association_access(_association_id uuid, _write boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.associations a WHERE a.id = _association_id AND a.owner_id = (select auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur JOIN public.tontines t ON t.id = ur.tontine_id
      WHERE t.association_id = _association_id AND ur.user_id = (select auth.uid())
        AND (NOT _write OR ur.role IN ('responsible','deputy_responsible','treasurer','deputy_treasurer'))
    )
    OR (NOT _write AND EXISTS (SELECT 1 FROM public.members m WHERE m.association_id = _association_id AND m.user_id = (select auth.uid())))
$$;
REVOKE EXECUTE ON FUNCTION public.has_association_access(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_association_access(uuid, boolean) TO authenticated, service_role;

CREATE POLICY "association participants read" ON public.associations FOR SELECT TO authenticated USING (public.has_association_access(id, false));
CREATE POLICY "owner association insert" ON public.associations FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "read own platform admin" ON public.platform_admins FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "member group read" ON public.tontines FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.members m WHERE m.tontine_id = id AND m.user_id = (select auth.uid()))
);
CREATE POLICY "member own member read" ON public.members FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "member own contributions read" ON public.contributions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = (select auth.uid()))
);
CREATE POLICY "member own payouts read" ON public.payouts FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.user_id = (select auth.uid()))
);

CREATE TABLE public.membership_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  association_id uuid NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,
  tontine_id uuid NOT NULL REFERENCES public.tontines(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','refused')),
  decision_by uuid,
  decision_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.membership_requests TO authenticated;
GRANT ALL ON public.membership_requests TO service_role;
ALTER TABLE public.membership_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX membership_requests_association_idx ON public.membership_requests(association_id, created_at DESC);
CREATE INDEX membership_requests_user_idx ON public.membership_requests(user_id, created_at DESC);
CREATE UNIQUE INDEX membership_requests_pending_unique ON public.membership_requests(tontine_id, user_id) WHERE status = 'pending';
CREATE POLICY "membership request participants read" ON public.membership_requests FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR public.has_tontine_access(tontine_id, false)
);

CREATE TABLE public.pilot_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  association_id uuid NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('probleme','suggestion')),
  message text NOT NULL,
  status text NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau','en_cours','resolu')),
  admin_response text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.pilot_feedback TO authenticated;
GRANT ALL ON public.pilot_feedback TO service_role;
ALTER TABLE public.pilot_feedback ENABLE ROW LEVEL SECURITY;
CREATE INDEX pilot_feedback_association_idx ON public.pilot_feedback(association_id, created_at DESC);
CREATE POLICY "feedback participants read" ON public.pilot_feedback FOR SELECT TO authenticated USING (
  public.has_association_access(association_id, false) OR (select public.is_platform_admin((select auth.uid())))
);
CREATE POLICY "feedback participants insert" ON public.pilot_feedback FOR INSERT TO authenticated WITH CHECK (
  author_id = (select auth.uid()) AND public.has_association_access(association_id, false)
);

CREATE TABLE public.satisfaction_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  association_id uuid NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (association_id, author_id)
);
GRANT SELECT, INSERT, UPDATE ON public.satisfaction_ratings TO authenticated;
GRANT ALL ON public.satisfaction_ratings TO service_role;
ALTER TABLE public.satisfaction_ratings ENABLE ROW LEVEL SECURITY;
CREATE INDEX satisfaction_ratings_association_idx ON public.satisfaction_ratings(association_id);
CREATE POLICY "ratings participants read" ON public.satisfaction_ratings FOR SELECT TO authenticated USING (
  public.has_association_access(association_id, false) OR (select public.is_platform_admin((select auth.uid())))
);
CREATE POLICY "ratings own insert" ON public.satisfaction_ratings FOR INSERT TO authenticated WITH CHECK (
  author_id = (select auth.uid()) AND public.has_association_access(association_id, false)
);
CREATE POLICY "ratings own update" ON public.satisfaction_ratings FOR UPDATE TO authenticated USING (
  author_id = (select auth.uid())
) WITH CHECK (author_id = (select auth.uid()) AND public.has_association_access(association_id, false));

CREATE TABLE public.improvements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  details text NOT NULL DEFAULT '',
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.improvements TO authenticated;
GRANT ALL ON public.improvements TO service_role;
ALTER TABLE public.improvements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated improvements read" ON public.improvements FOR SELECT TO authenticated USING (true);
CREATE POLICY "platform admin improvements insert" ON public.improvements FOR INSERT TO authenticated WITH CHECK ((select public.is_platform_admin((select auth.uid()))));
CREATE POLICY "platform admin improvements update" ON public.improvements FOR UPDATE TO authenticated USING ((select public.is_platform_admin((select auth.uid())))) WITH CHECK ((select public.is_platform_admin((select auth.uid()))));

CREATE TABLE public.pilot_admin_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  association_id uuid REFERENCES public.associations(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pilot_admin_events TO authenticated;
GRANT ALL ON public.pilot_admin_events TO service_role;
ALTER TABLE public.pilot_admin_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX pilot_admin_events_association_idx ON public.pilot_admin_events(association_id, created_at DESC);
CREATE POLICY "platform admin events read" ON public.pilot_admin_events FOR SELECT TO authenticated USING ((select public.is_platform_admin((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.get_association_join_info(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', a.id, 'name', a.name,
    'groups', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) ORDER BY t.name) FROM public.tontines t WHERE t.association_id = a.id), '[]'::jsonb)
  ) FROM public.associations a WHERE a.join_token = _token
$$;
REVOKE EXECUTE ON FUNCTION public.get_association_join_info(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_association_join_info(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_association_membership(_token uuid, _tontine_id uuid, _display_name text, _phone text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE caller uuid := (select auth.uid()); association_row public.associations; request_id uuid;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour demander votre adhésion'; END IF;
  IF length(trim(_display_name)) < 2 THEN RAISE EXCEPTION 'Indiquez votre nom complet'; END IF;
  SELECT * INTO association_row FROM public.associations WHERE join_token = _token;
  IF association_row.id IS NULL THEN RAISE EXCEPTION 'Lien d’adhésion invalide'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tontines WHERE id = _tontine_id AND association_id = association_row.id) THEN RAISE EXCEPTION 'Ce groupe ne appartient pas à cette association'; END IF;
  IF EXISTS (SELECT 1 FROM public.members WHERE tontine_id = _tontine_id AND user_id = caller) THEN RAISE EXCEPTION 'Vous êtes déjà membre de ce groupe'; END IF;
  IF EXISTS (SELECT 1 FROM public.membership_requests WHERE tontine_id = _tontine_id AND user_id = caller AND status = 'pending') THEN RAISE EXCEPTION 'Une demande est déjà en attente'; END IF;
  INSERT INTO public.membership_requests (association_id, tontine_id, user_id, display_name, phone)
  VALUES (association_row.id, _tontine_id, caller, trim(_display_name), trim(_phone)) RETURNING id INTO request_id;
  RETURN request_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.request_association_membership(uuid, uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_association_membership(uuid, uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.decide_membership_request(_request_id uuid, _approve boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE request_row public.membership_requests; group_row public.tontines; member_id uuid;
BEGIN
  SELECT * INTO request_row FROM public.membership_requests WHERE id = _request_id FOR UPDATE;
  IF request_row.id IS NULL OR request_row.status <> 'pending' THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
  IF NOT public.has_tontine_access(request_row.tontine_id, true) THEN RAISE EXCEPTION 'Vous ne pouvez pas traiter cette demande'; END IF;
  SELECT * INTO group_row FROM public.tontines WHERE id = request_row.tontine_id;
  IF _approve THEN
    IF NOT EXISTS (SELECT 1 FROM public.members WHERE tontine_id = request_row.tontine_id AND user_id = request_row.user_id) THEN
      INSERT INTO public.members (tontine_id, association_id, owner_id, user_id, name, phone)
      VALUES (request_row.tontine_id, request_row.association_id, group_row.owner_id, request_row.user_id, request_row.display_name, request_row.phone)
      RETURNING id INTO member_id;
    ELSE
      SELECT id INTO member_id FROM public.members WHERE tontine_id = request_row.tontine_id AND user_id = request_row.user_id;
    END IF;
  END IF;
  UPDATE public.membership_requests SET status = CASE WHEN _approve THEN 'accepted' ELSE 'refused' END, decision_by = (select auth.uid()), decision_at = now() WHERE id = request_row.id;
  INSERT INTO public.audit_entries (tontine_id, owner_id, actor_id, entity, entity_id, action, after_data)
  VALUES (request_row.tontine_id, group_row.owner_id, (select auth.uid()), 'membership_requests', request_row.id, CASE WHEN _approve THEN 'ACCEPTED' ELSE 'REFUSED' END, jsonb_build_object('member_id', member_id, 'user_id', request_row.user_id, 'display_name', request_row.display_name));
  RETURN COALESCE(member_id, request_row.id);
END $$;
REVOKE EXECUTE ON FUNCTION public.decide_membership_request(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_membership_request(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_association_tracking(_association_id uuid, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.associations WHERE id = _association_id AND owner_id = (select auth.uid())) THEN RAISE EXCEPTION 'Seul le propriétaire peut modifier le suivi public'; END IF;
  UPDATE public.associations SET public_tracking_enabled = _enabled WHERE id = _association_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_association_tracking(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_association_tracking(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.rotate_association_join_token(_association_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_token uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.associations WHERE id = _association_id AND owner_id = (select auth.uid())) THEN RAISE EXCEPTION 'Seul le propriétaire peut renouveler ce lien'; END IF;
  UPDATE public.associations SET join_token = gen_random_uuid() WHERE id = _association_id RETURNING join_token INTO new_token;
  RETURN new_token;
END $$;
REVOKE EXECUTE ON FUNCTION public.rotate_association_join_token(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.rotate_association_join_token(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_update_association_pilot(_association_id uuid, _pilot_started_at date, _pilot_status text, _closure_note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin((select auth.uid())) THEN RAISE EXCEPTION 'Accès administrateur général requis'; END IF;
  IF _pilot_status NOT IN ('preparation','actif','termine') THEN RAISE EXCEPTION 'Statut du pilote invalide'; END IF;
  IF _pilot_status IN ('actif','termine') AND _pilot_started_at IS NULL THEN RAISE EXCEPTION 'Une date de début est requise'; END IF;
  UPDATE public.associations SET
    pilot_started_at = _pilot_started_at,
    pilot_status = _pilot_status,
    pilot_closed_at = CASE WHEN _pilot_status = 'termine' THEN COALESCE(pilot_closed_at, now()) ELSE NULL END,
    pilot_closure_note = CASE WHEN _pilot_status = 'termine' THEN trim(_closure_note) ELSE '' END
  WHERE id = _association_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Association introuvable'; END IF;
  INSERT INTO public.pilot_admin_events (admin_id, association_id, action, details)
  VALUES ((select auth.uid()), _association_id, 'PILOT_UPDATED', jsonb_build_object('started_at', _pilot_started_at, 'status', _pilot_status, 'closure_note', _closure_note));
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_update_association_pilot(uuid, date, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_association_pilot(uuid, date, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_update_feedback(_feedback_id uuid, _status text, _response text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target public.pilot_feedback;
BEGIN
  IF NOT public.is_platform_admin((select auth.uid())) THEN RAISE EXCEPTION 'Accès administrateur général requis'; END IF;
  IF _status NOT IN ('nouveau','en_cours','resolu') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
  UPDATE public.pilot_feedback SET status = _status, admin_response = trim(_response), updated_at = now() WHERE id = _feedback_id RETURNING * INTO target;
  IF target.id IS NULL THEN RAISE EXCEPTION 'Retour introuvable'; END IF;
  INSERT INTO public.pilot_admin_events (admin_id, association_id, action, details) VALUES ((select auth.uid()), target.association_id, 'FEEDBACK_UPDATED', jsonb_build_object('feedback_id', _feedback_id, 'status', _status));
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_update_feedback(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_feedback(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_pilot_admin_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin((select auth.uid())) THEN RAISE EXCEPTION 'Accès administrateur général requis'; END IF;
  RETURN jsonb_build_object(
    'totals', (SELECT jsonb_build_object(
      'associations', (SELECT count(*) FROM public.associations),
      'responsibles', (SELECT count(DISTINCT user_id) FROM public.user_roles),
      'groups', (SELECT count(*) FROM public.tontines),
      'members', (SELECT count(*) FROM public.members),
      'pending_requests', (SELECT count(*) FROM public.membership_requests WHERE status = 'pending'),
      'open_feedback', (SELECT count(*) FROM public.pilot_feedback WHERE status <> 'resolu')
    )),
    'associations', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'id', a.id, 'name', a.name, 'registered_at', a.pilot_registered_at, 'started_at', a.pilot_started_at,
      'status', a.pilot_status, 'closed_at', a.pilot_closed_at, 'closure_note', a.pilot_closure_note,
      'responsibles', (SELECT count(DISTINCT ur.user_id) FROM public.user_roles ur JOIN public.tontines gt ON gt.id = ur.tontine_id WHERE gt.association_id = a.id),
      'groups', (SELECT count(*) FROM public.tontines gt WHERE gt.association_id = a.id),
      'members', (SELECT count(*) FROM public.members gm WHERE gm.association_id = a.id),
      'contributions', (SELECT count(*) FROM public.contributions gc JOIN public.tontines gt ON gt.id = gc.tontine_id WHERE gt.association_id = a.id),
      'payouts', (SELECT count(*) FROM public.payouts gp JOIN public.tontines gt ON gt.id = gp.tontine_id WHERE gt.association_id = a.id),
      'last_activity', GREATEST(a.created_at,
        COALESCE((SELECT max(gc.created_at) FROM public.contributions gc JOIN public.tontines gt ON gt.id = gc.tontine_id WHERE gt.association_id = a.id), a.created_at),
        COALESCE((SELECT max(gp.created_at) FROM public.payouts gp JOIN public.tontines gt ON gt.id = gp.tontine_id WHERE gt.association_id = a.id), a.created_at)),
      'average_rating', (SELECT round(avg(sr.rating)::numeric, 1) FROM public.satisfaction_ratings sr WHERE sr.association_id = a.id),
      'feedback_count', (SELECT count(*) FROM public.pilot_feedback pf WHERE pf.association_id = a.id)
    ) ORDER BY a.created_at DESC) FROM public.associations a), '[]'::jsonb)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.get_pilot_admin_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_pilot_admin_stats() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_tontine(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT jsonb_build_object(
 'name',t.name,'amount',t.amount,'frequency',t.frequency,'currency',t.currency,'closing_date',t.closing_date,
 'collected',COALESCE((SELECT sum(amount) FROM public.contributions WHERE tontine_id=t.id),0),
 'distributed',COALESCE((SELECT sum(amount) FROM public.payouts WHERE tontine_id=t.id AND status='paid'),0),
 'members',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'total',COALESCE((SELECT sum(c.amount) FROM public.contributions c WHERE c.member_id=m.id AND c.tontine_id=t.id),0)) ORDER BY m.name) FROM public.members m WHERE m.tontine_id=t.id),'[]'::jsonb),
 'payouts',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'member',m.name,'amount',p.amount,'scheduled_date',p.scheduled_date,'status',p.status,'paid_at',p.paid_at) ORDER BY p.scheduled_date) FROM public.payouts p JOIN public.members m ON m.id=p.member_id WHERE p.tontine_id=t.id),'[]'::jsonb),
 'contributions',COALESCE((SELECT jsonb_agg(x ORDER BY x->>'paid_at' DESC) FROM (SELECT jsonb_build_object('id',c.id,'member',m.name,'amount',c.amount,'paid_at',c.paid_at) x FROM public.contributions c JOIN public.members m ON m.id=c.member_id WHERE c.tontine_id=t.id ORDER BY c.paid_at DESC LIMIT 100) s),'[]'::jsonb)
) FROM public.tontines t LEFT JOIN public.associations a ON a.id=t.association_id
WHERE t.share_token=_token AND COALESCE(a.public_tracking_enabled, true)
$$;

INSERT INTO public.platform_admins (user_id)
SELECT id FROM auth.users WHERE lower(email) = lower('danieldionou397@gmail.com')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.improvements (title, details)
VALUES ('Préparation du pilote de 90 jours', 'Associations indépendantes, adhésions validées, administration générale et suivi de satisfaction.');