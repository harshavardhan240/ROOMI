-- STAGING DEMO DATA ONLY.
-- Never run this file against production. Every listing is marked is_demo and
-- its title starts with [DEMO]. The demo owner is a disposable auth user.
--
-- The safety hook below is optional but recommended in production:
--   alter database postgres set roomi.environment = 'production';
-- Then this script refuses to run.

do $$
begin
  if current_setting('roomi.environment', true) = 'production' then
    raise exception 'Refusing to run demo seed in production.';
  end if;
end;
$$;

-- Remove a previous demo dataset. This cascades through profiles, listings,
-- photos, events and reports.
delete from public.listings where is_demo = true;
delete from auth.users
where id = 'd3a0f4c2-9b1e-4f6a-8c2d-7e5b1a9f3c01'
   or email = 'demo.owner@roomi.app';

-- Primary college ------------------------------------------------------------
-- Coordinates are the campus centre, cross-checked against OpenStreetMap
-- features "SRM Easwari College of Engineering" (13.0337792, 80.1800580) and
-- "SRM BMS Block Road" (13.0328065, 80.1786031) and the Google Maps pin for
-- SRM Ramapuram Management Studies.
insert into public.colleges (name, city, latitude, longitude, is_active)
values (
  'SRM Institute of Science and Technology, Ramapuram Campus',
  'Chennai',
  13.0337,
  80.1794,
  true
)
on conflict (name, city) do update
  set latitude = excluded.latitude,
      longitude = excluded.longitude,
      is_active = true;

-- Demo owner ----------------------------------------------------------------
do $$
declare
  v_owner_id uuid := 'd3a0f4c2-9b1e-4f6a-8c2d-7e5b1a9f3c01';
  v_college_id uuid;
begin
  select id into v_college_id
  from public.colleges
  where name = 'SRM Institute of Science and Technology, Ramapuram Campus'
    and city = 'Chennai';

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_owner_id,
    'authenticated',
    'authenticated',
    'demo.owner@roomi.app',
    extensions.crypt('demo-only-not-for-production', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Roomi Demo Owner"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  -- auth.identities.email is generated from identity_data in this project.
  insert into auth.identities (
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    v_owner_id,
    jsonb_build_object('sub', v_owner_id::text, 'email', 'demo.owner@roomi.app'),
    'email',
    v_owner_id::text,
    now(),
    now(),
    now()
  );

  -- The signup trigger created the profile. Promote it to owner for the demo.
  update public.profiles
    set full_name = 'Roomi Demo Owner',
        phone = '+919876543210',
        role = 'owner',
        college_id = v_college_id,
        college_year = '3rd Year',
        branch = 'Computer Science'
  where id = v_owner_id;

  insert into public.listings (
    owner_id,
    college_id,
    title,
    description,
    type,
    gender,
    address,
    area,
    maps_link,
    latitude,
    longitude,
    monthly_rent,
    deposit,
    occupancy,
    wifi,
    food,
    ac,
    laundry,
    parking,
    hot_water,
    cctv,
    power_backup,
    house_rules,
    status,
    is_available,
    is_verified,
    is_featured,
    featured_until,
    view_count,
    is_demo
  )
  select
    v_owner_id,
    v_college_id,
    v.title,
    v.description,
    v.type::public.listing_type,
    v.gender::public.listing_gender,
    v.address,
    v.area,
    v.maps_link,
    v.latitude,
    v.longitude,
    v.monthly_rent,
    v.deposit,
    v.occupancy::public.occupancy_option[],
    v.wifi,
    v.food,
    v.ac,
    v.laundry,
    v.parking,
    v.hot_water,
    v.cctv,
    v.power_backup,
    v.house_rules,
    'approved',
    true,
    v.is_verified,
    v.is_featured,
    v.featured_until,
    v.view_count,
    true
  from (values
    (
      '[DEMO] Bright single room 5 minutes from SRM',
      'Demo listing. A furnished single room with attached bathroom, study table and wardrobe. Walkable to the SRM Ramapuram campus gate. Power backup and CCTV in common areas.',
      'PG', 'Boys',
      'Bharathi Salai, near SRM Ramapuram campus', 'Ramapuram',
      'https://maps.google.com/?q=13.0331,80.1789',
      13.0331, 80.1789, 8500, 17000,
      '{Single,Double}', true, true, false, true, false, false, true, true,
      'No smoking. Visitors until 9 PM. Gate closes at 11 PM.',
      true, true, now() + interval '30 days', 284
    ),
    (
      '[DEMO] Girls PG with meals and AC',
      'Demo listing. Double and triple sharing rooms with three meals, air conditioning and hot water. CCTV at the entrance and a warden on site.',
      'PG', 'Girls',
      'Thirumalai Nagar, Ramapuram', 'Ramapuram',
      'https://maps.google.com/?q=13.0326,80.1802',
      13.0326, 80.1802, 9000, 18000,
      '{Double,Triple}', true, true, true, false, false, true, true, false,
      'No male visitors inside the building. Entry closes at 9:30 PM.',
      true, true, null, 198
    ),
    (
      '[DEMO] Quiet room in a shared house',
      'Demo listing. One private room in a three-bedroom house shared with two final-year students. Kitchen and living room are shared. Good for a student who wants a quiet place to study.',
      'Room', 'Mixed',
      'Ramapuram Main Road', 'Ramapuram',
      'https://maps.google.com/?q=13.0340,80.1775',
      13.0340, 80.1775, 12000, 24000,
      '{Single}', true, false, false, false, true, false, false, true,
      'Keep common areas clean. No overnight guests without consent.',
      false, false, null, 76
    ),
    (
      '[DEMO] Two-bedroom flat near Porur junction',
      'Demo listing. Full two-bedroom flat with modular kitchen, balcony and covered parking. Suitable for three or four students. Close to Porur junction and the DLF IT corridor.',
      'Flat', 'Boys',
      'Mount Poonamallee Road, Porur', 'Porur',
      'https://maps.google.com/?q=13.0359,80.1567',
      13.0359, 80.1567, 22000, 44000,
      '{Double}', true, false, true, false, true, false, false, true,
      'No smoking inside. Maintain the balcony and parking area.',
      true, true, now() + interval '90 days', 412
    ),
    (
      '[DEMO] Budget PG for girls near Porur',
      'Demo listing. Triple and quad sharing with food, laundry and a common study room. The building is a short auto ride from Ramapuram and Porur.',
      'PG', 'Girls',
      'Kumaran Nagar, Porur', 'Porur',
      'https://maps.google.com/?q=13.0368,80.1589',
      13.0368, 80.1589, 7500, 15000,
      '{Triple,Quad}', true, true, false, true, false, false, false, false,
      'Lights out in common areas at 11 PM. No cooking inside rooms.',
      false, false, null, 133
    ),
    (
      '[DEMO] AC room with attached bath in Mugalivakkam',
      'Demo listing. Single or double occupancy room in a small PG with AC, hot water and CCTV. Two km from the SRM Ramapuram campus.',
      'Room', 'Girls',
      'Mugalivakkam Main Road', 'Mugalivakkam',
      'https://maps.google.com/?q=13.0219,80.1645',
      13.0219, 80.1645, 11000, 22000,
      '{Single,Double}', true, false, true, false, false, true, true, false,
      'No smoking. Keep noise low after 10 PM.',
      true, true, null, 164
    ),
    (
      '[DEMO] Boys PG with food and parking',
      'Demo listing. Double and triple sharing rooms with home-style food, two-wheeler parking and a common TV room. Bus stop is a two-minute walk.',
      'PG', 'Boys',
      'Kulathur Road, Mugalivakkam', 'Mugalivakkam',
      'https://maps.google.com/?q=13.0235,80.1662',
      13.0235, 80.1662, 7000, 14000,
      '{Double,Triple}', true, true, false, false, true, false, false, false,
      'Visitors in the common area only. No alcohol.',
      false, false, null, 91
    ),
    (
      '[DEMO] Spacious flat for four students',
      'Demo listing. Three-bedroom flat with AC in two bedrooms, covered parking and a large living room. Ideal for a group of four friends from the same college.',
      'Flat', 'Mixed',
      'Valasaravakkam 3rd Main Road', 'Valasaravakkam',
      'https://maps.google.com/?q=13.0466,80.1748',
      13.0466, 80.1748, 25000, 50000,
      '{Double,Triple}', true, false, true, true, true, false, false, true,
      'Split utilities monthly. No structural changes to the flat.',
      true, true, null, 228
    ),
    (
      '[DEMO] Girls PG with three meals near Valasaravakkam',
      'Demo listing. Single and double rooms with three meals, AC and CCTV. Walking distance to shops and a direct bus to SRM Ramapuram.',
      'PG', 'Girls',
      'Srinivasa Nagar, Valasaravakkam', 'Valasaravakkam',
      'https://maps.google.com/?q=13.0452,80.1762',
      13.0452, 80.1762, 9500, 19000,
      '{Single,Double}', true, true, true, false, false, false, true, false,
      'Entry closes at 9:30 PM. No cooking in rooms.',
      false, false, null, 147
    ),
    (
      '[DEMO] Compact room near Manapakkam bus stop',
      'Demo listing. Single furnished room with a fan, cot and wardrobe. Shared bathroom and a small kitchen. Best for a student who mostly needs a place to sleep and study.',
      'Room', 'Boys',
      'Manapakkam Main Road', 'Manapakkam',
      'https://maps.google.com/?q=13.0226,80.1745',
      13.0226, 80.1745, 8000, 16000,
      '{Single}', true, false, false, false, true, true, false, false,
      'Keep the kitchen clean after use. No loud music.',
      false, false, null, 58
    ),
    (
      '[DEMO] Mixed PG with food in Kattupakkam',
      'Demo listing. Double and triple sharing rooms with food, laundry, parking and Wi-Fi. A quieter option for students who do not mind a short bus ride to campus.',
      'PG', 'Mixed',
      'Kattupakkam Main Road', 'Kattupakkam',
      'https://maps.google.com/?q=13.0522,80.1320',
      13.0522, 80.1320, 6500, 13000,
      '{Double,Triple}', true, true, false, true, true, false, false, false,
      'Vegetarian food only. Visitors until 8 PM.',
      false, false, null, 43
    ),
    (
      '[DEMO] Two-bedroom flat with parking in Kattupakkam',
      'Demo listing. Two-bedroom flat with AC, covered parking, CCTV and power backup. Suitable for three students sharing. Easy access to the Kattupakkam bus route.',
      'Flat', 'Boys',
      'Kattupakkam Junction', 'Kattupakkam',
      'https://maps.google.com/?q=13.0508,80.1355',
      13.0508, 80.1355, 18000, 36000,
      '{Double}', true, false, true, false, true, false, true, true,
      'No smoking. Keep the parking area clear.',
      true, true, null, 119
    )
  ) as v(
    title,
    description,
    type,
    gender,
    address,
    area,
    maps_link,
    latitude,
    longitude,
    monthly_rent,
    deposit,
    occupancy,
    wifi,
    food,
    ac,
    laundry,
    parking,
    hot_water,
    cctv,
    power_backup,
    house_rules,
    is_verified,
    is_featured,
    featured_until,
    view_count
  );
end;
$$;

select count(*) as demo_listings
from public.listings
where is_demo = true;
