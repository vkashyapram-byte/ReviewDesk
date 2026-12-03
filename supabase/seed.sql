-- Seed data template for future Supabase integration.
-- After creating matching Auth users in Supabase Auth (with the UUIDs below),
-- running this seed populates demo profiles, businesses, tags, and sample activity.

insert into public.businesses (
  id,
  name,
  place_id,
  review_url,
  use_external_review_url,
  brand_color,
  low_rating_threshold,
  mode,
  feedback_email,
  status
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'Spice Garden Bistro',
    'DEMO_PLACE_SPICE_GARDEN',
    'https://search.google.com/local/writereview?placeid=DEMO_PLACE_SPICE_GARDEN',
    false,
    '#b45309',
    2,
    'rate_first',
    'owner@spicegarden.demo',
    'active'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'Filter & Crumb Cafe',
    'DEMO_PLACE_FILTER_CRUMB',
    'https://search.google.com/local/writereview?placeid=DEMO_PLACE_FILTER_CRUMB',
    false,
    '#0f766e',
    2,
    'rate_first',
    'hello@filtercrumb.demo',
    'active'
  )
on conflict (id) do nothing;

insert into public.tags (id, business_id, code, label, status)
values
  ('aaaa1111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'sg', 'Main Link', 'active'),
  ('bbbb1111-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'fc', 'Main Link', 'active')
on conflict (code) do nothing;
