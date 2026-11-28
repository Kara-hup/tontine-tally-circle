CREATE TABLE public.tontines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  frequency text NOT NULL DEFAULT 'mensuelle',
  currency text NOT NULL DEFAULT 'FCFA',
  share_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tontines TO authenticated;
GRANT ALL ON public.tontines TO service_role;
ALTER TABLE public.tontines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tontines" ON public.tontines FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE INDEX tontines_owner_idx ON public.tontines (owner_id, created_at desc);

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tontine_id uuid NOT NULL REFERENCES public.tontines(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own members" ON public.members FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE INDEX members_tontine_idx ON public.members (tontine_id);
CREATE INDEX members_owner_idx ON public.members (owner_id);

CREATE TABLE public.contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tontine_id uuid NOT NULL REFERENCES public.tontines(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  amount numeric NOT NULL,
  note text NOT NULL DEFAULT '',
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contributions TO authenticated;
GRANT ALL ON public.contributions TO service_role;
ALTER TABLE public.contributions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own contributions" ON public.contributions FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE INDEX contributions_tontine_idx ON public.contributions (tontine_id, paid_at desc);
CREATE INDEX contributions_member_idx ON public.contributions (member_id);
CREATE INDEX contributions_owner_idx ON public.contributions (owner_id);

CREATE OR REPLACE FUNCTION public.get_public_tontine(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'name', t.name, 'amount', t.amount, 'frequency', t.frequency, 'currency', t.currency,
    'members', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name,
        'total', COALESCE((SELECT sum(c.amount) FROM contributions c WHERE c.member_id = m.id), 0)) ORDER BY m.name)
      FROM members m WHERE m.tontine_id = t.id), '[]'::jsonb),
    'contributions', COALESCE((SELECT jsonb_agg(x ORDER BY x->>'paid_at' DESC) FROM (
      SELECT jsonb_build_object('id', c.id, 'member', m.name, 'amount', c.amount, 'paid_at', c.paid_at) x
      FROM contributions c JOIN members m ON m.id = c.member_id WHERE c.tontine_id = t.id
      ORDER BY c.paid_at DESC LIMIT 100) s), '[]'::jsonb)
  ) FROM tontines t WHERE t.share_token = _token
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_tontine(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_tontine(uuid) TO anon, authenticated, service_role;