-- Roomi: close the one default Supabase helper that is exposed through the
-- Data API. It is an event-trigger function, not an RPC, so clients never need
-- EXECUTE. Keeping EXECUTE off anon/authenticated removes the Security Advisor
-- warnings without disabling the ensure_rls event trigger.
revoke all on function public.rls_auto_enable() from public;
revoke all on function public.rls_auto_enable() from anon, authenticated;
