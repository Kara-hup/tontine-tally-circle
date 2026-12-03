CREATE OR REPLACE FUNCTION public.is_pilot_participant() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.associations WHERE owner_id=(select auth.uid())) OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=(select auth.uid())) OR EXISTS(SELECT 1 FROM public.members WHERE user_id=(select auth.uid())) $$;
REVOKE EXECUTE ON FUNCTION public.is_pilot_participant() FROM public,anon;GRANT EXECUTE ON FUNCTION public.is_pilot_participant() TO authenticated,service_role;
ALTER POLICY "authenticated improvements read" ON public.improvements USING ((select public.is_pilot_participant()) OR (select public.is_platform_admin((select auth.uid()))));
CREATE OR REPLACE FUNCTION public.get_pilot_admin_stats() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_platform_admin((select auth.uid())) THEN RAISE EXCEPTION 'Accès administrateur général requis'; END IF;
 RETURN jsonb_build_object('totals',jsonb_build_object(
  'associations',(SELECT count(*) FROM public.associations),
  'responsibles',(SELECT count(DISTINCT user_id) FROM (SELECT owner_id AS user_id FROM public.associations UNION SELECT user_id FROM public.user_roles WHERE role IN ('responsible','deputy_responsible')) r),
  'groups',(SELECT count(*) FROM public.tontines),'members',(SELECT count(*) FROM public.members),
  'pending_requests',(SELECT count(*) FROM public.membership_requests WHERE status='pending'),'open_feedback',(SELECT count(*) FROM public.pilot_feedback WHERE status<>'resolu')),
 'associations',COALESCE((SELECT jsonb_agg(jsonb_build_object(
  'id',a.id,'name',a.name,'registered_at',a.pilot_registered_at,'started_at',a.pilot_started_at,'status',a.pilot_status,'closed_at',a.pilot_closed_at,'closure_note',a.pilot_closure_note,
  'responsibles',(SELECT count(DISTINCT user_id) FROM (SELECT a.owner_id AS user_id UNION SELECT r.user_id FROM public.user_roles r JOIN public.tontines t ON t.id=r.tontine_id WHERE t.association_id=a.id AND r.role IN ('responsible','deputy_responsible')) managers),
  'groups',(SELECT count(*) FROM public.tontines WHERE association_id=a.id),
  'members',(SELECT count(*) FROM public.members WHERE association_id=a.id),
  'active_members',(SELECT count(DISTINCT c.member_id) FROM public.contributions c JOIN public.tontines t ON t.id=c.tontine_id WHERE t.association_id=a.id AND c.created_at>=now()-interval '30 days'),
  'contributions',(SELECT count(*) FROM public.contributions c JOIN public.tontines t ON t.id=c.tontine_id WHERE t.association_id=a.id),
  'payouts',(SELECT count(*) FROM public.payouts p JOIN public.tontines t ON t.id=p.tontine_id WHERE t.association_id=a.id),
  'last_activity',GREATEST(a.created_at,
   (SELECT max(e.created_at) FROM public.audit_entries e JOIN public.tontines t ON t.id=e.tontine_id WHERE t.association_id=a.id),
   (SELECT max(created_at) FROM public.pilot_feedback WHERE association_id=a.id),
   (SELECT max(updated_at) FROM public.satisfaction_ratings WHERE association_id=a.id),
   (SELECT max(created_at) FROM public.membership_requests WHERE association_id=a.id)),
  'average_rating',(SELECT round(avg(rating)::numeric,1) FROM public.satisfaction_ratings WHERE association_id=a.id),
  'feedback_count',(SELECT count(*) FROM public.pilot_feedback WHERE association_id=a.id)
 ) ORDER BY a.created_at DESC) FROM public.associations a),'[]'::jsonb));
END $$;