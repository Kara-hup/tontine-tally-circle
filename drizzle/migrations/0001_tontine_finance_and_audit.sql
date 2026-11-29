ALTER TABLE public.tontines ADD COLUMN closing_date date, ADD COLUMN responsible text NOT NULL DEFAULT '', ADD COLUMN deputy_responsible text NOT NULL DEFAULT '', ADD COLUMN treasurer text NOT NULL DEFAULT '', ADD COLUMN deputy_treasurer text NOT NULL DEFAULT '', ADD COLUMN auditor text NOT NULL DEFAULT '', ADD COLUMN deputy_auditor text NOT NULL DEFAULT '';
ALTER TABLE public.contributions ADD COLUMN payment_method text NOT NULL DEFAULT 'Espèces', ADD COLUMN reference text NOT NULL DEFAULT '';
CREATE TABLE public.payouts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tontine_id uuid NOT NULL REFERENCES public.tontines(id), member_id uuid NOT NULL REFERENCES public.members(id), owner_id uuid NOT NULL DEFAULT auth.uid(), amount numeric NOT NULL, scheduled_date date NOT NULL, status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','paid')), paid_at timestamptz, payment_method text NOT NULL DEFAULT 'Espèces', reference text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), CHECK (amount > 0), CHECK ((status = 'paid' AND paid_at IS NOT NULL) OR (status = 'planned' AND paid_at IS NULL))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payouts TO authenticated;
GRANT ALL ON public.payouts TO service_role;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own payouts" ON public.payouts FOR ALL TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE INDEX payouts_owner_date_idx ON public.payouts(owner_id, scheduled_date);
CREATE INDEX payouts_tontine_idx ON public.payouts(tontine_id);
CREATE INDEX payouts_member_idx ON public.payouts(member_id);
CREATE TABLE public.audit_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tontine_id uuid NOT NULL, owner_id uuid NOT NULL, actor_id uuid, entity text NOT NULL, entity_id uuid NOT NULL, action text NOT NULL, before_data jsonb, after_data jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_entries TO authenticated;
GRANT ALL ON public.audit_entries TO service_role;
ALTER TABLE public.audit_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own audit read" ON public.audit_entries FOR SELECT TO authenticated USING (owner_id = (select auth.uid()));
CREATE INDEX audit_owner_date_idx ON public.audit_entries(owner_id, created_at DESC);
CREATE INDEX audit_tontine_idx ON public.audit_entries(tontine_id, created_at DESC);
CREATE OR REPLACE FUNCTION public.validate_financial_row() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE target_tontine uuid; target_owner uuid; funds numeric; outgoing numeric;
BEGIN
 target_tontine := CASE WHEN TG_OP = 'DELETE' THEN OLD.tontine_id ELSE NEW.tontine_id END;
 SELECT owner_id INTO target_owner FROM public.tontines WHERE id = target_tontine FOR UPDATE;
 IF TG_OP <> 'DELETE' THEN
  IF target_owner IS NULL OR NEW.owner_id <> target_owner THEN RAISE EXCEPTION 'Tontine non autorisée'; END IF;
  IF TG_TABLE_NAME IN ('contributions','payouts') AND NOT EXISTS (SELECT 1 FROM public.members WHERE id = NEW.member_id AND tontine_id = target_tontine AND owner_id = NEW.owner_id) THEN RAISE EXCEPTION 'Membre non autorisé'; END IF;
  IF TG_TABLE_NAME = 'contributions' AND NEW.amount <= 0 THEN RAISE EXCEPTION 'Le montant doit être positif'; END IF;
  IF TG_OP = 'UPDATE' AND (OLD.tontine_id <> NEW.tontine_id OR OLD.owner_id <> NEW.owner_id) THEN RAISE EXCEPTION 'Changement de propriétaire interdit'; END IF;
 END IF;
 IF TG_TABLE_NAME IN ('contributions','payouts') THEN
  SELECT COALESCE(sum(amount),0) INTO funds FROM public.contributions WHERE tontine_id = target_tontine;
  SELECT COALESCE(sum(amount),0) INTO outgoing FROM public.payouts WHERE tontine_id = target_tontine AND status = 'paid';
  IF TG_TABLE_NAME = 'contributions' THEN
   IF TG_OP <> 'INSERT' THEN funds := funds - OLD.amount; END IF;
   IF TG_OP <> 'DELETE' THEN funds := funds + NEW.amount; END IF;
  ELSE
   IF TG_OP <> 'INSERT' AND OLD.status = 'paid' THEN outgoing := outgoing - OLD.amount; END IF;
   IF TG_OP <> 'DELETE' AND NEW.status = 'paid' THEN outgoing := outgoing + NEW.amount; END IF;
  END IF;
  IF outgoing > funds THEN RAISE EXCEPTION 'Solde insuffisant pour cette remise'; END IF;
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_contribution BEFORE INSERT OR UPDATE OR DELETE ON public.contributions FOR EACH ROW EXECUTE FUNCTION public.validate_financial_row();
CREATE TRIGGER validate_payout BEFORE INSERT OR UPDATE OR DELETE ON public.payouts FOR EACH ROW EXECUTE FUNCTION public.validate_financial_row();
CREATE TRIGGER validate_member BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.validate_financial_row();
CREATE OR REPLACE FUNCTION public.record_tontine_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE row_data jsonb; previous jsonb; current_data jsonb;
BEGIN
 IF TG_OP <> 'INSERT' THEN previous := to_jsonb(OLD); END IF;
 IF TG_OP <> 'DELETE' THEN current_data := to_jsonb(NEW); END IF;
 IF TG_OP = 'UPDATE' AND previous = current_data THEN RETURN NEW; END IF;
 row_data := COALESCE(current_data, previous);
 INSERT INTO public.audit_entries(tontine_id, owner_id, actor_id, entity, entity_id, action, before_data, after_data)
 VALUES (CASE WHEN TG_TABLE_NAME = 'tontines' THEN (row_data->>'id')::uuid ELSE (row_data->>'tontine_id')::uuid END, (row_data->>'owner_id')::uuid, auth.uid(), TG_TABLE_NAME, (row_data->>'id')::uuid, TG_OP, previous, current_data);
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.record_tontine_audit() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER audit_tontine AFTER INSERT OR UPDATE OR DELETE ON public.tontines FOR EACH ROW EXECUTE FUNCTION public.record_tontine_audit();
CREATE TRIGGER audit_member AFTER INSERT OR UPDATE OR DELETE ON public.members FOR EACH ROW EXECUTE FUNCTION public.record_tontine_audit();
CREATE TRIGGER audit_contribution AFTER INSERT OR UPDATE OR DELETE ON public.contributions FOR EACH ROW EXECUTE FUNCTION public.record_tontine_audit();
CREATE TRIGGER audit_payout AFTER INSERT OR UPDATE OR DELETE ON public.payouts FOR EACH ROW EXECUTE FUNCTION public.record_tontine_audit();
INSERT INTO public.audit_entries(tontine_id, owner_id, entity, entity_id, action, after_data)
SELECT id, owner_id, 'tontines', id, 'BASELINE', to_jsonb(t) FROM public.tontines t
UNION ALL SELECT tontine_id, owner_id, 'members', id, 'BASELINE', to_jsonb(m) FROM public.members m
UNION ALL SELECT tontine_id, owner_id, 'contributions', id, 'BASELINE', to_jsonb(c) FROM public.contributions c;
CREATE OR REPLACE FUNCTION public.get_public_tontine(_token uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT jsonb_build_object(
 'name',t.name,'amount',t.amount,'frequency',t.frequency,'currency',t.currency,'closing_date',t.closing_date,
 'collected',COALESCE((SELECT sum(amount) FROM public.contributions WHERE tontine_id=t.id),0),
 'distributed',COALESCE((SELECT sum(amount) FROM public.payouts WHERE tontine_id=t.id AND status='paid'),0),
 'members',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'total',COALESCE((SELECT sum(c.amount) FROM public.contributions c WHERE c.member_id=m.id AND c.tontine_id=t.id),0)) ORDER BY m.name) FROM public.members m WHERE m.tontine_id=t.id),'[]'::jsonb),
 'payouts',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'member',m.name,'amount',p.amount,'scheduled_date',p.scheduled_date,'status',p.status,'paid_at',p.paid_at) ORDER BY p.scheduled_date) FROM public.payouts p JOIN public.members m ON m.id=p.member_id WHERE p.tontine_id=t.id),'[]'::jsonb),
 'contributions',COALESCE((SELECT jsonb_agg(x ORDER BY x->>'paid_at' DESC) FROM (SELECT jsonb_build_object('id',c.id,'member',m.name,'amount',c.amount,'paid_at',c.paid_at,'payment_method',c.payment_method) x FROM public.contributions c JOIN public.members m ON m.id=c.member_id WHERE c.tontine_id=t.id ORDER BY c.paid_at DESC LIMIT 100) s),'[]'::jsonb)
) FROM public.tontines t WHERE t.share_token=_token
$$;