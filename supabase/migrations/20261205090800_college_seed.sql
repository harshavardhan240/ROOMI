-- Roomi: launch-college reference data.
-- This is configuration, not demo data, so it belongs in a migration and is
-- safe to run in production. Coordinates are the campus centre, cross-checked
-- against OpenStreetMap:
--   SRM Easwari College of Engineering  13.0337792, 80.1800580
--   SRM BMS Block Road                  13.0328065, 80.1786031
-- and the Google Maps pin for SRM Ramapuram. Coordinates are stored with four
-- decimal places, which is accurate to roughly 11 metres.
insert into public.colleges (name, city, latitude, longitude, is_active)
values (
  'SRM Institute of Science and Technology, Ramapuram Campus',
  'Chennai',
  13.0337,
  80.1794,
  true
)
on conflict (name, city) do nothing;
