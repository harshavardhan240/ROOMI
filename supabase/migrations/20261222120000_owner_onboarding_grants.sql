-- Roomi: allow owners to save the onboarding columns added in Part 4.
-- The original column-level UPDATE grant on public.profiles predates
-- business_name, property_area and property_count, so owner onboarding failed
-- with 42501 (insufficient privilege). Grants are idempotent.

grant update (business_name, property_area, property_count)
  on public.profiles to authenticated;
