CREATE OR REPLACE FUNCTION public.validate_financial_row() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE target_tontine uuid; target_owner uuid; funds numeric; outgoing numeric;
BEGIN
 target_tontine := CASE WHEN TG_OP = 'DELETE' THEN OLD.tontine_id ELSE NEW.tontine_id END;
 SELECT owner_id INTO target_owner FROM public.tontines WHERE id = target_tontine FOR UPDATE;
 IF TG_OP <> 'DELETE' THEN
  IF target_owner IS NULL OR NEW.owner_id <> target_owner THEN RAISE EXCEPTION 'Tontine non autorisée'; END IF;
  IF TG_TABLE_NAME IN ('contributions','payouts') THEN
   IF NOT EXISTS (SELECT 1 FROM public.members WHERE id = NEW.member_id AND tontine_id = target_tontine AND owner_id = NEW.owner_id) THEN RAISE EXCEPTION 'Membre non autorisé'; END IF;
  END IF;
  IF TG_TABLE_NAME = 'contributions' THEN
   IF NEW.amount <= 0 THEN RAISE EXCEPTION 'Le montant doit être positif'; END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND (OLD.tontine_id <> NEW.tontine_id OR OLD.owner_id <> NEW.owner_id) THEN RAISE EXCEPTION 'Changement de propriétaire interdit'; END IF;
 END IF;
 IF TG_TABLE_NAME IN ('contributions','payouts') THEN
  SELECT COALESCE(sum(amount),0) INTO funds FROM public.contributions WHERE tontine_id = target_tontine;
  SELECT COALESCE(sum(amount),0) INTO outgoing FROM public.payouts WHERE tontine_id = target_tontine AND status = 'paid';
  IF TG_TABLE_NAME = 'contributions' THEN
   IF TG_OP <> 'INSERT' THEN funds := funds - OLD.amount; END IF;
   IF TG_OP <> 'DELETE' THEN funds := funds + NEW.amount; END IF;
  ELSE
   IF TG_OP <> 'INSERT' THEN IF OLD.status = 'paid' THEN outgoing := outgoing - OLD.amount; END IF; END IF;
   IF TG_OP <> 'DELETE' THEN IF NEW.status = 'paid' THEN outgoing := outgoing + NEW.amount; END IF; END IF;
  END IF;
  IF outgoing > funds THEN RAISE EXCEPTION 'Solde insuffisant pour cette remise'; END IF;
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;