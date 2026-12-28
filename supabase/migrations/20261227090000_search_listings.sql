-- Roomi: server-side listing search for /listings.
--
-- One RPC over `public.listings_with_stats` so filters, fuzzy text search,
-- sorting and keyset pagination execute in Postgres against indexes, and the
-- response only contains public card fields. `security invoker` keeps RLS on
-- the underlying tables in force for anon and authenticated callers.

create index if not exists listings_browse_newest_idx
  on public.listings (created_at desc, id desc)
  where status = 'approved' and is_demo = false;

create index if not exists listings_browse_price_idx
  on public.listings (monthly_rent asc, id asc)
  where status = 'approved' and is_demo = false;

create index if not exists listings_browse_distance_idx
  on public.listings (distance_km asc nulls last, id asc)
  where status = 'approved' and is_demo = false;

create index if not exists listings_browse_featured_idx
  on public.listings (is_featured desc, created_at desc, id desc)
  where status = 'approved' and is_demo = false;

create or replace function public.search_listings(
  p_q text default null,
  p_type text default null,
  p_gender text default null,
  p_min_rent integer default null,
  p_max_rent integer default null,
  p_amenities text[] default null,
  p_verified_only boolean default false,
  p_available_only boolean default true,
  p_area text default null,
  p_max_distance_km numeric default null,
  p_sort text default 'newest',
  p_cursor jsonb default null,
  p_limit integer default 12
)
returns jsonb
language plpgsql
security invoker
set search_path = public, extensions, pg_temp
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 24);
  v_q text := nullif(lower(btrim(coalesce(p_q, ''))), '');
  v_area text := nullif(lower(btrim(coalesce(p_area, ''))), '');
  v_tokens text[];
  v_order text;
  v_cursor_sql text := '';
  v_where text;
  v_sql text;
  v_rows jsonb;
  v_last jsonb;
  v_next jsonb := null;
  v_cursor_id uuid;
  v_amenities_sql text;
begin
  if p_sort is null or p_sort not in (
    'newest',
    'price_asc',
    'price_desc',
    'distance',
    'rating',
    'featured'
  ) then
    raise exception 'invalid_sort' using errcode = '22023';
  end if;

  -- Trigram matching: whole-string similarity (typos in short fields like
  -- area) plus word similarity (a short query against a longer title).
  perform set_config('pg_trgm.similarity_threshold', '0.3', true);
  perform set_config('pg_trgm.word_similarity_threshold', '0.4', true);

  if v_q is not null then
    select array_agg(token) into v_tokens
    from unnest(regexp_split_to_array(v_q, '\s+')) as token
    where token <> '';

    if v_tokens is not null and array_length(v_tokens, 1) > 8 then
      v_tokens := v_tokens[1:8];
    end if;
  end if;

  v_where := 'w.is_demo = false';

  if coalesce(p_available_only, true) then
    v_where := v_where || ' and w.is_available and w.vacant_beds > 0';
  end if;

  if p_type is not null and p_type <> '' then
    v_where := v_where || format(' and w.type = %L::public.listing_type', p_type);
  end if;

  if p_gender is not null and p_gender <> '' then
    v_where := v_where || format(' and w.gender = %L::public.listing_gender', p_gender);
  end if;

  if p_min_rent is not null then
    v_where := v_where || format(' and w.monthly_rent >= %s', p_min_rent::bigint);
  end if;

  if p_max_rent is not null then
    v_where := v_where || format(' and w.monthly_rent <= %s', p_max_rent::bigint);
  end if;

  if p_verified_only then
    v_where := v_where || ' and w.is_verified';
  end if;

  if p_max_distance_km is not null then
    v_where := v_where
      || format(
        ' and w.distance_km is not null and w.distance_km <= %s',
        greatest(p_max_distance_km, 0)
      );
  end if;

  if v_area is not null then
    v_where := v_where
      || format(
        ' and (strpos(lower(w.area), %L) > 0 or w.area %% %L or %L <%% w.area)',
        v_area,
        v_area,
        v_area
      );
  end if;

  if p_amenities is not null and cardinality(p_amenities) > 0 then
    select string_agg(format(' and w.%I', amenity), '')
      into v_amenities_sql
    from unnest(p_amenities) as amenity
    where amenity in (
      'wifi',
      'food',
      'ac',
      'laundry',
      'parking',
      'hot_water',
      'cctv',
      'power_backup'
    );
    v_where := v_where || coalesce(v_amenities_sql, '');
  end if;

  -- Every search token must match at least one of title, area or address.
  -- Substring matching catches short queries; pg_trgm `%` and `<%` tolerate
  -- typos and partial words.
  if v_tokens is not null then
    v_where := v_where
      || format(
        ' and not exists (select 1 from unnest(%L::text[]) as tok where not ('
        || 'strpos(lower(w.title), tok) > 0'
        || ' or strpos(lower(w.area), tok) > 0'
        || ' or strpos(lower(coalesce(w.address, '''')), tok) > 0'
        || ' or w.title %% tok or w.area %% tok or coalesce(w.address, '''') %% tok'
        || ' or tok <%% w.title or tok <%% w.area or tok <%% coalesce(w.address, '''')'
        || '))',
        v_tokens
      );
  end if;

  if p_cursor is not null and jsonb_typeof(p_cursor) = 'object' then
    begin
      v_cursor_id := (p_cursor->>'i')::uuid;
    exception
      when others then
        raise exception 'invalid_cursor' using errcode = '22023';
    end;
  end if;

  case p_sort
    when 'newest' then
      v_order := 'w.created_at desc, w.id desc';
      if p_cursor is not null then
        v_cursor_sql := format(
          ' and (w.created_at, w.id) < (%L::timestamptz, %L::uuid)',
          p_cursor->>'c',
          v_cursor_id
        );
      end if;

    when 'price_asc' then
      v_order := 'w.monthly_rent asc, w.id asc';
      if p_cursor is not null then
        v_cursor_sql := format(
          ' and (w.monthly_rent, w.id) > (%L::integer, %L::uuid)',
          p_cursor->>'r',
          v_cursor_id
        );
      end if;

    when 'price_desc' then
      v_order := 'w.monthly_rent desc, w.id desc';
      if p_cursor is not null then
        v_cursor_sql := format(
          ' and (w.monthly_rent, w.id) < (%L::integer, %L::uuid)',
          p_cursor->>'r',
          v_cursor_id
        );
      end if;

    when 'distance' then
      v_order := 'w.distance_km asc nulls last, w.id asc';
      if p_cursor is not null then
        if p_cursor->>'d' is null then
          v_cursor_sql := format(
            ' and w.distance_km is null and w.id > %L::uuid',
            v_cursor_id
          );
        else
          v_cursor_sql := format(
            ' and (w.distance_km > %L::numeric or w.distance_km is null'
            || ' or (w.distance_km = %L::numeric and w.id > %L::uuid))',
            p_cursor->>'d',
            p_cursor->>'d',
            v_cursor_id
          );
        end if;
      end if;

    when 'rating' then
      v_order := 'w.average_rating desc nulls last, w.review_count desc, w.id asc';
      if p_cursor is not null then
        if p_cursor->>'r' is null then
          v_cursor_sql := format(
            ' and w.average_rating is null and (w.review_count < %L::integer'
            || ' or (w.review_count = %L::integer and w.id > %L::uuid))',
            p_cursor->>'c',
            p_cursor->>'c',
            v_cursor_id
          );
        else
          v_cursor_sql := format(
            ' and (w.average_rating < %L::numeric or w.average_rating is null'
            || ' or (w.average_rating = %L::numeric and (w.review_count < %L::integer'
            || ' or (w.review_count = %L::integer and w.id > %L::uuid))))',
            p_cursor->>'r',
            p_cursor->>'r',
            p_cursor->>'c',
            p_cursor->>'c',
            v_cursor_id
          );
        end if;
      end if;

    when 'featured' then
      v_order := 'w.is_featured desc, w.created_at desc, w.id desc';
      if p_cursor is not null then
        v_cursor_sql := format(
          ' and (w.is_featured, w.created_at, w.id) < (%L::boolean, %L::timestamptz, %L::uuid)',
          p_cursor->>'f',
          p_cursor->>'c',
          v_cursor_id
        );
      end if;
  end case;

  v_sql :=
    'select coalesce(jsonb_agg(jsonb_build_object('
    || '''id'', page.id, ''title'', page.title, ''area'', page.area, ''address'', page.address,'
    || ' ''type'', page.type, ''gender'', page.gender, ''monthly_rent'', page.monthly_rent,'
    || ' ''deposit'', page.deposit, ''distance_km'', page.distance_km,'
    || ' ''is_verified'', page.is_verified, ''is_featured'', page.is_featured,'
    || ' ''is_available'', page.is_available, ''vacant_beds'', page.vacant_beds,'
    || ' ''total_beds'', page.total_beds, ''wifi'', page.wifi, ''food'', page.food,'
    || ' ''ac'', page.ac, ''laundry'', page.laundry, ''parking'', page.parking,'
    || ' ''hot_water'', page.hot_water, ''cctv'', page.cctv, ''power_backup'', page.power_backup,'
    || ' ''average_rating'', page.average_rating, ''review_count'', page.review_count,'
    || ' ''first_photo_path'', page.first_photo_path, ''created_at'', page.created_at'
    || ')), ''[]''::jsonb) '
    || 'from ('
    || 'select w.id, w.title, w.area, w.address, w.type, w.gender, w.monthly_rent, w.deposit,'
    || ' w.distance_km, w.is_verified, w.is_featured, w.is_available, w.vacant_beds, w.total_beds,'
    || ' w.wifi, w.food, w.ac, w.laundry, w.parking, w.hot_water, w.cctv, w.power_backup,'
    || ' w.average_rating, w.review_count, w.first_photo_path, w.created_at '
    || 'from public.listings_with_stats w '
    || 'where ' || v_where || v_cursor_sql
    || ' order by ' || v_order
    || ' limit ' || (v_limit + 1)::text
    || ') page';

  execute v_sql into v_rows;

  if v_rows is not null and jsonb_array_length(v_rows) > v_limit then
    v_last := v_rows -> (v_limit - 1);
    v_rows := v_rows - v_limit;

    case p_sort
      when 'newest' then
        v_next := jsonb_build_object('c', v_last->'created_at', 'i', v_last->'id');
      when 'price_asc', 'price_desc' then
        v_next := jsonb_build_object('r', v_last->'monthly_rent', 'i', v_last->'id');
      when 'distance' then
        v_next := jsonb_build_object('d', v_last->'distance_km', 'i', v_last->'id');
      when 'rating' then
        v_next := jsonb_build_object(
          'r', v_last->'average_rating',
          'c', v_last->'review_count',
          'i', v_last->'id'
        );
      when 'featured' then
        v_next := jsonb_build_object(
          'f', v_last->'is_featured',
          'c', v_last->'created_at',
          'i', v_last->'id'
        );
    end case;
  end if;

  return jsonb_build_object('items', coalesce(v_rows, '[]'::jsonb), 'next_cursor', v_next);
end;
$$;

comment on function public.search_listings(
  text, text, text, integer, integer, text[], boolean, boolean, text, numeric, text, jsonb, integer
) is 'Filtered, sorted and keyset-paginated card results for /listings over listings_with_stats.';

revoke all on function public.search_listings(
  text, text, text, integer, integer, text[], boolean, boolean, text, numeric, text, jsonb, integer
) from public;
revoke all on function public.search_listings(
  text, text, text, integer, integer, text[], boolean, boolean, text, numeric, text, jsonb, integer
) from anon, authenticated;
grant execute on function public.search_listings(
  text, text, text, integer, integer, text[], boolean, boolean, text, numeric, text, jsonb, integer
) to anon, authenticated, service_role;
