ALTER FUNCTION public.validate_financial_row() SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.validate_financial_row() FROM PUBLIC, anon, authenticated;